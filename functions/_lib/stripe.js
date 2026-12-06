/* =====================================================================
   Minimal Stripe REST client for Cloudflare Workers (no SDK, no deps).

   Stripe's API is form-encoded. This helper does authed form POSTs and
   verifies webhook signatures with Web Crypto (HMAC-SHA256), matching
   Stripe's `t=...,v1=...` Stripe-Signature scheme.
   ===================================================================== */

// Encode a (possibly nested) object as application/x-www-form-urlencoded,
// using Stripe's bracket syntax:  a[b]=c , items[0][price]=x
export function stripeForm(obj, prefix) {
  const parts = [];
  const add = (k, v) => {
    const key = prefix ? `${prefix}[${k}]` : k;
    if (v === undefined || v === null) return;
    if (Array.isArray(v)) {
      v.forEach((item, i) => {
        if (item && typeof item === 'object') parts.push(stripeForm(item, `${key}[${i}]`));
        else parts.push(`${encodeURIComponent(`${key}[${i}]`)}=${encodeURIComponent(item)}`);
      });
    } else if (v && typeof v === 'object') {
      parts.push(stripeForm(v, key));
    } else {
      parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(v)}`);
    }
  };
  for (const k in obj) add(k, obj[k]);
  return parts.filter(Boolean).join('&');
}

export async function stripe(env, path, params, method = 'POST') {
  const key = env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('STRIPE_SECRET_KEY not configured');
  const init = {
    method,
    headers: { Authorization: 'Bearer ' + key },
  };
  if (params && method !== 'GET') {
    init.headers['Content-Type'] = 'application/x-www-form-urlencoded';
    init.body = stripeForm(params);
  }
  const r = await fetch('https://api.stripe.com/v1/' + path, init);
  const j = await r.json();
  if (!r.ok) throw new Error((j && j.error && j.error.message) || 'Stripe ' + r.status);
  return j;
}

// Verify a Stripe webhook signature. Returns true/false (never throws).
export async function verifyStripeSignature(payload, sigHeader, secret, toleranceSec = 300) {
  try {
    const parts = {};
    (sigHeader || '').split(',').forEach((kv) => {
      const i = kv.indexOf('=');
      if (i > 0) parts[kv.slice(0, i).trim()] = kv.slice(i + 1).trim();
    });
    const t = parts.t, v1 = parts.v1;
    if (!t || !v1) return false;
    if (toleranceSec && Math.abs(Math.floor(Date.now() / 1000) - Number(t)) > toleranceSec) return false;
    const enc = new TextEncoder();
    const cryptoKey = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const sigBuf = await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(t + '.' + payload));
    const hex = [...new Uint8Array(sigBuf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    if (hex.length !== v1.length) return false;
    let diff = 0;
    for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ v1.charCodeAt(i);
    return diff === 0;
  } catch (_) {
    return false;
  }
}

// plan id (from the pricing page) → the env var holding its Stripe price id
export const PLAN_PRICE_ENV = {
  creator: 'STRIPE_PRICE_CREATOR',
  professional: 'STRIPE_PRICE_PRO',
  team_starter: 'STRIPE_PRICE_TEAM_STARTER',
  team_pro: 'STRIPE_PRICE_TEAM_PRO',
};
