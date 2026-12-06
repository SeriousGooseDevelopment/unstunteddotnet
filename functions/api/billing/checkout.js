/* =====================================================================
   POST /api/billing/checkout   (Authorization: Bearer <firebase token>)
   Body: { plan, seats?, interval? }

   Creates a Stripe Checkout Session (subscription mode) for the signed-in
   user and returns { url } to redirect to. Team plans are per-seat, so
   `seats` becomes the line-item quantity.
   ===================================================================== */

import { requireUser, json, unauthorized } from '../../_lib/firebaseAuth.js';
import { stripe, PLAN_PRICE_ENV } from '../../_lib/stripe.js';

export async function onRequestPost({ request, env }) {
  if (!env.STRIPE_SECRET_KEY) return json({ error: 'Billing is not configured yet.' }, 200);
  const user = await requireUser(request);
  if (!user) return unauthorized();

  let body;
  try { body = await request.json(); } catch (_) { body = {}; }
  const plan = String(body.plan || '');
  const seats = Math.max(1, Math.min(500, parseInt(body.seats, 10) || 1));

  const envVar = PLAN_PRICE_ENV[plan];
  const priceId = envVar && env[envVar];
  if (!priceId) return json({ error: 'Unknown or unconfigured plan: ' + plan }, 400);

  const origin = new URL(request.url).origin;

  // reuse an existing Stripe customer for this uid if we have one
  let customerId = null;
  try {
    const { results } = await env.DB.prepare('SELECT stripe_customer_id FROM subscriptions WHERE owner_uid = ?').bind(user.uid).all();
    customerId = results && results[0] && results[0].stripe_customer_id;
  } catch (_) {}

  const params = {
    mode: 'subscription',
    client_reference_id: user.uid,
    allow_promotion_codes: true,
    success_url: origin + '/ai-edit?checkout=success',
    cancel_url: origin + '/pricing?checkout=cancel',
    line_items: [{ price: priceId, quantity: seats }],
    'subscription_data[metadata][uid]': user.uid,
    'subscription_data[metadata][plan]': plan,
    'metadata[uid]': user.uid,
    'metadata[plan]': plan,
  };
  if (customerId) params.customer = customerId;
  else if (user.email) params.customer_email = user.email;

  try {
    const session = await stripe(env, 'checkout/sessions', params);
    return json({ url: session.url, id: session.id });
  } catch (e) {
    return json({ error: (e && e.message) || 'Could not start checkout.' }, 200);
  }
}
