/* =====================================================================
   /api/playlists/:id   (D1-backed: env.DB = saas-d1)
   DELETE -> remove a playlist
   PATCH  -> update { name?, q?, coverImage?, touch? }
   ===================================================================== */

const json = (o, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export async function onRequestDelete({ params, env }) {
  if (!env.DB) return json({ error: 'D1 binding (DB) not configured' }, 500);
  try {
    await env.DB.prepare('DELETE FROM playlist_items WHERE playlist_id = ?').bind(params.id).run();
    const res = await env.DB.prepare('DELETE FROM playlists WHERE id = ?').bind(params.id).run();
    return json({ ok: true, deleted: res.meta ? res.meta.changes : undefined });
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 500);
  }
}

export async function onRequestPatch({ request, params, env }) {
  if (!env.DB) return json({ error: 'D1 binding (DB) not configured' }, 500);
  let b; try { b = await request.json(); } catch (_) { b = {}; }

  const sets = [], vals = [];
  if (typeof b.name === 'string' && b.name.trim()) { sets.push('name = ?'); vals.push(b.name.trim().slice(0, 80)); }
  if (typeof b.q === 'string') { sets.push('q = ?'); vals.push(b.q.slice(0, 120)); }
  if (typeof b.coverImage === 'string') { sets.push('cover_image = ?'); vals.push(b.coverImage); }
  if (Number.isFinite(b.count)) { sets.push('count = ?'); vals.push(b.count); }
  sets.push('updated_at = ?'); vals.push(Date.now());            // PATCH always bumps recency
  vals.push(params.id);

  try {
    await env.DB.prepare(`UPDATE playlists SET ${sets.join(', ')} WHERE id = ?`).bind(...vals).run();
    const { results } = await env.DB.prepare('SELECT * FROM playlists WHERE id = ?').bind(params.id).all();
    if (!results || !results.length) return json({ error: 'Not found' }, 404);
    const r = results[0];
    let color = null, covers = null;
    try { color = r.color ? JSON.parse(r.color) : null; } catch (_) {}
    try { covers = r.covers ? JSON.parse(r.covers) : null; } catch (_) {}
    return json({ playlist: { id: r.id, name: r.name, coverImage: r.cover_image || null, color, covers, q: r.q || '', count: r.count || 0, updatedAt: r.updated_at, createdAt: r.created_at } });
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 500);
  }
}
