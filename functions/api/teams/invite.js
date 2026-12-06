/* =====================================================================
   POST /api/teams/invite   (team owner only)
   body: { email, role, projectId?, team? }
   Creates an invited member row, sends the private accept link through
   Resend, and still returns the link as a safe fallback.
   ===================================================================== */

import { json } from '../../_lib/firebaseAuth.js';
import { requireTeamRole, tid, writeAudit } from '../../_lib/teamAuth.js';
import { sendTeamInviteEmail } from '../../_lib/email.js';

const INVITABLE = ['editor', 'reviewer', 'client', 'viewer']; // the plan buyer stays the only team admin

export async function onRequestPost({ request, env }) {
  let body; try { body = await request.json(); } catch (_) { body = {}; }
  const ctx = await requireTeamRole(request, env, ['owner'], { teamId: body.team || undefined });
  if (ctx instanceof Response) return ctx;
  const { team, member, entitlements } = ctx;

  const email = String(body.email || '').trim().toLowerCase();
  const role = String(body.role || 'editor');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'A valid email is required.' }, 400);
  if (!INVITABLE.includes(role)) return json({ error: 'Invalid role.' }, 400);
  // advancedRoles gate: reviewer/client guest access needs the entitlement.
  if ((role === 'reviewer' || role === 'client') && !entitlements.guestReviewers) {
    return json({ error: 'no_entitlement', message: 'Guest reviewers require the Team Pro plan.' }, 402);
  }

  const existingMember = await env.DB.prepare(
    'SELECT status FROM team_members WHERE team_id = ? AND email = ? LIMIT 1'
  ).bind(team.id, email).all();
  if (existingMember.results && existingMember.results[0] && existingMember.results[0].status === 'active') {
    return json({ error: 'already_member', message: 'That person is already active in this team.' }, 409);
  }

  // Seat check (active + invited count against seatLimit).
  if (entitlements.seatLimit >= 0) {
    const c = await env.DB.prepare(
      "SELECT COUNT(*) n FROM team_members WHERE team_id = ? AND status != 'removed'"
    ).bind(team.id).all();
    const used = (c.results && c.results[0] && c.results[0].n) || 0;
    if (used >= entitlements.seatLimit) {
      return json({ error: 'seat_limit', code: 'seat_limit',
        message: `You’ve used all ${entitlements.seatLimit} seats. Upgrade or remove a member to invite more.` }, 402);
    }
  }

  const now = Date.now();
  const token = tid('inv') + '_' + crypto.getRandomValues(new Uint32Array(2)).join('');
  const expiresAt = now + 14 * 24 * 60 * 60 * 1000;
  try {
    await env.DB.prepare(
      `INSERT INTO team_members (id, team_id, uid, email, name, role, status, invite_token, invite_expires_at, invited_by, created_at, updated_at)
       VALUES (?, ?, NULL, ?, NULL, ?, 'invited', ?, ?, ?, ?, ?)
       ON CONFLICT(team_id, email) DO UPDATE SET
         role = excluded.role,
         uid = NULL,
         status = 'invited',
         invite_token = excluded.invite_token,
         invite_expires_at = excluded.invite_expires_at,
         invited_by = excluded.invited_by,
         updated_at = excluded.updated_at
         WHERE team_members.status != 'active'`
    ).bind(tid('mem'), team.id, email, role, token, expiresAt, member.uid, now, now).run();
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 500);
  }

  const origin = new URL(request.url).origin;
  const inviteUrl = origin + '/team-invite.html?token=' + encodeURIComponent(token);
  let delivery = { sent: false, reason: 'not_attempted' };
  try {
    delivery = await sendTeamInviteEmail(env, {
      to: email,
      teamName: team.name,
      inviteUrl,
      role,
      inviterName: member.name || member.email || 'Your team admin',
      expiresAt,
    });
  } catch (e) {
    delivery = {
      sent: false,
      reason: 'provider_error',
      message: String((e && e.message) || e || 'Email could not be sent.'),
    };
  }

  await writeAudit(env, team.id, member.uid, 'member.invited', 'member', email, { role, emailSent: !!delivery.sent });
  return json({
    ok: true,
    email,
    role,
    status: 'invited',
    inviteUrl,
    expiresAt,
    teamName: team.name,
    emailSent: !!delivery.sent,
    emailId: delivery.sent ? delivery.id : null,
    emailError: delivery.sent ? null : 'Email delivery is not ready yet. Copy the secure link to send it manually.',
  }, 201);
}
