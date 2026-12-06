/* =====================================================================
   /api/playlists   (Cloudflare Pages Function, D1-backed: env.DB = saas-d1)
   GET  -> list all playlists (newest first)
   POST -> create a playlist { name, coverImage?, color?, covers?, q? }
   ===================================================================== */

const json = (o, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

function rowToPlaylist(r) {
  let color = null, covers = null;
  try { color = r.color ? JSON.parse(r.color) : null; } catch (_) {}
  try { covers = r.covers ? JSON.parse(r.covers) : null; } catch (_) {}
  return { id: r.id, name: r.name, coverImage: r.cover_image || null, color, covers,
           q: r.q || '', count: r.count || 0, updatedAt: r.updated_at, createdAt: r.created_at };
}

// Starter/demo rows seeded once by schema.sql for a non-empty first-run
// experience — never real user content, so never returned to the app.
const SEED_IDS = ['pl_cinematic', 'pl_ui', 'pl_cozy', 'pl_horror'];

export async function onRequestGet({ env }) {
  if (!env.DB) return json({ error: 'D1 binding (DB) not configured' }, 500);
  try {
    const { results } = await env.DB.prepare(
      `SELECT * FROM playlists WHERE id NOT IN (${SEED_IDS.map(() => '?').join(',')}) ORDER BY updated_at DESC`
    ).bind(...SEED_IDS).all();
    return json({ playlists: (results || []).map(rowToPlaylist) });
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'D1 binding (DB) not configured' }, 500);
  let b;
  try { b = await request.json(); } catch (_) { return json({ error: 'Invalid JSON body' }, 400); }

  const name = (b.name || '').toString().trim().slice(0, 80);
  if (!name) return json({ error: 'Name is required' }, 400);

  const now = Date.now();
  const id = 'pl_' + Math.random().toString(36).slice(2, 10);
  const coverImage = typeof b.coverImage === 'string' ? b.coverImage : null;
  const color  = JSON.stringify(Array.isArray(b.color)  && b.color.length  ? b.color  : ['#1d9bf6', '#0f3b5c']);
  const covers = b.covers && Array.isArray(b.covers) && b.covers.length === 4 ? JSON.stringify(b.covers) : null;
  const q = (b.q || '').toString().slice(0, 120);
  const count = Number.isFinite(b.count) ? b.count : 0;

  try {
    await env.DB.prepare(
      'INSERT INTO playlists (id,name,cover_image,color,covers,q,count,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)'
    ).bind(id, name, coverImage, color, covers, q, count, now, now).run();
    const { results } = await env.DB.prepare('SELECT * FROM playlists WHERE id = ?').bind(id).all();
    return json({ playlist: rowToPlaylist(results[0]) }, 201);
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 500);
  }
}
