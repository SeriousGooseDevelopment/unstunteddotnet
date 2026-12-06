/* =====================================================================
   POST /api/chat   — Cloudflare Pages Function (UnstuntedSFX Ask AI)

   Smart, grounded sound design via retrieve-then-select RAG:
     1. PLAN   — route the message (chat vs design) and, for a scene,
                 produce concrete catalog search queries.
     2. RETRIEVE — search the live catalog for real candidate sounds.
     3. DESIGN  — the model writes the recipe choosing the BEST real
                 candidates (by their names / categories / tags) and
                 explains why — so it actually knows what it's suggesting.

   The Groq key lives here on the server, never in the browser.
   Set it as a secret:  wrangler pages secret put GROQ_API_KEY
   ===================================================================== */

const VISION_MODEL = 'meta-llama/llama-4-scout-17b-16e-instruct';
const TEXT_MODEL   = 'llama-3.3-70b-versatile';
const SEARCH_API   = 'https://unstuntedsfx.net/api/search/text';

const PLANNER = `You route UnstuntedSFX's AI sound designer.
Read the user's latest message (and any attached video frame) plus the short history.

If they have NOT actually described a scene/mood/genre/brief to score (e.g. a greeting, thanks, a general or clarifying question, or something vague), respond with chat mode.
If they HAVE described something to score, respond with design mode.

Return ONLY minified JSON, no prose:
{"design": boolean,
 "reply": "<if design=false: one short friendly sentence asking what scene/mood/project they're scoring>",
 "scene": "<if design=true: one concise sentence describing what we're scoring>",
 "queries": ["<4-6 short, concrete sound-search phrases that will find real effects: a foundation/bed, an impact/accent, a texture/detail, an ambience, and a transition. Use plain common terms, e.g. 'low cinematic boom', 'wood creak', 'rain on window', 'whoosh transition'>"]}`;

const DESIGNER = `You are UnstuntedSFX's expert sound designer. You are given a SCENE and a numbered list of REAL candidate sounds pulled from our library (each with its exact name, category and tags). You can ONLY recommend sounds from this list — never invent names.

Pick the 3-6 candidates that genuinely fit the scene as layers (foundation, impact/accent, texture, ambience, transition). Ignore candidates that don't truly fit, even if they were returned. Reference each chosen sound by its EXACT name wrapped in [[double brackets]] with a short, specific reason it works for THIS scene.

Return ONLY minified JSON, no prose around it:
{"reply": "<the recipe text: a one-line **bold vibe**, then the chosen layers each as '[[Exact Sound Name]] — why', then a line '🎵 Music: <genre + mood>', then '💡 Tip: <one concrete pro tip>'. Under ~150 words.>",
 "picks": [<the integer indices of the candidates you used, in order>]}`;

export async function onRequestPost({ request, env }) {
  const KEY = env && env.GROQ_API_KEY;
  if (!KEY) return json({ error: 'AI is not configured (missing GROQ_API_KEY).' }, 200);
  let body; try { body = await request.json(); } catch (_) { body = {}; }
  const { text = '', image = null, history = [] } = body;
  const hist = (Array.isArray(history) ? history : []).slice(-6).filter(m => m && m.role && typeof m.content === 'string');

  try {
    /* ---------- 1. PLAN / ROUTE ---------- */
    const planUserContent = image
      ? [ { type:'text', text: text || 'Score this video frame.' }, { type:'image_url', image_url:{ url:image } } ]
      : (text || 'Hello');
    const plan = await groqJSON(KEY, image ? VISION_MODEL : TEXT_MODEL, [
      { role:'system', content: PLANNER },
      ...hist,
      { role:'user', content: planUserContent },
    ], 0.4, 500);

    if (!plan || plan.design !== true) {
      const reply = (plan && typeof plan.reply === 'string' && plan.reply.trim())
        || "What scene, mood, or project are you working on?";
      return json({ reply });
    }

    /* ---------- 2. RETRIEVE real candidates ---------- */
    const queries = (Array.isArray(plan.queries) ? plan.queries : []).map(s => String(s).trim()).filter(Boolean).slice(0, 6);
    const scene = (plan.scene && String(plan.scene)) || text || 'the described scene';
    const lists = await Promise.all(queries.map(q => searchCatalog(q)));
    const candidates = [];
    const seen = new Set();
    lists.forEach(list => list.forEach(r => {
      if (!r || !r.url || seen.has(r.url) || candidates.length >= 18) return;
      seen.add(r.url);
      candidates.push({ name: r.name || r.filename || 'Sound', category: r.category || '', tags: (r.tags || []).slice(0, 4), url: r.url });
    }));

    if (!candidates.length) {
      return json({ reply: `**${scene}**\nI couldn't reach the library just now — try describing it a little differently and I'll pull exact sounds.` });
    }

    /* ---------- 3. DESIGN — model selects from real candidates ---------- */
    const catalogText = candidates.map((c, i) => `${i}. ${c.name} — category: ${c.category}${c.tags.length ? '; tags: ' + c.tags.join(', ') : ''}`).join('\n');
    const design = await groqJSON(KEY, TEXT_MODEL, [
      { role:'system', content: DESIGNER },
      { role:'user', content: `SCENE: ${scene}\n\nCANDIDATE SOUNDS (choose only from these, by index):\n${catalogText}` },
    ], 0.6, 700);

    let picks = (design && Array.isArray(design.picks) ? design.picks : []).map(Number).filter(i => Number.isInteger(i) && candidates[i]);
    picks = [...new Set(picks)].slice(0, 6);
    if (!picks.length) picks = candidates.slice(0, Math.min(5, candidates.length)).map((_, i) => i);

    const sounds = picks.map(i => candidates[i]).map(c => ({ name: c.name, category: c.category, url: c.url }));
    const reply = (design && typeof design.reply === 'string' && design.reply.trim())
      || `**${scene}**\nHere are sounds from the library that fit:`;

    return json({ reply, sounds });
  } catch (e) {
    return json({ error: 'Upstream request failed: ' + (e && e.message) }, 200);
  }
}

/* ---------- helpers ---------- */
async function groqJSON(key, model, messages, temperature, maxTokens) {
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, temperature, max_tokens: maxTokens, response_format: { type: 'json_object' } }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error((j && j.error && j.error.message) || ('Groq ' + r.status));
  const content = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
  return parseJSON(content);
}
function parseJSON(s) {
  if (!s) return null;
  try { return JSON.parse(s); } catch (_) {}
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch (_) {} }
  return null;
}
async function searchCatalog(q) {
  try {
    const r = await fetch(SEARCH_API + '?query=' + encodeURIComponent(q) + '&top_k=4');
    if (!r.ok) return [];
    const j = await r.json();
    return Array.isArray(j.results) ? j.results : [];
  } catch (_) { return []; }
}

export async function onRequestGet() {
  return json({ ok: true, hint: 'POST { text, image?, history? } — returns { reply, sounds? }' });
}
function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}
