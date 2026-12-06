/* =====================================================================
   PATCH  /api/teams/members/:id   (owner only) → change role/status
   DELETE /api/teams/members/:id   (owner only) → remove member (keeps assets)
   body may include { team } to target a specific team.
   ===================================================================== */

import { json } from '../../../_lib/firebaseAuth.js';
import { requireTeamRole, writeAudit } from '../../../_lib/teamAuth.js';

const ASSIGNABLE = ['editor', 'reviewer', 'client', 'viewer'];

async function loadMember(env, teamId, id) {
  const { results } = await env.DB.prepare('SELECT * FROM team_members WHERE id = ? AND team_id = ?').bind(id, teamId).all();
  return results && results[0];
}

export async function onRequestPatch({ request, env, params }) {
  let body; try { body = await request.json(); } catch (_) { body = {}; }
  const ctx = await requireTeamRole(request, env, ['owner'], { teamId: body.team || undefined });
  if (ctx instanceof Response) return ctx;
  const { team, member } = ctx;

  const target = await loadMember(env, team.id, params.id);
  if (!target) return json({ error: 'Member not found.' }, 404);
  if (target.role === 'owner') return json({ error: 'The owner role can’t be changed here.' }, 403);
  const fields = [];
  const binds = [];
  if (body.role != null) {
    if (!ASSIGNABLE.includes(String(body.role))) return json({ error: 'Invalid role.' }, 400);
    fields.push('role = ?'); binds.push(String(body.role));
  }
  if (body.status != null) {
    const st = String(body.status);
    if (!['active', 'invited', 'removed'].includes(st)) return json({ error: 'Invalid status.' }, 400);
    fields.push('status = ?'); binds.push(st);
  }
  if (!fields.length) return json({ error: 'Nothing to update.' }, 400);

  fields.push('updated_at = ?'); binds.push(Date.now());
  binds.push(params.id, team.id);
  await env.DB.prepare(`UPDATE team_members SET ${fields.join(', ')} WHERE id = ? AND team_id = ?`).bind(...binds).run();

  await writeAudit(env, team.id, member.uid, 'member.updated', 'member', params.id, { role: body.role, status: body.status });
  return json({ ok: true });
}

export async function onRequestDelete({ request, env, params }) {
  const url = new URL(request.url);
  const ctx = await requireTeamRole(request, env, ['owner'], { teamId: url.searchParams.get('team') || undefined });
  if (ctx instanceof Response) return ctx;
  const { team, member } = ctx;

  const target = await loadMember(env, team.id, params.id);
  if (!target) return json({ error: 'Member not found.' }, 404);
  if (target.role === 'owner') return json({ error: 'The owner can’t be removed.' }, 403);
  // Soft-remove: revoke access but keep team-owned projects/assets intact.
  await env.DB.prepare("UPDATE team_members SET status = 'removed', updated_at = ? WHERE id = ? AND team_id = ?")
    .bind(Date.now(), params.id, team.id).run();

  await writeAudit(env, team.id, member.uid, 'member.removed', 'member', params.id, { email: target.email });
  return json({ ok: true });
}
