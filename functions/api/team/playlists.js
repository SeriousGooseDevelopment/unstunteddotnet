/* =====================================================================
   /api/team/playlists  — shared sound bins.
   GET  ?team=&id=?              → list bins, or one bin's items
   POST { name, projectId? }     → create bin              (editor+)
   POST { playlistId, sound:{url,name,category} } → add sound to bin (editor+)
   ===================================================================== */

import { json } from '../../_lib/firebaseAuth.js';
import { requireTeamAccess, requireTeamRole, tid, writeAudit } from '../../_lib/teamAuth.js';

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const ctx = await requireTeamAccess(request, env, { teamId: url.searchParams.get('team') || undefined });
  if (ctx instanceof Response) return ctx;
  const { team } = ctx;
  const id = url.searchParams.get('id');
  if (id) {
    const { results } = await env.DB.prepare(
      'SELECT * FROM team_playlist_items WHERE playlist_id = ? ORDER BY added_at DESC LIMIT 500'
    ).bind(id).all();
    // confirm the bin belongs to this team
    const own = await env.DB.prepare('SELECT id, name FROM team_playlists WHERE id = ? AND team_id = ?').bind(id, team.id).all();
    if (!own.results || !own.results[0]) return json({ error: 'Not found' }, 404);
    return json({
      playlist: own.results[0],
      items: (results || []).map((r) => ({ id: r.id, url: r.sound_url, name: r.sound_name, category: r.category, addedBy: r.added_by, addedAt: r.added_at })),
    });
  }
  const { results } = await env.DB.prepare(
    `SELECT p.*, (SELECT COUNT(*) FROM team_playlist_items i WHERE i.playlist_id = p.id) n
       FROM team_playlists p WHERE p.team_id = ? ORDER BY p.updated_at DESC LIMIT 200`
  ).bind(team.id).all();
  return json({ playlists: (results || []).map((r) => ({
    id: r.id, name: r.name, description: r.description || null, projectId: r.project_id || null,
    count: r.n || 0, createdBy: r.created_by, updatedAt: r.updated_at,
  })) });
}

export async function onRequestPost({ request, env }) {
  let body; try { body = await request.json(); } catch (_) { body = {}; }
  const ctx = await requireTeamRole(request, env, ['owner', 'admin', 'editor'], { teamId: body.team || undefined });
  if (ctx instanceof Response) return ctx;
  const { team, member } = ctx;
  const now = Date.now();

  // Add a sound to an existing bin.
  if (body.playlistId && body.sound && body.sound.url) {
    const own = await env.DB.prepare('SELECT id FROM team_playlists WHERE id = ? AND team_id = ?').bind(body.playlistId, team.id).all();
    if (!own.results || !own.results[0]) return json({ error: 'Bin not found' }, 404);
    await env.DB.prepare(
      `INSERT INTO team_playlist_items (playlist_id, sound_url, sound_name, category, added_by, added_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(body.playlistId, String(body.sound.url).slice(0, 500), String(body.sound.name || '').slice(0, 200) || null,
      String(body.sound.category || '').slice(0, 80) || null, member.uid, now).run();
    await env.DB.prepare('UPDATE team_playlists SET updated_at = ? WHERE id = ?').bind(now, body.playlistId).run();
    await writeAudit(env, team.id, member.uid, 'playlist.sound_added', 'playlist', body.playlistId, { name: body.sound.name });
    return json({ ok: true }, 201);
  }

  // Create a new bin.
  const name = String(body.name || '').trim().slice(0, 120);
  if (!name) return json({ error: 'Bin name is required.' }, 400);
  const id = tid('tpl');
  await env.DB.prepare(
    `INSERT INTO team_playlists (id, team_id, project_id, name, description, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(id, team.id, body.projectId || null, name, body.description ? String(body.description).slice(0, 400) : null, member.uid, now, now).run();
  await writeAudit(env, team.id, member.uid, 'playlist.created', 'playlist', id, { name });
  return json({ id, name }, 201);
}
