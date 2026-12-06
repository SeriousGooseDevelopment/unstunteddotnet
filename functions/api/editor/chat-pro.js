/* =====================================================================
   POST /api/editor/chat-pro  — Cloudflare Pages Function

   Faithful serverless port of clippy_server/editor.py :: chat_editor_pro.
   Same PRO_CHAT_SCHEMA, same director's-note prompt, same post-processing
   (caption-style resolution, requested-length trims, highlight windows,
   silence→cuts, vibe fallback, SFX cue synthesis). Takes a natural-language
   command + the video analysis + the current timeline, and returns concrete
   timestamped timeline operations the editor UI applies instantly.

   Body: { command, analysis, timeline }  ->  ProEditorChatResponse
   ===================================================================== */

import { groqSchema, jsonResponse } from '../../_lib/editorAi.js';

const PRO_CHAT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    intent: { type: 'string', description: "Short freeform label for the user's editing intent, e.g. luxury_travel, colder_hook, a24_pacing, undo, captions." },
    message: { type: 'string' },
    caption_style: { type: ['string', 'null'], enum: ['kinetic', 'minimal', 'bold', null] },
    caption_style_preset: {
      type: ['string', 'null'],
      enum: ['kinetic', 'minimal', 'bold', 'word_pop', 'karaoke', 'hormozi', 'neon', 'subtitle', 'documentary', 'luxury', 'comic', 'gaming', 'typewriter', 'lower_third', 'glass', 'sports', 'horror', 'bubble', 'editorial', 'mono', null],
    },
    seek_to: { type: ['number', 'null'] },
    replace_cuts: { type: 'boolean' },
    cuts: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false,
        properties: { start: { type: 'number' }, end: { type: 'number' }, label: { type: 'string' } },
        required: ['start', 'end', 'label'],
      },
    },
    edits: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false,
        properties: {
          kind: { type: 'string', description: 'Freeform edit category such as cut, caption, marker, zoom, broll, title, speed, audio, transition, graphics, stabilize, crop, text, effect, color, note, or a custom category.' },
          start: { type: 'number' }, end: { type: 'number' }, label: { type: 'string' },
          detail: { type: 'string' }, value: { type: ['string', 'null'] },
        },
        required: ['kind', 'start', 'end', 'label', 'detail', 'value'],
      },
    },
    chips: { type: 'array', items: { type: 'string' } },
  },
  required: ['intent', 'message', 'caption_style', 'caption_style_preset', 'seek_to', 'replace_cuts', 'cuts', 'edits', 'chips'],
};

const CAPTION_STYLE_PRESETS = {
  kinetic: 'Kinetic Pop: punchy bold uppercase creator captions.',
  minimal: 'Minimal Clean: simple readable subtitles.',
  bold: 'Bold Box: boxed yellow social captions.',
  word_pop: 'One Word Pop: one word at a time, fast emphasis.',
  karaoke: 'Karaoke Highlight: progressively revealed phrase captions.',
  hormozi: 'Hormozi Punch: aggressive high-retention creator words.',
  neon: 'Neon Glow: cyber/nightlife glowing captions.',
  subtitle: 'Netflix Subtitle: classic white subtitles with shadow.',
  documentary: 'Documentary Lower: serious editorial lower captions.',
  luxury: 'Luxury Editorial: elegant premium/travel captions.',
  comic: 'Comic Bubble: playful outlined comedy captions.',
  gaming: 'Gaming HUD: stream/HUD style captions.',
  typewriter: 'Typewriter: typed mystery/analog captions.',
  lower_third: 'News Lower Third: broadcast lower bar.',
  glass: 'Glass Card: translucent polished UI captions.',
  sports: 'Sports Impact: big scoreboard hype captions.',
  horror: 'Eerie Whisper: cold unsettling captions.',
  bubble: 'Soft Bubble: friendly rounded vlog captions.',
  editorial: 'Editorial Serif: tasteful film/culture subtitles.',
  mono: 'Terminal Mono: monospace tech/glitch captions.',
};

