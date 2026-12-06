/* =====================================================================
   Unstunted — app shell. Injects the sidebar + topbar on every page from
   one source so the whole product stays 1:1 consistent, then wires the
   shared interactions (nav, Library expand, ⌘K, waveforms, meters).
   Each page sets  <body data-page="home">  and provides:
     <aside class="sidebar" id="side"></aside>  inside .app
     <header class="topbar" id="topbar"></header> inside .workspace
   ===================================================================== */
(function(){
  'use strict';
  var D = document;
  var global = window;
  var currentUser = null;

  function withAuth(cb){
    if(global.USFXAuth) return cb();
    var s=D.createElement('script'); s.src='assets/js/auth.js?v=1'; s.onload=function(){ cb(); }; s.onerror=function(){}; D.head.appendChild(s);
  }

  function storedTheme(){
    try { return localStorage.getItem('usfx_theme') || 'light'; } catch (_) { return 'light'; }
  }
  function applyTheme(theme){
    theme = theme === 'dark' ? 'dark' : 'light';
    D.documentElement.classList.toggle('light', theme === 'light');
    D.documentElement.dataset.theme = theme;
    var meta = D.querySelector('meta[name="theme-color"]');
    if(meta) meta.setAttribute('content', theme === 'dark' ? '#0b1020' : '#ffffff');
    var btn = D.getElementById('themeBtn');
    if(btn){
      btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
      btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
      btn.setAttribute('title', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
      btn.innerHTML = svg(theme === 'dark' ? I.sun : I.moon) + '<span class="theme-sr">' + (theme === 'dark' ? 'Light mode' : 'Dark mode') + '</span>';
    }
  }
  function setTheme(theme){
    try { localStorage.setItem('usfx_theme', theme); } catch (_) {}
    applyTheme(theme);
  }
  applyTheme(storedTheme());

  /* ---------------------------------------------------------- icons --- */
  var I = {
    logo:'<svg viewBox="0 0 32 32" fill="none"><path d="M8 6v8.5a8 8 0 0 0 16 0V6" stroke="#2f6bff" stroke-width="5.6" stroke-linecap="round"/><path d="M8 6v3M24 6v3" stroke="#b9d0ff" stroke-width="5.6" stroke-linecap="round"/></svg>',
    home:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/>',
    folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    library:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m8 12 2.5 2.5L16 9"/>',
    sfx:'<path d="M3 12h2l2-6 3.5 15 3-11 1.8 5H21"/>',
    music:'<path d="M9 18V5l10-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/>',
    packs:'<path d="M21 8 12 3 3 8l9 5 9-5Z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
    stock:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m7 15 3.2-3.2a1.4 1.4 0 0 1 2 0L16 15"/><path d="m14 13 1.1-1.1a1.4 1.4 0 0 1 2 0L21 15.8"/><circle cx="8.5" cy="9" r="1.2"/>',
    analytics:'<path d="M4 19V5"/><path d="M4 19h16"/><rect x="7" y="11" width="2.8" height="5" rx=".8"/><rect x="12" y="7" width="2.8" height="9" rx=".8"/><rect x="17" y="9" width="2.8" height="7" rx=".8"/><path d="m7 8 4-3 4 2 5-4"/>',
    create:'<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z"/>',
    clips:'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.6 7.5 20 18M8.6 16.5 20 6"/>',
    review:'<path d="M21 15a2 2 0 0 1-2 2H8l-4 3V5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2z"/><path d="m9 10 2 2 4-4"/>',
    team:'<circle cx="9" cy="8" r="3.4"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M17 5.2a3.4 3.4 0 0 1 0 6.4M18.5 20a6.5 6.5 0 0 0-3-5.5"/>',
    settings:'<circle cx="12" cy="12" r="3.2"/><path d="M19.4 13a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 8.5 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.5a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z"/>',
    chev:'<path d="m6 9 6 6 6-6"/>',
    chevR:'<path d="m9 6 6 6-6 6"/>',
    search:'<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    moon:'<path d="M21 12.8A8.2 8.2 0 1 1 11.2 3 6.4 6.4 0 0 0 21 12.8z"/>',
    sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
    help:'<circle cx="12" cy="12" r="9"/><path d="M9.2 9a2.8 2.8 0 0 1 5.4 1c0 1.9-2.6 2.4-2.6 4"/><circle cx="12" cy="17.5" r=".6" fill="currentColor" stroke="none"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    upload:'<path d="M12 15V4m0 0 4 4m-4-4-4 4"/><path d="M4 15v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>'
  };
  function svg(p,cls){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"'+(cls?' class="'+cls+'"':'')+'>'+p+'</svg>';}

  /* ------------------------------------------------------- nav model --- */
  // Individual-safe nav — always shown (signed out or solo). Team tabs are
  // injected later by hydrateAccount() only once /api/me confirms team access,
  // so team tabs never flash for solo users.
  var NAV = [
    {id:'home',label:'Home',href:'index.html',icon:'home'},
    {id:'playlists',label:'Playlists',href:'playlists.html',icon:'folder'},
    {id:'library',label:'Library',icon:'library',children:[
      {id:'sounds',label:'Sound Effects',href:'sounds.html',icon:'sfx'},
      {id:'music',label:'Music',href:'music.html',icon:'music'},
      {id:'stock',label:'Photo and Video',href:'stock.html',icon:'stock'}
    ]},
    {id:'settings',label:'Settings',href:'settings.html',icon:'settings'}
  ];
  // Team-only tabs — inserted before Settings when hasTeamAccess.
  var TEAM_NAV = [
    {id:'projects',label:'Projects',href:'projects.html',icon:'packs'},
    {id:'team',label:'Team',href:'team.html',icon:'team'},
    {id:'review',label:'Review',href:'review.html',icon:'review'},
    {id:'analytics',label:'Analytics',href:'analytics.html',icon:'analytics'}
  ];
  function cachedTeamAccess(){
    try { return localStorage.getItem('usfx_team_access') === '1'; } catch (_) { return false; }
  }
  function setCachedTeamAccess(on){
    try { if(on) localStorage.setItem('usfx_team_access','1'); else localStorage.removeItem('usfx_team_access'); } catch (_) {}
  }

  function navItem(it,active,sub){
    var cls='nav-item'+(it.id===active?' active':'');
    var right = it.badge ? '<span class="badge-dot">'+it.badge+'</span>' : '';
    return '<a class="'+cls+'" href="'+it.href+'">'+svg(I[it.icon])+'<span>'+it.label+'</span>'+right+'</a>';
  }
  function teamNavMarkup(active){
    return '<div class="nav-team-group" data-team-nav>'+
      '<div class="nav-section-label" style="padding:14px 12px 6px;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--text-4,#98a2b3)">Team</div>'+
      TEAM_NAV.map(function(it){ return navItem(it,active); }).join('')+
      '</div>';
  }
  function navWithTeam(){
    if(!cachedTeamAccess()) return NAV;
    var out = [];
    NAV.forEach(function(it){
      if(it.id === 'settings') out.push({ id:'team-nav-placeholder', teamGroup:true });
      out.push(it);
    });
    return out;
  }

  function renderSidebar(active){
    var childActive = NAV.some(function(g){return g.children && g.children.some(function(c){return c.id===active;});});
    var items = navWithTeam().map(function(it){
      if(it.teamGroup) return teamNavMarkup(active);
      if(it.children){
        var open = childActive ? ' open' : ' open'; // Library expanded by default (matches mock)
        var kids = it.children.map(function(c){return navItem(c,active);}).join('');
        return '<div class="nav-group'+open+'" data-group>'+
          '<a class="nav-item'+(it.id===active?' active':'')+'" href="javascript:void(0)" data-toggle>'+
            svg(I[it.icon])+'<span>'+it.label+'</span>'+svg(I.chev,'chev')+'</a>'+
          '<div class="nav-sub"><div>'+kids+'</div></div></div>';
      }
      return navItem(it,active);
    }).join('');

    return ''+
      '<a class="brand" href="index.html" aria-label="Unstunted home"><span class="brand-mark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h3l2-6 3.5 13 3-9 2 5h4.5"/></svg></span><b>Unstunted</b></a>'+
      '<nav class="nav" aria-label="Primary">'+items+'</nav>'+
      '<div class="side-spacer"></div>'+
      '<button class="user-card" type="button" id="userCardBtn" aria-haspopup="true" aria-expanded="false">'+
        '<span class="ucav" id="shellUserAv" style="width:34px;height:34px;border-radius:9px;flex:none;display:grid;place-items:center;background:var(--primary-tint,#eef3ff);color:var(--primary,#2f6bff);font-weight:700;font-size:14px">?</span>'+
        '<span class="who"><b id="shellUserName">Sign in</b><span id="shellUserSub">Not signed in</span></span>'+
        svg(I.chevR)+
      '</button>';
  }

  // Replace the sidebar placeholders with the real signed-in account + storage.
  function hydrateAccount(){
    function setUser(u){
      currentUser = u||null;
      var nm=D.getElementById('shellUserName'), sub=D.getElementById('shellUserSub'), av=D.getElementById('shellUserAv');
      if(!nm) return;
      if(u){
        var name=u.displayName||u.name||(u.email||'').split('@')[0]||'Account';
        nm.textContent=name;
        if(sub) sub.textContent=u.email||'';
        if(av){
          var pic=u.photoURL||u.picture;
          if(pic){ av.innerHTML='<img src="'+pic+'" alt="" referrerpolicy="no-referrer" style="width:100%;height:100%;border-radius:9px;object-fit:cover">'; }
          else { av.textContent=(name[0]||'?').toUpperCase(); }
        }
      } else {
        nm.textContent='Sign in'; if(sub) sub.textContent='Not signed in'; if(av) av.textContent='?';
      }
    }
    // Insert team tabs only on the first-ever team confirmation. After that,
    // cached access renders them immediately so page switches stay static.
    var teamNavAdded=!!D.querySelector('[data-team-nav]');
    function injectTeamNav(){
      setCachedTeamAccess(true);
      if(teamNavAdded || D.querySelector('[data-team-nav]')) { teamNavAdded=true; return; }
      teamNavAdded=true;
      var nav=D.querySelector('.nav'); if(!nav) return;
      var settings=nav.querySelector('.nav-item[href="settings.html"]');
      var wrap=D.createElement('div');
      wrap.innerHTML=teamNavMarkup(active);
      wrap=wrap.firstChild;
      if(settings) nav.insertBefore(wrap, settings); else nav.appendChild(wrap);
    }
    function removeTeamNav(){
      setCachedTeamAccess(false);
      teamNavAdded=false;
      var wrap=D.querySelector('[data-team-nav]');
      if(wrap) wrap.remove();
    }
    withAuth(function(){
      var A=global.USFXAuth; if(!A||!A.ready) return;
      A.ready.then(function(user){
        setUser(user||null);
        if(!user){ removeTeamNav(); return; }
        // Team access → reveal team tabs (server is source of truth).
        A.authFetch('/api/me').then(function(r){ return r.ok?r.json():null; }).then(function(me){
          if(me && me.hasTeamAccess) injectTeamNav();
          else removeTeamNav();
        }).catch(function(){});
      });
      if(A.onChange) A.onChange(function(u){ setUser(u||null); });
    });
  }

  /* ------------------------------------------------ account menu + sign-in modal ---
     Works on every page regardless of which base stylesheet (ui.css / app.css) is
     loaded — styles are injected once here rather than relying on either file, since
     their color-variable names don't line up (--surface vs --card, etc). */
  function ensureSharedStyles(){
    if(D.getElementById('usfxSharedStyle')) return;
    var css =
      '.usfx-acct-menu{position:fixed;z-index:400;min-width:220px;background:#fff;border:1px solid #ecedf1;border-radius:14px;box-shadow:0 24px 56px -22px rgba(15,23,42,.35);padding:6px;opacity:0;visibility:hidden;transform:translateY(6px);transition:opacity .16s ease,transform .16s ease,visibility .16s}'+
      '.usfx-acct-menu.open{opacity:1;visibility:visible;transform:none}'+
      '.usfx-acct-item{display:flex;align-items:center;gap:10px;width:100%;padding:10px 11px;border-radius:9px;background:none;border:0;font:inherit;font-size:13.5px;font-weight:600;color:#0f172a;cursor:pointer;text-align:left;text-decoration:none;box-sizing:border-box}'+
      '.usfx-acct-item:hover{background:#f3f5f9}'+
      '.usfx-acct-item svg{width:16px;height:16px;flex:none;color:#667085}'+
      '.usfx-acct-item.danger{color:#dc2626}.usfx-acct-item.danger svg{color:#dc2626}'+
      '.usfx-acct-sep{height:1px;background:#ecedf1;margin:6px 4px}'+
      'html[data-theme="dark"] .usfx-acct-menu{background:#181c22;border-color:rgba(235,245,240,.09);box-shadow:0 24px 56px -22px rgba(0,0,0,.7)}'+
      'html[data-theme="dark"] .usfx-acct-item{color:#e7e9ee}'+
      'html[data-theme="dark"] .usfx-acct-item:hover{background:rgba(255,255,255,.06)}'+
      'html[data-theme="dark"] .usfx-acct-item svg{color:#9aa4b2}'+
      'html[data-theme="dark"] .usfx-acct-sep{background:rgba(235,245,240,.09)}'+
      'button.user-card{font:inherit;cursor:pointer;-webkit-appearance:none;appearance:none}'+
      '.usfx-modal-scrim{position:fixed;inset:0;background:rgba(15,23,42,.5);z-index:500;display:none;align-items:center;justify-content:center;padding:20px}'+
      '.usfx-modal-scrim.open{display:flex}'+
      '.usfx-modal-card{position:relative;width:100%;max-width:380px;background:#fff;border-radius:18px;box-shadow:0 30px 80px -20px rgba(15,23,42,.4);padding:28px;box-sizing:border-box}'+
      'html[data-theme="dark"] .usfx-modal-card{background:#181c22;box-shadow:0 30px 80px -20px rgba(0,0,0,.8)}'+
      '.usfx-modal-title{font-size:19px;font-weight:800;color:#0f172a;text-align:center;margin:0 0 4px}'+
      'html[data-theme="dark"] .usfx-modal-title{color:#f1f3f7}'+
      '.usfx-modal-sub{font-size:13.5px;color:#667085;text-align:center;margin:0 0 20px}'+
      '.usfx-modal-fld{margin-bottom:14px}'+
      '.usfx-modal-fld label{display:block;font-size:12.5px;font-weight:600;color:#344054;margin-bottom:6px}'+
      'html[data-theme="dark"] .usfx-modal-fld label{color:#c3c9d4}'+
      '.usfx-modal-fld input{width:100%;height:42px;border:1px solid #e4e7ec;border-radius:10px;padding:0 13px;font-size:14px;background:#fff;color:#0f172a;font-family:inherit;box-sizing:border-box}'+
      'html[data-theme="dark"] .usfx-modal-fld input{background:#11151b;border-color:rgba(235,245,240,.12);color:#f1f3f7}'+
      '.usfx-modal-fld input:focus{outline:none;border-color:#2f6bff;box-shadow:0 0 0 3px rgba(47,107,255,.15)}'+
      '.usfx-modal-err{font-size:12.5px;color:#dc2626;background:#fdecec;border-radius:9px;padding:9px 11px;margin-bottom:14px;display:none}'+
      '.usfx-modal-err.show{display:block}'+
      'html[data-theme="dark"] .usfx-modal-err{background:rgba(239,68,68,.16)}'+
      '.usfx-modal-divider{display:flex;align-items:center;gap:10px;margin:16px 0;font-size:11px;color:#98a2b3;text-transform:uppercase;letter-spacing:.04em}'+
      '.usfx-modal-divider::before,.usfx-modal-divider::after{content:"";flex:1;height:1px;background:#ecedf1}'+
      'html[data-theme="dark"] .usfx-modal-divider::before,html[data-theme="dark"] .usfx-modal-divider::after{background:rgba(235,245,240,.09)}'+
      '.usfx-modal-google{width:100%;height:42px;border-radius:10px;border:1px solid #e4e7ec;background:#fff;display:flex;align-items:center;justify-content:center;gap:9px;font-size:13.5px;font-weight:600;color:#344054;cursor:pointer;box-sizing:border-box;font-family:inherit}'+
      '.usfx-modal-google:hover{background:#f8f9fb}'+
      'html[data-theme="dark"] .usfx-modal-google{background:#11151b;border-color:rgba(235,245,240,.12);color:#e7e9ee}'+
      '.usfx-modal-switch{text-align:center;font-size:13px;color:#667085;margin-top:18px}'+
      '.usfx-modal-switch button{color:#2f6bff;font-weight:600;background:none;border:none;cursor:pointer;padding:0;font-size:13px;font-family:inherit}'+
      '.usfx-modal-x{position:absolute;top:14px;right:14px;width:30px;height:30px;border-radius:8px;border:0;background:none;color:#98a2b3;display:grid;place-items:center;cursor:pointer}'+
      '.usfx-modal-x:hover{background:#f3f5f9}'+
      'html[data-theme="dark"] .usfx-modal-x:hover{background:rgba(255,255,255,.08)}'+
      '.usfx-modal-submit{width:100%;box-sizing:border-box}';
    var style=D.createElement('style'); style.id='usfxSharedStyle'; style.textContent=css; D.head.appendChild(style);
  }

  var X_ICON='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  var GOOGLE_SVG='<svg viewBox="0 0 48 48" width="17" height="17"><path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.1-.4-4.6H24v9h11.8c-.5 2.7-2.1 5-4.4 6.6v5.5h7.1c4.1-3.8 6.6-9.4 6.6-16.5z"/><path fill="#34A853" d="M24 46c6 0 11-2 14.6-5.4l-7.1-5.5c-2 1.3-4.5 2.1-7.5 2.1-5.8 0-10.6-3.9-12.4-9.1H4.3v5.7C7.9 41 15.4 46 24 46z"/><path fill="#FBBC05" d="M11.6 28.1c-.5-1.3-.7-2.7-.7-4.1s.3-2.8.7-4.1v-5.7H4.3C2.8 17.2 2 20.5 2 24s.8 6.8 2.3 9.8l7.3-5.7z"/><path fill="#EA4335" d="M24 10.8c3.3 0 6.2 1.1 8.5 3.3l6.3-6.3C34.9 4.3 30 2 24 2 15.4 2 7.9 7 4.3 14.2l7.3 5.7c1.8-5.2 6.6-9.1 12.4-9.1z"/></svg>';

  function onDocClickCloseMenu(e){
    var menu=D.getElementById('usfxAcctMenu'), btn=D.getElementById('userCardBtn');
    if(!menu) return;
    if(menu.contains(e.target) || (btn && btn.contains(e.target))) return;
    closeAcctMenu();
  }
  function closeAcctMenu(){
    var menu=D.getElementById('usfxAcctMenu'); if(menu) menu.classList.remove('open');
    var btn=D.getElementById('userCardBtn'); if(btn) btn.setAttribute('aria-expanded','false');
    D.removeEventListener('click', onDocClickCloseMenu);
    D.removeEventListener('keydown', onEscCloseMenu);
  }
  function onEscCloseMenu(e){ if(e.key==='Escape') closeAcctMenu(); }
  function buildAcctMenu(){
    var el=D.getElementById('usfxAcctMenu');
    if(el) return el;
    ensureSharedStyles();
    el=D.createElement('div'); el.className='usfx-acct-menu'; el.id='usfxAcctMenu';
    el.innerHTML =
      '<a class="usfx-acct-item" href="settings.html">'+svg(I.settings)+'Settings</a>'+
      '<div class="usfx-acct-sep"></div>'+
      '<button class="usfx-acct-item danger" type="button" id="usfxSignOutBtn">'+
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>Sign out</button>';
    D.body.appendChild(el);
    el.querySelector('#usfxSignOutBtn').addEventListener('click', function(){
      closeAcctMenu();
      withAuth(function(){
        if(global.USFXAuth && global.USFXAuth.signOut) global.USFXAuth.signOut().then(function(){ location.href='index.html'; });
      });
    });
    return el;
  }
  function positionAcctMenu(anchor, menu){
    var r=anchor.getBoundingClientRect();
    menu.style.left=Math.round(r.left)+'px';
    menu.style.width=Math.max(220,r.width)+'px';
    menu.style.top='auto';
    menu.style.bottom=Math.round(global.innerHeight-r.top+8)+'px';
  }
  function openAcctMenu(anchor){
    var menu=buildAcctMenu();
    positionAcctMenu(anchor, menu);
    menu.classList.add('open');
    anchor.setAttribute('aria-expanded','true');
    setTimeout(function(){ D.addEventListener('click', onDocClickCloseMenu); D.addEventListener('keydown', onEscCloseMenu); },0);
  }

  function buildAuthModal(){
    var scrim=D.getElementById('usfxAuthScrim');
    if(scrim) return scrim;
    ensureSharedStyles();
    scrim=D.createElement('div'); scrim.className='usfx-modal-scrim'; scrim.id='usfxAuthScrim';
    scrim.innerHTML=
      '<div class="usfx-modal-card">'+
        '<button class="usfx-modal-x" type="button" id="usfxAuthClose" aria-label="Close">'+X_ICON+'</button>'+
        '<h2 class="usfx-modal-title" id="usfxAuthTitle">Sign in</h2>'+
        '<p class="usfx-modal-sub" id="usfxAuthSub">Use your Unstunted account to continue.</p>'+
        '<div class="usfx-modal-err" id="usfxAuthErr"></div>'+
        '<form id="usfxAuthForm">'+
          '<div class="usfx-modal-fld"><label for="usfxAuthEmail">Email</label><input id="usfxAuthEmail" type="email" autocomplete="email" placeholder="you@example.com" required></div>'+
          '<div class="usfx-modal-fld"><label for="usfxAuthPass">Password</label><input id="usfxAuthPass" type="password" autocomplete="current-password" placeholder="••••••••" minlength="6" required></div>'+
          '<button type="submit" class="btn btn-primary usfx-modal-submit" id="usfxAuthSubmit">Sign in</button>'+
        '</form>'+
        '<div class="usfx-modal-divider">or</div>'+
        '<button class="usfx-modal-google" type="button" id="usfxAuthGoogle">'+GOOGLE_SVG+'Continue with Google</button>'+
        '<p class="usfx-modal-switch" id="usfxAuthSwitch">No account yet? <button type="button" id="usfxAuthSwitchBtn">Create one</button></p>'+
      '</div>';
    D.body.appendChild(scrim);
    wireAuthModal(scrim);
    return scrim;
  }
  function wireAuthModal(scrim){
    var mode='signin';
    var form=scrim.querySelector('#usfxAuthForm');
    var emailEl=scrim.querySelector('#usfxAuthEmail');
    var passEl=scrim.querySelector('#usfxAuthPass');
    var errEl=scrim.querySelector('#usfxAuthErr');
    var submitBtn=scrim.querySelector('#usfxAuthSubmit');
    var titleEl=scrim.querySelector('#usfxAuthTitle');
    var subEl=scrim.querySelector('#usfxAuthSub');
    var switchWrap=scrim.querySelector('#usfxAuthSwitch');
    var googleBtn=scrim.querySelector('#usfxAuthGoogle');
    var closeBtn=scrim.querySelector('#usfxAuthClose');

    function showErr(msg){ errEl.textContent=msg; errEl.classList.add('show'); }
    function clearErr(){ errEl.classList.remove('show'); errEl.textContent=''; }
    function friendlyError(e){
      var code=e&&e.code||'';
      var map={
        'auth/invalid-email':'That email address looks invalid.',
        'auth/user-not-found':'No account with that email.',
        'auth/wrong-password':'Incorrect password.',
        'auth/invalid-credential':'Incorrect email or password.',
        'auth/email-already-in-use':'An account with that email already exists.',
        'auth/weak-password':'Password should be at least 6 characters.',
        'auth/too-many-requests':'Too many attempts. Try again in a moment.',
        'auth/popup-closed-by-user':''
      };
      return map.hasOwnProperty(code)?map[code]:(e&&e.message)||'Something went wrong. Please try again.';
    }
    function bindSwitch(){
      var b=switchWrap.querySelector('#usfxAuthSwitchBtn');
      if(b) b.addEventListener('click', function(){ setMode(mode==='signin'?'signup':'signin'); });
    }
    function setMode(next){
      mode=next; clearErr();
      if(mode==='signup'){
        titleEl.textContent='Create your account'; subEl.textContent='One account, every Unstunted tool.';
        submitBtn.textContent='Create account'; passEl.setAttribute('autocomplete','new-password');
        switchWrap.innerHTML='Already have an account? <button type="button" id="usfxAuthSwitchBtn">Sign in</button>';
      } else {
        titleEl.textContent='Sign in'; subEl.textContent='Use your Unstunted account to continue.';
        submitBtn.textContent='Sign in'; passEl.setAttribute('autocomplete','current-password');
        switchWrap.innerHTML='No account yet? <button type="button" id="usfxAuthSwitchBtn">Create one</button>';
      }
      bindSwitch();
    }
    bindSwitch();

    function closeModal(){ scrim.classList.remove('open'); form.reset(); clearErr(); setMode('signin'); }
    closeBtn.addEventListener('click', closeModal);
    scrim.addEventListener('click', function(e){ if(e.target===scrim) closeModal(); });
    D.addEventListener('keydown', function(e){ if(e.key==='Escape' && scrim.classList.contains('open')) closeModal(); });

    form.addEventListener('submit', function(e){
      e.preventDefault(); clearErr();
      var email=emailEl.value.trim(), pass=passEl.value;
      if(!email||!pass) return;
      submitBtn.disabled=true; var prevText=submitBtn.textContent; submitBtn.textContent='Please wait…';
      withAuth(function(){
        var A=global.USFXAuth;
        var action = mode==='signup' ? A.signUpEmail(email,pass) : A.signInEmail(email,pass);
        action.then(function(){ closeModal(); location.reload(); })
          .catch(function(err){ showErr(friendlyError(err)); submitBtn.disabled=false; submitBtn.textContent=prevText; });
      });
    });
    googleBtn.addEventListener('click', function(){
      clearErr();
      withAuth(function(){
        global.USFXAuth.signInGoogle().then(function(){ closeModal(); location.reload(); })
          .catch(function(err){ var m=friendlyError(err); if(m) showErr(m); });
      });
    });
  }
  function openAuthModal(){
    var scrim=buildAuthModal();
    scrim.classList.add('open');
    setTimeout(function(){ var e=scrim.querySelector('#usfxAuthEmail'); if(e) e.focus(); },50);
  }

  function renderHomeTopbar(active){
    var pageTitles={home:'Dashboard',sounds:'Browse',music:'Music',stock:'Photo and Video',pricing:'Pricing',playlists:'Playlists',favorites:'Favorites',recent:'Recent',downloads:'Downloads',settings:'Settings',account:'Account',projects:'Projects',analytics:'Analytics',team:'Team',review:'Review',autoclips:'Auto Clips',packs:'Sound Packs',plugins:'Plugins'};
    var browsePages=['sounds','music','playlists','favorites','recent','downloads','packs'];
    var current=pageTitles[active]||'Dashboard';
    function activeAttr(on){return on?' class="active" aria-current="page"':'';}
    return ''+
      '<button class="menu-btn" id="menuBtn" aria-label="Menu">'+svg('<path d="M3 6h18M3 12h18M3 18h18"/>')+'</button>'+
      '<div class="home-crumb"><span>Home</span><i>/</i><b>'+current+'</b></div>'+
      '<nav class="home-tabs" aria-label="Main sections">'+
        '<a'+activeAttr(active==='home')+' href="index.html">Home</a>'+
        '<a'+activeAttr(browsePages.indexOf(active)!==-1)+' href="sounds.html">Browse</a>'+
        '<a'+activeAttr(active==='stock')+' href="stock.html">Photo and Video</a>'+
        '<a'+activeAttr(active==='pricing')+' href="pricing.html">Pricing</a>'+
      '</nav>'+
      '<div class="topbar-actions home-topbar-actions">'+
        '<button class="icon-btn" aria-label="Notifications"><span class="dot"></span>'+svg(I.bell)+'</button>'+
        '<button class="icon-btn theme-toggle" id="themeBtn" type="button" aria-pressed="false" aria-label="Switch to dark mode" title="Switch to dark mode">'+svg(I.moon)+'<span class="theme-sr">Dark mode</span></button>'+
        '<button class="icon-btn" aria-label="Help">'+svg(I.help)+'</button>'+
        '<div class="new-wrap">'+
          '<button class="btn-new" id="newBtn" aria-haspopup="true">'+svg(I.plus,'plus')+'New'+svg(I.chev,'caret')+'</button>'+
          '<div class="menu" id="newMenu" role="menu">'+menuItem('folder','New project','Start a fresh edit')+menuItem('clips','Auto clip','Turn a long video into shorts')+'</div>'+
        '</div>'+
      '</div>';
  }
  function renderTopbar(active){return renderHomeTopbar(active);}
  function menuItem(ic,t,s){
    return '<a class="menu-item" href="javascript:void(0)" role="menuitem"><span class="mi-ic">'+svg(I[ic])+'</span><span><b>'+t+'</b><small>'+s+'</small></span></a>';
  }

  /* --------------------------------------------------------- mount ---- */
  var active = D.body.getAttribute('data-page') || 'home';
  var side = D.getElementById('side');
  var top  = D.getElementById('topbar');
  if(side) side.innerHTML = renderSidebar(active);
  if(top){
    top.innerHTML = renderTopbar(active);
    top.classList.add('home-topbar');
  }
  applyTheme(storedTheme());
  if(side) hydrateAccount();

  /* Library expand / collapse toggle */
  D.querySelectorAll('[data-group]').forEach(function(g){
    var t = g.querySelector('[data-toggle]');
    if(t) t.addEventListener('click', function(){ g.classList.toggle('open'); });
  });

  /* mobile sidebar */
  var scrim = D.createElement('div'); scrim.className='scrim'; D.body.appendChild(scrim);
  var sb = D.querySelector('.sidebar');
  var mb = D.getElementById('menuBtn');
  function closeSide(){ if(sb) sb.classList.remove('open'); scrim.classList.remove('show'); }
  if(mb) mb.addEventListener('click', function(){ sb.classList.toggle('open'); scrim.classList.toggle('show'); });
  scrim.addEventListener('click', closeSide);

  /* + New dropdown */
  var newBtn = D.getElementById('newBtn'), newMenu = D.getElementById('newMenu');
  if(newBtn){
    newBtn.addEventListener('click', function(e){ e.stopPropagation(); newMenu.classList.toggle('open'); });
    D.addEventListener('click', function(){ newMenu.classList.remove('open'); });
  }

  /* account button: signed in → Settings/Sign out menu, signed out → sign-in modal */
  var userCardBtn = D.getElementById('userCardBtn');
  if(userCardBtn){
    userCardBtn.addEventListener('click', function(e){
      e.stopPropagation();
      var openMenu = D.getElementById('usfxAcctMenu');
      if(openMenu && openMenu.classList.contains('open')){ closeAcctMenu(); return; }
      withAuth(function(){
        var A=global.USFXAuth;
        if(A && A.ready){
          A.ready.then(function(u){ currentUser=u||null; if(u){ openAcctMenu(userCardBtn); } else { openAuthModal(); } });
        } else if(currentUser){ openAcctMenu(userCardBtn); } else { openAuthModal(); }
      });
    });
  }

  var themeBtn = D.getElementById('themeBtn');
  if(themeBtn){
    themeBtn.addEventListener('click', function(){
      var next = storedTheme() === 'dark' ? 'light' : 'dark';
      setTheme(next);
    });
  }
  global.addEventListener('storage', function(e){
    if(e.key === 'usfx_theme') applyTheme(e.newValue || 'light');
  });

  /* ⌘K / "/" focus search */
  var gs = D.getElementById('globalSearch');
  D.addEventListener('keydown', function(e){
    if((e.metaKey||e.ctrlKey) && e.key.toLowerCase()==='k'){ e.preventDefault(); if(gs) gs.focus(); }
    else if(e.key==='/' && D.activeElement===D.body){ e.preventDefault(); if(gs) gs.focus(); }
  });

  /* ---- fill animation for meters / storage bars ---- */
  requestAnimationFrame(function(){
    requestAnimationFrame(function(){
      D.querySelectorAll('.bar > i[data-fill]').forEach(function(i){ i.style.width = i.dataset.fill; });
    });
  });

  /* ---- shared SFX rows: resolve real audio, decode real waveforms, use one playerbar ---- */
  var SFX_AUDIO_BASE = '/audio/';
  var SFX_SEARCH_API = 'https://unstuntedsfx.net/api/search/text?top_k=1&query=';
  var PLAY='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
  var PAUSE='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zm6 0h4v14h-4z"/></svg>';
  var shellAudio = null, shellCurrent = null, shellPeaks = {}, shellActx = null, shellResolving = {};

  function cleanText(s){ return String(s||'').replace(/\s+/g,' ').trim(); }
  function audioURL(file){ return SFX_AUDIO_BASE + String(file||'').replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/'); }
  function soundURL(file){ return audioURL(file); }
  function musicURL(file){ return audioURL(file); }
  function rowName(row){
    return cleanText(row.dataset.name || (row.querySelector('.snd-info b,.sfx-name b,.rec-main h3,.t-name,.snd-nm,b')||{}).textContent || 'Sound effect');
  }
  function rowCat(row){
    var raw = row.dataset.cat || (row.querySelector('.cat,.snd-info small,.rec-main small,.t-cat,.snd-ct')||{}).textContent || 'Sound effect';
    return cleanText(raw.replace(/MP3|WAV|CC0/gi,'').replace(/\s+/g,' ')) || 'Sound effect';
  }
  function rowWave(row){ return row && row.querySelector('.wave,.snd-wave,.rec-wave,.waveform,.t-wave'); }
  function rowURL(row){
    if(!row) return '';
    if(row.dataset.url) return row.dataset.url;
    if(row.dataset.file) return soundURL(row.dataset.file);
    return '';
  }
  function installIcons(row){
    var btn = row && row.querySelector('.play-btn,.rec-play');
    if(btn && !btn.innerHTML.trim()) btn.innerHTML = PLAY;
  }
  function paintRow(row,on){
    if(!row) return;
    row.classList.toggle('playing', !!on);
    var btn = row.querySelector('.play-btn,.rec-play');
    if(btn){
      btn.classList.toggle('on', !!on);
      btn.innerHTML = on ? PAUSE : PLAY;
    }
    var pl = row.querySelector('.snd-thumb .pl');
    if(pl) pl.innerHTML = on ? PAUSE : PLAY;
    var w = rowWave(row);
    if(w){ w.classList.toggle('on', !!on); w.classList.toggle('playing', !!on); }
  }
  function fmtTime(t){
    if(!isFinite(t) || t < 0) t = 0;
    var m = Math.floor(t/60), s = Math.floor(t%60);
    return m + ':' + String(s).padStart(2,'0');
  }
  function coverFor(cat){
    var c = encodeURIComponent((cat||'sound effect').split('·')[0].trim() || 'sound effect');
    return 'https://source.unsplash.com/120x120/?' + c + ',audio';
  }
  function ensureShellAudio(){
    if(shellAudio) return shellAudio;
    shellAudio = new Audio();
    shellAudio.crossOrigin = 'anonymous';
    shellAudio.preload = 'auto';
    shellAudio.addEventListener('timeupdate', drawShellPlayerWave);
    shellAudio.addEventListener('loadedmetadata', function(){
      var dur = D.getElementById('shellPlDur');
      if(dur) dur.textContent = fmtTime(shellAudio.duration);
      if(shellCurrent){
        var de = shellCurrent.querySelector('.snd-dur,.dur');
        if(de && (!de.textContent.trim() || de.textContent.trim()==='—')) de.textContent = fmtTime(shellAudio.duration);
      }
      drawShellPlayerWave();
    });
    shellAudio.addEventListener('play', function(){ paintRow(shellCurrent,true); setShellPlayIcon(true); });
    shellAudio.addEventListener('pause', function(){ paintRow(shellCurrent,false); setShellPlayIcon(false); });
    shellAudio.addEventListener('ended', function(){ paintRow(shellCurrent,false); setShellPlayIcon(false); });
    return shellAudio;
  }
  function buildShellPlayer(){
    if(global.USFX && global.USFX.playTrack) return null;
    var p = D.getElementById('shellPlayer');
    if(p) return p;
    p = D.createElement('div');
    p.id = 'shellPlayer';
    p.className = 'player shell-player';
    p.innerHTML =
      '<div class="pl-info"><div class="pl-art"><img id="shellPlArt" alt=""></div><div class="pl-text"><div class="pl-name" id="shellPlName">—</div><div class="pl-cat" id="shellPlCat">—</div></div></div>'+
      '<div class="pl-center"><div class="pl-ctrl"><button class="plb play" id="shellPlPlay" type="button" aria-label="Play / pause">'+PLAY+'</button></div><div class="pl-scrub"><span class="pl-t" id="shellPlCur">0:00</span><div class="pl-prog" id="shellPlProg"><canvas id="shellPlWave" class="pl-wave-canvas"></canvas></div><span class="pl-t right" id="shellPlDur">0:00</span></div></div>'+
      '<div class="pl-right"><button class="pl-dl" id="shellPlDl" type="button">'+svg('<path d="M12 4v10m0 0 4-4m-4 4-4-4"/><path d="M5 19h14"/>')+'Download</button><button class="pl-close" id="shellPlClose" type="button" aria-label="Close">'+svg('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>')+'</button></div>';
    D.body.appendChild(p);
    p.querySelector('#shellPlPlay').addEventListener('click', function(){ toggleShellPlayer(); });
    p.querySelector('#shellPlClose').addEventListener('click', closeShellPlayer);
    p.querySelector('#shellPlProg').addEventListener('click', function(e){
      var a = ensureShellAudio(), r = e.currentTarget.getBoundingClientRect();
      if(a.duration) a.currentTime = Math.max(0, Math.min(1, (e.clientX-r.left)/r.width)) * a.duration;
    });
    return p;
  }
  function setShellPlayIcon(on){
    var b = D.getElementById('shellPlPlay');
    if(b) b.innerHTML = on ? PAUSE : PLAY;
  }
  function toggleShellPlayer(){
    var a = ensureShellAudio();
    if(!a.src) return;
    if(a.paused) a.play().catch(function(){});
    else a.pause();
  }
  function closeShellPlayer(){
    var a = ensureShellAudio();
    a.pause();
    paintRow(shellCurrent,false);
    shellCurrent = null;
    var p = D.getElementById('shellPlayer');
    if(p) p.classList.remove('show');
    D.body.classList.remove('player-open');
  }
  function downloadURL(url,name){
    var a = D.createElement('a');
    a.href = url;
    a.download = (name||'sound').replace(/[<>:"/\\|?*]/g,'_') + '.mp3';
    D.body.appendChild(a);
    a.click();
    a.remove();
  }
  // Every sound/music download now opens the shared "Download MP3 / Trim &
  // Download" modal (assets/js/download-modal.js) instead of downloading
  // straight away. Falls back to a direct download if that module somehow
  // isn't available yet.
  function withDownloadModal(cb){
    if(global.USFXDownloadModal) return cb(global.USFXDownloadModal);
    var tries=0;
    var iv=setInterval(function(){
      tries++;
      if(global.USFXDownloadModal){ clearInterval(iv); cb(global.USFXDownloadModal); }
      else if(tries>60){ clearInterval(iv); cb(null); }
    },50);
  }
  function openDownloadModal(url,name,cat){
    withDownloadModal(function(mod){
      if(mod) mod.open({url:url,name:name,cat:cat||''});
      else downloadURL(url,name);
    });
  }
  if(!global.USFXDownloadModal){
    var dlModScript=D.createElement('script'); dlModScript.src='assets/js/download-modal.js?v=1'; D.head.appendChild(dlModScript);
  }
  function drawShellPlayerWave(){
    var cv = D.getElementById('shellPlWave'), a = shellAudio;
    if(!cv || !a) return;
    var ctx = cv.getContext('2d'), dpr = global.devicePixelRatio || 1, W = cv.offsetWidth, H = cv.offsetHeight;
    if(!W || !H) return;
    if(cv.width!==Math.round(W*dpr) || cv.height!==Math.round(H*dpr)){ cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); }
    ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,W,H);
    var peaks = shellPeaks[a.src] || [], n = peaks.length || 80, prog = a.duration ? a.currentTime/a.duration : 0;
    var primary = getComputedStyle(D.documentElement).getPropertyValue('--primary').trim() || '#2f6bff';
    var step = W/n, bw = Math.max(2, step*.62);
    for(var i=0;i<n;i++){
      var amp = peaks[i] || .12, x = i*step + (step-bw)/2, bh = Math.max(3, amp*H*.9), y = (H-bh)/2;
      ctx.fillStyle = ((x+bw/2)/W <= prog) ? primary : 'rgba(102,112,133,.35)';
      ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(x,y,bw,bh,1.5); else ctx.rect(x,y,bw,bh); ctx.fill();
    }
    var cur = D.getElementById('shellPlCur');
    if(cur) cur.textContent = fmtTime(a.currentTime);
  }
  function renderBars(el, peaks){
    if(!el || !peaks || !peaks.length) return;
    var n = +(el.dataset.bars || 42);
    if(el.classList.contains('snd-wave')) n = 34;
    if(el.classList.contains('rec-wave')) n = 52;
    var html = '';
    for(var i=0;i<n;i++){
      var amp = peaks[Math.min(peaks.length-1, Math.floor(i*peaks.length/n))] || .08;
      var h = Math.max(8, Math.round(amp*96));
      html += '<i style="height:'+h+'%;animation-delay:'+(i*.028).toFixed(2)+'s"></i>';
    }
    el.innerHTML = html;
    el.dataset.realWaveform = '1';
  }
  function getAudioContext(){
    if(shellActx) return shellActx;
    var Ctx = global.AudioContext || global.webkitAudioContext;
    shellActx = Ctx ? new Ctx() : null;
    return shellActx;
  }
  function decodePeaks(url){
    if(!url) return Promise.resolve(null);
    if(shellPeaks[url]) return Promise.resolve(shellPeaks[url]);
    var ctx = getAudioContext();
    if(!ctx) return Promise.resolve(null);
    return fetch(url,{mode:'cors'}).then(function(r){ if(!r.ok) throw new Error('audio'); return r.arrayBuffer(); })
      .then(function(ab){ return ctx.decodeAudioData(ab); })
      .then(function(buf){
        var ch = buf.getChannelData(0), n = 160, block = Math.max(1, Math.floor(ch.length/n)), peaks = [];
        for(var i=0;i<n;i++){
          var start = i*block, end = Math.min(ch.length, start+block), max = 0;
          for(var j=start;j<end;j++){ var v = Math.abs(ch[j]); if(v>max) max=v; }
          peaks.push(Math.min(1, Math.max(.04, max)));
        }
        var top = Math.max.apply(Math, peaks) || 1;
        peaks = peaks.map(function(v){ return Math.min(1, v/top); });
        shellPeaks[url] = peaks;
        return peaks;
      }).catch(function(){ return null; });
  }
  function resolveViaSearch(row){
    var name = rowName(row);
    if(!name || shellResolving[name]) return shellResolving[name] || Promise.resolve('');
    shellResolving[name] = fetch(SFX_SEARCH_API + encodeURIComponent(name), {mode:'cors'})
      .then(function(r){ return r.ok ? r.json() : null; })
      .then(function(j){
        var hit = j && j.results && j.results[0];
        if(!hit) return '';
        row.dataset.url = hit.url || soundURL(hit.filename);
        row.dataset.name = name;
        row.dataset.cat = hit.category || rowCat(row);
        return row.dataset.url;
      }).catch(function(){ return ''; });
    return shellResolving[name];
  }
  function resolveRow(row){
    var url = rowURL(row);
    if(url){
      row.dataset.url = url;
      if(!row.dataset.name) row.dataset.name = rowName(row);
      if(!row.dataset.cat) row.dataset.cat = rowCat(row);
      return Promise.resolve(url);
    }
    return resolveViaSearch(row);
  }
  function paintWaveForRow(row){
    var w = rowWave(row);
    if(!w || w.dataset.realWaveform === '1') return;
    resolveRow(row).then(function(url){
      if(!url) return;
      decodePeaks(url).then(function(peaks){
        renderBars(w, peaks);
      });
    });
  }
  function playRow(row){
    resolveRow(row).then(function(url){
      if(!url) return;
      if(global.USFX && global.USFX.playTrack){
        global.USFX.playTrack({url:url,name:row.dataset.name||rowName(row),cat:row.dataset.cat||rowCat(row),row:row});
        paintWaveForRow(row);
        return;
      }
      var a = ensureShellAudio(), p = buildShellPlayer(), same = shellCurrent === row && a.src === url;
      if(same && !a.paused){ a.pause(); return; }
      if(shellCurrent && shellCurrent !== row) paintRow(shellCurrent,false);
      shellCurrent = row;
      row.dataset.url = url;
      var name = row.dataset.name || rowName(row), cat = row.dataset.cat || rowCat(row);
      D.getElementById('shellPlName').textContent = name;
      D.getElementById('shellPlCat').textContent = cat;
      var art = D.getElementById('shellPlArt'), ri = row.querySelector('.snd-thumb');
      var bg = ri && (ri.style.backgroundImage || '');
      if(art){
        var m = bg.match(/url\\([\"']?(.+?)[\"']?\\)/);
        art.src = m ? m[1] : coverFor(cat);
        art.style.display = 'block';
      }
      D.getElementById('shellPlDl').onclick = function(){ openDownloadModal(url,name,cat); };
      a.src = url;
      a.play().catch(function(){});
      if(p) p.classList.add('show');
      D.body.classList.add('player-open');
      decodePeaks(url).then(function(peaks){ renderBars(rowWave(row), peaks); drawShellPlayerWave(); });
    });
  }
  function wireSoundRows(){
    D.querySelectorAll('.snd-row,.sfx-row,.rec-row,.track[data-url]').forEach(function(row){
      if(row.dataset.soundWired === '1') return;
      row.dataset.soundWired = '1';
      installIcons(row);
      paintWaveForRow(row);
      resolveRow(row).then(function(url){
        if(!url) return;
        row.dataset.url = url;
        var durEl = row.querySelector('.snd-dur,.dur');
        if(durEl && (!durEl.textContent.trim() || durEl.textContent.trim()==='—')){
          var meta = new Audio();
          meta.preload = 'metadata';
          meta.src = url;
          meta.addEventListener('loadedmetadata', function(){
            var t = fmtTime(meta.duration);
            if(t) durEl.textContent = t;
          });
        }
      });
      var url = rowURL(row);
      if(url) row.addEventListener('mouseenter', function(){ decodePeaks(url); }, {passive:true});
      row.addEventListener('click', function(e){
        var action = e.target.closest('.snd-act,.row-act,.rec-act,.dl,.ta,.ta-dl,a[href]');
        if(action){
          if(action.classList.contains('dl') || action.classList.contains('ta-dl') || action.getAttribute('aria-label') === 'Download'){
            e.preventDefault(); e.stopPropagation();
            resolveRow(row).then(function(u){ if(u) openDownloadModal(u, row.dataset.name || rowName(row), row.dataset.cat || rowCat(row)); });
          } else if(action.classList.contains('fav')) {
            action.classList.toggle('on');
          }
          return;
        }
        playRow(row);
      });
      row.addEventListener('keydown', function(e){
        if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); playRow(row); }
      });
    });
  }
  wireSoundRows();
  var soundObserver = new MutationObserver(wireSoundRows);
  soundObserver.observe(D.body, {childList:true,subtree:true});

  /* ---- horizontal rail scroll buttons ---- */
  D.querySelectorAll('[data-rail-scroll]').forEach(function(b){
    var rail = D.getElementById(b.getAttribute('data-rail-scroll'));
    if(rail) b.addEventListener('click', function(){ rail.scrollBy({left:460,behavior:'smooth'}); });
  });

  /* ---- tiny "sent" feel on any .ai-input ---- */
  D.querySelectorAll('.ai-input').forEach(function(box){
    var input = box.querySelector('input'), send = box.querySelector('.ai-send');
    function go(){ if(!input.value.trim())return; input.value=''; var ph=input.placeholder;
      input.placeholder='Working on it…'; setTimeout(function(){input.placeholder=ph;},1400); }
    if(send) send.addEventListener('click',go);
    if(input) input.addEventListener('keydown',function(e){ if(e.key==='Enter')go(); });
  });

  /* ---- generic chip group toggling ---- */
  D.querySelectorAll('[data-chips]').forEach(function(group){
    group.querySelectorAll('.chip').forEach(function(c){
      c.addEventListener('click', function(){
        group.querySelectorAll('.chip').forEach(function(x){x.classList.remove('active');});
        c.classList.add('active');
      });
    });
  });

})();
