/* =====================================================================
   Firebase ID token verification — dependency-free, runs on Workers.

   Verifies the same tokens the production unstuntedsfx.net site issues
   (Firebase project unstuntedsfx-82eb1), so a signed-in editor there is
   the same account here. No Admin SDK (needs Node APIs Workers doesn't
   have) — instead we fetch Google's public JWKS and check the RS256
   signature ourselves with Web Crypto, then validate the standard
   Firebase claims (iss/aud/exp/iat/auth_time/sub).
   ===================================================================== */

const PROJECT_ID = 'unstuntedsfx-82eb1';
const ISSUER = 'https://securetoken.google.com/' + PROJECT_ID;
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const JWKS_TTL_MS = 6 * 60 * 60 * 1000; // Google rotates these every few hours

let cachedKeys = null;
let cachedAt = 0;

function b64urlToBytes(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function b64urlToJSON(s) {
  return JSON.parse(new TextDecoder().decode(b64urlToBytes(s)));
}

async function getKeys() {
  const now = Date.now();
  if (cachedKeys && now - cachedAt < JWKS_TTL_MS) return cachedKeys;
  const res = await fetch(JWKS_URL);
  if (!res.ok) throw new Error('Could not fetch Firebase JWKS');
  const data = await res.json();
  cachedKeys = data.keys || [];
  cachedAt = now;
  return cachedKeys;
}

async function importKey(jwk) {
  return crypto.subtle.importKey(
    'jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']
  );
}

/** Verifies a Firebase ID token string. Returns claims or null (never throws). */
export async function verifyFirebaseToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [h, p, s] = parts;

  let header, payload;
  try { header = b64urlToJSON(h); payload = b64urlToJSON(p); } catch (_) { return null; }
  if (header.alg !== 'RS256' || !header.kid) return null;

  let keys;
  try { keys = await getKeys(); } catch (_) { return null; }
  const jwk = keys.find(k => k.kid === header.kid);
  if (!jwk) return null;

  let key, valid;
  try {
    key = await importKey(jwk);
    valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5', key, b64urlToBytes(s), new TextEncoder().encode(h + '.' + p)
    );
  } catch (_) { return null; }
  if (!valid) return null;

  const now = Math.floor(Date.now() / 1000);
  const skew = 300; // 5 min clock-skew tolerance
  if (payload.iss !== ISSUER) return null;
  if (payload.aud !== PROJECT_ID) return null;
  if (typeof payload.exp !== 'number' || payload.exp < now) return null;
  if (typeof payload.iat !== 'number' || payload.iat > now + skew) return null;
  if (typeof payload.auth_time !== 'number' || payload.auth_time > now + skew) return null;
  if (!payload.sub || typeof payload.sub !== 'string') return null;

  return {
    uid: payload.sub,
    email: payload.email || null,
    emailVerified: !!payload.email_verified,
    name: payload.name || null,
    picture: payload.picture || null,
  };
}

/** Reads + verifies the Bearer token off a Request. Returns claims or null. */
export async function requireUser(request) {
  const header = request.headers.get('Authorization') || '';
  const m = header.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  return verifyFirebaseToken(m[1]);
}

export const json = (o, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export const unauthorized = () => json({ error: 'Sign in required' }, 401);
