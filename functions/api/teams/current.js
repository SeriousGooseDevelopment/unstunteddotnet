/* =====================================================================
   GET /api/teams/current?team=<id?>
   Active team summary: team, members, project rollup, usage, entitlements.
   ===================================================================== */

import { json } from '../../_lib/firebaseAuth.js';
import { requireTeamAccess } from '../../_lib/teamAuth.js';
import { GB } from '../../_lib/plans.js';

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const ctx = await requireTeamAccess(request, env, { teamId: url.searchParams.get('team') || undefined });
  if (ctx instanceof Response) return ctx;
  const { team, member, entitlements, user } = ctx;

  const isManager = member.role === 'owner';

  // Members (managers see everyone; editors/reviewers see a lightweight roster).
  const mem = await env.DB.prepare(
    `SELECT id, uid, email, name, role, status, created_at, updated_at, accepted_at
       FROM team_members WHERE team_id = ? AND status != 'removed' ORDER BY
       CASE role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 WHEN 'editor' THEN 2
                 WHEN 'reviewer' THEN 3 WHEN 'client' THEN 4 ELSE 5 END, created_at ASC`
  ).bind(team.id).all();

  // Project rollup by status.
  const proj = await env.DB.prepare(
    `SELECT status, COUNT(*) n FROM team_projects WHERE team_id = ? GROUP BY status`
  ).bind(team.id).all();
  const projByStatus = {};
  let projectCount = 0;
  for (const r of proj.results || []) { projByStatus[r.status] = r.n; projectCount += r.n; }

  // 7-day activity trend per status — real daily counts of projects *created*
  // in the last 14 days, bucketed so the client can draw a sparkline and a
  // genuine week-over-week delta (no synthetic numbers).
  const TREND_STATUSES = ['active', 'in_review', 'approved'];
  const trend = { active: Array(7).fill(0), in_review: Array(7).fill(0), approved: Array(7).fill(0) };
  const deltaPct = { active: 0, in_review: 0, approved: 0 };
  try {
    const DAY = 86400000;
    const now = Date.now();
    const since = now - 14 * DAY;
    const tr = await env.DB.prepare(
      `SELECT status, created_at FROM team_projects
        WHERE team_id = ? AND status IN ('active','in_review','approved') AND created_at >= ?`
    ).bind(team.id, since).all();
    const prevCount = { active: 0, in_review: 0, approved: 0 };
    const curCount = { active: 0, in_review: 0, approved: 0 };
    for (const r of tr.results || []) {
      if (!trend[r.status]) continue;
      const daysAgo = Math.floor((now - r.created_at) / DAY);
      if (daysAgo < 0) continue;
      if (daysAgo < 7) { trend[r.status][6 - daysAgo]++; curCount[r.status]++; }
      else if (daysAgo < 14) { prevCount[r.status]++; }
    }
    for (const s of TREND_STATUSES) {
      deltaPct[s] = prevCount[s] > 0
        ? Math.round(((curCount[s] - prevCount[s]) / prevCount[s]) * 100)
        : (curCount[s] > 0 ? 100 : 0);
    }
  } catch (_) {}

  // Storage usage (team drive).
  let storageBytes = 0;
  try {
    const s = await env.DB.prepare(
      `SELECT COALESCE(SUM(size),0) b FROM team_drive_items WHERE team_id = ? AND type = 'file' AND trashed = 0`
    ).bind(team.id).all();
    storageBytes = (s.results && s.results[0] && s.results[0].b) || 0;
  } catch (_) {}

  const quotaBytes = entitlements.teamStorageGB < 0 ? -1 : entitlements.teamStorageGB * GB;

  // Storage breakdown by kind (for the Projects dashboard "Storage Used" card).
  let storageBreakdown = { video: 0, audio: 0, image: 0, other: 0 };
  try {
    const b = await env.DB.prepare(
      `SELECT mime, size FROM team_drive_items WHERE team_id = ? AND type = 'file' AND trashed = 0`
    ).bind(team.id).all();
    for (const r of b.results || []) {
      const kind = (r.mime || '').split('/')[0];
      if (kind === 'video' || kind === 'audio' || kind === 'image') storageBreakdown[kind] += r.size || 0;
      else storageBreakdown.other += r.size || 0;
    }
  } catch (_) {}

  // Recent export/license receipts — a team-wide value prop, visible to any active member.
  let recentExports = [];
  if (entitlements.licenseReceipts) {
    try {
      const lic = await env.DB.prepare(
        `SELECT id, project_id, asset_name, license_type, created_at FROM team_license_events
          WHERE team_id = ? ORDER BY created_at DESC LIMIT 8`
      ).bind(team.id).all();
      recentExports = (lic.results || []).map((r) => ({
        id: r.id, projectId: r.project_id, assetName: r.asset_name, licenseType: r.license_type, createdAt: r.created_at,
      }));
    } catch (_) {}
  }

  // Live profile cache (real name + photo) for any member who has signed in
  // at least once — see functions/api/me.js, which keeps this table fresh.
  const uids = (mem.results || []).map((m) => m.uid).filter(Boolean);
  const profiles = {};
  if (uids.length) {
    try {
      const ph = await env.DB.prepare(
        `SELECT uid, name, picture FROM user_profiles WHERE uid IN (${uids.map(() => '?').join(',')})`
      ).bind(...uids).all();
      for (const r of ph.results || []) profiles[r.uid] = r;
    } catch (_) {}
  }

  const members = (mem.results || []).map((m) => {
    const p = m.uid && profiles[m.uid];
    return {
      id: m.id,
      uid: m.uid || null,
      email: isManager ? m.email : maskEmail(m.email),
      name: (p && p.name) || m.name || (m.email || '').split('@')[0],
      picture: (p && p.picture) || null,
      role: m.role,
      status: m.status,
      isYou: m.uid === user.uid,
      createdAt: m.created_at,
      acceptedAt: m.accepted_at || null,
    };
  });

  return json({
    team: { id: team.id, name: team.name, plan: team.plan, status: team.status, ownerUid: team.owner_uid },
    role: member.role,
    isManager,
    entitlements,
    members,
    seatLimit: entitlements.seatLimit,
    seatsUsed: members.filter((m) => m.status === 'active').length,
    projects: { count: projectCount, byStatus: projByStatus, trend, deltaPct },
    storage: { used: storageBytes, quota: quotaBytes, breakdown: storageBreakdown },
    recentExports,
  });
}

function maskEmail(e) {
  e = String(e || '');
  const at = e.indexOf('@');
  if (at < 1) return e;
  return e[0] + '•••' + e.slice(at);
}