const PRO_SYSTEM =
  'You are an expert short-form and long-form video editor. Convert a natural ' +
  'language request into concrete, timestamped edit operations. You understand ' +
  'fuzzy creative language, references, vibes, and follow-up instructions. You ' +
  'are decisive, fast, and production-minded.';

const clipTime = (v, dur) => Math.max(0.0, Math.min(+v || 0, dur));

function requestedLength(command) {
  const n = command.toLowerCase();
  let m = n.match(/(?:cut|trim|make|edit|shorten|down|length|runtime|duration)[^\d]{0,24}(\d+(?:\.\d+)?)\s*(sec|secs|second|seconds|min|mins|minute|minutes)\b/)
    || n.match(/\b(\d+(?:\.\d+)?)\s*(sec|secs|second|seconds|min|mins|minute|minutes)\s*(edit|version|cut|runtime|clip|moment|section|part)\b/);
  if (!m) return null;
  const value = parseFloat(m[1]);
  return m[2].startsWith('min') ? value * 60 : value;
}

function captionStyleFromCommand(command) {
  const n = command.toLowerCase();
  if (/one word|word at a time|word-by-word|word pop/.test(n)) return 'word_pop';
  if (n.includes('karaoke')) return 'karaoke';
  if (n.includes('hormozi') || n.includes('retention caption')) return 'hormozi';
  if (/luxury|expensive|premium|elegant/.test(n)) return 'luxury';
  if (n.includes('netflix') || n.includes('subtitle')) return 'subtitle';
  if (n.includes('documentary') || n.includes('serious')) return 'documentary';
  if (n.includes('neon') || n.includes('cyber')) return 'neon';
  if (n.includes('gaming') || n.includes('hud')) return 'gaming';
  if (n.includes('comic') || n.includes('funny') || n.includes('bubble')) return 'comic';
  if (n.includes('horror') || n.includes('eerie') || n.includes('creepy')) return 'horror';
  if (n.includes('typewriter') || n.includes('typed')) return 'typewriter';
  if (n.includes('news') || n.includes('broadcast')) return 'lower_third';
  if (n.includes('terminal') || n.includes('mono') || n.includes('glitch')) return 'mono';
  if (n.includes('caption')) return 'kinetic';
  return null;
}

function cuePoints(analysis, dur, limit = 5) {
  let pts = [];
  for (const b of analysis.visualBeats || []) pts.push(b.time);
  for (const s of analysis.scenes || []) pts.push(s.start);
  for (const c of analysis.transcript || []) pts.push(c.start);
  if (!pts.length && dur > 0) pts = [0.0, dur * 0.28, dur * 0.58, dur * 0.82];
  const uniq = Array.from(new Set(pts.map((p) => clipTime(p, dur)))).sort((a, b) => a - b);
  return uniq.slice(0, limit);
}

function isHighlightTrim(command) {
  const n = command.toLowerCase();
  return ['best', 'strongest', 'highlight', 'viral', 'funniest', 'just that'].some((t) => n.includes(t))
    && ['clip', 'moment', 'section', 'part'].some((t) => n.includes(t));
}

function bestClipWindow(analysis, reqLen) {
  const dur = analysis.durationSeconds;
  const window = Math.min(Math.max(6.0, reqLen), dur);
  if (dur <= 0 || window >= dur) return null;
  const starts = new Set([0.0, Math.max(0.0, dur - window)]);
  for (const c of analysis.transcript || []) { starts.add(clipTime(c.start, dur - window)); starts.add(clipTime(c.end - window, dur - window)); }
  for (const s of analysis.scenes || []) starts.add(clipTime(s.start, dur - window));
  for (const b of analysis.visualBeats || []) starts.add(clipTime(b.time - window * 0.35, dur - window));
  const silence = (analysis.silences || []).map((s) => [s.start, s.end]);
  const score = (start) => {
    const end = Math.min(dur, start + window);
    let v = 0.0;
    for (const c of analysis.transcript || []) {
      const ov = Math.max(0.0, Math.min(end, c.end) - Math.max(start, c.start));
      if (ov > 0) { v += ov * 2.8; v += Math.min(1.4, (c.text.split(/\s+/).length) / 12); }
    }
    for (const b of analysis.visualBeats || []) if (start <= b.time && b.time <= end) v += 2.2;
    for (const s of analysis.scenes || []) if (start <= s.start && s.start <= end) v += 1.1;
    for (const [ss, se] of silence) { const ov = Math.max(0.0, Math.min(end, se) - Math.max(start, ss)); if (ov > 0) v -= ov * 4.0; }
    if (start < dur * 0.05) v -= 1.0;
    if (end > dur * 0.97) v -= 0.6;
    return v;
  };
  let bestStart = 0.0, bestScore = -Infinity;
  for (const s of Array.from(starts).sort((a, b) => a - b)) {
    const cs = clipTime(s, dur - window), sc = score(cs);
    if (sc > bestScore) { bestScore = sc; bestStart = cs; }
  }
  return [bestStart, Math.min(dur, bestStart + window)];
}

