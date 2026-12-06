/* =====================================================================
   Shared AI helpers for the Unstunted video-editor "brain".

   This is a faithful serverless port of the UnstuntedEditorSystem
   (Clippy) FastAPI editor: the same Groq strict-JSON-schema reasoning,
   the same word→chunk/silence logic, the same caption/vibe playbook.

   The one part that cannot run on the Workers runtime (there is no
   ffmpeg / faster-whisper native binary here) is transcription — so we
   use Groq's hosted Whisper HTTP API instead, which is the correct
   serverless equivalent and returns the same word-level timestamps the
   Python `transcribe` stage produced.

   The Groq key lives on the server (env.GROQ_API_KEY), never the browser.
   ===================================================================== */

// Model chain mirrors clippy_server/config.py (groq_model + fallbacks).
export const GROQ_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];
export const GROQ_VISION_MODEL = 'meta-llama/llama-4-scout-17b-16e-instruct';
export const GROQ_WHISPER_MODEL = 'whisper-large-v3-turbo';
const MAX_RETRIES = 2;

const isRateLimit = (m) => /429|rate.?limit/i.test(m || '');

/* Port of reasoning._groq_call_with_retry: strict JSON-schema mode with a
   model fallback chain and a self-correcting retry loop. */
export async function groqSchema(key, schema, schemaName, systemPrompt, userPrompt, maxTokens = 8192, effort = 'low') {
  const messages = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt },
  ];
  let lastErr = '';

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    let raw = '';
    try {
      let got = false;
      for (const model of GROQ_MODELS) {
        const extra = model.includes('gpt-oss') ? { reasoning_effort: effort } : {};
        let j;
        try {
          const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model,
              messages,
              response_format: { type: 'json_schema', json_schema: { name: schemaName, strict: true, schema } },
              temperature: 0.2,
              max_completion_tokens: maxTokens,
              ...extra,
            }),
          });
          j = await r.json();
          if (!r.ok) {
            const msg = (j && j.error && j.error.message) || ('Groq ' + r.status);
            // Groq enforces the schema server-side and returns the offending
            // JSON in failed_generation — feed it back so the model can fix it.
            const fg = j && j.error && j.error.failed_generation;
            if (fg) raw = fg;
            if (isRateLimit(msg)) { lastErr = msg; continue; } // try next model
            throw new Error(msg);
          }
        } catch (netErr) {
          if (isRateLimit(netErr.message)) { lastErr = netErr.message; continue; }
          throw netErr;
        }
        raw = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || raw;
        got = true;
        break;
      }
      if (!got && !raw) throw new Error('All Groq models exhausted. Last error: ' + lastErr);
      return JSON.parse(raw);
    } catch (e) {
      lastErr = e && e.message ? e.message : String(e);
    }

    if (attempt >= MAX_RETRIES) {
      throw new Error("Groq returned invalid output for '" + schemaName + "' after " + (MAX_RETRIES + 1) + ' attempts: ' + lastErr);
    }
    if (raw) messages.push({ role: 'assistant', content: raw });
    messages.push({
      role: 'user',
      content: 'That response failed schema validation: ' + lastErr +
        '. Respond again with ONLY valid JSON matching the schema exactly — use the exact field names and value formats required.',
    });
  }
  throw new Error('Unreachable');
}

/* Groq hosted Whisper — the serverless stand-in for faster-whisper. Returns
   word-level timestamps in the same shape the Python transcribe stage used:
   [{ text, start, end }]. */
export async function groqWhisperWords(key, wavBlob) {
  const bytes = await wavBlob.arrayBuffer();
  if (bytes.byteLength > 18 * 1024 * 1024) {
    const chunked = await groqWhisperWordsFromLargeWav(key, bytes);
    if (chunked.length) return chunked;
  }
  return groqWhisperWordsSingle(key, wavBlob);
}

