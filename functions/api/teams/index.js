/* =====================================================================
   GET  /api/teams   → teams the signed-in user belongs to (+ active + entitlements)
   POST /api/teams   → create a team (requires an active team subscription)
                       body: { name }.  Creator becomes owner.
   ===================================================================== */

import { requireUser, json, unauthorized } from '../../_lib/firebaseAuth.js';
import { getPlan, planHasTeam, entitlementsFor } from '../../_lib/plans.js';
import { getUserTeams, getActiveTeamForUser, tid, writeAudit } from '../../_lib/teamAuth.js';

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: 'D1 binding (DB) not configured' }, 500);
  const user = await requireUser(request);
  if (!user) return unauthorized();

  const teams = await getUserTeams(env, user.uid, user.email);
  const active = await getActiveTeamForUser(env, user.uid, user.email);
  const plan = await getPlan(env, user.uid);

  return json({
    teams: teams.map((t) => ({ id: t.id, name: t.name, plan: t.plan, role: t.role, isOwner: t.isOwner })),
    activeTeam: active ? { id: active.id, name: active.name, plan: active.plan } : null,
    teamRole: active ? active.role : null,
    entitlements: active ? active.entitlements : null,
    canCreateTeam: planHasTeam(plan),
    plan,
  });
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'D1 binding (DB) not configured' }, 500);
  const user = await requireUser(request);
  if (!user) return unauthorized();

  const plan = await getPlan(env, user.uid);
  if (!planHasTeam(plan)) {
    return json({ error: 'no_team', code: 'no_team',
      message: 'Creating a team workspace requires a Team plan. Upgrade on the Pricing page.' }, 402);
  }

  let body; try { body = await request.json(); } catch (_) { body = {}; }
  const name = String(body.name || '').trim().slice(0, 120) || ((user.name || 'My') + '’s Team');

  // Reuse an existing owned team if one already exists (idempotent-ish).
  const existing = await env.DB.prepare(
    "SELECT id FROM teams WHERE owner_uid = ? AND status = 'active' LIMIT 1"
  ).bind(user.uid).all();
  if (existing.results && existing.results[0]) {
    return json({ id: existing.results[0].id, existing: true });
  }

  const now = Date.now();
  const teamId = tid('team');
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  await env.DB.prepare(
    `INSERT INTO teams (id, name, slug, owner_uid, plan, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'active', ?, ?)`
  ).bind(teamId, name, slug, user.uid, plan, now, now).run();

  await env.DB.prepare(
    `INSERT INTO team_members (id, team_id, uid, email, name, role, status, invited_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'owner', 'active', ?, ?, ?)`
  ).bind(tid('mem'), teamId, user.uid, (user.email || '').toLowerCase(), user.name || null, user.uid, now, now).run();

  await writeAudit(env, teamId, user.uid, 'team.created', 'team', teamId, { name, plan });

  return json({ id: teamId, name, plan, role: 'owner', entitlements: entitlementsFor(plan) }, 201);
}
