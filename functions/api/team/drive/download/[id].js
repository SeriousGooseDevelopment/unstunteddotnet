/* =====================================================================
   GET /api/team/drive/download/:id?team=
   Streams a team-owned file from R2. Any active member may download
   (reviewers/clients included) — records a license/export receipt.
   ===================================================================== */

import { json } from '../../../../_lib/firebaseAuth.js';
import { requireTeamAccess, writeLicense, writeAudit } from '../../../../_lib/teamAuth.js';

export async function onRequestGet({ request, env, params }) {
  if (!env.DRIVE) return json({ error: 'R2 binding (DRIVE) not configured' }, 500);
  const url = new URL(request.url);
  const ctx = await requireTeamAccess(request, env, { teamId: url.searchParams.get('team') || undefined });
  if (ctx instanceof Response) return ctx;
  const { team, member } = ctx;

  const { results } = await env.DB.prepare(
    'SELECT * FROM team_drive_items WHERE id = ? AND team_id = ?'
  ).bind(params.id, team.id).all();
  const row = results && results[0];
  if (!row || row.type !== 'file' || !row.r2_key) return json({ error: 'Not found' }, 404);

  const obj = await env.DRIVE.get(row.r2_key);
  if (!obj) return json({ error: 'File data missing' }, 404);

  const preview = url.searchParams.get('preview') === '1';
  if (!preview) {
    await writeLicense(env, team.id, member.uid, row.project_id, url.pathname, row.name, 'download');
    await writeAudit(env, team.id, member.uid, 'drive.downloaded', 'drive_item', row.id, { name: row.name });
  }

  const headers = new Headers();
  headers.set('Content-Type', row.mime || 'application/octet-stream');
  headers.set('Content-Disposition', (preview ? 'inline' : 'attachment') + '; filename="' + row.name.replace(/["\\]/g, '_') + '"');
  headers.set('Cache-Control', preview ? 'private, max-age=120' : 'private, no-store');
  return new Response(obj.body, { headers });
}
