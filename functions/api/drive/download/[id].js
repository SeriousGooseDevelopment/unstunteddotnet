/* =====================================================================
   GET /api/drive/download/:id  (Authorization: Bearer <token>)
   Streams the file straight out of R2. The frontend fetches this with
   the auth header, then turns the response into a blob: URL — that's
   what makes both "Download" and inline preview work without ever
   exposing a public/unauthenticated URL to the file.
   ===================================================================== */

import { requireUser, unauthorized, json } from '../../../_lib/firebaseAuth.js';

export async function onRequestGet({ request, params, env }) {
  if (!env.DB) return json({ error: 'D1 binding (DB) not configured' }, 500);
  if (!env.DRIVE) return json({ error: 'R2 binding (DRIVE) not configured' }, 500);
  const user = await requireUser(request);
  if (!user) return unauthorized();

  const { results } = await env.DB.prepare(
    'SELECT * FROM drive_items WHERE id = ? AND owner_uid = ?'
  ).bind(params.id, user.uid).all();
  const row = results && results[0];
  if (!row || row.type !== 'file' || !row.r2_key) return json({ error: 'Not found' }, 404);

  const obj = await env.DRIVE.get(row.r2_key);
  if (!obj) return json({ error: 'File missing from storage' }, 404);

  const headers = new Headers();
  headers.set('Content-Type', row.mime || 'application/octet-stream');
  headers.set('Content-Length', String(obj.size));
  headers.set('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(row.name)}`);
  headers.set('Cache-Control', 'private, no-store');
  headers.set('ETag', obj.httpEtag);

  return new Response(obj.body, { headers });
}
