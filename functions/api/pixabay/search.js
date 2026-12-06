import { json } from '../../_lib/firebaseAuth.js';

const IMAGE_ENDPOINT = 'https://pixabay.com/api/';
const VIDEO_ENDPOINT = 'https://pixabay.com/api/videos/';
const ALLOWED_ORIENTATION = new Set(['all', 'horizontal', 'vertical']);
const ALLOWED_ORDER = new Set(['popular', 'latest']);

function cleanQuery(q) {
  return String(q || '').replace(/[^\p{L}\p{N}\s,'"._-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 90);
}

function intParam(v, fallback, min, max) {
  const n = parseInt(v, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function imageItem(hit) {
  return {
    id: String(hit.id),
    type: 'photo',
    title: hit.tags || 'Pixabay photo',
    thumb: hit.webformatURL,
    preview: hit.largeImageURL || hit.webformatURL,
    download: hit.largeImageURL || hit.fullHDURL || hit.webformatURL,
    width: hit.imageWidth || hit.webformatWidth || 0,
    height: hit.imageHeight || hit.webformatHeight || 0,
    user: hit.user || 'Pixabay creator',
    userUrl: hit.user_id ? `https://pixabay.com/users/${encodeURIComponent(hit.user || '')}-${hit.user_id}/` : 'https://pixabay.com/',
    pageUrl: hit.pageURL,
    tags: String(hit.tags || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 5),
    likes: hit.likes || 0,
    downloads: hit.downloads || 0,
  };
}

function bestVideo(hit) {
  const videos = hit.videos || {};
  return videos.medium || videos.small || videos.tiny || videos.large || {};
}

function videoItem(hit) {
  const video = bestVideo(hit);
  return {
    id: String(hit.id),
    type: 'video',
    title: hit.tags || 'Pixabay video',
    thumb: hit.picture_id ? `https://i.vimeocdn.com/video/${hit.picture_id}_640x360.jpg` : '',
    preview: video.url || '',
    download: video.url || '',
    width: video.width || 0,
    height: video.height || 0,
    duration: hit.duration || 0,
    user: hit.user || 'Pixabay creator',
    userUrl: hit.user_id ? `https://pixabay.com/users/${encodeURIComponent(hit.user || '')}-${hit.user_id}/` : 'https://pixabay.com/',
    pageUrl: hit.pageURL,
    tags: String(hit.tags || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 5),
    likes: hit.likes || 0,
    views: hit.views || 0,
  };
}

export async function onRequestGet({ request, env }) {
  const key = env && env.PIXABAY_API_KEY;
  if (!key) return json({ error: 'Pixabay is not configured.' }, 500);

  const url = new URL(request.url);
  const type = url.searchParams.get('type') === 'videos' ? 'videos' : 'photos';
  const q = cleanQuery(url.searchParams.get('q')) || (type === 'videos' ? 'cinematic b roll' : 'editorial workspace');
  const page = intParam(url.searchParams.get('page'), 1, 1, 200);
  const perPage = intParam(url.searchParams.get('per_page'), 24, 8, 48);
  const orientation = ALLOWED_ORIENTATION.has(url.searchParams.get('orientation')) ? url.searchParams.get('orientation') : 'all';
  const order = ALLOWED_ORDER.has(url.searchParams.get('order')) ? url.searchParams.get('order') : 'popular';

  const upstream = new URL(type === 'videos' ? VIDEO_ENDPOINT : IMAGE_ENDPOINT);
  upstream.searchParams.set('key', key);
  upstream.searchParams.set('q', q);
  upstream.searchParams.set('page', String(page));
  upstream.searchParams.set('per_page', String(perPage));
  upstream.searchParams.set('safesearch', 'true');
  upstream.searchParams.set('order', order);
  if (orientation !== 'all') upstream.searchParams.set('orientation', orientation);
  if (type === 'photos') upstream.searchParams.set('image_type', 'photo');

  try {
    const res = await fetch(upstream.toString(), {
      headers: { Accept: 'application/json' },
      cf: { cacheTtl: 180, cacheEverything: true },
    });
    const body = await res.text();
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      data = null;
    }
    if (!res.ok || !data) {
      const message = (data && (data.message || data.error)) || body.trim() || 'Pixabay request failed.';
      const status = /rate.?limit/i.test(message) ? 429 : (res.ok ? 502 : res.status);
      return json({ error: message }, status);
    }
    const hits = Array.isArray(data.hits) ? data.hits : [];
    return json({
      type,
      query: q,
      page,
      perPage,
      total: data.totalHits || data.total || 0,
      license: 'Pixabay Content License',
      source: 'Pixabay',
      sourceUrl: 'https://pixabay.com/',
      items: hits.map(type === 'videos' ? videoItem : imageItem).filter((item) => item.thumb || item.preview),
    });
  } catch (err) {
    return json({ error: (err && err.message) || 'Could not reach Pixabay.' }, 502);
  }
}
