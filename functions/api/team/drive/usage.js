/* =====================================================================
   GET /api/team/drive/usage?team=  → { used, quota, breakdown, fileCount }
   ===================================================================== */

import { json } from '../../../_lib/firebaseAuth.js';
import { requireTeamAccess } from '../../../_lib/teamAuth.js';
import { GB } from '../../../_lib/plans.js';

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const ctx = await requireTeamAccess(request, env, { teamId: url.searchParams.get('team') || undefined });
  if (ctx instanceof Response) return ctx;
  const { team, entitlements } = ctx;

  const { results } = await env.DB.prepare(
    "SELECT mime, size FROM team_drive_items WHERE team_id = ? AND type = 'file' AND trashed = 0"
  ).bind(team.id).all();

  let used = 0;
  const breakdown = { video: 0, audio: 0, image: 0, other: 0 };
  for (const r of results || []) {
    used += r.size || 0;
    const kind = (r.mime || '').split('/')[0];
    if (kind === 'video' || kind === 'audio' || kind === 'image') breakdown[kind] += r.size || 0;
    else breakdown.other += r.size || 0;
  }
  const quota = entitlements.teamStorageGB < 0 ? -1 : entitlements.teamStorageGB * GB;
  return json({ used, quota, breakdown, fileCount: (results || []).length, plan: team.plan });
}
