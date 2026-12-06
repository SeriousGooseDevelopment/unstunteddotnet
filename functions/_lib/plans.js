/* =====================================================================
   Plans, limits, and usage — the single source of truth for what a
   signed-in account is allowed to do. Everyone is 'free' until a Stripe
   subscription grants otherwise (subscriptions table). Limits use -1 for
   "unlimited" so they JSON-serialize cleanly.
   ===================================================================== */

/* Individual limits (unchanged for free/creator/professional). Team plans
   carry team-workspace limits too. `-1` = unlimited. */
export const PLAN_LIMITS = {
  free:         { label: 'Free',         projects: 3,  storageGB: 5,    aiEditMinutes: 30,  maxExportP: 720,  watermark: true  },
  creator:      { label: 'Creator',      projects: -1, storageGB: 250,  aiEditMinutes: 600, maxExportP: 1080, watermark: false },
  professional: { label: 'Professional', projects: -1, storageGB: 1000, aiEditMinutes: -1,  maxExportP: 2160, watermark: false },
  team_starter: { label: 'Team Starter', projects: -1, storageGB: 100,  aiEditMinutes: 600, maxExportP: 1080, watermark: false },
  team_pro:     { label: 'Team Pro',     projects: -1, storageGB: 2000, aiEditMinutes: -1,  maxExportP: 2160, watermark: false },
  enterprise:   { label: 'Enterprise',   projects: -1, storageGB: -1,   aiEditMinutes: -1,  maxExportP: 2160, watermark: false },
};

/* Entitlement flags — the single server-side source of truth for which
   product surfaces a plan unlocks. Individual plans are teamEnabled:false. */
const NONE = {
  teamEnabled: false, sharedDrive: false, sharedProjects: false, reviewWorkflow: false,
  teamAnalytics: false, guestReviewers: false, auditLog: false, advancedRoles: false,
  brandKits: false, licenseReceipts: false, seatLimit: 0, teamStorageGB: 0,
};
export const PLAN_ENTITLEMENTS = {
  free:         { ...NONE },
  creator:      { ...NONE },
  professional: { ...NONE },
  team_starter: {
    teamEnabled: true, sharedDrive: true, sharedProjects: true, reviewWorkflow: true,
    teamAnalytics: false, guestReviewers: true, auditLog: false, advancedRoles: false,
    brandKits: false, licenseReceipts: true, seatLimit: 10, teamStorageGB: 500,
  },
  team_pro: {
    teamEnabled: true, sharedDrive: true, sharedProjects: true, reviewWorkflow: true,
    teamAnalytics: true, guestReviewers: true, auditLog: true, advancedRoles: true,
    brandKits: true, licenseReceipts: true, seatLimit: 50, teamStorageGB: 2000,
  },
  enterprise: {
    teamEnabled: true, sharedDrive: true, sharedProjects: true, reviewWorkflow: true,
    teamAnalytics: true, guestReviewers: true, auditLog: true, advancedRoles: true,
    brandKits: true, licenseReceipts: true, seatLimit: -1, teamStorageGB: -1,
  },
};

/** Entitlements for a plan id (defaults to no team access). */
export function entitlementsFor(plan) {
  return PLAN_ENTITLEMENTS[plan] || PLAN_ENTITLEMENTS.free;
}
/** True if the plan id grants a team workspace. */
export function planHasTeam(plan) {
  return !!(PLAN_ENTITLEMENTS[plan] && PLAN_ENTITLEMENTS[plan].teamEnabled);
}

export const GB = 1024 * 1024 * 1024;
export const unlimited = (n) => n == null || n < 0;

export function period() {
  const d = new Date();
  return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0');
}

export async function getPlan(env, uid) {
  try {
    const { results } = await env.DB.prepare('SELECT plan, status FROM subscriptions WHERE owner_uid = ?').bind(uid).all();
    const r = results && results[0];
    if (r && PLAN_LIMITS[r.plan] && r.status !== 'canceled') return r.plan;
  } catch (_) {}
  return 'free';
}

export async function getUsage(env, uid) {
  const out = { projects: 0, storageBytes: 0, aiEditSeconds: 0 };
  try { const a = await env.DB.prepare('SELECT COUNT(*) n FROM aiedit_projects WHERE owner_uid = ?').bind(uid).all(); out.projects = (a.results && a.results[0] && a.results[0].n) || 0; } catch (_) {}
  try { const s = await env.DB.prepare('SELECT COALESCE(SUM(size),0) b FROM drive_items WHERE owner_uid = ? AND trashed = 0').bind(uid).all(); out.storageBytes = (s.results && s.results[0] && s.results[0].b) || 0; } catch (_) {}
  try { const u = await env.DB.prepare('SELECT ai_edit_seconds s FROM usage WHERE owner_uid = ? AND period = ?').bind(uid, period()).all(); out.aiEditSeconds = (u.results && u.results[0] && u.results[0].s) || 0; } catch (_) {}
  return out;
}

export async function addAiEditSeconds(env, uid, seconds) {
  const s = Math.max(0, Math.round(seconds || 0));
  if (!s) return;
  await env.DB.prepare(
    'INSERT INTO usage (owner_uid, period, ai_edit_seconds) VALUES (?, ?, ?) ' +
    'ON CONFLICT(owner_uid, period) DO UPDATE SET ai_edit_seconds = ai_edit_seconds + ?'
  ).bind(uid, period(), s, s).run();
}