async function groqWhisperWordsSingle(key, wavBlob, offsetSeconds = 0) {
  const form = new FormData();
  form.append('file', wavBlob, 'audio.wav');
  form.append('model', GROQ_WHISPER_MODEL);
  form.append('response_format', 'verbose_json');
  form.append('timestamp_granularities[]', 'word');
  form.append('language', 'en');
  form.append('temperature', '0');
  const r = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key },
    body: form,
  });
  const j = await r.json();
  if (!r.ok) throw new Error((j && j.error && j.error.message) || ('Whisper ' + r.status));
  const words = Array.isArray(j.words) ? j.words : [];
  return words
    .map((w) => ({ text: String(w.word || w.text || '').trim(), start: (+w.start) + offsetSeconds, end: (+w.end) + offsetSeconds }))
    .filter((w) => w.text && isFinite(w.start) && isFinite(w.end));
}

async function groqWhisperWordsFromLargeWav(key, wavBuffer) {
  const meta = parsePcmWav(wavBuffer);
  if (!meta || meta.channels !== 1 || meta.bitsPerSample !== 16 || meta.sampleRate !== 16000) {
    throw new Error('Audio is too large to transcribe in one request.');
  }

  const maxDataBytes = 10 * 1024 * 1024;
  const bytesPerSecond = meta.sampleRate * meta.channels * (meta.bitsPerSample / 8);
  const maxSeconds = Math.max(30, Math.floor(maxDataBytes / bytesPerSecond));
  const totalData = meta.dataSize;
  let cursor = 0;
  let out = [];

  while (cursor < totalData && out.length < 8000) {
    const remaining = totalData - cursor;
    let dataBytes = Math.min(remaining, maxSeconds * bytesPerSecond);
    dataBytes -= dataBytes % meta.blockAlign;
    if (dataBytes <= 0) break;

    const startSeconds = cursor / bytesPerSecond;
    const chunk = makePcmWavChunk(wavBuffer, meta, cursor, dataBytes);
    const words = await groqWhisperWordsSingle(key, chunk, startSeconds);
    out = out.concat(words);
    cursor += dataBytes;
  }
  return out;
}

function parsePcmWav(buffer) {
  const dv = new DataView(buffer);
  const txt = (off, len) => String.fromCharCode(...new Uint8Array(buffer, off, len));
  if (buffer.byteLength < 44 || txt(0, 4) !== 'RIFF' || txt(8, 4) !== 'WAVE') return null;
  let pos = 12;
  const meta = {};
  while (pos + 8 <= buffer.byteLength) {
    const id = txt(pos, 4);
    const size = dv.getUint32(pos + 4, true);
    const body = pos + 8;
    if (id === 'fmt ') {
      meta.audioFormat = dv.getUint16(body, true);
      meta.channels = dv.getUint16(body + 2, true);
      meta.sampleRate = dv.getUint32(body + 4, true);
      meta.byteRate = dv.getUint32(body + 8, true);
      meta.blockAlign = dv.getUint16(body + 12, true);
      meta.bitsPerSample = dv.getUint16(body + 14, true);
    } else if (id === 'data') {
      meta.dataOffset = body;
      meta.dataSize = Math.min(size, buffer.byteLength - body);
      break;
    }
    pos = body + size + (size % 2);
  }
  if (meta.audioFormat !== 1 || !meta.dataOffset || !meta.dataSize || !meta.blockAlign) return null;
  return meta;
}

