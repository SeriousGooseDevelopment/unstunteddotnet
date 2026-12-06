/* =====================================================================
   GET /api/me  (Authorization: Bearer <firebase token>)
   The whole app's source of truth for the signed-in account:
   who they are, their plan, that plan's limits, and their real usage.
   ===================================================================== */

import { requireUser, json, unauthorized } from '../_lib/firebaseAuth.js';
import { PLAN_LIMITS, getPlan, getUsage, GB } from '../_lib/plans.js';
import { getUserTeams, getActiveTeamForUser } from '../_lib/teamAuth.js';

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: 'D1 binding (DB) not configured' }, 500);
  const user = await requireUser(request);
  if (!user) return unauthorized();

  // Keep the cross-account profile cache (name/picture) fresh so team
  // rosters and other member listings can show real accounts, not
  // invite-time snapshots. Never blocks the response.
  try {
    await env.DB.prepare(
      `INSERT INTO user_profiles (uid, email, name, picture, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(uid) DO UPDATE SET email = excluded.email, name = excluded.name,
         picture = excluded.picture, updated_at = excluded.updated_at`
    ).bind(user.uid, user.email || null, user.name || null, user.picture || null, Date.now()).run();
  } catch (_) {}

  const plan = await getPlan(env, user.uid);
  const limits = PLAN_LIMITS[plan] || PLAN_LIMITS.free;
  const usage = await getUsage(env, user.uid);

  // Team membership — additive; never gates individual features.
  const teams = await getUserTeams(env, user.uid, user.email);
  const active = await getActiveTeamForUser(env, user.uid, user.email);

  return json({
    user: { uid: user.uid, email: user.email, name: user.name, picture: user.picture },
    plan,
    limits: {
      label: limits.label,
      projects: limits.projects,
      storageBytes: limits.storageGB < 0 ? -1 : limits.storageGB * GB,
      aiEditSeconds: limits.aiEditMinutes < 0 ? -1 : limits.aiEditMinutes * 60,
      maxExportP: limits.maxExportP,
      watermark: limits.watermark,
    },
    usage,
    // Team surface — empty/false for solo users.
    teams: teams.map((t) => ({ id: t.id, name: t.name, plan: t.plan, role: t.role, isOwner: t.isOwner })),
    activeTeam: active ? { id: active.id, name: active.name, plan: active.plan } : null,
    teamRole: active ? active.role : null,
    teamEntitlements: active ? active.entitlements : null,
    hasTeamAccess: !!active,
  });
}