function fallbackVibeEdits(command, analysis, dur) {
  const n = command.toLowerCase();
  const cues = cuePoints(analysis, dur, 5);
  const introEnd = Math.min(dur, Math.max(1.5, dur * 0.16));
  const edits = [];
  const has = (arr) => arr.some((w) => n.includes(w));
  const add = (kind, start, end, label, detail, value = null) => {
    const s = clipTime(start, dur);
    edits.push({
      id: 'pro-vibe-' + (edits.length + 1), kind,
      start: s, end: Math.max(clipTime(end, dur), Math.min(dur, s + 0.8)),
      label: label.slice(0, 80), detail: detail.slice(0, 220), value,
    });
  };
  if (has(['hook', 'title', 'intro', 'open', 'first second'])) add('title', 0, introEnd, 'Rewrite the opening hook', "Create a clear first-frame promise that matches the user's requested vibe.", command.slice(0, 80));
  if (has(['caption', 'subtitle', 'karaoke', 'words', 'text on screen'])) add('caption', 0, dur, 'Custom caption treatment', 'Apply captions with timing, emphasis, and styling that match the requested edit direction.', 'bold');
  if (has(['cinematic', 'luxury', 'a24', 'film', 'moody', 'dreamy', 'premium', 'apple ad', 'classy'])) {
    add('color', 0, dur, 'Cinematic color pass', 'Apply a cohesive color grade, contrast curve, and polish that support the requested style.', 'cinematic');
    add('title', 0, introEnd, 'Editorial title card', 'Use restrained typography and confident spacing to sell the concept immediately.', command.slice(0, 80));
  }
  if (has(['chaotic', 'mrbeast', 'viral', 'tiktok', 'shorts', 'retention', 'loud', 'fast'])) for (const c of cues.slice(0, 3)) add('zoom', c, Math.min(dur, c + 1.4), 'Retention punch-in', 'Add a quick push or crop change to reset attention on this beat.', 'punch-in');
  if (has(['b-roll', 'broll', 'cover', 'stock', 'insert', 'overlay'])) for (const c of cues.slice(0, 3)) add('broll', c, Math.min(dur, c + Math.max(2.0, dur * 0.12)), 'B-roll coverage', 'Cover this moment with a relevant visual insert that clarifies the idea and hides pacing seams.', command.slice(0, 100));
  if (has(['whoosh', 'sfx', 'sound', 'bass', 'hit', 'riser', 'music', 'beat', 'audio', 'duck'])) for (const c of cues.slice(0, 3)) add('audio', c, Math.min(dur, c + 1.2), 'Sound design cue', 'Place music, SFX, ducking, or impact accents here to match the requested energy.', 'sound-design');
  if (has(['transition', 'match cut', 'wipe', 'whip', 'dissolve', 'montage'])) for (const c of cues.slice(1, 4)) add('transition', c, Math.min(dur, c + 0.9), 'Custom transition', "Add a transition that supports the user's described rhythm and tone.", command.slice(0, 80));
  if (has(['reframe', 'crop', 'vertical', '9:16', 'social', 'center', 'face', 'portrait'])) add('crop', 0, dur, 'Smart reframe pass', 'Keep the subject/action framed for the requested platform and composition.', 'smart-crop');
  if (has(['graphic', 'lower third', 'callout', 'label', 'annotation', 'diagram'])) for (const c of cues.slice(0, 3)) add('graphics', c, Math.min(dur, c + 2.5), 'Custom motion graphic', 'Add a clean graphic or callout that makes this moment easier to understand.', command.slice(0, 100));
  if (has(['blur', 'censor', 'privacy', 'redact', 'hide face', 'hide the name'])) for (const c of cues.slice(0, 3)) add('effect', c, Math.min(dur, c + 2.2), 'Privacy blur pass', 'Blur or censor the requested face, screen, logo, or identifying detail while keeping the moment readable.', 'blur');
  if (has(['track', 'follow', 'lock on', 'attach text', 'motion track'])) for (const c of cues.slice(0, 3)) add('graphics', c, Math.min(dur, c + 2.4), 'Tracked graphic note', 'Track a label, callout, or highlight to the moving subject or object in frame.', 'tracking');
  if (has(['freeze', 'hold frame', 'pause on', 'replay', 'run that back'])) for (const c of cues.slice(0, 2)) add('effect', c, Math.min(dur, c + 1.8), 'Freeze-frame emphasis', 'Hold or replay this beat so the audience can register the joke, reveal, or important detail.', 'freeze-frame');
  if (has(['vhs', 'retro', 'tape', 'analog', 'camcorder'])) add('effect', 0, dur, 'Retro texture pass', 'Add VHS-style scanlines, texture, chromatic breakup, and analog wear where appropriate.', 'vhs');
  if (has(['grain', 'halation', 'film look', 'kodak', 'lut', 'grade', 'color'])) add('color', 0, dur, 'Look development pass', 'Shape the grade, LUT feel, and image texture to match the requested visual reference.', command.slice(0, 80));
  if (has(['thumbnail', 'poster frame', 'cover image'])) for (const c of cues.slice(0, 2)) add('marker', c, Math.min(dur, c + 0.8), 'Thumbnail candidate', 'Mark this frame as a strong thumbnail or cover-image candidate.', 'thumbnail');
  if (has(['cta', 'subscribe', 'follow for more', 'call to action', 'end card'])) add('title', Math.max(0.0, dur - Math.min(4.0, dur * 0.18)), dur, 'End CTA card', 'Add a closing CTA that matches the requested tone without feeling bolted on.', command.slice(0, 80));
  if (has(['silence', 'dead air', 'tight', 'pacing', 'punchy', 'trim', 'cut down'])) add('speed', 0, dur, 'Pacing pass', 'Tighten pauses, compress slow sections, and keep the edit moving without hurting clarity.', 'tighten');
  if (!edits.length) add('note', 0, Math.min(dur, Math.max(1.0, dur * 0.35)), 'Custom vibe direction', 'Interpret this freeform direction as a professional edit pass with pacing, visuals, sound, text, and polish.', command.slice(0, 180));
  return edits.slice(0, 12);
}

