/* =====================================================================
   /api/team/review  — review/approval workflow (threads + timecoded comments).
   GET   ?team=&project=&thread=?   → threads for a project, or one thread's comments
   POST  { projectId, title, versionLabel? }                 → new thread   (any active member)
   POST  { threadId, projectId, body, timecode? }            → new comment  (any active member)
   PATCH { threadId, status }  status: approved|changes_requested|resolved|open
           → reviewers/clients & editors+ may set approval status; also moves
             the parent project's status to match approvals.
   ===================================================================== */

import { json } from '../../_lib/firebaseAuth.js';
import { requireTeamAccess, tid, writeAudit, roleAtLeast } from '../../_lib/teamAuth.js';

const THREAD_STATUS = ['open', 'approved', 'changes_requested', 'resolved'];

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const ctx = await requireTeamAccess(request, env, { teamId: url.searchParams.get('team') || undefined });
  if (ctx instanceof Response) return ctx;
  const { team, entitlements } = ctx;
  if (!entitlements.reviewWorkflow) return json({ error: 'no_entitlement', message: 'Review workflow is a Team feature.' }, 402);

  const thread = url.searchParams.get('thread');
  if (thread) {
    const own = await env.DB.prepare('SELECT * FROM review_threads WHERE id = ? AND team_id = ?').bind(thread, team.id).all();
    if (!own.results || !own.results[0]) return json({ error: 'Not found' }, 404);
    const { results } = await env.DB.prepare(
      'SELECT * FROM review_comments WHERE thread_id = ? ORDER BY created_at ASC LIMIT 1000'
    ).bind(thread).all();
    return json({
      thread: shapeThread(own.results[0]),
      comments: (results || []).map((c) => ({
        id: c.id, authorUid: c.author_uid, authorName: c.author_name, timecode: c.timecode,
        body: c.body, status: c.status, createdAt: c.created_at,
      })),
    });
  }

  const project = url.searchParams.get('project');
  let sql = 'SELECT * FROM review_threads WHERE team_id = ?';
  const binds = [team.id];
  if (project) { sql += ' AND project_id = ?'; binds.push(project); }
  sql += ' ORDER BY updated_at DESC LIMIT 300';
  const { results } = await env.DB.prepare(sql).bind(...binds).all();
  return json({ threads: (results || []).map(shapeThread) });
}

export async function onRequestPost({ request, env }) {
  let body; try { body = await request.json(); } catch (_) { body = {}; }
  const ctx = await requireTeamAccess(request, env, { teamId: body.team || undefined });
  if (ctx instanceof Response) return ctx;
  const { team, member, entitlements } = ctx;
  if (!entitlements.reviewWorkflow) return json({ error: 'no_entitlement', message: 'Review workflow is a Team feature.' }, 402);
  const now = Date.now();

  // Add a comment.
  if (body.threadId) {
    const own = await env.DB.prepare('SELECT id, project_id FROM review_threads WHERE id = ? AND team_id = ?').bind(body.threadId, team.id).all();
    const t = own.results && own.results[0];
    if (!t) return json({ error: 'Thread not found' }, 404);
    const text = String(body.body || '').trim().slice(0, 4000);
    if (!text) return json({ error: 'Comment body is required.' }, 400);
    const id = tid('cmt');
    await env.DB.prepare(
      `INSERT INTO review_comments (id, thread_id, team_id, project_id, author_uid, author_name, timecode, body, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`
    ).bind(id, body.threadId, team.id, t.project_id, member.uid, member.name || (member.email || '').split('@')[0],
      body.timecode != null ? Number(body.timecode) : null, text, now, now).run();
    await env.DB.prepare('UPDATE review_threads SET updated_at = ? WHERE id = ?').bind(now, body.threadId).run();
    await writeAudit(env, team.id, member.uid, 'review.commented', 'thread', body.threadId, null);
    return json({ id }, 201);
  }

  // New thread — editor+ create versions for review.
  if (!roleAtLeast(member.role, 'editor')) return json({ error: 'Only editors can open a review.' }, 403);
  const title = String(body.title || '').trim().slice(0, 160);
  const projectId = String(body.projectId || '');
  if (!title || !projectId) return json({ error: 'title and projectId are required.' }, 400);
  const proj = await env.DB.prepare('SELECT id FROM team_projects WHERE id = ? AND team_id = ?').bind(projectId, team.id).all();
  if (!proj.results || !proj.results[0]) return json({ error: 'Project not found' }, 404);
  const id = tid('thr');
  await env.DB.prepare(
    `INSERT INTO review_threads (id, team_id, project_id, title, version_label, status, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'open', ?, ?, ?)`
  ).bind(id, team.id, projectId, title, body.versionLabel ? String(body.versionLabel).slice(0, 60) : null, member.uid, now, now).run();
  // Move project into review.
  await env.DB.prepare("UPDATE team_projects SET status = 'in_review', updated_at = ? WHERE id = ? AND team_id = ?").bind(now, projectId, team.id).run();
  await writeAudit(env, team.id, member.uid, 'review.opened', 'thread', id, { title });
  return json({ id, title }, 201);
}

export async function onRequestPatch({ request, env }) {
  let body; try { body = await request.json(); } catch (_) { body = {}; }
  const ctx = await requireTeamAccess(request, env, { teamId: body.team || undefined });
  if (ctx instanceof Response) return ctx;
  const { team, member, entitlements } = ctx;
  if (!entitlements.reviewWorkflow) return json({ error: 'no_entitlement' }, 402);

  const status = String(body.status || '');
  if (!body.threadId || !THREAD_STATUS.includes(status)) return json({ error: 'threadId and a valid status are required.' }, 400);
  const own = await env.DB.prepare('SELECT id, project_id FROM review_threads WHERE id = ? AND team_id = ?').bind(body.threadId, team.id).all();
  const t = own.results && own.results[0];
  if (!t) return json({ error: 'Thread not found' }, 404);

  const now = Date.now();
  await env.DB.prepare('UPDATE review_threads SET status = ?, updated_at = ? WHERE id = ? AND team_id = ?').bind(status, now, body.threadId, team.id).run();
  // Reflect approval on the project.
  if (status === 'approved') await env.DB.prepare("UPDATE team_projects SET status = 'approved', updated_at = ? WHERE id = ?").bind(now, t.project_id).run();
  else if (status === 'changes_requested') await env.DB.prepare("UPDATE team_projects SET status = 'changes_requested', updated_at = ? WHERE id = ?").bind(now, t.project_id).run();
  await writeAudit(env, team.id, member.uid, 'review.' + status, 'thread', body.threadId, null);
  return json({ ok: true });
}

function shapeThread(r) {
  return {
    id: r.id, projectId: r.project_id, title: r.title, versionLabel: r.version_label || null,
    status: r.status, createdBy: r.created_by, createdAt: r.created_at, updatedAt: r.updated_at,
  };
}
