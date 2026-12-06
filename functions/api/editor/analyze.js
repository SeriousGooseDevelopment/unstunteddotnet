/* =====================================================================
   POST /api/editor/analyze  — Cloudflare Pages Function

   Serverless port of clippy_server/editor.py :: analyze_for_editor.
   The client (create.html video editor) does the media decoding that
   would otherwise need ffmpeg — it decodes the audio, encodes a 16 kHz
   mono WAV, computes energy beats, and grabs a few keyframes — then
   posts them here. This function does the "brain" work:

     1. TRANSCRIBE   Groq hosted Whisper  → word-level timestamps
     2. CHUNK/SILENCE derive transcript blocks + silence gaps (editor.py)
     3. SEE          Groq vision over keyframes → videoType / facecam / moments
     4. MAP          Groq strict-schema plan  → summary + timeline scenes

   Returns the same EditorAnalysisResponse shape the React editor expects.
   ===================================================================== */

import {
  groqSchema,
  groqWhisperWords,
  groqVisionClassify,
  chunksFromWords,
  silencesFromWords,
  jsonResponse,
} from '../../_lib/editorAi.js';

const PLAN_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    summary: { type: 'string', description: 'One concise sentence about what the video contains.' },
    scenes: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          start: { type: 'number' },
          label: { type: 'string' },
          summary: { type: 'string' },
        },
        required: ['start', 'label', 'summary'],
      },
    },
  },
  required: ['summary', 'scenes'],
};

const PLAN_SYSTEM =
  'You are a practical video editor. Build a short, concrete map that helps a ' +
  'timeline editor know what is in the video. Do not propose auto clips; just ' +
  'label the timeline.';

function fallbackScenes(chunks, beats) {
  const cand = Array.from(new Set([0.0, ...beats.slice(0, 6).map((b) => b.time)])).sort((a, b) => a - b);
  const pts = cand.length ? cand : chunks.slice(0, 4).map((c) => c.start);
  return pts.slice(0, 8).map((start, idx) => {
    let nearest = null, best = Infinity;
    for (const c of chunks) { const d = Math.abs(c.start - start); if (d < best) { best = d; nearest = c; } }
    return {
      id: 'scene-' + (idx + 1),
      start,
      label: idx === 0 ? 'Opening' : 'Scene ' + (idx + 1),
      summary: (nearest ? nearest.text : 'Detected timeline moment.').slice(0, 220),
    };
  });
}

async function editorPlan(key, chunks, silences, beats, moments) {
  const transcriptText = chunks.slice(0, 60).map((c) => `[${c.start.toFixed(1)}-${c.end.toFixed(1)}] ${c.text}`).join('\n');
  const userPrompt =
    'Create a simple editor map for this uploaded video.\n\n' +
    'TRANSCRIPT CHUNKS:\n' + (transcriptText || '(no transcript)') + '\n\n' +
    'SILENCE GAPS:\n' + (silences.slice(0, 40).map((s) => `${s.start.toFixed(1)}-${s.end.toFixed(1)}s`).join(', ') || '(none detected)') + '\n\n' +
    'VISUAL BEATS:\n' + (beats.slice(0, 30).map((b) => `${b.time.toFixed(1)}s ${b.label}`).join(', ') || '(none detected)') + '\n\n' +
    'VISION DESCRIPTIONS:\n' + (moments.slice(0, 25).map((m) => `[${(m.t || 0).toFixed(1)}s] ${m.desc}`).join('\n') || '(not available)') + '\n\n' +
    'Return 4 to 8 useful timeline scenes. Use existing timestamps from the transcript, ' +
    'visual beats, or vision descriptions where possible.';

  const raw = await groqSchema(key, PLAN_SCHEMA, 'editor_plan', PLAN_SYSTEM, userPrompt, 2048);
  const scenes = (Array.isArray(raw.scenes) ? raw.scenes : []).slice(0, 8).map((s, idx) => ({
    id: 'scene-' + (idx + 1),
    start: Math.max(0, +s.start || 0),
    label: String(s.label || 'Scene').slice(0, 48),
    summary: String(s.summary || '').slice(0, 220),
  }));
  return { summary: String(raw.summary || '').slice(0, 240), scenes };
}

export async function onRequestPost({ request, env }) {
  const KEY = env && env.GROQ_API_KEY;
  if (!KEY) return jsonResponse({ error: 'AI is not configured (missing GROQ_API_KEY).' }, 200);

  let form;
  try { form = await request.formData(); } catch (_) { return jsonResponse({ error: 'Expected multipart form-data.' }, 400); }

  const audio = form.get('audio');
  const duration = Math.max(0, parseFloat(form.get('duration')) || 0);
  const fileName = String(form.get('fileName') || 'clip.mp4');
  let beats = [], frames = [];
  try { beats = JSON.parse(form.get('beats') || '[]'); } catch (_) {}
  try { frames = JSON.parse(form.get('frames') || '[]'); } catch (_) {}
  if (!Array.isArray(beats)) beats = [];
  beats = beats.map((b, i) => ({ id: b.id || 'beat-' + (i + 1), time: +b.time || 0, label: String(b.label || 'Beat').slice(0, 40) })).slice(0, 16);

  if (!audio || typeof audio.arrayBuffer !== 'function') {
    return jsonResponse({ error: 'Missing audio track.' }, 400);
  }

  const analysisId = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())).replace(/-/g, '');

  try {
    // 1. transcribe (word timestamps) — and see the video — concurrently
    const [words, vision] = await Promise.all([
      groqWhisperWords(KEY, audio).catch((e) => { throw new Error('Transcription failed: ' + e.message); }),
      groqVisionClassify(KEY, frames),
    ]);

    // 2. transcript blocks + silence gaps (editor.py logic, from real words)
    const chunks = chunksFromWords(words, duration);
    const silences = silencesFromWords(words, duration);

    // 4. map: summary + timeline scenes (Groq strict schema, with a local fallback)
    let summary, scenes;
    try {
      const plan = await editorPlan(KEY, chunks, silences, beats, vision.moments);
      scenes = plan.scenes && plan.scenes.length ? plan.scenes : fallbackScenes(chunks, beats);
      summary = plan.summary || 'Analysis completed.';
    } catch (_) {
      scenes = fallbackScenes(chunks, beats);
      summary = 'Analysis completed with local checks.';
    }

    return jsonResponse({
      id: analysisId,
      fileName,
      durationSeconds: duration,
      videoType: vision.videoType || 'unknown',
      hasFacecam: !!vision.hasFacecam,
      summary,
      transcript: chunks,
      // Real word-level timestamps — the client caption engine uses these so
      // captions stay perfectly timed no matter what cuts/edits happen.
      words: words.slice(0, 2400).map((w) => ({ text: w.text, start: +w.start.toFixed(3), end: +w.end.toFixed(3) })),
      scenes,
      silences,
      visualBeats: beats,
      source: 'clippy-serverless',
    });
  } catch (e) {
    return jsonResponse({ error: (e && e.message) || 'Analysis failed.' }, 200);
  }
}

export function onRequestGet() {
  return jsonResponse({ ok: true, hint: 'POST multipart { audio(wav), duration, fileName, beats?, frames? } -> EditorAnalysisResponse' });
}
