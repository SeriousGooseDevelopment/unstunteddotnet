/* =====================================================================
   teamAuth.js — the ONLY gate for team-owned data.

   Every /api/team/* and /api/teams/* handler must go through
   requireTeamAccess() (or requireTeamRole()) before touching a row.
   These verify, in order:
     1. Firebase identity  (requireUser)
     2. the team exists and is active
     3. the caller is an *active* member of that team
     4. the team's plan still grants a workspace (teamEnabled)
     5. (requireTeamRole) the member's role is allowed for the action

   team_id / role / uid are NEVER trusted from the browser — membership
   is always re-derived from the verified uid (or the verified email, to
   claim an emailed invite on first sign-in).
   ===================================================================== */

import { requireUser, json } from './firebaseAuth.js';
import { entitlementsFor } from './plans.js';

export const ROLE_RANK = { owner: 5, admin: 4, editor: 3, reviewer: 2, client: 1, viewer: 1 };
export const TEAM_ROLES = ['owner', 'admin', 'editor', 'reviewer', 'client', 'viewer'];

export function tid(prefix) {
  const r = crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 20)
    : (Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
  return (prefix || 'tm') + '_' + r;
}

export const jsonTeamForbidden = (msg) =>
  json({ error: 'forbidden', code: 'team_forbidden', message: msg || 'You don’t have access to this team resource.' }, 403);

export const jsonNoTeam = (msg) =>
  json({ error: 'no_team', code: 'no_team', message: msg || 'This is a Teams feature. Upgrade to a team plan to use it.' }, 403);

/** All active teams the user belongs to (member row joined to team). */
export async function getUserTeams(env, uid, email) {
  const out = [];
  try {
    const { results } = await env.DB.prepare(
      `SELECT t.id, t.name, t.plan, t.status AS team_status, t.owner_uid,
              m.role, m.status AS member_status
         FROM team_members m JOIN teams t ON t.id = m.team_id
        WHERE m.uid = ? AND m.status = 'active' AND t.status = 'active'
        ORDER BY t.updated_at DESC`
    ).bind(uid).all();
    for (const r of results || []) {
      out.push({
        id: r.id, name: r.name, plan: r.plan, role: r.role,
        isOwner: r.owner_uid === uid, memberStatus: r.member_status,
        entitlements: entitlementsFor(r.plan),
      });
    }
  } catch (_) {}
  return out;
}

/** Resolve the caller's active membership row for one team. */
async function resolveMembership(env, user, teamId) {
  const { results } = await env.DB.prepare(
    `SELECT * FROM team_members
       WHERE team_id = ? AND uid = ? AND status = 'active'
       LIMIT 1`
  ).bind(teamId, user.uid).all();
  const m = results && results[0];
  return m || null;
}

/** Pick the caller's active team: the requested one (if a member) else most recent. */
export async function getActiveTeamForUser(env, uid, email, requestedTeamId) {
  const teams = await getUserTeams(env, uid, email);
  if (!teams.length) return null;
  if (requestedTeamId) {
    const hit = teams.find((t) => t.id === requestedTeamId);
    if (hit) return hit;
  }
  return teams[0];
}

/**
 * Full access check. Returns { user, team, member, entitlements } on success,
 * or a Response (401/403) the caller should return as-is.
 * options.teamId — target a specific team (else the caller's active team).
 */
export async function requireTeamAccess(request, env, options) {
  options = options || {};
  if (!env.DB) return json({ error: 'D1 binding (DB) not configured' }, 500);
  const user = await requireUser(request);
  if (!user) return json({ error: 'Sign in required' }, 401);

  // Which team? explicit option/param, else the caller's active team.
  let teamId = options.teamId;
  if (!teamId) {
    const active = await getActiveTeamForUser(env, user.uid, user.email);
    if (!active) return jsonNoTeam();
    teamId = active.id;
  }

  const trow = await env.DB.prepare('SELECT * FROM teams WHERE id = ?').bind(teamId).all();
  const team = trow.results && trow.results[0];
  if (!team) return jsonTeamForbidden('Team not found.');
  if (team.status !== 'active') return jsonTeamForbidden('This team is not active.');

  const member = await resolveMembership(env, user, teamId);
  if (!member || member.status !== 'active') return jsonTeamForbidden();

  const entitlements = entitlementsFor(team.plan);
  if (!entitlements.teamEnabled) return jsonNoTeam('This team’s plan no longer includes a workspace.');

  return { user, team, member, entitlements };
}

/**
 * Access check + role gate. `roles` is an allowed-role list (e.g. ['owner','admin']).
 * Returns { user, team, member, entitlements } or a Response.
 */
export async function requireTeamRole(request, env, roles, options) {
  const ctx = await requireTeamAccess(request, env, options);
  if (ctx instanceof Response) return ctx;
  const allowed = Array.isArray(roles) ? roles : [roles];
  if (!allowed.includes(ctx.member.role)) return jsonTeamForbidden('Your role can’t perform this action.');
  return ctx;
}

/** True if `role` meets/exceeds `min` in the role hierarchy. */
export function roleAtLeast(role, min) {
  return (ROLE_RANK[role] || 0) >= (ROLE_RANK[min] || 99);
}

/** Append an audit-log row. Never throws (audit must not break the action). */
export async function writeAudit(env, teamId, actorUid, action, entityType, entityId, metadata) {
  try {
    await env.DB.prepare(
      `INSERT INTO team_audit_log (id, team_id, actor_uid, action, entity_type, entity_id, metadata, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(tid('aud'), teamId, actorUid || null, action, entityType || null, entityId || null,
      metadata ? JSON.stringify(metadata).slice(0, 4000) : null, Date.now()).run();
  } catch (_) {}
}

/** Record a license/export receipt. Never throws. */
export async function writeLicense(env, teamId, actorUid, projectId, assetUrl, assetName, licenseType) {
  try {
    await env.DB.prepare(
      `INSERT INTO team_license_events (id, team_id, project_id, actor_uid, asset_url, asset_name, license_type, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(tid('lic'), teamId, projectId || null, actorUid, assetUrl, assetName || null, licenseType || 'standard', Date.now()).run();
  } catch (_) {}
}
