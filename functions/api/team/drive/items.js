/* =====================================================================
   /api/team/drive/items   — team-owned Drive metadata (D1), R2 blobs live
   under teams/${team_id}/${id}. Scoped by team_id; writes need editor+.
   GET    ?team=&parent=&project=&q=&trashed=1   → list/search
   POST   { name, parent?, projectId? }          → create folder  (editor+)
   PATCH  { id, name?, starred?, trashed? }       → rename/star/trash (editor+)
   DELETE ?id=                                     → permanent delete + R2 (editor+)
   ===================================================================== */

import { json } from '../../../_lib/firebaseAuth.js';
import { requireTeamAccess, requireTeamRole, tid, writeAudit } from '../../../_lib/teamAuth.js';

function rowToItem(r) {
  return {
    id: r.id, type: r.type, name: r.name, mime: r.mime || null, size: r.size || 0,
    parentId: r.parent_id || null, projectId: r.project_id || null, uploadedBy: r.uploaded_by,
    starred: !!r.starred, trashed: !!r.trashed, createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const ctx = await requireTeamAccess(request, env, { teamId: url.searchParams.get('team') || undefined });
  if (ctx instanceof Response) return ctx;
  const { team } = ctx;

  const q = (url.searchParams.get('q') || '').trim();
  const project = url.searchParams.get('project');
  const trashed = url.searchParams.get('trashed') === '1';

  let sql = 'SELECT * FROM team_drive_items WHERE team_id = ?';
  const binds = [team.id];
  if (trashed) { sql += ' AND trashed = 1'; }
  else { sql += ' AND trashed = 0'; }
  if (project) { sql += ' AND project_id = ?'; binds.push(project); }
  if (q) {
    sql += " AND name LIKE ? ESCAPE '\\'";
    binds.push('%' + q.replace(/[\\%_]/g, (c) => '\\' + c) + '%');
  } else if (!trashed) {
    const parent = url.searchParams.get('parent');
    sql += ' AND parent_id IS ?'; binds.push(parent && parent !== 'root' ? parent : null);
  }
  sql += ' ORDER BY type DESC, name COLLATE NOCASE ASC LIMIT 500';

  const { results } = await env.DB.prepare(sql).bind(...binds).all();
  return json({ items: (results || []).map(rowToItem) });
}

export async function onRequestPost({ request, env }) {
  let body; try { body = await request.json(); } catch (_) { body = {}; }
  const ctx = await requireTeamRole(request, env, ['owner', 'admin', 'editor'], { teamId: body.team || undefined });
  if (ctx instanceof Response) return ctx;
  const { team, member } = ctx;

  const name = String(body.name || '').trim().slice(0, 255);
  if (!name) return json({ error: 'Name is required.' }, 400);
  const now = Date.now();
  const id = tid('tdi');
  await env.DB.prepare(
    `INSERT INTO team_drive_items (id, team_id, project_id, uploaded_by, parent_id, type, name, size, starred, trashed, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'folder', ?, 0, 0, 0, ?, ?)`
  ).bind(id, team.id, body.projectId || null, member.uid, body.parent && body.parent !== 'root' ? body.parent : null, name, now, now).run();
  await writeAudit(env, team.id, member.uid, 'drive.folder_created', 'drive_item', id, { name });
  return json({ id }, 201);
}

export async function onRequestPatch({ request, env }) {
  let body; try { body = await request.json(); } catch (_) { body = {}; }
  const ctx = await requireTeamRole(request, env, ['owner', 'admin', 'editor'], { teamId: body.team || undefined });
  if (ctx instanceof Response) return ctx;
  const { team, member } = ctx;
  if (!body.id) return json({ error: 'Missing id' }, 400);

  const fields = [], binds = [];
  if (body.name != null) { fields.push('name = ?'); binds.push(String(body.name).slice(0, 255)); }
  if (body.starred != null) { fields.push('starred = ?'); binds.push(body.starred ? 1 : 0); }
  if (body.trashed != null) { fields.push('trashed = ?'); binds.push(body.trashed ? 1 : 0); }
  if (!fields.length) return json({ error: 'Nothing to update.' }, 400);
  fields.push('updated_at = ?'); binds.push(Date.now());
  binds.push(body.id, team.id);
  await env.DB.prepare(`UPDATE team_drive_items SET ${fields.join(', ')} WHERE id = ? AND team_id = ?`).bind(...binds).run();
  return json({ ok: true });
}

export async function onRequestDelete({ request, env }) {
  const url = new URL(request.url);
  const ctx = await requireTeamRole(request, env, ['owner', 'admin', 'editor'], { teamId: url.searchParams.get('team') || undefined });
  if (ctx instanceof Response) return ctx;
  const { team, member } = ctx;
  const id = url.searchParams.get('id');
  if (!id) return json({ error: 'Missing id' }, 400);

  const { results } = await env.DB.prepare('SELECT r2_key FROM team_drive_items WHERE id = ? AND team_id = ?').bind(id, team.id).all();
  const row = results && results[0];
  if (row && row.r2_key && env.DRIVE) { try { await env.DRIVE.delete(row.r2_key); } catch (_) {} }
  await env.DB.prepare('DELETE FROM team_drive_items WHERE id = ? AND team_id = ?').bind(id, team.id).run();
  await writeAudit(env, team.id, member.uid, 'drive.deleted', 'drive_item', id, null);
  return json({ ok: true });
}
