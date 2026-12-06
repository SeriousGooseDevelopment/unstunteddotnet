/* =====================================================================
   POST /api/team/drive/upload?team=&parent=&project=
   Raw file bytes → R2 at teams/${team_id}/${id}. Editor+ only.
   Headers: Authorization, X-File-Name. Enforces the team storage quota.
   ===================================================================== */

import { json } from '../../../_lib/firebaseAuth.js';
import { requireTeamRole, tid, writeAudit } from '../../../_lib/teamAuth.js';
import { GB } from '../../../_lib/plans.js';

export async function onRequestPost({ request, env }) {
  if (!env.DRIVE) return json({ error: 'R2 binding (DRIVE) not configured' }, 500);
  const url = new URL(request.url);
  const ctx = await requireTeamRole(request, env, ['owner', 'admin', 'editor'], { teamId: url.searchParams.get('team') || undefined });
  if (ctx instanceof Response) return ctx;
  const { team, member, entitlements } = ctx;

  let name = '';
  try { name = decodeURIComponent(request.headers.get('X-File-Name') || '').trim().slice(0, 255); } catch (_) {}
  if (!name) return json({ error: 'Missing X-File-Name header' }, 400);
  if (!request.body) return json({ error: 'Empty request body' }, 400);

  // Team storage quota.
  if (entitlements.teamStorageGB >= 0) {
    const s = await env.DB.prepare(
      "SELECT COALESCE(SUM(size),0) b FROM team_drive_items WHERE team_id = ? AND type = 'file' AND trashed = 0"
    ).bind(team.id).all();
    const used = (s.results && s.results[0] && s.results[0].b) || 0;
    if (used >= entitlements.teamStorageGB * GB) {
      return json({ error: 'limit', code: 'team_storage',
        message: `Your team is out of storage (${entitlements.teamStorageGB} GB). Upgrade the team plan to add space.` }, 402);
    }
  }

  const parent = url.searchParams.get('parent');
  const project = url.searchParams.get('project');
  const mime = request.headers.get('Content-Type') || 'application/octet-stream';
  const id = tid('tdi');
  const r2Key = 'teams/' + team.id + '/' + id;

  try {
    const obj = await env.DRIVE.put(r2Key, request.body, { httpMetadata: { contentType: mime } });
    const size = obj && typeof obj.size === 'number' ? obj.size : 0;
    const now = Date.now();
    await env.DB.prepare(
      `INSERT INTO team_drive_items (id, team_id, project_id, uploaded_by, parent_id, type, name, mime, size, r2_key, starred, trashed, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'file', ?, ?, ?, ?, 0, 0, ?, ?)`
    ).bind(id, team.id, project && project !== '' ? project : null, member.uid,
      parent && parent !== 'root' ? parent : null, name, mime, size, r2Key, now, now).run();
    await writeAudit(env, team.id, member.uid, 'drive.uploaded', 'drive_item', id, { name, size });
    return json({ item: { id, name, size, mime } }, 201);
  } catch (e) {
    try { await env.DRIVE.delete(r2Key); } catch (_) {}
    return json({ error: String(e && e.message || e) }, 500);
  }
}