function analysisContext(a) {
  const tp = (a.transcript || []).slice(0, 45).map((c) => `[${(+c.start).toFixed(1)}-${(+c.end).toFixed(1)}] ${c.text}`).join('\n');
  const sp = (a.scenes || []).slice(0, 10).map((s) => `[${(+s.start).toFixed(1)}] ${s.label}: ${s.summary}`).join('\n');
  const silp = (a.silences || []).slice(0, 30).map((s) => `${(+s.start).toFixed(1)}-${(+s.end).toFixed(1)}s`).join(', ');
  const bp = (a.visualBeats || []).slice(0, 20).map((b) => `${(+b.time).toFixed(1)}s ${b.label}`).join(', ');
  return `VIDEO SUMMARY: ${a.summary || ''}
VIDEO TYPE: ${a.videoType || 'unknown'}
DURATION: ${(+a.durationSeconds || 0).toFixed(1)}s

SCENES:
${sp || '(none)'}

TRANSCRIPT:
${tp || '(none)'}

SILENCE GAPS:
${silp || '(none)'}

VISUAL BEATS:
${bp || '(none)'}`;
}

function timelineContext(t) {
  if (!t) return 'CURRENT TIMELINE: no user edits yet.';
  const cuts = t.cuts || [], edits = t.edits || [], recent = t.recentMessages || [];
  const cp = cuts.slice(0, 20).filter((c) => c && typeof c === 'object').map((c) => `- [${(+c.start || 0).toFixed(1)}-${(+c.end || 0).toFixed(1)}] ${c.label || 'Cut'}`).join('\n');
  const ep = edits.slice(0, 24).filter((e) => e && typeof e === 'object').map((e) => `- ${e.kind || 'note'} [${(+e.start || 0).toFixed(1)}-${(+e.end || 0).toFixed(1)}] ${e.label || 'Edit'}: ${e.detail || ''}`).join('\n');
  const mp = recent.slice(-8).filter((m) => m && typeof m === 'object').map((m) => `- ${m.role || 'user'}: ${String(m.text || '').slice(0, 180)}`).join('\n');
  return `CURRENT TIMELINE STATE:
Playhead: ${(+t.currentTime || 0).toFixed(1)}s
Captions: ${t.captionsEnabled ? 'on' : 'off'} (${t.captionStyle || 'none'})

Existing cuts:
${cp || '(none)'}

Existing pro edits:
${ep || '(none)'}

Recent chat:
${mp || '(none)'}`;
}

