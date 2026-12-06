/* =====================================================================
   /api/teams/invite/:token

   GET  -> public invite preview for the accept page.
   POST -> signed-in invited user accepts and becomes an active member.
   The invite is still locked to the email address the admin invited.
   ===================================================================== */

import { requireUser, json } from '../../../_lib/firebaseAuth.js';
import { writeAudit } from '../../../_lib/teamAuth.js';

async function loadInvite(env, token) {
  if (!token) return null;
  const { results } = await env.DB.prepare(
    `SELECT m.id, m.team_id, m.uid, m.email, m.name, m.role, m.status, m.invite_expires_at,
            t.name AS team_name, t.plan, t.status AS team_status
       FROM team_members m JOIN teams t ON t.id = m.team_id
      WHERE m.invite_token = ? LIMIT 1`
  ).bind(token).all();
  return results && results[0];
}

function publicInvite(invite) {
  const expired = invite.invite_expires_at && invite.invite_expires_at < Date.now();
  return {
    ok: !expired && invite.status !== 'removed' && invite.team_status === 'active',
    email: invite.email,
    role: invite.role,
    status: invite.status,
    team: { id: invite.team_id, name: invite.team_name, plan: invite.plan },
    expiresAt: invite.invite_expires_at || null,
    expired: !!expired,
  };
}

export async function onRequestGet({ params, env }) {
  if (!env.DB) return json({ error: 'D1 binding (DB) not configured' }, 500);
  const invite = await loadInvite(env, params.token);
  if (!invite) return json({ error: 'invite_not_found', message: 'This invitation link is not valid.' }, 404);
  return json(publicInvite(invite));
}

export async function onRequestPost({ request, params, env }) {
  if (!env.DB) return json({ error: 'D1 binding (DB) not configured' }, 500);
  const user = await requireUser(request);
  if (!user) return json({ error: 'Sign in required' }, 401);

  const invite = await loadInvite(env, params.token);
  if (!invite) return json({ error: 'invite_not_found', message: 'This invitation link is not valid.' }, 404);
  if (invite.status === 'removed') return json({ error: 'invite_revoked', message: 'This invitation has been revoked.' }, 403);
  if (invite.team_status !== 'active') return json({ error: 'team_inactive', message: 'This team is not active.' }, 403);
  if (invite.invite_expires_at && invite.invite_expires_at < Date.now()) {
    return json({ error: 'invite_expired', message: 'This invitation has expired. Ask the team admin for a new link.' }, 410);
  }

  const invitedEmail = String(invite.email || '').toLowerCase();
  const signedEmail = String(user.email || '').toLowerCase();
  if (!signedEmail || signedEmail !== invitedEmail) {
    return json({
      error: 'email_mismatch',
      message: `This invitation is for ${invitedEmail}. Sign in with that email to join the team.`,
      invitedEmail,
      signedEmail,
    }, 409);
  }

  const now = Date.now();
  let body = {};
  try { body = await request.json(); } catch (_) {}
  const name = String(body.name || user.name || '').trim().slice(0, 120) || null;

  await env.DB.prepare(
    `UPDATE team_members
        SET uid = ?, name = COALESCE(?, name), status = 'active', accepted_at = COALESCE(accepted_at, ?), updated_at = ?
      WHERE id = ?`
  ).bind(user.uid, name, now, now, invite.id).run();

  await writeAudit(env, invite.team_id, user.uid, 'member.accepted_invite', 'member', invite.id, { email: signedEmail, role: invite.role });

  return json({
    ok: true,
    team: { id: invite.team_id, name: invite.team_name, plan: invite.plan },
    role: invite.role,
  });
}
