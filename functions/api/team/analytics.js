/* =====================================================================
   GET /api/team/analytics?team=  — manager dashboard rollups.
   Requires the teamAnalytics entitlement (Team Pro+). Editors get the
   basic project/storage counts; admin/owner also get audit + license feed.
   ===================================================================== */

import { json } from '../../_lib/firebaseAuth.js';
import { requireTeamAccess, roleAtLeast } from '../../_lib/teamAuth.js';
import { GB, period } from '../../_lib/plans.js';

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const ctx = await requireTeamAccess(request, env, { teamId: url.searchParams.get('team') || undefined });
  if (ctx instanceof Response) return ctx;
  const { team, member, entitlements } = ctx;
  if (!entitlements.teamAnalytics) return json({ error: 'no_entitlement', code: 'no_entitlement', message: 'Team analytics is a Team Pro feature.' }, 402);

  const isManager = roleAtLeast(member.role, 'admin');
  const now = Date.now();
  const monthStart = Date.parse(period() + '-01T00:00:00Z');

  // Projects by status.
  const proj = await env.DB.prepare('SELECT status, COUNT(*) n FROM team_projects WHERE team_id = ? GROUP BY status').bind(team.id).all();
  const byStatus = {}; let total = 0;
  for (const r of proj.results || []) { byStatus[r.status] = r.n; total += r.n; }

  // Approved this month.
  const appr = await env.DB.prepare(
    "SELECT COUNT(*) n FROM team_projects WHERE team_id = ? AND status = 'approved' AND updated_at >= ?"
  ).bind(team.id, monthStart).all();

  // Storage.
  const st = await env.DB.prepare("SELECT COALESCE(SUM(size),0) b, COUNT(*) n FROM team_drive_items WHERE team_id = ? AND type='file' AND trashed=0").bind(team.id).all();
  const used = (st.results && st.results[0] && st.results[0].b) || 0;

  // Members + per-member workload (project lead counts).
  const mem = await env.DB.prepare("SELECT COUNT(*) n FROM team_members WHERE team_id = ? AND status='active'").bind(team.id).all();
  const workload = await env.DB.prepare(
    `SELECT lead_uid uid, COUNT(*) n FROM team_projects WHERE team_id = ? AND status != 'archived' GROUP BY lead_uid`
  ).bind(team.id).all();

  // Reviews open / turnaround (avg time from thread open to approval this month).
  const revOpen = await env.DB.prepare("SELECT COUNT(*) n FROM review_threads WHERE team_id = ? AND status = 'open'").bind(team.id).all();
  const turn = await env.DB.prepare(
    "SELECT AVG(updated_at - created_at) ms FROM review_threads WHERE team_id = ? AND status = 'approved' AND updated_at >= ?"
  ).bind(team.id, monthStart).all();

  const out = {
    projects: { total, byStatus, approvedThisMonth: (appr.results && appr.results[0] && appr.results[0].n) || 0 },
    storage: { used, quota: entitlements.teamStorageGB < 0 ? -1 : entitlements.teamStorageGB * GB },
    members: (mem.results && mem.results[0] && mem.results[0].n) || 0,
    reviews: {
      open: (revOpen.results && revOpen.results[0] && revOpen.results[0].n) || 0,
      avgTurnaroundHours: turn.results && turn.results[0] && turn.results[0].ms ? Math.round(turn.results[0].ms / 3600000 * 10) / 10 : null,
    },
    workload: (workload.results || []).map((r) => ({ uid: r.uid, projects: r.n })),
  };

  if (isManager) {
    const lic = await env.DB.prepare('SELECT COUNT(*) n FROM team_license_events WHERE team_id = ? AND created_at >= ?').bind(team.id, monthStart).all();
    out.exportsThisMonth = (lic.results && lic.results[0] && lic.results[0].n) || 0;
    const audit = await env.DB.prepare(
      'SELECT actor_uid, action, entity_type, entity_id, metadata, created_at FROM team_audit_log WHERE team_id = ? ORDER BY created_at DESC LIMIT 20'
    ).bind(team.id).all();
    out.recentActivity = (audit.results || []).map((a) => ({
      actorUid: a.actor_uid, action: a.action, entityType: a.entity_type, entityId: a.entity_id,
      metadata: safeParse(a.metadata), createdAt: a.created_at,
    }));
  }

  return json(out);
}

function safeParse(s) { try { return s ? JSON.parse(s) : null; } catch (_) { return null; } }
