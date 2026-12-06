/* =====================================================================
   POST /api/billing/webhook   (called by Stripe, no user auth)

   Verifies the Stripe signature, then upserts the user's subscription
   into D1 so the app can "verify the purchase" and unlock features.
   The uid rides along in client_reference_id / subscription metadata.
   ===================================================================== */

import { stripe, verifyStripeSignature } from '../../_lib/stripe.js';
import { planHasTeam } from '../../_lib/plans.js';

function j(o, s = 200) { return new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json' } }); }

function tid(p) {
  const r = crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 20) : (Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
  return p + '_' + r;
}

/* Keep the team workspace in sync with the subscription:
   - team plan  → ensure an active team exists (owner = uid) and its plan matches
   - non-team / canceled → suspend any team this uid owns (access drops immediately) */
async function syncTeam(env, uid, plan, active, email) {
  if (!uid) return;
  const now = Date.now();
  try {
    const owned = await env.DB.prepare("SELECT id FROM teams WHERE owner_uid = ? LIMIT 1").bind(uid).all();
    const teamId = owned.results && owned.results[0] && owned.results[0].id;

    if (active && planHasTeam(plan)) {
      if (teamId) {
        await env.DB.prepare("UPDATE teams SET plan = ?, status = 'active', updated_at = ? WHERE id = ?").bind(plan, now, teamId).run();
      } else {
        const id = tid('team');
        await env.DB.prepare(
          `INSERT INTO teams (id, name, slug, owner_uid, plan, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 'active', ?, ?)`
        ).bind(id, 'My Team', 'my-team', uid, plan, now, now).run();
        await env.DB.prepare(
          `INSERT INTO team_members (id, team_id, uid, email, name, role, status, invited_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, NULL, 'owner', 'active', ?, ?, ?)`
        ).bind(tid('mem'), id, uid, (email || '').toLowerCase(), uid, now, now).run();
      }
    } else if (teamId) {
      // Subscription lapsed or moved to an individual plan — suspend the workspace.
      await env.DB.prepare("UPDATE teams SET status = 'suspended', updated_at = ? WHERE id = ?").bind(now, teamId).run();
    }
  } catch (_) {}
}

async function upsert(env, row) {
  const now = Date.now();
  await env.DB.prepare(
    `INSERT INTO subscriptions (owner_uid, plan, status, stripe_customer_id, stripe_subscription_id, price_id, seats, current_period_end, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(owner_uid) DO UPDATE SET
       plan=excluded.plan, status=excluded.status,
       stripe_customer_id=COALESCE(excluded.stripe_customer_id, subscriptions.stripe_customer_id),
       stripe_subscription_id=COALESCE(excluded.stripe_subscription_id, subscriptions.stripe_subscription_id),
       price_id=COALESCE(excluded.price_id, subscriptions.price_id),
       seats=excluded.seats, current_period_end=excluded.current_period_end, updated_at=excluded.updated_at`
  ).bind(row.uid, row.plan, row.status, row.customer || null, row.subscription || null, row.price || null, row.seats || 1, row.periodEnd || null, now).run();
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return j({ error: 'DB not configured' }, 500);
  const secret = env.STRIPE_WEBHOOK_SECRET;
  const sig = request.headers.get('stripe-signature');
  const payload = await request.text();

  if (!secret || !(await verifyStripeSignature(payload, sig, secret))) {
    return new Response('Invalid signature', { status: 400 });
  }

  let event;
  try { event = JSON.parse(payload); } catch (_) { return new Response('Bad payload', { status: 400 }); }
  const obj = event.data && event.data.object;

  try {
    if (event.type === 'checkout.session.completed') {
      const uid = obj.client_reference_id || (obj.metadata && obj.metadata.uid);
      const plan = (obj.metadata && obj.metadata.plan) || 'creator';
      if (uid && obj.subscription) {
        // pull the subscription to get status, price, seats, period end
        let sub = null;
        try { sub = await stripe(env, 'subscriptions/' + obj.subscription, null, 'GET'); } catch (_) {}
        const item = sub && sub.items && sub.items.data && sub.items.data[0];
        const subStatus = (sub && sub.status) || 'active';
        await upsert(env, {
          uid, plan,
          status: subStatus,
          customer: obj.customer,
          subscription: obj.subscription,
          price: item && item.price && item.price.id,
          seats: (item && item.quantity) || 1,
          periodEnd: sub && sub.current_period_end,
        });
        await syncTeam(env, uid, plan, ['active', 'trialing', 'past_due'].includes(subStatus), obj.customer_details && obj.customer_details.email);
      }
    } else if (event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.created') {
      const uid = obj.metadata && obj.metadata.uid;
      const plan = (obj.metadata && obj.metadata.plan) || 'creator';
      const item = obj.items && obj.items.data && obj.items.data[0];
      const active = ['active', 'trialing', 'past_due'].includes(obj.status);
      if (uid) {
        await upsert(env, {
          uid, plan: active ? plan : 'free', status: obj.status,
          customer: obj.customer, subscription: obj.id,
          price: item && item.price && item.price.id,
          seats: (item && item.quantity) || 1,
          periodEnd: obj.current_period_end,
        });
        await syncTeam(env, uid, plan, active);
      }
    } else if (event.type === 'customer.subscription.deleted') {
      const uid = obj.metadata && obj.metadata.uid;
      if (uid) {
        await upsert(env, { uid, plan: 'free', status: 'canceled', customer: obj.customer, subscription: obj.id, seats: 1 });
        await syncTeam(env, uid, 'free', false);
      }
    }
  } catch (e) {
    return new Response('Handler error: ' + (e && e.message), { status: 500 });
  }
  return j({ received: true });
}
