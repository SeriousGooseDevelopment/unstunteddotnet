/* =====================================================================
   USFXTeam — shared front-end helper for team features.

   Wraps /api/me + /api/teams/current so team-only pages can:
     - know whether the signed-in account has team access (hasTeamAccess)
     - read the active team, the caller's role, and entitlements
     - gate a page (guard) — showing a locked/upgrade screen otherwise
     - do team-scoped authFetch calls (attaches ?team=<activeTeamId>)

   Server functions still enforce everything; this is UX only.
   Depends on USFXAuth (auth.js); loads it lazily if absent.
   ===================================================================== */
(function (global) {
  'use strict';
  var D = document;

  function withAuth() {
    if (global.USFXAuth) return Promise.resolve(global.USFXAuth);
    return new Promise(function (resolve) {
      var s = D.createElement('script');
      s.src = 'assets/js/auth.js?v=1';
      s.onload = function () { resolve(global.USFXAuth); };
      s.onerror = function () { resolve(null); };
      D.head.appendChild(s);
    });
  }

  var _me = null, _mePromise = null;
  var ACTIVE_KEY = 'usfx.activeTeam';

  function activeTeamId() { try { return localStorage.getItem(ACTIVE_KEY) || null; } catch (_) { return null; } }
  function setActiveTeam(id) { try { id ? localStorage.setItem(ACTIVE_KEY, id) : localStorage.removeItem(ACTIVE_KEY); } catch (_) {} }

  // Loads /api/me once (cached). Resolves { signedIn, user, me } — me may be null.
  function load(force) {
    if (_mePromise && !force) return _mePromise;
    _mePromise = withAuth().then(function (A) {
      if (!A || !A.ready) return { signedIn: false, user: null, me: null };
      return A.ready.then(function (user) {
        if (!user) return { signedIn: false, user: null, me: null };
        return A.authFetch('/api/me').then(function (r) { return r.ok ? r.json() : null; })
          .then(function (me) { _me = me; return { signedIn: true, user: user, me: me }; })
          .catch(function () { return { signedIn: true, user: user, me: null }; });
      });
    });
    return _mePromise;
  }

  function hasTeamAccess() { return !!(_me && _me.hasTeamAccess); }
  function role() { return _me && _me.teamRole || null; }
  function entitlements() { return (_me && _me.teamEntitlements) || null; }
  function activeTeam() { return (_me && _me.activeTeam) || null; }
  function teams() { return (_me && _me.teams) || []; }
  function can(flag) { var e = entitlements(); return !!(e && e[flag]); }
  var RANK = { owner: 5, admin: 4, editor: 3, reviewer: 2, client: 1, viewer: 1 };
  function roleAtLeast(min) { return (RANK[role()] || 0) >= (RANK[min] || 99); }
  function isManager() { return roleAtLeast('admin'); }

  // team-scoped authFetch: appends ?team=<id> so the server targets the right team.
  function teamFetch(path, opts) {
    return withAuth().then(function (A) {
      var id = (activeTeam() && activeTeam().id) || activeTeamId();
      var p = path;
      if (id) p += (path.indexOf('?') >= 0 ? '&' : '?') + 'team=' + encodeURIComponent(id);
      return A.authFetch(p, opts);
    });
  }

  /* ---- locked / upgrade screen ---------------------------------------- */
  function lockedHTML(opts) {
    opts = opts || {};
    var title = opts.title || 'This is a Teams feature';
    var body = opts.body || 'Shared projects, review &amp; approval, roles, and audit trails are part of Unstunted for Teams.';
    var cta = opts.signedOut
      ? '<a class="btn btn-primary" href="login.html?next=' + encodeURIComponent(location.pathname.split('/').pop()) + '">Sign in</a>'
      : '<a class="btn btn-primary" href="pricing.html#teams">See Team plans</a>';
    return '' +
      '<div class="team-locked" style="max-width:560px;margin:8vh auto;text-align:center;padding:36px 28px;border:1px solid var(--border-2,#e5e9f0);border-radius:16px;background:var(--surface,#fff)">' +
      '<div style="width:52px;height:52px;border-radius:14px;margin:0 auto 16px;display:grid;place-items:center;background:var(--primary-tint,#eef3ff);color:var(--primary,#2f6bff)">' +
      '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></div>' +
      '<h1 style="font-size:22px;margin:0 0 8px">' + title + '</h1>' +
      '<p class="sub" style="color:var(--text-3,#667085);margin:0 auto 22px;max-width:44ch">' + body + '</p>' +
      '<div style="display:flex;gap:10px;justify-content:center">' + cta +
      '<a class="btn btn-outline" href="index.html">Back to app</a></div></div>';
  }

  function renderLocked(container, opts) {
    var el = typeof container === 'string' ? D.querySelector(container) : container;
    if (el) el.innerHTML = lockedHTML(opts);
  }

  /**
   * Gate a team-only page. Resolves { ok, me, role, entitlements }.
   * On no-access it renders a locked screen into `container` and resolves ok:false.
   * options.require — an entitlement flag that must be true (e.g. 'teamAnalytics').
   * options.roles   — allowed roles (e.g. ['owner','admin']).
   */
  function guard(container, options) {
    options = options || {};
    return load().then(function (s) {
      if (!s.signedIn) { renderLocked(container, { signedOut: true, title: 'Sign in to continue', body: 'You need to sign in to access team features.' }); return { ok: false }; }
      if (!s.me || !s.me.hasTeamAccess) { renderLocked(container, options.locked); return { ok: false }; }
      if (options.require && !can(options.require)) {
        renderLocked(container, { title: 'Upgrade for this feature', body: 'This is available on a higher Team plan.' });
        return { ok: false };
      }
      if (options.roles && options.roles.indexOf(role()) < 0) {
        renderLocked(container, { title: 'Restricted', body: 'Your role doesn’t have access to this area.' });
        return { ok: false };
      }
      return { ok: true, me: s.me, user: s.user, role: role(), entitlements: entitlements() };
    });
  }

  global.USFXTeam = {
    load: load, refresh: function () { return load(true); },
    me: function () { return _me; },
    hasTeamAccess: hasTeamAccess, role: role, entitlements: entitlements,
    activeTeam: activeTeam, teams: teams, activeTeamId: activeTeamId, setActiveTeam: setActiveTeam,
    can: can, roleAtLeast: roleAtLeast, isManager: isManager,
    teamFetch: teamFetch, guard: guard, renderLocked: renderLocked,
  };
})(window);
