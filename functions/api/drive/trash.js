/* =====================================================================
   DELETE /api/drive/trash  ->  empties the trash: permanently removes
   every trashed item (and its R2 blob) owned by the caller.
   ===================================================================== */

import { requireUser, unauthorized, json } from '../../_lib/firebaseAuth.js';

export async function onRequestDelete({ request, env }) {
  if (!env.DB) return json({ error: 'D1 binding (DB) not configured' }, 500);
  if (!env.DRIVE) return json({ error: 'R2 binding (DRIVE) not configured' }, 500);
  const user = await requireUser(request);
  if (!user) return unauthorized();

  try {
    const { results } = await env.DB.prepare(
      'SELECT id, type, r2_key FROM drive_items WHERE owner_uid = ? AND trashed = 1'
    ).bind(user.uid).all();
    const rows = results || [];

    const r2Keys = rows.filter(r => r.type === 'file' && r.r2_key).map(r => r.r2_key);
    await Promise.all(r2Keys.map(k => env.DRIVE.delete(k)));

    await env.DB.prepare('DELETE FROM drive_items WHERE owner_uid = ? AND trashed = 1').bind(user.uid).run();
    return json({ ok: true, deleted: rows.length });
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 500);
  }
}
