/* =====================================================================
   Resend email helpers for Cloudflare Pages Functions.

   Email delivery must never break the core invite flow: if Resend is not
   configured or rejects a message, the API returns a copyable invite link
   so the team admin can still get the person connected.
   ===================================================================== */

const DEFAULT_FROM = 'Unstunted Teams <team@unstunted.net>';

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
  }[c]));
}

function roleLabel(role) {
  const labels = {
    editor: 'Editor',
    reviewer: 'Reviewer',
    client: 'Client guest',
    viewer: 'Viewer',
  };
  return labels[role] || 'Team member';
}

function fmtDate(ms) {
  try {
    return new Date(ms).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch (_) {
    return '14 days';
  }
}

function buildTeamInviteEmail({ teamName, inviteUrl, role, inviterName, expiresAt }) {
  const safeTeam = esc(teamName || 'your team');
  const safeUrl = esc(inviteUrl);
  const safeRole = esc(roleLabel(role));
  const safeInviter = esc(inviterName || 'Your team admin');
  const safeExpires = esc(fmtDate(expiresAt));
  const subject = `Join ${teamName || 'your team'} on Unstunted`;
  const text = [
    `${inviterName || 'Your team admin'} invited you to join ${teamName || 'their team'} on Unstunted as ${roleLabel(role)}.`,
    '',
    'Open your secure invitation link to create your account or sign in:',
    inviteUrl,
    '',
    `This invite expires on ${fmtDate(expiresAt)}.`,
  ].join('\n');
  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(subject)}</title>
</head>
<body style="margin:0;background:#f5f8fc;color:#0f172a;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;">${safeInviter} invited you to ${safeTeam} on Unstunted.</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f8fc;padding:36px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #e6edf5;border-radius:26px;overflow:hidden;box-shadow:0 24px 70px rgba(15,23,42,.10);">
          <tr>
            <td style="padding:30px 30px 20px;background:linear-gradient(135deg,#ffffff 0%,#f4f8ff 54%,#eefcff 100%);border-bottom:1px solid #e8eef7;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="font-size:18px;font-weight:800;letter-spacing:-.02em;color:#0f172a;">Unstunted</td>
                  <td align="right">
                    <span style="display:inline-block;border-radius:999px;background:#ecfdf3;color:#087443;font-size:12px;font-weight:800;padding:8px 11px;">Secure team invite</span>
                  </td>
                </tr>
              </table>
              <h1 style="margin:30px 0 10px;font-size:34px;line-height:1.04;letter-spacing:-.045em;color:#0f172a;">You are invited to ${safeTeam}.</h1>
              <p style="margin:0;font-size:15px;line-height:1.65;color:#667085;">${safeInviter} added you as <strong style="color:#0f172a;">${safeRole}</strong>. Create your own account or sign in with this email, then Unstunted connects you to the workspace automatically.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 30px 30px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:24px;">
                <tr>
                  <td style="width:42px;">
                    <div style="width:42px;height:42px;border-radius:14px;background:#eef4ff;color:#2f6bff;text-align:center;line-height:42px;font-size:20px;font-weight:800;">1</div>
                  </td>
                  <td style="padding-left:12px;">
                    <div style="font-size:13px;font-weight:800;color:#0f172a;">Open the secure link</div>
                    <div style="font-size:12.5px;color:#667085;line-height:1.5;">The invite is locked to this email and expires ${safeExpires}.</div>
                  </td>
                </tr>
                <tr><td colspan="2" style="height:12px;"></td></tr>
                <tr>
                  <td style="width:42px;">
                    <div style="width:42px;height:42px;border-radius:14px;background:#eefcff;color:#098fa3;text-align:center;line-height:42px;font-size:20px;font-weight:800;">2</div>
                  </td>
                  <td style="padding-left:12px;">
                    <div style="font-size:13px;font-weight:800;color:#0f172a;">Connect your own account</div>
                    <div style="font-size:12.5px;color:#667085;line-height:1.5;">Your edits, reviews, downloads, and approvals stay attributed to you.</div>
                  </td>
                </tr>
              </table>
              <a href="${safeUrl}" style="display:block;text-align:center;background:#0f172a;color:#ffffff;text-decoration:none;border-radius:14px;padding:15px 18px;font-size:14px;font-weight:800;box-shadow:0 16px 36px rgba(15,23,42,.18);">Join ${safeTeam}</a>
              <p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:#98a2b3;text-align:center;">If the button does not work, copy and paste this link into your browser:<br><span style="color:#667085;word-break:break-all;">${safeUrl}</span></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  return { subject, text, html };
}

export async function sendTeamInviteEmail(env, invite) {
  const key = env && env.RESEND_API_KEY;
  if (!key) return { sent: false, reason: 'missing_api_key' };

  const message = buildTeamInviteEmail(invite);
  const payload = {
    from: (env && env.RESEND_FROM_EMAIL) || DEFAULT_FROM,
    to: [invite.to],
    subject: message.subject,
    html: message.html,
    text: message.text,
  };

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch (_) { body = { message: text }; }
  if (!res.ok) {
    const err = new Error((body && (body.message || body.error)) || 'Resend email failed');
    err.status = res.status;
    err.provider = body;
    throw err;
  }
  return { sent: true, id: body && body.id };
}
