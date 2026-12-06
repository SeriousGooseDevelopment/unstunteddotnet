/* =====================================================================
   /api/team/projects   (team-scoped shared project spaces)
   GET    ?team=&id=?     → list, or one project
   POST                  → create   (editor+)   body { name, client?, dueAt?, leadUid? }
   PATCH                 → update    (editor+)   body { id, name?, client?, status?, dueAt?, leadUid? }
   DELETE ?id=           → archive   (admin+)
   ===================================================================== */

import { json } from '../../_lib/firebaseAuth.js';
import { requireTeamAccess, requireTeamRole, tid, writeAudit, roleAtLeast } from '../../_lib/teamAuth.js';

const STATUSES = ['active', 'in_review', 'changes_requested', 'approved', 'archived'];

function rowToProject(r) {
  return {
    id: r.id, name: r.name, client: r.client || null, status: r.status,
    leadUid: r.lead_uid || null, dueAt: r.due_at || null,
    createdBy: r.created_by, createdAt: r.created_at, updatedAt: r.updated_at,
    assetCount: Number(r.asset_count || 0),
    reviewCount: Number(r.review_count || 0),
    media: r.video_item_id ? {
      id: r.video_item_id,
      name: r.video_name || 'Project video',
      mime: r.video_mime || 'video/mp4',
      size: Number(r.video_size || 0),
      updatedAt: r.video_updated_at || null,
    } : null,
    cover: r.cover_item_id ? {
      id: r.cover_item_id,
      name: r.cover_name || 'Project cover',
      mime: r.cover_mime || 'image/jpeg',
      size: Number(r.cover_size || 0),
      updatedAt: r.cover_updated_at || null,
    } : null,
  };
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const ctx = await requireTeamAccess(request, env, { teamId: url.searchParams.get('team') || undefined });
  if (ctx instanceof Response) return ctx;
  const { team } = ctx;
  const id = url.searchParams.get('id');
  const select = `
    SELECT p.*,
      (SELECT COUNT(*) FROM team_drive_items f WHERE f.team_id = p.team_id AND f.project_id = p.id AND f.trashed = 0) AS asset_count,
      (SELECT COUNT(*) FROM review_threads rt WHERE rt.team_id = p.team_id AND rt.project_id = p.id) AS review_count,
      (SELECT f.id FROM team_drive_items f WHERE f.team_id = p.team_id AND f.project_id = p.id AND f.type = 'file' AND f.trashed = 0 AND f.mime LIKE 'video/%' ORDER BY f.updated_at DESC LIMIT 1) AS video_item_id,
      (SELECT f.name FROM team_drive_items f WHERE f.team_id = p.team_id AND f.project_id = p.id AND f.type = 'file' AND f.trashed = 0 AND f.mime LIKE 'video/%' ORDER BY f.updated_at DESC LIMIT 1) AS video_name,
      (SELECT f.mime FROM team_drive_items f WHERE f.team_id = p.team_id AND f.project_id = p.id AND f.type = 'file' AND f.trashed = 0 AND f.mime LIKE 'video/%' ORDER BY f.updated_at DESC LIMIT 1) AS video_mime,
      (SELECT f.size FROM team_drive_items f WHERE f.team_id = p.team_id AND f.project_id = p.id AND f.type = 'file' AND f.trashed = 0 AND f.mime LIKE 'video/%' ORDER BY f.updated_at DESC LIMIT 1) AS video_size,
      (SELECT f.updated_at FROM team_drive_items f WHERE f.team_id = p.team_id AND f.project_id = p.id AND f.type = 'file' AND f.trashed = 0 AND f.mime LIKE 'video/%' ORDER BY f.updated_at DESC LIMIT 1) AS video_updated_at,
      (SELECT f.id FROM team_drive_items f WHERE f.team_id = p.team_id AND f.project_id = p.id AND f.type = 'file' AND f.trashed = 0 AND f.mime LIKE 'image/%' ORDER BY CASE WHEN f.name LIKE 'cover-%' THEN 0 ELSE 1 END, f.updated_at DESC LIMIT 1) AS cover_item_id,
      (SELECT f.name FROM team_drive_items f WHERE f.team_id = p.team_id AND f.project_id = p.id AND f.type = 'file' AND f.trashed = 0 AND f.mime LIKE 'image/%' ORDER BY CASE WHEN f.name LIKE 'cover-%' THEN 0 ELSE 1 END, f.updated_at DESC LIMIT 1) AS cover_name,
      (SELECT f.mime FROM team_drive_items f WHERE f.team_id = p.team_id AND f.project_id = p.id AND f.type = 'file' AND f.trashed = 0 AND f.mime LIKE 'image/%' ORDER BY CASE WHEN f.name LIKE 'cover-%' THEN 0 ELSE 1 END, f.updated_at DESC LIMIT 1) AS cover_mime,
      (SELECT f.size FROM team_drive_items f WHERE f.team_id = p.team_id AND f.project_id = p.id AND f.type = 'file' AND f.trashed = 0 AND f.mime LIKE 'image/%' ORDER BY CASE WHEN f.name LIKE 'cover-%' THEN 0 ELSE 1 END, f.updated_at DESC LIMIT 1) AS cover_size,
      (SELECT f.updated_at FROM team_drive_items f WHERE f.team_id = p.team_id AND f.project_id = p.id AND f.type = 'file' AND f.trashed = 0 AND f.mime LIKE 'image/%' ORDER BY CASE WHEN f.name LIKE 'cover-%' THEN 0 ELSE 1 END, f.updated_at DESC LIMIT 1) AS cover_updated_at
    FROM team_projects p`;
  if (id) {
    const { results } = await env.DB.prepare(select + ' WHERE p.id = ? AND p.team_id = ?').bind(id, team.id).all();
    if (!results || !results[0]) return json({ error: 'Not found' }, 404);
    return json({ project: rowToProject(results[0]) });
  }
  const { results } = await env.DB.prepare(
    select + ' WHERE p.team_id = ? ORDER BY p.updated_at DESC LIMIT 300'
  ).bind(team.id).all();
  return json({ projects: (results || []).map(rowToProject) });
}

