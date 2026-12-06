/* =====================================================================
   /api/aiedit/projects — private per-account AI Edit projects (D1).

   GET  /api/aiedit/projects            → list the signed-in user's projects
   GET  /api/aiedit/projects?id=<id>    → one project (owner-only), incl. state
   POST /api/aiedit/projects            → create/update (upsert by id)
        body: { id?, title?, videoItemId?, thumb?, state?, duration? }
   DELETE /api/aiedit/projects?id=<id>  → delete a project (keeps the R2 video)

   Every row is scoped to owner_uid from the verified Firebase token, so a
   project's data is only ever readable by the account that made it.
   ===================================================================== */

import { requireUser, json, unauthorized } from '../../_lib/firebaseAuth.js';
import { PLAN_LIMITS, getPlan, getUsage, addAiEditSeconds, unlimited } from '../../_lib/plans.js';

function genId() {
  return 'edit_' + (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 20) : (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)));
}

function rowToProject(r, includeState) {
  const p = {
    id: r.id,
    title: r.title,
    videoItemId: r.video_item_id || null,
    thumb: r.thumb || null,
    duration: r.duration || 0,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
  if (includeState) { try { p.state = r.state ? JSON.parse(r.state) : null; } catch (_) { p.state = null; } }
  return p;
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: 'D1 binding (DB) not configured' }, 500);
  const user = await requireUser(request);
  if (!user) return unauthorized();

  const url = new URL(request.url);
  const id = url.searchParams.get('id');

  if (id) {
    const { results } = await env.DB.prepare(
      'SELECT * FROM aiedit_projects WHERE id = ? AND owner_uid = ?'
    ).bind(id, user.uid).all();
    const row = results && results[0];
    if (!row) return json({ error: 'Not found' }, 404);
    return json({ project: rowToProject(row, true) });
  }

  const { results } = await env.DB.prepare(
    'SELECT id, owner_uid, title, video_item_id, thumb, duration, created_at, updated_at FROM aiedit_projects WHERE owner_uid = ? ORDER BY updated_at DESC LIMIT 200'
  ).bind(user.uid).all();
  return json({ projects: (results || []).map((r) => rowToProject(r, false)) });
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'D1 binding (DB) not configured' }, 500);
  const user = await requireUser(request);
  if (!user) return unauthorized();

  let body;
  try { body = await request.json(); } catch (_) { return json({ error: 'Expected JSON body' }, 400); }

  const now = Date.now();
  const title = String(body.title || 'Untitled edit').slice(0, 200);
  const videoItemId = body.videoItemId ? String(body.videoItemId).slice(0, 120) : null;
  const thumb = body.thumb && String(body.thumb).length < 200000 ? String(body.thumb) : null;
  const duration = Number(body.duration) || 0;
  let state = null;
  if (body.state != null) { try { state = JSON.stringify(body.state).slice(0, 4000000); } catch (_) { state = null; } }

  const plan = await getPlan(env, user.uid);
  const lim = PLAN_LIMITS[plan] || PLAN_LIMITS.free;

  if (body.id) {
    // update — only if the row belongs to this user
    const { results } = await env.DB.prepare('SELECT id, counted FROM aiedit_projects WHERE id = ? AND owner_uid = ?').bind(body.id, user.uid).all();
    const row = results && results[0];
    if (!row) return json({ error: 'Not found' }, 404);

    // Count AI-Edit minutes once per project, the first time a real duration
    // is known — and enforce the monthly AI-Edit-time limit before committing.
    let markCounted = false;
    let warning = null;
    if (duration > 0 && !row.counted && !unlimited(lim.aiEditMinutes)) {
      const usage = await getUsage(env, user.uid);
      if (usage.aiEditSeconds + duration > lim.aiEditMinutes * 60) {
        // Autosave must never fail after the user has already opened an edit.
        // Record usage and return a non-fatal warning; new compute is gated by
        // the client before opening the editor.
        warning = { code: 'ai_minutes', plan,
          message: `That clip puts you over your ${lim.aiEditMinutes} min/month of AI Edit on the ${lim.label} plan. Upgrade for more AI Edit time.` };
      }
      markCounted = true;
    } else if (duration > 0 && !row.counted) {
      markCounted = true; // unlimited plan: still mark, and record usage for analytics
    }

    await env.DB.prepare(
      `UPDATE aiedit_projects SET
         title = ?,
         video_item_id = COALESCE(?, video_item_id),
         thumb = COALESCE(?, thumb),
         state = COALESCE(?, state),
         duration = CASE WHEN ? > 0 THEN ? ELSE duration END,
         counted = CASE WHEN ? = 1 THEN 1 ELSE counted END,
         updated_at = ?
       WHERE id = ? AND owner_uid = ?`
    ).bind(title, videoItemId, thumb, state, duration, duration, markCounted ? 1 : 0, now, body.id, user.uid).run();
    if (markCounted) { try { await addAiEditSeconds(env, user.uid, duration); } catch (_) {} }
    return json({ id: body.id, updatedAt: now, warning });
  }

  // create — enforce the project-count limit
  if (!unlimited(lim.projects)) {
    const c = await env.DB.prepare('SELECT COUNT(*) n FROM aiedit_projects WHERE owner_uid = ?').bind(user.uid).all();
    const n = (c.results && c.results[0] && c.results[0].n) || 0;
    if (n >= lim.projects) {
      return json({ error: 'limit', code: 'projects', plan,
        message: `You've reached the ${lim.label} plan limit of ${lim.projects} projects. Upgrade to create more, or delete an old one.` }, 402);
    }
  }

  const id = genId();
  await env.DB.prepare(
    `INSERT INTO aiedit_projects (id, owner_uid, title, video_item_id, thumb, state, duration, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(id, user.uid, title, videoItemId, thumb, state, duration, now, now).run();
  return json({ id, createdAt: now }, 201);
}

export async function onRequestDelete({ request, env }) {
  if (!env.DB) return json({ error: 'D1 binding (DB) not configured' }, 500);
  const user = await requireUser(request);
  if (!user) return unauthorized();
  const url = new URL(request.url);
  const id = url.searchParams.get('id');
  if (!id) return json({ error: 'Missing id' }, 400);
  await env.DB.prepare('DELETE FROM aiedit_projects WHERE id = ? AND owner_uid = ?').bind(id, user.uid).run();
  return json({ ok: true });
}