function makePcmWavChunk(source, meta, dataStart, dataBytes) {
  const out = new ArrayBuffer(44 + dataBytes);
  const dv = new DataView(out);
  const write = (off, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(off + i, s.charCodeAt(i)); };
  write(0, 'RIFF'); dv.setUint32(4, 36 + dataBytes, true); write(8, 'WAVE'); write(12, 'fmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, meta.channels, true);
  dv.setUint32(24, meta.sampleRate, true); dv.setUint32(28, meta.byteRate, true);
  dv.setUint16(32, meta.blockAlign, true); dv.setUint16(34, meta.bitsPerSample, true);
  write(36, 'data'); dv.setUint32(40, dataBytes, true);
  new Uint8Array(out, 44).set(new Uint8Array(source, meta.dataOffset + dataStart, dataBytes));
  return new Blob([out], { type: 'audio/wav' });
}

/* Lightweight vision classification over a few keyframes (the closest we can
   get to classify_video_type + visual_understanding without opencv). Returns
   { videoType, hasFacecam, moments:[{t,desc}] }. Never throws — degrades to a
   neutral default so analysis still completes if vision is unavailable. */
export async function groqVisionClassify(key, frames) {
  const clean = (frames || []).filter((f) => f && f.dataURL).slice(0, 4);
  if (!clean.length) return { videoType: 'unknown', hasFacecam: false, moments: [] };
  try {
    const content = [{
      type: 'text',
      text: 'These are ' + clean.length + ' sampled frames from one short video, in order' +
        ' (times: ' + clean.map((f) => (f.time || 0).toFixed(1) + 's').join(', ') + ').' +
        ' Reply ONLY minified JSON: {"videoType":"<talking_head|vlog|gaming|tutorial|product|interview|cinematic|other>",' +
        '"hasFacecam":<boolean, true if a person\'s face is a main subject>,' +
        '"moments":[{"t":<seconds as number matching a frame time>,"desc":"<6-12 word note of what is on screen>"}]}',
    }];
    clean.forEach((f) => content.push({ type: 'image_url', image_url: { url: f.dataURL } }));
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: GROQ_VISION_MODEL,
        messages: [{ role: 'user', content }],
        temperature: 0.2,
        max_tokens: 700,
        response_format: { type: 'json_object' },
      }),
    });
    const j = await r.json();
    if (!r.ok) return { videoType: 'unknown', hasFacecam: false, moments: [] };
    const parsed = parseJSON(j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content);
    if (!parsed) return { videoType: 'unknown', hasFacecam: false, moments: [] };
    return {
      videoType: String(parsed.videoType || 'unknown').slice(0, 40),
      hasFacecam: !!parsed.hasFacecam,
      moments: (Array.isArray(parsed.moments) ? parsed.moments : [])
        .map((m) => ({ t: +m.t || 0, desc: String(m.desc || '').slice(0, 160) }))
        .slice(0, 10),
    };
  } catch (_) {
    return { videoType: 'unknown', hasFacecam: false, moments: [] };
  }
}

export function parseJSON(s) {
  if (!s) return null;
  try { return JSON.parse(s); } catch (_) {}
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch (_) {} }
  return null;
}

/* ---- word → chunk / silence, ported from editor.py ---- */

// _chunks_from_words: group words into ~8-14s sentence-ish transcript blocks.
export function chunksFromWords(words, duration) {
  const chunks = [];
  let active = [];
  let chunkStart = null;
  const punct = new Set(['.', '?', '!']);
  for (const w of words) {
    if (chunkStart === null) chunkStart = w.start;
    active.push(w);
    const text = active.map((x) => x.text).join(' ').trim();
    const longEnough = w.end - chunkStart >= 8.0;
    const sentenceEnd = [...punct].some((mk) => w.text.endsWith(mk));
    const tooLong = w.end - chunkStart >= 14.0;
    if ((longEnough && sentenceEnd) || tooLong) {
      chunks.push({ id: 'transcript-' + (chunks.length + 1), start: chunkStart, end: w.end, text });
      active = []; chunkStart = null;
    }
  }
  if (active.length && chunkStart !== null) {
    chunks.push({
      id: 'transcript-' + (chunks.length + 1),
      start: chunkStart,
      end: active[active.length - 1].end,
      text: active.map((x) => x.text).join(' ').trim(),
    });
  }
  if (!chunks.length && duration > 0) {
    chunks.push({ id: 'transcript-1', start: 0, end: duration, text: 'No speech detected.' });
  }
  return chunks.slice(0, 80);
}

// _silences_from_words: gaps >= 0.65s between words, plus a trailing gap.
export function silencesFromWords(words, duration) {
  const silences = [];
  let lastEnd = 0.0;
  for (const w of words) {
    const gap = w.start - lastEnd;
    if (gap >= 0.65) {
      silences.push({ id: 'silence-' + (silences.length + 1), start: lastEnd, end: w.start, duration: gap });
    }
    lastEnd = Math.max(lastEnd, w.end);
  }
  const tailGap = duration - lastEnd;
  if (tailGap >= 0.9) {
    silences.push({ id: 'silence-' + (silences.length + 1), start: lastEnd, end: duration, duration: tailGap });
  }
  return silences.slice(0, 120);
}

export function jsonResponse(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}
