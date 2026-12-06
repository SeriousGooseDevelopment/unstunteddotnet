/* =====================================================================
   GET  /api/billing/status   (Authorization: Bearer <firebase token>)
   → { plan, status, seats, currentPeriodEnd }   (defaults to Free)

   POST /api/billing/status   (body: { return_url? })
   → { url }  — a Stripe Billing Portal link so the user can manage/cancel.
   ===================================================================== */

import { requireUser, json, unauthorized } from '../../_lib/firebaseAuth.js';
import { stripe } from '../../_lib/stripe.js';

export async function onRequestGet({ request, env }) {
  const user = await requireUser(request);
  if (!user) return unauthorized();
  let row = null;
  try {
    const { results } = await env.DB.prepare('SELECT * FROM subscriptions WHERE owner_uid = ?').bind(user.uid).all();
    row = results && results[0];
  } catch (_) {}
  const active = row && ['active', 'trialing', 'past_due'].includes(row.status);
  return json({
    plan: active ? row.plan : 'free',
    status: (row && row.status) || 'none',
    seats: (row && row.seats) || 1,
    currentPeriodEnd: (row && row.current_period_end) || null,
  });
}

export async function onRequestPost({ request, env }) {
  if (!env.STRIPE_SECRET_KEY) return json({ error: 'Billing not configured' }, 200);
  const user = await requireUser(request);
  if (!user) return unauthorized();
  let customerId = null;
  try {
    const { results } = await env.DB.prepare('SELECT stripe_customer_id FROM subscriptions WHERE owner_uid = ?').bind(user.uid).all();
    customerId = results && results[0] && results[0].stripe_customer_id;
  } catch (_) {}
  if (!customerId) return json({ error: 'No subscription to manage yet.' }, 400);
  let body; try { body = await request.json(); } catch (_) { body = {}; }
  const origin = new URL(request.url).origin;
  try {
    const portal = await stripe(env, 'billing_portal/sessions', {
      customer: customerId,
      return_url: body.return_url || origin + '/pricing',
    });
    return json({ url: portal.url });
  } catch (e) {
    return json({ error: (e && e.message) || 'Could not open billing portal.' }, 200);
  }
}
