/* =====================================================================
   GET /api/drive/usage  ->  { used, quota, breakdown, fileCount }
   Real bytes, computed from this user's files. Trashed files still count
   (the R2 blob isn't freed until it's permanently deleted or the trash
   is emptied — same as Google Drive). `quota` is a flat 1 TB placeholder
   until Drive storage is wired into real billing plans (no plan/quota
   system exists elsewhere in this app yet).
   ===================================================================== */

import { requireUser, unauthorized, json } from '../../_lib/firebaseAuth.js';
import { PLAN_LIMITS, getPlan, GB } from '../../_lib/plans.js';

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: 'D1 binding (DB) not configured' }, 500);
  const user = await requireUser(request);
  if (!user) return unauthorized();

  const plan = await getPlan(env, user.uid);
  const lim = PLAN_LIMITS[plan] || PLAN_LIMITS.free;
  const QUOTA_BYTES = lim.storageGB * GB; // real quota from the account's plan

  try {
    const { results } = await env.DB.prepare(
      `SELECT mime, size FROM drive_items WHERE owner_uid = ? AND type = 'file'`
    ).bind(user.uid).all();

    let used = 0;
    const breakdown = { video: 0, audio: 0, image: 0, other: 0 };
    for (const r of results || []) {
      used += r.size || 0;
      const kind = (r.mime || '').split('/')[0];
      if (kind === 'video' || kind === 'audio' || kind === 'image') breakdown[kind] += r.size || 0;
      else breakdown.other += r.size || 0;
    }

    return json({ used, quota: QUOTA_BYTES, plan, planLabel: lim.label, breakdown, fileCount: (results || []).length });
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 500);
  }
}
