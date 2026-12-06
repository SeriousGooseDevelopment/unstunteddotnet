const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Range, Content-Type',
  'Access-Control-Expose-Headers': 'Accept-Ranges, Content-Length, Content-Range',
  'Accept-Ranges': 'bytes',
  'Cache-Control': 'public, max-age=31536000, immutable',
};

function requestedRange(value, size) {
  if (!value) return null;
  const match = /^bytes=(\d+)-(\d*)$/.exec(value.trim());
  if (!match) return null;
  const offset = Number(match[1]);
  const end = match[2] ? Number(match[2]) : size - 1;
  if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(end) || offset > end || offset >= size) return null;
  return { offset, length: Math.min(end, size - 1) - offset + 1 };
}

export async function onRequest({ request, env }) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405, headers: { ...cors, Allow: 'GET, HEAD, OPTIONS' } });
  }
  if (!env.AUDIO_BUCKET) return new Response('Audio storage is not configured', { status: 503, headers: cors });

  let key;
  try {
    key = new URL(request.url).pathname.slice('/audio/'.length).split('/').map(decodeURIComponent).join('/');
  } catch {
    return new Response('Bad Request', { status: 400, headers: cors });
  }
  if (!key || key.split('/').some(part => !part || part === '.' || part === '..')) {
    return new Response('Bad Request', { status: 400, headers: cors });
  }

  try {
    const metadata = await env.AUDIO_BUCKET.head(key);
    if (!metadata) return new Response('Not Found', { status: 404, headers: cors });
    const rangeHeader = request.headers.get('Range');
    const range = requestedRange(rangeHeader, metadata.size);
    if (rangeHeader && !range) return new Response(null, { status: 416, headers: { ...cors, 'Content-Range': `bytes */${metadata.size}` } });

    const object = request.method === 'HEAD'
      ? null
      : await env.AUDIO_BUCKET.get(key, range ? { range } : undefined);
    const headers = new Headers(cors);
    headers.set('Content-Type', metadata.httpMetadata?.contentType || 'audio/mpeg');
    headers.set('Content-Length', String(range?.length ?? metadata.size));
    if (range) headers.set('Content-Range', `bytes ${range.offset}-${range.offset + range.length - 1}/${metadata.size}`);
    return new Response(object?.body ?? null, { status: range ? 206 : 200, headers });
  } catch {
    return new Response('Audio unavailable', { status: 502, headers: cors });
  }
}