export async function onRequestPost({ request, env }) {
  let body; try { body = await request.json(); } catch (_) { body = {}; }
  const ctx = await requireTeamRole(request, env, ['owner', 'admin', 'editor'], { teamId: body.team || undefined });
  if (ctx instanceof Response) return ctx;
  const { team, member } = ctx;

  const name = String(body.name || '').trim().slice(0, 160);
  if (!name) return json({ error: 'Project name is required.' }, 400);
  const now = Date.now();
  const id = tid('proj');
  await env.DB.prepare(
    `INSERT INTO team_projects (id, team_id, name, client, status, lead_uid, due_at, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'active', ?, ?, ?, ?, ?)`
  ).bind(id, team.id, name, body.client ? String(body.client).slice(0, 120) : null,
    body.leadUid || member.uid, body.dueAt ? Number(body.dueAt) : null, member.uid, now, now).run();

  await writeAudit(env, team.id, member.uid, 'project.created', 'project', id, { name });
  return json({ id, name }, 201);
}

export async function onRequestPatch({ request, env }) {
  let body; try { body = await request.json(); } catch (_) { body = {}; }
  const ctx = await requireTeamRole(request, env, ['owner', 'admin', 'editor', 'reviewer'], { teamId: body.team || undefined });
  if (ctx instanceof Response) return ctx;
  const { team, member } = ctx;
  if (!body.id) return json({ error: 'Missing id' }, 400);

  const cur = await env.DB.prepare('SELECT * FROM team_projects WHERE id = ? AND team_id = ?').bind(body.id, team.id).all();
  if (!cur.results || !cur.results[0]) return json({ error: 'Not found' }, 404);

  // Reviewers/clients may only move status between review states, not rename etc.
  const reviewerOnly = !roleAtLeast(member.role, 'editor');
  const fields = [], binds = [];
  if (!reviewerOnly) {
    if (body.name != null) { fields.push('name = ?'); binds.push(String(body.name).slice(0, 160)); }
    if (body.client != null) { fields.push('client = ?'); binds.push(String(body.client).slice(0, 120) || null); }
    if (body.leadUid != null) { fields.push('lead_uid = ?'); binds.push(String(body.leadUid) || null); }
    if (body.dueAt != null) { fields.push('due_at = ?'); binds.push(body.dueAt ? Number(body.dueAt) : null); }
  }
  if (body.status != null) {
    const st = String(body.status);
    if (!STATUSES.includes(st)) return json({ error: 'Invalid status.' }, 400);
    if (reviewerOnly && !['in_review', 'changes_requested', 'approved'].includes(st))
      return json({ error: 'Your role can’t set that status.' }, 403);
    fields.push('status = ?'); binds.push(st);
  }
  if (!fields.length) return json({ error: 'Nothing to update.' }, 400);
  fields.push('updated_at = ?'); binds.push(Date.now());
  binds.push(body.id, team.id);
  await env.DB.prepare(`UPDATE team_projects SET ${fields.join(', ')} WHERE id = ? AND team_id = ?`).bind(...binds).run();

  await writeAudit(env, team.id, member.uid, 'project.updated', 'project', body.id, { status: body.status });
  return json({ ok: true });
}

export async function onRequestDelete({ request, env }) {
  const url = new URL(request.url);
  const ctx = await requireTeamRole(request, env, ['owner', 'admin'], { teamId: url.searchParams.get('team') || undefined });
  if (ctx instanceof Response) return ctx;
  const { team, member } = ctx;
  const id = url.searchParams.get('id');
  if (!id) return json({ error: 'Missing id' }, 400);
  // Archive rather than destroy — team-owned work must survive.
  await env.DB.prepare("UPDATE team_projects SET status = 'archived', updated_at = ? WHERE id = ? AND team_id = ?")
    .bind(Date.now(), id, team.id).run();
  await writeAudit(env, team.id, member.uid, 'project.archived', 'project', id, null);
  return json({ ok: true });
}