function capabilityContext(t) {
  const caps = (t && t.capabilityLibrary) || [];
  if (!Array.isArray(caps) || !caps.length) {
    return 'AVAILABLE EDIT CAPABILITIES: captions, cuts, pacing, zooms, b-roll, audio, color, graphics, platform reframes.';
  }
  const cp = caps.slice(0, 50).filter((c) => c && typeof c === 'object').map((c) =>
    (`- ${c.label || c.id || 'Capability'}: ${c.description || ''} Example request: "${c.promptHint || ''}"`).slice(0, 280)).join('\n');
  return 'AVAILABLE EDIT CAPABILITIES:\n' + (cp || '(none)');
}

export async function onRequestPost({ request, env }) {
  const KEY = env && env.GROQ_API_KEY;
  if (!KEY) return jsonResponse({ error: 'AI is not configured (missing GROQ_API_KEY).' }, 200);

  let body;
  try { body = await request.json(); } catch (_) { body = {}; }
  const command = String(body.command || '').trim();
  const analysis = body.analysis || {};
  const timeline = body.timeline || null;
  if (!command) return jsonResponse({ error: 'Missing command.' }, 400);
  const duration = +analysis.durationSeconds || 0;

  const captionLibrary = Object.entries(CAPTION_STYLE_PRESETS).map(([k, v]) => `- ${k}: ${v}`).join('\n');

  const userPrompt = `User command: ${command}

${analysisContext(analysis)}

${timelineContext(timeline)}

${capabilityContext(timeline)}

CAPTION STYLE LIBRARY:
${captionLibrary}

SKILL VALUE CONVENTIONS — the editor renders every one of these LIVE on the
preview and bakes them into the export, so use these exact kinds and put the
right token in "value":
- color   → value: cinematic | teal_orange | warm | cold | noir | vintage | vibrant | muted | dreamy | sunset | matrix | horror
- zoom    → value: punch | subtle | big | a number like 1.4 ; add focal (face|left|right|top) if it matters
- crop    → value: 9:16 | 1:1 | 4:5 | 16:9 | 2.39   (vertical / square / reels / cinematic bars)
- speed   → value: 0.5 (slow-mo) | 2 (fast) | timelapse
- title   → put the LITERAL on-screen words in "value"; choose a style in label (hook|editorial|minimal|chapter|neon) and a position in label (top|center|lower). Never put a task description in a title's value — put the actual text a viewer should read.
- graphic → value: lower_third | callout | subscribe | progress
- transition → value: dissolve | whip | flash | zoomblur
- effect  → value: vhs | grain | vignette | blur | shake | glitch | flash | freeze | bloom
- audio   → value: whoosh | riser | bass | cinematic   (grounded to real catalog sounds)
- caption → set caption_style_preset; add one caption edit spanning the range
Prefer these kinds/tokens so each edit renders exactly. It is good to combine
several (e.g. a grade + a punch-in + captions + a reframe) into one coherent pass.

Act like a seasoned professional video editor working fast in a timeline.
Return concrete timeline operations the UI can apply instantly. The user is
"vibe coding" an edit with natural language, so treat every request as a
director's note and translate it into professional timeline moves. Do not limit
yourself to preset-like choices. Interpret broad, weird, aesthetic, or highly
custom requests generously:
- "make it punchier" may remove dead air, add a hook marker, add zoom notes,
  and suggest caption emphasis.
- "make it more cinematic" may add title, color, audio, b-roll, and pacing notes.
- "make this TikTok ready" may add captions, hook/title, silence cuts, reframes,
  and quick visual markers.
- "fix the pacing" may create cut operations around silence and slow sections.
- "add b-roll" should place b-roll notes over transcript moments that need cover.
- "zoom on the good parts" should place zoom operations around strong scenes or visual beats.
- Use AVAILABLE EDIT CAPABILITIES as the menu of things the product can represent
  on the timeline right now. Prefer those capabilities when translating the
  user's custom direction into edits.
- "make it luxury", "make it chaotic", "make it documentary", "make it like an
  Apple ad", or similar style notes should become title, color, audio, pacing,
  graphics, text, transition, b-roll, and note operations with concrete labels.
- Caption requests must choose caption_style_preset from CAPTION STYLE LIBRARY.
  For "one word at a time captions", choose word_pop. For "karaoke", choose
  karaoke. For "expensive/luxury captions", choose luxury. For "subtitle",
  choose subtitle. Do not ask the user to pick a style if their wording already
  implies one.
- If an effect cannot be literally rendered yet, still add a timestamped
  professional note describing exactly what the editor should do there.

When the command modifies prior work ("less chaotic", "change that title",
"remove the whooshes", "make the last pass classier"), use CURRENT TIMELINE
STATE and Recent chat as the source of truth. Prefer additive edits unless the
user explicitly says replace, remove, undo, redo, instead, or start over.

When the user wants to remove or keep a SPECIFIC SPOKEN MOMENT ("cut the part
where I say X", "remove the story about Y", "delete the second take"), locate
that exact moment in TRANSCRIPT and emit a cut with precise start/end
timestamps covering only that span. Never guess timestamps that aren't
supported by the transcript, scenes, silences, or beats.

Output rules:
- Every edit must be an implementable timeline instruction, not generic advice.
- Use start/end timestamps from the transcript, scene list, visual beats, or
  existing timeline context.
- Use kind as a clear category, but it can be custom if the user invents a vibe.
- Always include value for every edit. Use null if there is no exact text/style payload.
- Every edit object must include kind, start, end, label, detail, and value.
- Always include every top-level field required by the schema:
  intent, message, caption_style, caption_style_preset, seek_to, replace_cuts,
  cuts, edits, and chips.
- Use caption_style: null when you are only using caption_style_preset.
- Use replace_cuts: false unless the command explicitly replaces/removes prior cuts.
- Use cuts: [] and chips: [] when you have none.
- If the user asks for a vibe/style, create a coherent mini edit pass across
  pacing, visual treatment, sound, text/captions, and polish.
- If the command mentions captions/subtitles/words/text overlays, set
  caption_style_preset and add a caption edit covering the relevant duration.
- If a request is impossible to literally preview, still create note/effect/
  graphics/audio/title operations that describe the professional action.

Use the supplied timestamps. Prefer the user's intent over menu categories.
Keep edits practical and sparse: 3-12 operations.
Do not claim a final video was rendered; these are live timeline edits.`;

  let raw;
  try {
    raw = await groqSchema(KEY, PRO_CHAT_SCHEMA, 'editor_pro_chat_command', PRO_SYSTEM, userPrompt, 2048, 'medium');
  } catch (_) {
    raw = { intent: 'local_vibe_fallback', message: '', caption_style: null, caption_style_preset: null, seek_to: null, replace_cuts: false, cuts: [], edits: [], chips: [] };
  }

  const responseId = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())).replace(/-/g, '').slice(0, 8);
  const intent = String(raw.intent || 'unknown');
  const normalized = command.toLowerCase();

  let captionStyle = raw.caption_style;
  if (!['kinetic', 'minimal', 'bold'].includes(captionStyle)) captionStyle = null;
  let captionPreset = raw.caption_style_preset;
  if (!(captionPreset in CAPTION_STYLE_PRESETS)) captionPreset = captionStyleFromCommand(command);
  if (captionPreset === null && captionStyle && captionStyle in CAPTION_STYLE_PRESETS) captionPreset = captionStyle;

  let cuts = [];
  (Array.isArray(raw.cuts) ? raw.cuts : []).slice(0, 40).forEach((c, idx) => {
    const start = clipTime(c.start, duration), end = clipTime(c.end != null ? c.end : start, duration);
    if (end <= start) return;
    cuts.push({ id: 'pro-cut-' + (idx + 1), start, end, duration: end - start, label: String(c.label || 'Cut').slice(0, 80) });
  });
  // merge overlapping/adjacent cut ranges so the ripple math on the client stays clean
  if (cuts.length > 1) {
    cuts.sort((a, b) => a.start - b.start);
    const merged = [cuts[0]];
    for (let i = 1; i < cuts.length; i++) {
      const prev = merged[merged.length - 1], cur = cuts[i];
      if (cur.start <= prev.end + 0.02) { prev.end = Math.max(prev.end, cur.end); prev.duration = prev.end - prev.start; }
      else merged.push(cur);
    }
    cuts = merged;
  }

  let edits = [];
  (Array.isArray(raw.edits) ? raw.edits : []).slice(0, 20).forEach((e, idx) => {
    const start = clipTime(e.start, duration);
    let end = clipTime(e.end != null ? e.end : start + 1.0, duration);
    if (end <= start) end = Math.min(duration, start + 1.0);
    edits.push({ id: 'pro-edit-' + (idx + 1), kind: String(e.kind || 'note'), start, end, label: String(e.label || 'Edit').slice(0, 80), detail: String(e.detail || '').slice(0, 220), value: e.value != null ? e.value : null });
  });

  // requested-length / highlight-window trims (editor.py parity)
  const reqLen = requestedLength(command);
  if (reqLen !== null && reqLen < duration && isHighlightTrim(command)) {
    const win = bestClipWindow(analysis, reqLen);
    if (win) {
      const [ks, ke] = win;
      cuts = [];
      if (ks > 0.05) cuts.push({ id: 'pro-trim-head-' + responseId, start: 0.0, end: ks, duration: ks, label: 'Trim before highlight clip' });
      if (ke < duration - 0.05) cuts.push({ id: 'pro-trim-tail-' + responseId, start: ke, end: duration, duration: duration - ke, label: 'Trim after highlight clip' });
      raw.replace_cuts = true; raw.seek_to = ks;
      edits = edits.filter((e) => e.kind.toLowerCase() !== 'cut');
      if (!raw.message) raw.message = `Kept the strongest ${reqLen.toFixed(0)}-second section from ${ks.toFixed(1)}s to ${ke.toFixed(1)}s.`;
    }
  } else if (reqLen !== null && reqLen < duration) {
    const target = clipTime(reqLen, duration);
    cuts = [{ id: 'pro-trim-' + responseId, start: target, end: duration, duration: duration - target, label: `Trim after ${target.toFixed(0)}s` }];
    raw.replace_cuts = true;
    edits = edits.filter((e) => !(e.kind.toLowerCase() === 'cut' && e.start <= target && e.end <= target));
  }

  if (!cuts.length && ['silence', 'dead air', 'pacing', 'punchy', 'tight'].some((w) => normalized.includes(w))) {
    cuts = (analysis.silences || []).map((s, idx) => ({ id: 'pro-silence-' + responseId + '-' + (idx + 1), start: s.start, end: s.end, duration: s.duration, label: 'Silence removed' }));
  }

  if (captionPreset && !edits.some((e) => e.kind === 'caption')) {
    edits.push({ id: 'pro-caption-style-' + responseId, kind: 'caption', start: 0, end: duration, label: `${captionPreset.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase())} captions`, detail: 'Apply ' + CAPTION_STYLE_PRESETS[captionPreset], value: captionPreset });
  } else if (captionPreset) {
    for (const e of edits) if (e.kind.toLowerCase() === 'caption') { e.value = captionPreset; if (!e.label.toLowerCase().includes('caption')) e.label = `${captionPreset.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase())} captions`; }
  }

  const vibeTerms = ['vibe', 'cinematic', 'luxury', 'a24', 'apple ad', 'dreamy', 'chaotic', 'documentary', 'commercial', 'premium', 'classy', 'moody', 'viral', 'tiktok', 'shorts', 'mrbeast', 'music', 'sound', 'graphic', 'transition', 'b-roll', 'broll', 'caption', 'hook', 'title', 'reframe', 'polish'];
  if ((!edits.length && !cuts.length) || (vibeTerms.some((t) => normalized.includes(t)) && edits.length < 3)) {
    const seen = new Set(edits.map((e) => e.kind + '|' + e.start.toFixed(1) + '|' + e.label.toLowerCase()));
    for (const fe of fallbackVibeEdits(command, analysis, duration)) {
      if (fe.kind.toLowerCase() === 'caption' && edits.some((e) => e.kind.toLowerCase() === 'caption')) continue;
      const sig = fe.kind + '|' + fe.start.toFixed(1) + '|' + fe.label.toLowerCase();
      if (seen.has(sig)) continue;
      edits.push(fe); seen.add(sig);
      if (edits.length >= 14) break;
    }
  }

  if (['whoosh', 'sfx', 'sound effect', 'bass', 'hit', 'riser'].some((w) => normalized.includes(w)) && !edits.some((e) => e.kind === 'audio')) {
    let cueTimes = (analysis.visualBeats || []).slice(0, 3).map((b) => b.time);
    if (!cueTimes.length) cueTimes = (analysis.scenes || []).slice(0, 3).map((s) => s.start);
    cueTimes.slice(0, 3).forEach((ct, idx) => {
      const start = clipTime(ct, duration);
      edits.push({ id: 'pro-audio-cue-' + responseId + '-' + (idx + 1), kind: 'audio', start, end: Math.min(duration, start + 1.2), label: 'Sound design cue', detail: 'Place a tasteful whoosh, riser, bass hit, or transition accent here.', value: 'sfx' });
    });
  }

  cuts.forEach((c, idx) => { c.id = 'pro-cut-' + responseId + '-' + (idx + 1); });
  edits.forEach((e, idx) => { e.id = 'pro-edit-' + responseId + '-' + (idx + 1); });

  let message = String(raw.message || '').trim();
  if (!message || message.toLowerCase() === command.toLowerCase()) {
    const count = cuts.length + edits.length;
    message = `Built a pro pass with ${count} timeline move${count !== 1 ? 's' : ''}.`;
  }

  let chips = (Array.isArray(raw.chips) ? raw.chips : []).slice(0, 6).map(String);
  if (!chips.length) chips = ['make it punchier', 'add one word at a time captions', 'make captions luxury', 'add b-roll notes', 'zoom on strong moments'];

  const seekTo = raw.seek_to;
  return jsonResponse({
    message: message.slice(0, 360),
    intent,
    captionStyle,
    captionStylePreset: captionPreset,
    seekTo: seekTo != null ? +seekTo : null,
    replaceCuts: !!raw.replace_cuts,
    cuts,
    edits,
    chips,
  });
}

export function onRequestGet() {
  return jsonResponse({ ok: true, hint: 'POST { command, analysis, timeline } -> ProEditorChatResponse' });
}
