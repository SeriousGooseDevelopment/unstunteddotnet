/* =====================================================================
   GET /api/team/audit?team=&limit=  — admin/owner only. Recent audit +
   license events for compliance / manager visibility.
   ===================================================================== */

import { json } from '../../_lib/firebaseAuth.js';
import { requireTeamRole } from '../../_lib/teamAuth.js';

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const ctx = await requireTeamRole(request, env, ['owner', 'admin'], { teamId: url.searchParams.get('team') || undefined });
  if (ctx instanceof Response) return ctx;
  const { team, entitlements } = ctx;
  if (!entitlements.auditLog) return json({ error: 'no_entitlement', code: 'no_entitlement', message: 'The audit log is a Team Pro feature.' }, 402);

  const limit = Math.min(200, Math.max(1, parseInt(url.searchParams.get('limit'), 10) || 100));

  const audit = await env.DB.prepare(
    'SELECT id, actor_uid, action, entity_type, entity_id, metadata, created_at FROM team_audit_log WHERE team_id = ? ORDER BY created_at DESC LIMIT ?'
  ).bind(team.id, limit).all();

  const lic = await env.DB.prepare(
    'SELECT id, project_id, actor_uid, asset_name, license_type, created_at FROM team_license_events WHERE team_id = ? ORDER BY created_at DESC LIMIT ?'
  ).bind(team.id, limit).all();

  return json({
    events: (audit.results || []).map((a) => ({
      id: a.id, actorUid: a.actor_uid, action: a.action, entityType: a.entity_type,
      entityId: a.entity_id, metadata: safeParse(a.metadata), createdAt: a.created_at,
    })),
    licenses: (lic.results || []).map((l) => ({
      id: l.id, projectId: l.project_id, actorUid: l.actor_uid, assetName: l.asset_name,
      licenseType: l.license_type, createdAt: l.created_at,
    })),
  });
}

function safeParse(s) { try { return s ? JSON.parse(s) : null; } catch (_) { return null; } }
