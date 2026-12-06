/* =====================================================================
   UnstuntedSFX SaaS — shared shell, audio player, helpers
   ===================================================================== */
(function (global) {
  'use strict';

  /* ---------- icons (Lucide-style, 24x24 stroke) ---------- */
  const ICON = {
    dashboard:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
    sfx:'<path d="M3 12h2l2-6 3 16 3-12 2 8 2-4h4"/>',
    music:'<circle cx="6.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="15.5" r="2.5"/><path d="M9 17.5V5l11-2v12.5"/>',
    playlists:'<path d="M4 6h12M4 12h12M4 18h8"/><circle cx="19" cy="16" r="3"/><path d="M19 16V8l2 1"/>',
    search:'<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    play:'<path d="M7 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>',
    pause:'<rect x="7" y="5.5" width="3.4" height="13" rx="1" fill="currentColor" stroke="none"/><rect x="13.6" y="5.5" width="3.4" height="13" rx="1" fill="currentColor" stroke="none"/>',
    upload:'<path d="M12 16V4m0 0L7 9m5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
    chev:'<path d="m9 6 6 6-6 6"/>',
    download:'<path d="M12 4v10m0 0 4-4m-4 4-4-4"/><path d="M5 19h14"/>',
    downloads:'<path d="M12 3v9m0 0 3.5-3.5M12 12 8.5 8.5"/><path d="M4 14v3.5A2.5 2.5 0 0 0 6.5 20h11a2.5 2.5 0 0 0 2.5-2.5V14"/>',
    send:'<path d="M5 12h14M13 6l6 6-6 6"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    close:'<path d="M6 6l12 12M18 6 6 18"/>',
    user:'<circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/>',
    pricing:'<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    plugins:'<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
    home:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/>',
    folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    box:'<path d="M21 8 12 3 3 8l9 5 9-5Z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
    review:'<path d="M21 15a2 2 0 0 1-2 2H8l-4 3V5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2z"/><path d="m9 10 2 2 4-4"/>',
    team:'<circle cx="9" cy="8" r="3.4"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M17 5.2a3.4 3.4 0 0 1 0 6.4M18.5 20a6.5 6.5 0 0 0-3-5.5"/>',
    settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 13a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    light:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    dark:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  };
  const DISCORD_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.25.5a18.3 18.3 0 0 1 4.34 1.34 13.5 13.5 0 0 0-15-.01A18.3 18.3 0 0 1 8.85 3.5L8.6 3a19.8 19.8 0 0 0-4.9 1.4C.66 8.94-.16 13.36.25 17.72a19.9 19.9 0 0 0 6.06 3.06l.7-1.18a12.9 12.9 0 0 1-2.04-.98l.5-.37a14.2 14.2 0 0 0 12.07 0l.5.37c-.65.38-1.33.71-2.04.98l.7 1.18a19.9 19.9 0 0 0 6.06-3.06c.48-5.06-.82-9.44-3.16-13.3zM8.3 15.1c-1.18 0-2.15-1.08-2.15-2.4 0-1.33.95-2.41 2.15-2.41s2.17 1.09 2.15 2.4c0 1.33-.95 2.41-2.15 2.41zm7.4 0c-1.18 0-2.15-1.08-2.15-2.4 0-1.33.95-2.41 2.15-2.41s2.17 1.09 2.15 2.4c0 1.33-.94 2.41-2.15 2.41z"/></svg>';
  const svg = (n, cls='') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" class="${cls}">${ICON[n]||''}</svg>`;

  const NAV_PRIMARY = [
    ['home','Home','index.html','home'],
    ['folder','Projects','projects.html','projects'],
    ['sfx','Sound Effects','sounds.html','sfx'],
    ['music','Music','music.html','music'],
    ['review','Review','review.html','review'],
    ['team','Team','team.html','team'],
    ['settings','Settings','settings.html','settings'],
  ];
  const NAV_SECONDARY = [];

  /* ---------- shell ---------- */
  function mountShell(active){
    const sb = document.getElementById('sb');
    if(!sb) return;
    sb.className = 'sidebar';
    _lastActive = active;
    const item = ([ic,label,href,id]) => {
      const key=id||ic;
      return `<a class="nav-item${active===key?' active':''}" href="${href}"${active===key?' aria-current="page"':''}>`+
        svg(ic)+`<span>${label}</span></a>`;
    };
    const primaryHTML = NAV_PRIMARY.map(item).join('');
    const lightOn = isLight();
    sb.innerHTML =
      `<a class="brand" href="index.html" aria-label="Unstunted home"><span class="bmark"><svg viewBox="0 0 32 32" fill="none"><path d="M9 7v8a7 7 0 0 0 14 0V7" stroke="#2f6bff" stroke-width="5.4" stroke-linecap="round"/><path d="M9 7v3M23 7v3" stroke="#b9d0ff" stroke-width="5.4" stroke-linecap="round"/></svg></span><span class="u">Unstunted</span></a>`+
      `<nav class="nav" aria-label="Primary">`+
        primaryHTML+
        `<div class="nav-sep"></div>`+
        NAV_SECONDARY.map(item).join('')+
      `</nav>`+
        `<div class="nav-bottom">`+
        `<a class="nav-item nav-pro-link" href="${isPro()?'account.html':'pricing.html'}">${svg('pricing')}<span>${isPro()?'Manage plan':'Upgrade Pro'}</span></a>`+
        `<button class="nav-item" type="button" onclick="USFX.toggleTheme()" aria-label="Toggle colour theme">`+
          svg(lightOn?'dark':'light')+`<span>${lightOn?'Dark Mode':'Light Mode'}</span></button>`+
      `</div>`+
      `<a class="account${active===null?' active':''}" href="account.html">`+
        `<img class="av" src="https://i.pravatar.cc/64?img=12" alt="" width="30" height="30">`+
        `<span class="nm">Tim Editor</span></a>`;
    mountPlanRail(active);
  }

  /* ---------- colour theme (dark default + light mode) ---------- */
  function isLight(){ return document.documentElement.classList.contains('light'); }
  function applyTheme(){
    let t='dark';
    try{ t = localStorage.getItem('usfx_theme') || 'light'; }catch(_){}
    document.documentElement.classList.toggle('light', t==='light');
    document.documentElement.dataset.theme = t==='dark' ? 'dark' : 'light';
    const meta=document.querySelector('meta[name="theme-color"]');
    if(meta) meta.setAttribute('content', t==='dark' ? '#0b1020' : '#ffffff');
  }
  let _lastActive;
  function toggleTheme(){
    const light = document.documentElement.classList.toggle('light');
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
    const meta=document.querySelector('meta[name="theme-color"]');
    if(meta) meta.setAttribute('content', light ? '#ffffff' : '#0b1020');
    try{ localStorage.setItem('usfx_theme', light?'light':'dark'); }catch(_){}
    mountShell(_lastActive); // re-render so the toggle label + icon update
  }
  applyTheme();

  /* ---------- "real app" polish: favicon + instant nav ---------- */
  function _enhanceApp(){
    const docEl=document.documentElement;
    // purge any legacy service worker / Cache Storage so an old deployment
    // can never serve stale assets alongside fresh HTML (mixed-version pages)
    try{
      if('serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then(rs=>rs.forEach(r=>r.unregister())).catch(()=>{});
      if(global.caches && caches.keys) caches.keys().then(ks=>ks.forEach(k=>caches.delete(k))).catch(()=>{});
    }catch(_){}
    docEl.classList.add('js-motion');
    requestAnimationFrame(()=>docEl.classList.add('app-ready'));
    global.addEventListener('pageshow',()=>{ docEl.classList.remove('is-navigating'); routeProgress(false); });

    function routeProgress(on){
      let bar=document.getElementById('routeProgress');
      if(!bar){ bar=document.createElement('div'); bar.id='routeProgress'; bar.className='route-progress'; document.body.appendChild(bar); }
      bar.classList.toggle('is-active',!!on);
    }
    routeProgress(false);

    // brand favicon (azure waveform on dark) so tabs/bookmarks look real
    if(!document.querySelector('link[rel="icon"]')){
      const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#0e1116"/><g fill="#1d9bf6"><rect x="6.6" y="13" width="2.4" height="6" rx="1.2"/><rect x="10.8" y="9" width="2.4" height="14" rx="1.2"/><rect x="15" y="6" width="2.4" height="20" rx="1.2"/><rect x="19.2" y="10" width="2.4" height="12" rx="1.2"/><rect x="23.4" y="13" width="2.4" height="6" rx="1.2"/></g></svg>';
      const l=document.createElement('link'); l.rel='icon'; l.type='image/svg+xml';
      l.href='data:image/svg+xml,'+encodeURIComponent(svg); document.head.appendChild(l);
    }
    ['https://unstuntedsfx.net','https://cdn.unstuntedsfx.net','https://images.unsplash.com'].forEach(h=>{
      if(document.querySelector(`link[rel="preconnect"][href="${h}"]`)) return;
      const l=document.createElement('link'); l.rel='preconnect'; l.href=h; l.crossOrigin='anonymous'; document.head.appendChild(l);
    });
    // Chrome/Edge: prerender + prefetch same-origin pages on hover (instant nav)
    try{
      if(HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')){
        const where={and:[{href_matches:'/*'},{not:{href_matches:'/api/*'}},{not:{selector_matches:'[target=_blank]'}}]};
        const s=document.createElement('script'); s.type='speculationrules';
        s.textContent=JSON.stringify({
          prerender:[{source:'document',eagerness:'moderate',where}],
          prefetch:[{source:'document',eagerness:'moderate',where}]
        });
        document.head.appendChild(s);
      }
    }catch(_){}

    // Brave/Firefox (speculation rules disabled): warm the HTTP cache with a plain
    // fetch on hover/touch/focus so the actual click loads instantly from cache.
    const warmed=new Set();
    function internalHref(a){
      if(!a||!a.href||a.target==='_blank'||a.hasAttribute('download'))return null;
      let u; try{ u=new URL(a.href, location.href); }catch(_){ return null; }
      if(u.origin!==location.origin) return null;
      if(!/\.html$/.test(u.pathname) && u.pathname!=='/') return null;
      if(u.pathname===location.pathname && u.search===location.search) return null;
      return u.href;
    }
    function warm(href){
      if(!href||warmed.has(href))return; warmed.add(href);
      try{ const l=document.createElement('link'); l.rel='prefetch'; l.href=href; document.head.appendChild(l); }catch(_){}
      try{ fetch(href,{credentials:'same-origin'}).catch(()=>{}); }catch(_){}
    }
    const onHover=e=>{ const a=e.target.closest&&e.target.closest('a[href]'); if(a) warm(internalHref(a)); };
    document.addEventListener('mouseover',onHover,{passive:true});
    document.addEventListener('touchstart',onHover,{passive:true});
    document.addEventListener('focusin',onHover,{passive:true});
    document.addEventListener('click',e=>{
      if(e.defaultPrevented || e.button!==0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a=e.target.closest&&e.target.closest('a[href]');
      const href=internalHref(a);
      if(!href) return;
      docEl.classList.add('is-navigating');
      routeProgress(true);
      warm(href);
    },{capture:true});
    const idle=global.requestIdleCallback || (fn=>setTimeout(fn,600));
    idle(()=>['index.html','sounds.html','music.html','playlists.html','favorites.html','recent.html','downloads.html','plugins.html','pricing.html'].forEach(p=>warm(new URL(p, location.href).href)));
  }
  _enhanceApp();

  /* ---------- conversion layer: plan state, usage, upgrade gates ---------- */
  const PLAN_KEY='usfx_plan_v2';
  const USAGE_KEY='usfx_usage_v2';
  const PLAN_META={
    free:{name:'Free',short:'Free',price:'$0',exports:1,ai:1,pro:false,copy:'1 export/day · previews included'},
    creator:{name:'Creator',short:'Creator',price:'$4/mo',exports:999,ai:5,pro:true,copy:'Unlimited MP3 exports'},
    pro:{name:'Pro Editor',short:'Pro',price:'$6/mo',exports:999,ai:999,pro:true,copy:'WAV, plugins, AI, unlimited exports'},
    lifetime:{name:'Lifetime Pro',short:'Lifetime',price:'$100',exports:999,ai:999,pro:true,copy:'All Pro features forever'},
    'team-core':{name:'Team Core',short:'Team',price:'$14/seat',exports:999,ai:999,pro:true,copy:'Shared editor workflow'},
    'team-plus':{name:'Team Plus',short:'Team+',price:'$22/seat',exports:999,ai:999,pro:true,copy:'Approvals and shared bins'},
    'team-ultimate':{name:'Team Ultimate',short:'Studio',price:'$39/seat',exports:999,ai:999,pro:true,copy:'Studio-wide sound operations'}
  };
  function _today(){ return new Date().toISOString().slice(0,10); }
  function getPlanKey(){
    try{ return localStorage.getItem(PLAN_KEY) || 'free'; }catch(_){ return 'free'; }
  }
  function getPlan(){ return PLAN_META[getPlanKey()] || PLAN_META.free; }
  function setPlan(plan){
    const key=PLAN_META[plan]?plan:'free';
    try{ localStorage.setItem(PLAN_KEY,key); localStorage.setItem('usfx_plan', JSON.stringify(PLAN_META[key].name)); }catch(_){}
    refreshPlanUI();
    try{ window.dispatchEvent(new CustomEvent('usfx:plan-change',{detail:{plan:key}})); }catch(_){}
    return getPlan();
  }
  function _usage(){
    let u; try{ u=JSON.parse(localStorage.getItem(USAGE_KEY)||'{}'); }catch(_){ u={}; }
    if(!u || u.day!==_today()) u={day:_today(),exports:0,ai:0};
    return u;
  }
  function _saveUsage(u){ try{ localStorage.setItem(USAGE_KEY,JSON.stringify(u)); }catch(_){} }
  function usageLeft(kind){
    const p=getPlan(), u=_usage(), limit=kind==='ai'?p.ai:p.exports;
    return Math.max(0,limit-(u[kind==='ai'?'ai':'exports']||0));
  }
  function trackUsage(kind){
    const p=getPlan();
    if(p.pro) return true;
    const u=_usage(), key=kind==='ai'?'ai':'exports', limit=kind==='ai'?p.ai:p.exports;
    if((u[key]||0)>=limit) return false;
    u[key]=(u[key]||0)+1; _saveUsage(u); refreshPlanUI(); return true;
  }
  function isPro(){ return !!getPlan().pro; }
  function featureCopy(feature){
    const map={
      download:{title:'Unlock unlimited exports',desc:'Free includes one MP3 export per day. Pro unlocks unlimited MP3, WAV, commercial receipts, and editor workflow tools.',cta:'Upgrade for unlimited exports'},
      trim:{title:'Export trimmed sounds with Pro',desc:'Preview trimming for free. Pro lets you export cleaned cuts, WAV versions, and client-ready download history.',cta:'Upgrade to export trims'},
      wav:{title:'WAV is a Pro workflow',desc:'Get 24-bit/96kHz WAV downloads, clean commercial receipts, and unlimited project exports.',cta:'Upgrade for WAV'},
      ai:{title:'Export AI sound passes with Pro',desc:'Preview AI suggestions for free. Pro unlocks full layer stacks, exact sound downloads, and unlimited scene prompts.',cta:'Upgrade for AI sound design'},
      plugin:{title:'Plugins are included with Pro Editor',desc:'Install Premiere and DaVinci workflow tools to search, preview, and drag sounds directly into your timeline.',cta:'Upgrade to install plugins'},
      playlist:{title:'Export client bins with Pro',desc:'Build playlists for free. Pro unlocks zip export, commercial receipts, and unlimited project folders.',cta:'Upgrade to export bins'},
      checkout:{title:'Ready to upgrade?',desc:'Start Pro in this demo checkout and unlock the full production workflow across the app.',cta:'Continue'}
    };
    return map[feature]||map.download;
  }
  function openUpgrade(feature, opts){
    opts=opts||{};
    const c=featureCopy(feature);
    let ov=document.getElementById('upgradeModal');
    if(!ov){
      ov=document.createElement('div');
      ov.id='upgradeModal';
      ov.className='upgrade-modal';
      ov.innerHTML=`<div class="upgrade-card" role="dialog" aria-modal="true" aria-labelledby="upTitle">
        <button class="upgrade-x" type="button" aria-label="Close">${svg('close')}</button>
        <div class="upgrade-badge">Creator Pro</div>
        <h2 id="upTitle"></h2>
        <p id="upDesc"></p>
        <div class="upgrade-proof">
          <span>Unlimited exports</span><span>WAV + MP3</span><span>Premiere + DaVinci</span>
        </div>
        <div class="upgrade-actions">
          <button class="btn btn-primary" id="upPrimary" type="button"></button>
          <button class="btn btn-ghost" id="upSecondary" type="button">Keep previewing</button>
        </div>
      </div>`;
      document.body.appendChild(ov);
      ov.addEventListener('click',e=>{ if(e.target===ov || e.target.closest('.upgrade-x,#upSecondary')) ov.classList.remove('open'); });
    }
    ov.querySelector('#upTitle').textContent=c.title;
    ov.querySelector('#upDesc').textContent=opts.desc||c.desc;
    const primary=ov.querySelector('#upPrimary');
    primary.textContent=opts.cta||c.cta;
    primary.onclick=()=>{ ov.classList.remove('open'); location.href='pricing.html?intent='+encodeURIComponent(feature||'upgrade'); };
    ov.classList.add('open');
    setTimeout(()=>primary.focus({preventScroll:true}),50);
  }
  function checkout(plan){
    if(plan==='free'){ setPlan('free'); toast('Free plan active'); location.href='sounds.html'; return; }
    if(plan==='enterprise'){ openUpgrade('checkout',{desc:'Enterprise creates a private studio workspace, team licensing, and procurement-ready receipts. Demo checkout keeps you in-app.'}); return; }
    const key=PLAN_META[plan]?plan:'pro';
    let ov=document.getElementById('checkoutModal');
    if(!ov){
      ov=document.createElement('div');
      ov.id='checkoutModal';
      ov.className='upgrade-modal checkout-modal';
      ov.innerHTML=`<div class="upgrade-card checkout-card" role="dialog" aria-modal="true" aria-labelledby="coTitle">
        <button class="upgrade-x" type="button" aria-label="Close">${svg('close')}</button>
        <div class="upgrade-badge">Secure demo checkout</div>
        <h2 id="coTitle"></h2>
        <p id="coDesc"></p>
        <div class="checkout-lines">
          <div><span>Plan</span><b id="coPlan"></b></div>
          <div><span>Today</span><b id="coPrice"></b></div>
          <div><span>Includes</span><b>Unlimited exports + Pro workflow</b></div>
        </div>
        <button class="btn btn-primary checkout-go" id="coGo" type="button">Start Pro</button>
        <button class="btn btn-ghost checkout-cancel" type="button">Compare plans</button>
      </div>`;
      document.body.appendChild(ov);
      ov.addEventListener('click',e=>{ if(e.target===ov || e.target.closest('.upgrade-x,.checkout-cancel')) ov.classList.remove('open'); });
    }
    const meta=PLAN_META[key];
    ov.querySelector('#coTitle').textContent='Start '+meta.name;
    ov.querySelector('#coDesc').textContent='This static demo simulates checkout, updates your plan instantly, and unlocks the paid moments across the site.';
    ov.querySelector('#coPlan').textContent=meta.name;
    ov.querySelector('#coPrice').textContent=meta.price;
    const go=ov.querySelector('#coGo');
    go.textContent='Start '+meta.short;
    go.onclick=()=>{
      go.disabled=true; go.textContent='Processing...';
      setTimeout(()=>{ setPlan(key); ov.classList.remove('open'); go.disabled=false; go.textContent='Start '+meta.short; toast(meta.name+' active'); location.href='index.html?upgraded=1'; },650);
    };
    ov.classList.add('open');
    setTimeout(()=>go.focus({preventScroll:true}),50);
  }
  function requirePro(feature, opts){
    opts=opts||{};
    if(isPro()) return true;
    if(opts.allowFree && trackUsage(opts.kind||'exports')) return true;
    openUpgrade(feature, opts);
    return false;
  }
  function mountPlanRail(active){
    if(!document.body) return;
    let rail=document.getElementById('planRail');
    if(!rail){
      rail=document.createElement('div');
      rail.id='planRail';
      rail.className='plan-rail';
      rail.innerHTML=`<div class="plan-rail-main"><span class="plan-dot"></span><b id="planRailName"></b><span id="planRailCopy"></span></div><a id="planRailCta" href="pricing.html"></a>`;
      document.body.appendChild(rail);
    }
    refreshPlanUI();
  }
  function refreshPlanUI(){
    const p=getPlan(), u=_usage(), rail=document.getElementById('planRail');
    if(rail){
      const left=usageLeft('exports');
      document.getElementById('planRailName').textContent=p.name;
      // keep the persistent chrome quiet: plan descriptor while exports remain,
      // the countdown only once the limit is actually hit (friction moment)
      document.getElementById('planRailCopy').textContent=p.pro?p.copy:(left>0?p.copy:'No free exports left today');
      const cta=document.getElementById('planRailCta');
      cta.textContent=p.pro?'Manage plan':'Upgrade';
      cta.href=p.pro?'account.html':'pricing.html';
      rail.classList.toggle('is-pro',p.pro);
    }
    document.querySelectorAll('[data-plan-name]').forEach(el=>el.textContent=p.name);
    document.querySelectorAll('[data-plan-copy]').forEach(el=>el.textContent=p.copy);
    document.documentElement.dataset.plan=p.pro?'pro':'free';
  }

  /* ---------- helpers ---------- */
  const esc = s => String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const fmtTime = s => { if(!isFinite(s)||s<0)s=0; const m=Math.floor(s/60),x=Math.floor(s%60); return m+':'+String(x).padStart(2,'0'); };
  const titleCase = s => String(s||'').replace(/[-_]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase()).trim();

  // deterministic cover art for a string (Unsplash source by keyword + seed)
  const ART_KEYWORDS = {Water:'water,splash',Animals:'animal,wildlife',Vehicles:'car,traffic',Weapons:'metal',Horror:'dark,fog',Nature:'forest,nature',Weather:'storm,rain',Ambience:'city,night',Foley:'texture',Objects:'object,studio',Aircraft:'airplane,sky',Boats:'boat,sea','Sci-Fi & Fantasy':'neon,space','UI & Technology':'circuit,tech','Human Sounds':'crowd,people','Musical Elements':'concert,music','Impacts & Destruction':'explosion','Alarms & Signals':'siren',Industrial:'factory,industrial',Cartoon:'colorful',electronic:'neon,synth',ambient:'fog,calm','hip-hop':'street,urban',classical:'orchestra',cinematic:'cinematic,film',lofi:'cozy,desk',jazz:'jazz,club',rock:'guitar,concert',pop:'stage,lights'};
  function artFor(cat, seed){
    const kw = ART_KEYWORDS[cat] || 'sound,audio';
    const n = Math.abs(hash(String(seed||cat))) % 80;
    return `https://source.unsplash.com/300x400/?${encodeURIComponent(kw)}&sig=${n}`;
  }
  function hash(s){let h=0;for(let i=0;i<s.length;i++){h=(h<<5)-h+s.charCodeAt(i)|0;}return h;}

  /* ---------- album cover art (reliable Unsplash photo IDs) ----------
     One source of truth used by the player bar, playlists, and dashboard.
     Keyed by SFX category name AND music genre keyword. Music track cats look
     like "Genre · Artist", so we also match the leading genre token. */
  const COVER_IDS = {
    // SFX categories
    'Aircraft':'1436491865332-7a61a109cc05','Alarms & Signals':'1517524008697-84bbe3c3fd98',
    'Ambience':'1470071459604-3b5ec3a7fe05','Animals':'1474511320723-9a56873867b5',
    'Cartoon':'1513151233558-d860c5398176','Foley':'1453738773917-9c3eff1db985',
    'Horror':'1509248961158-e54f6934749c','Human Sounds':'1491438590914-bc09fcaaf77a',
    'Impacts & Destruction':'1547826039-bfc35e0f1ea8','Industrial':'1504328345606-18bbc8c9d7d1',
    'Miscellaneous':'1526170375885-4d8ecf77b99f','Musical Elements':'1507838153414-b4b713384a76',
    'Nature':'1441974231531-c6227db76b6e','Objects':'1558618666-fcd25c85cd64',
    'Retro Game':'1550745165-9bc0b252726f','Sci-Fi & Fantasy':'1451187580459-43490279c0fa',
    'UI & Technology':'1518770660439-4636190af475','Vehicles':'1485291571150-772bcfc10da5',
    'Water':'1507525428034-b723cf961d3e','Weapons':'1617619684349-a5f3a494c0ff',
    'Weather':'1472120435266-53107fd0c44a',
    // music genres
    'pop':'1493225457124-a3eb161ffa5f','jazz':'1415201364774-f6f0bb35f28f',
    'electronic':'1473341304170-971dccb5ac1e','hip-hop':'1601643157091-ce5c665179ab',
    'rock':'1498038432885-c6f3f1b912ee','cinematic':'1451187580459-43490279c0fa',
    'classical':'1465847899084-d164df4dedc6','ambient':'1506905925346-21bda4d32df4',
    'lofi':'1519389950473-47ba0277781c','rnb':'1516450360452-9312f5e86fc7',
    'world':'1514320291840-2e0a9bf2a9ae','other':'1511379938547-c1f69419868d',
  };
  const _COVER_POOL = Object.values(COVER_IDS);
  function coverFor(cat, size){
    const w = size || 96;
    let id = COVER_IDS[cat];                                   // exact (SFX category)
    if(!id && cat){
      const key = String(cat).split('·')[0].trim().toLowerCase();
      id = COVER_IDS[key] || COVER_IDS[key.replace(/\s+/g,'-')]; // music "Genre · Artist"
    }
    if(!id) id = _COVER_POOL[Math.abs(hash(String(cat||'sound'))) % _COVER_POOL.length]; // stable fallback
    return `https://images.unsplash.com/photo-${id}?w=${w}&h=${w}&fit=crop&q=72&auto=format`;
  }
  // album-cover HTML for a playlist: 2×2 mosaic of its track covers, else a gradient
  function playlistArt(p, size){
    if(p && p.coverImage) return `<img class="cimg" src="${p.coverImage}" alt="">`;
    const tracks = (p && p.tracks) || [];
    if(tracks.length){
      const cells = tracks.slice(0,4).map(t=>`<img src="${coverFor(t.cat, size||140)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`);
      if(cells.length===1) return `<img class="cimg" src="${coverFor(tracks[0].cat, size||220)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`;
      while(cells.length<4) cells.push('<span class="pl-mcell"></span>'); // pad to a tidy 2×2
      return `<div class="pl-mosaic">${cells.join('')}</div>`;
    }
    const c = ['#1d9bf6','#7c3aed','#0ea5e9','#10b981','#f59e0b','#ef4444'];
    const h = Math.abs(hash(String((p&&p.name)||'pl')));
    return `<div class="pl-cover-grad" style="--c1:${c[h%c.length]};--c2:${c[(h>>3)%c.length]}">`+svg('playlists')+`</div>`;
  }

  /* ---------- favorites (liked sounds) + recently played ---------- */
  const FAVS_KEY='usfx_favs', PLAYED_KEY='usfx_played';
  function _readL(k){ try{ const a=JSON.parse(localStorage.getItem(k)); return Array.isArray(a)?a:[]; }catch(_){ return []; } }
  function _writeL(k,a){ try{ localStorage.setItem(k,JSON.stringify(a)); }catch(_){} }
  const favs={
    list(){ return _readL(FAVS_KEY); },
    has(url){ return !!url && _readL(FAVS_KEY).some(f=>f.url===url); },
    // returns true when the track ends up favourited, false when removed
    toggle(t){
      if(!t||!t.url) return false;
      let a=_readL(FAVS_KEY);
      const on=!a.some(f=>f.url===t.url);
      a = on ? [{url:t.url,name:t.name||'Untitled',cat:t.cat||'',ts:Date.now()},...a.filter(f=>f.url!==t.url)]
             : a.filter(f=>f.url!==t.url);
      _writeL(FAVS_KEY,a.slice(0,500));
      toast(on?'Added to Favorites':'Removed from Favorites');
      try{ window.dispatchEvent(new CustomEvent('usfx:fav-change',{detail:{url:t.url,on}})); }catch(_){}
      return on;
    }
  };
  function recordPlay(t){
    if(!t||!t.url) return;
    let a=_readL(PLAYED_KEY).filter(x=>x&&x.url!==t.url);
    a.unshift({url:t.url,name:t.name||'Untitled',cat:t.cat||'',ts:Date.now()});
    _writeL(PLAYED_KEY,a.slice(0,40));
  }
  // one shared handler for every [data-act="fav"] button on any page — reads the
  // track from the closest row's dataset, so pages only add the button markup.
  function _favBtnSync(btn,on){
    btn.classList.toggle('faved',on);
    btn.setAttribute('aria-pressed',on?'true':'false');
    btn.title=on?'Remove from Favorites':'Add to Favorites';
  }
  document.addEventListener('click',e=>{
    const btn=e.target.closest && e.target.closest('[data-act="fav"]');
    if(!btn) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const row=btn.closest('[data-url]');
    const t=row?{url:row.dataset.url,name:row.dataset.name,cat:row.dataset.cat}
               :{url:audio.src,name:document.getElementById('plName')?.textContent,cat:document.getElementById('plCat')?.textContent};
    _favBtnSync(btn, favs.toggle(t));
  },true);
  // keep every visible heart in sync when a favourite changes anywhere
  window.addEventListener('usfx:fav-change',e=>{
    const {url,on}=e.detail||{};
    document.querySelectorAll('[data-act="fav"]').forEach(b=>{
      const row=b.closest('[data-url]');
      const u=row?row.dataset.url:(b.id==='plFav'?audio.src:null);
      if(u===url) _favBtnSync(b,on);
    });
  });

  /* ---------- data layer (live unstuntedsfx.net catalog) ---------- */
  const SFX_BASE   = 'https://unstuntedsfx.net';
  const AUDIO_BASE = '/audio/';
  const soundURL = f => AUDIO_BASE + String(f).split('/').map(encodeURIComponent).join('/');
  const musicURL = f => AUDIO_BASE + String(f).split('/').map(encodeURIComponent).join('/');

  let _sfxCache = null, _musicCache = null;
  async function loadSFX(){
    if(_sfxCache) return _sfxCache;
    const parts = await Promise.all([1,2,3].map(async n=>{
      try{
        let r = await fetch(`${SFX_BASE}/sfx-data-${n}.json?v=4`);
        if(!r.ok) throw 0; return await r.json();
      }catch(_){ return []; }
    }));
    _sfxCache = parts.flat();
    return _sfxCache;
  }
  async function loadMusic(){
    if(_musicCache) return _musicCache;
    try{ const r = await fetch(`${SFX_BASE}/music-data.json`); _musicCache = r.ok ? await r.json() : []; }
    catch(_){ _musicCache = []; }
    return _musicCache;
  }

  /* ---------- global audio player — production control bar ---------- */
  const audio = new Audio();
  audio.crossOrigin = 'anonymous';
  audio.preload = 'auto';
  let curRow = null, _loop = false, _shuffle = false, _muted = false, _lastVol = 1;
  global.pitchSt = 0;
  const _wvPeaks = {};

  function buildPlayerBar(){
    if(document.getElementById('player')) return;
    const p = document.createElement('div');
    p.className = 'player'; p.id = 'player';
    p.innerHTML =
      `<div class="pl-info">`+
        `<div class="pl-art" id="plArtWrap"><img id="plArtImg" src="" alt=""></div>`+
        `<div class="pl-text"><div class="pl-name" id="plName">—</div><div class="pl-cat" id="plCat">—</div></div>`+
      `</div>`+
      `<div class="pl-center">`+
        `<div class="pl-ctrl">`+
          `<button class="plb" id="plShuffleBtn" onclick="USFX.toggleShuffle()" title="Shuffle"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/></svg></button>`+
          `<button class="plb" onclick="USFX.skipTrack(-1)" title="Previous"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/></svg></button>`+
          `<button class="plb play" id="plPlayBtn" onclick="USFX.togglePlay()"><svg viewBox="0 0 20 20" id="plPlayIcon"><path d="M6.3 2.841A1.5 1.5 0 004 4.11V15.89a1.5 1.5 0 002.3 1.269l9.344-5.89a1.5 1.5 0 000-2.538L6.3 2.84z" fill="currentColor"/></svg></button>`+
          `<button class="plb" onclick="USFX.skipTrack(1)" title="Next"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 18l8.5-6L6 6v12zm10-12h2v12h-2z"/></svg></button>`+
          `<button class="plb" id="plLoopBtn" onclick="USFX.toggleLoop()" title="Loop"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg></button>`+
        `</div>`+
        `<div class="pl-scrub">`+
          `<span class="pl-t" id="plTimeCur">0:00</span>`+
          `<div class="pl-prog" id="plProg" onclick="USFX.scrubClick(event)" onmousedown="USFX.scrubDrag(event)">`+
            `<div style="display:none"><div class="pl-fill" id="plFill"><div class="pl-thumb"></div></div></div>`+
            `<canvas id="plWave" class="pl-wave-canvas"></canvas>`+
          `</div>`+
          `<span class="pl-t right" id="plTimeDur">0:00</span>`+
        `</div>`+
      `</div>`+
      `<div class="pl-right">`+
        `<div class="pl-vol-wrap"><button class="pl-vol-btn" id="plVolBtn" onclick="USFX.toggleMute()" title="Volume"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path id="plVolW1" d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path id="plVolW2" d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg></button>`+
          `<input type="range" class="pl-vol-range" id="plVolRange" min="0" max="1" step=".02" value="1" oninput="USFX.setVolume(+this.value)"></div>`+
        `<button class="pl-pitch-btn" id="plPitchBtn" onclick="USFX.togglePitchModal()" title="Pitch shift"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="20" x2="12" y2="4"/><polyline points="6 10 12 4 18 10"/></svg><span id="plPitchLabel">Pitch</span></button>`+
        `<button class="pl-fav" id="plFav" data-act="fav" title="Add to Favorites" aria-pressed="false">${svg('heart')}</button>`+
        `<button class="pl-dl" id="plShare" onclick="USFX.plShareCurrent()" title="Share"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>Share</button>`+
        `<button class="pl-dl" id="plDl"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12h12M8 2v8m-3-3l3 3 3-3"/></svg>Download</button>`+
        `<button class="pl-close" onclick="USFX.closePlayer()" title="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>`+
      `</div>`;
    document.body.appendChild(p);
    const pm = document.createElement('div');
    pm.className = 'pitch-modal'; pm.id = 'pitchModal';
    pm.innerHTML =
      `<div class="pm-header"><span class="pm-title">Pitch Shift</span><button class="pm-reset" onclick="USFX.setPitch(0)">Reset</button></div>`+
      `<div class="pm-display"><div class="pm-semitones" id="pmSemitones">0</div><div class="pm-unit">semitones</div></div>`+
      `<div class="pm-slider-wrap"><input type="range" class="pm-slider" id="plPitchRange" min="-12" max="12" step="1" value="0" oninput="USFX.setPitch(+this.value)"></div>`+
      `<div class="pm-ticks"><span class="pm-tick">−12</span><span class="pm-tick">−6</span><span class="pm-tick center">0</span><span class="pm-tick">+6</span><span class="pm-tick">+12</span></div>`+
      `<div class="pm-steps"><button class="pm-step" onclick="USFX.setPitch(Math.max(-12,pitchSt-1))">−</button><button class="pm-step" onclick="USFX.setPitch(Math.min(12,pitchSt+1))">+</button></div>`;
    document.body.appendChild(pm);
    if(window.ResizeObserver){ const cv=document.getElementById('plWave'); if(cv) new ResizeObserver(()=>_wvDraw()).observe(cv); }
  }

  function setIcon(p){
    const el=document.getElementById('plPlayIcon'); if(!el) return;
    el.innerHTML = p ? '<path d="M5 4h3v12H5V4zm7 0h3v12h-3V4z" fill="currentColor"/>'
                     : '<path d="M6.3 2.841A1.5 1.5 0 004 4.11V15.89a1.5 1.5 0 002.3 1.269l9.344-5.89a1.5 1.5 0 000-2.538L6.3 2.84z" fill="currentColor"/>';
  }
  function _showPlayer(){ const p=document.getElementById('player'); if(p) p.classList.add('show'); document.body.classList.add('player-open'); }
  function _hidePlayer(){ const p=document.getElementById('player'); if(p) p.classList.remove('show'); document.body.classList.remove('player-open'); }

  /* waveform scrubber (deterministic synthetic peaks — instant, themed) */
  function _wvDraw(){
    const cv=document.getElementById('plWave'); if(!cv) return;
    const ctx2=cv.getContext('2d'), dpr=window.devicePixelRatio||1, W=cv.offsetWidth, H=cv.offsetHeight;
    if(!W||!H) return;
    if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){ cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); }
    ctx2.setTransform(dpr,0,0,dpr,0,0); ctx2.clearRect(0,0,W,H);
    const peaks=_wvPeaks[audio.src]||null, n=peaks?peaks.length:80;
    const prog=audio.duration?(audio.currentTime/audio.duration):0;
    const light=document.documentElement.classList.contains('light');
    const colPlayed='#1d9bf6', colRest=light?'rgba(0,0,0,.26)':'rgba(255,255,255,.34)';
    const step=W/n, bw=Math.max(2,step*0.6);
    for(let i=0;i<n;i++){
      const x=i*step+(step-bw)/2, amp=peaks?peaks[i]:0.35, bh=Math.max(3,amp*H*0.88), y=(H-bh)/2;
      ctx2.fillStyle=((x+bw/2)/W<=prog)?colPlayed:colRest;
      ctx2.beginPath(); if(ctx2.roundRect)ctx2.roundRect(x,y,bw,bh,1.5); else ctx2.rect(x,y,bw,bh); ctx2.fill();
    }
    if(prog>0&&prog<1){ const px=prog*W; ctx2.strokeStyle=light?'rgba(29,155,246,.7)':'rgba(255,255,255,.6)'; ctx2.lineWidth=1.5; ctx2.beginPath(); ctx2.moveTo(px,2); ctx2.lineTo(px,H-2); ctx2.stroke(); }
  }
  function _wvLoad(url){
    if(!url) return; if(_wvPeaks[url]){ _wvDraw(); return; }
    let h=0; for(let i=0;i<url.length;i++) h=(((h<<5)-h)+url.charCodeAt(i))|0; h=h>>>0;
    const n=80, pk=new Float32Array(n);
    for(let i=0;i<n;i++){ h=(h*1664525+1013904223)>>>0; const t=i/(n-1), env=Math.sin(t*Math.PI)*0.55+0.45; pk[i]=((h&0xFF)/255)*env*0.9+0.05; }
    _wvPeaks[url]=pk; _wvDraw();
  }

  function scrubClick(e){ const r=document.getElementById('plProg').getBoundingClientRect(); if(audio.duration) audio.currentTime=((e.clientX-r.left)/r.width)*audio.duration; }
  function scrubDrag(e){
    const prog=document.getElementById('plProg');
    function mv(ev){ const t=ev.touches?ev.touches[0]:ev, r=prog.getBoundingClientRect(), pct=Math.max(0,Math.min(1,(t.clientX-r.left)/r.width)); if(audio.duration) audio.currentTime=pct*audio.duration; }
    function up(){ window.removeEventListener('mousemove',mv); window.removeEventListener('mouseup',up); }
    window.addEventListener('mousemove',mv); window.addEventListener('mouseup',up);
  }

  function _visibleRows(){ return [...document.querySelectorAll('.track,.tr-row,.snd-row,.sfx-row,.rec-row')].filter(r=>r.dataset && r.dataset.url && r.offsetParent!==null); }
  function _playRow(row){ if(row) playTrack({url:row.dataset.url,name:row.dataset.name,cat:row.dataset.cat,row}); }
  function togglePlay(){ if(!audio.src) return; audio.paused ? audio.play().then(()=>setIcon(true)).catch(()=>{}) : (audio.pause(), setIcon(false)); }
  function skipTrack(dir){ const rows=_visibleRows(), i=rows.indexOf(curRow); if(rows[i+dir]) _playRow(rows[i+dir]); }
  function toggleShuffle(){ _shuffle=!_shuffle; document.getElementById('plShuffleBtn')?.classList.toggle('active',_shuffle); }
  function toggleLoop(){ _loop=!_loop; audio.loop=_loop; document.getElementById('plLoopBtn')?.classList.toggle('active',_loop); }
  function setVolume(v){ audio.volume=v; _lastVol=v; _muted=v===0; const r=document.getElementById('plVolRange'); if(r)r.value=v; _updateVolIcon(v); }
  function toggleMute(){ if(_muted){ setVolume(_lastVol||1); _muted=false; } else { _lastVol=audio.volume; setVolume(0); _muted=true; } }
  function _updateVolIcon(v){ const w1=document.getElementById('plVolW1'), w2=document.getElementById('plVolW2'); if(w1)w1.style.opacity=v<0.01?'0':'1'; if(w2)w2.style.opacity=v<0.5?'0':'1'; }

  let _pitchOpen=false;
  function togglePitchModal(){ _pitchOpen=!_pitchOpen; document.getElementById('pitchModal')?.classList.toggle('open',_pitchOpen); document.getElementById('plPitchBtn')?.classList.toggle('active',_pitchOpen); }
  function closePitchModal(){ _pitchOpen=false; document.getElementById('pitchModal')?.classList.remove('open'); document.getElementById('plPitchBtn')?.classList.remove('active'); }
  function setPitch(v){
    v=Math.max(-12,Math.min(12,v)); global.pitchSt=v; audio.playbackRate=Math.pow(2,v/12);
    const lbl=v===0?'Pitch':((v>0?'+'+v:''+v)+' st'); const lel=document.getElementById('plPitchLabel'); if(lel)lel.textContent=lbl;
    const disp=document.getElementById('pmSemitones'); if(disp){ disp.textContent=v===0?'0':(v>0?'+'+v:''+v); disp.classList.toggle('shifted',v!==0); }
    const rng=document.getElementById('plPitchRange'); if(rng)rng.value=v;
  }

  function plShareCurrent(){
    const name=document.getElementById('plName')?.textContent||''; if(!audio.src){ toast('Nothing playing'); return; }
    const slug=String(name).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
    const link='https://unstuntedsfx.net/sounds/'+slug;
    // copy the link straight to the clipboard — no native share sheet
    try{
      if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(link).catch(()=>_legacyCopy(link));
      else _legacyCopy(link);
    }catch(_){ _legacyCopy(link); }
    toast('Link Copied!'); // show immediately, copy is effectively instant
  }
  function _legacyCopy(text){
    try{ const t=document.createElement('textarea'); t.value=text; t.style.position='fixed'; t.style.opacity='0'; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }catch(_){}
  }
  function _recordDl(name,cat,url){ try{ const f=decodeURIComponent(String(url).split('/').pop()||''); let a=JSON.parse(localStorage.getItem('usfx_dls')||'[]'); a=a.filter(x=>x.f!==f); a.unshift({n:name,c:cat||'',f,ts:Date.now()}); localStorage.setItem('usfx_dls',JSON.stringify(a.slice(0,500))); }catch(_){}}
  function _dlCurrent(url,name,cat){
    // Opens the shared Download MP3 / Trim & Download modal (assets/js/download-modal.js,
    // lazy-loaded by shell.js on every page) instead of downloading straight away.
    if(window.USFXDownloadModal){ window.USFXDownloadModal.open({url,name,cat}); return; }
    let tries=0;
    const iv=setInterval(()=>{
      tries++;
      if(window.USFXDownloadModal){ clearInterval(iv); window.USFXDownloadModal.open({url,name,cat}); }
      else if(tries>60){ clearInterval(iv);
        if(!requirePro('download',{allowFree:true,kind:'exports'})) return;
        const fn=(name||'sound').replace(/[<>:"/\\|?*]/g,'_')+'.mp3';
        fetch(url,{mode:'cors'}).then(r=>r.blob()).then(b=>{ const a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download=fn; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),3e4); _recordDl(name,cat,url); toast('Downloaded!'); }).catch(()=>{ const a=document.createElement('a'); a.href=url; a.download=fn; a.click(); _recordDl(name,cat,url); });
      }
    },50);
  }
  function closePlayer(){ audio.pause(); setIcon(false); if(curRow){ curRow.classList.remove('playing'); curRow=null; } _hidePlayer(); }

  audio.addEventListener('timeupdate', ()=>{
    if(audio.duration){ const f=document.getElementById('plFill'); if(f)f.style.width=(audio.currentTime/audio.duration*100)+'%'; }
    const c=document.getElementById('plTimeCur'); if(c)c.textContent=fmtTime(audio.currentTime);
    _wvDraw();
  });
  audio.addEventListener('loadedmetadata', ()=>{ const d=document.getElementById('plTimeDur'); if(d)d.textContent=fmtTime(audio.duration); _wvDraw(); });
  audio.addEventListener('play', ()=>{ setIcon(true); if(curRow)curRow.classList.add('playing'); });
  audio.addEventListener('pause', ()=>{ setIcon(false); });
  audio.addEventListener('ended', ()=>{
    if(_loop) return;
    const rows=_visibleRows();
    if(_shuffle && rows.length){ _playRow(rows[Math.floor(Math.random()*rows.length)]); return; }
    const i=rows.indexOf(curRow);
    if(rows[i+1]) _playRow(rows[i+1]);
    else { setIcon(false); if(curRow)curRow.classList.remove('playing'); }
  });

  // keyboard shortcuts (Space play/pause, ←/→ skip, D download) — real-app feel
  document.addEventListener('keydown', e=>{
    if(/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)||document.activeElement?.isContentEditable) return;
    if(!audio.src) return;
    if(e.code==='Space'){ e.preventDefault(); togglePlay(); }
    else if(e.code==='ArrowRight'){ skipTrack(1); }
    else if(e.code==='ArrowLeft'){ skipTrack(-1); }
    else if(e.key==='d'||e.key==='D'){ const n=document.getElementById('plName')?.textContent||'', c=document.getElementById('plCat')?.textContent||''; _dlCurrent(audio.src,n,c); }
  });
  document.addEventListener('click', e=>{ if(_pitchOpen && !e.target.closest('#pitchModal') && !e.target.closest('#plPitchBtn')) closePitchModal(); });

  function playTrack({url,name,cat,row,btn}){
    buildPlayerBar();
    // toggle only applies to a real row element; cardless calls (row:null, e.g. AI/hum
    // results) always load + play, and only re-toggle when it's the same url.
    const sameRow = row && curRow===row;
    if(sameRow && !audio.paused){ audio.pause(); return; }
    if(sameRow && audio.paused){ audio.play().then(()=>setIcon(true)).catch(()=>{}); return; }
    if(!row && audio.src===url && !audio.paused){ audio.pause(); return; }
    if(!row && audio.src===url && audio.paused){ audio.play().then(()=>setIcon(true)).catch(()=>{}); return; }
    if(curRow) curRow.classList.remove('playing');
    curRow = row||null; if(curRow) curRow.classList.add('playing');
    document.getElementById('plName').textContent = name||'—';
    document.getElementById('plCat').textContent = cat||'';
    const img=document.getElementById('plArtImg');
    // album cover for every play: prefer the row's own art, else derive from category
    let art='';
    if(row){
      const ri=row.querySelector('.t-art img,.tr-thumb img,.mu-t10-art img');
      if(ri&&ri.getAttribute('src')) art=ri.src;
      if(!art){
        const thumb=row.querySelector('.snd-thumb');
        const bg=thumb && (thumb.style.backgroundImage || '');
        const match=bg && bg.match(/url\(["']?(.+?)["']?\)/);
        if(match) art=match[1];
      }
    }
    if(!art) art=coverFor(cat, 120);
    if(img){ if(art){ img.src=art; img.style.display='block'; } else { img.removeAttribute('src'); img.style.display='none'; } }
    const f=document.getElementById('plFill'); if(f)f.style.width='0%';
    audio.src=url; audio.playbackRate=Math.pow(2,(global.pitchSt||0)/12); audio.play().then(()=>setIcon(true)).catch(()=>{});
    _wvLoad(url); _showPlayer();
    recordPlay({url,name,cat});                       // powers Recently played + dashboard Recent Activity
    const fv=document.getElementById('plFav'); if(fv) _favBtnSync(fv, favs.has(url));
    document.getElementById('plDl').onclick = ()=> _dlCurrent(url,name,cat);
  }

  Object.assign(global, { togglePlay, skipTrack, toggleShuffle, toggleLoop, scrubClick, scrubDrag, setVolume, toggleMute, togglePitchModal, closePitchModal, setPitch, plShareCurrent, closePlayer });

  // Warm the cache so a later click starts instantly. The prefetch element MUST
  // use the same crossOrigin as the player's audio element — the browser keys its
  // media cache by CORS mode, so a mismatch would buffer into a bucket the player
  // never reads (every click would then re-download from the network).
  const prefetched=new Set();
  const _warm=[]; // retain prefetch elements so the browser can't GC them mid-buffer
  function prefetch(url){
    if(!url || prefetched.has(url)) return; prefetched.add(url);
    try{
      const a=new Audio(); a.crossOrigin='anonymous'; a.preload='auto'; a.src=url; if(a.load) a.load();
      _warm.push(a); if(_warm.length>24) _warm.shift();
    }catch(_){}
  }

  /* ---------- scroll reveal ---------- */
  function revealOnScroll(root){
    const els=(root||document).querySelectorAll('.reveal:not(.in)');
    if(!('IntersectionObserver'in window)){els.forEach(e=>e.classList.add('in'));return;}
    const io=new IntersectionObserver((ents)=>{ents.forEach(en=>{if(en.isIntersecting){en.target.classList.add('in');io.unobserve(en.target);}});},{rootMargin:'0px 0px -8% 0px'});
    els.forEach(e=>io.observe(e));
  }

  /* ---------- toast ---------- */
  let _tt;
  function toast(msg){
    let t=document.getElementById('toast');
    if(!t){t=document.createElement('div');t.id='toast';t.className='toast';document.body.appendChild(t);}
    t.textContent=msg; t.classList.add('show'); clearTimeout(_tt);
    _tt=setTimeout(()=>t.classList.remove('show'),2200);
  }

  global.USFX = {
    svg, mountShell, toggleTheme, esc, fmtTime, titleCase, artFor, coverFor, playlistArt, hash,
    loadSFX, loadMusic, soundURL, musicURL, playTrack, prefetch, favs, recordPlay,
    revealOnScroll, toast, audio,
    getPlan, setPlan, isPro, usageLeft, trackUsage, requirePro, openUpgrade, checkout, refreshPlanUI,
    // player control bar (referenced by inline onclick handlers in the markup)
    togglePlay, skipTrack, toggleShuffle, toggleLoop, scrubClick, scrubDrag,
    setVolume, toggleMute, togglePitchModal, closePitchModal, setPitch,
    plShareCurrent, closePlayer
  };

  // Paint the sidebar immediately (no empty-rail flash on each load). Pages still
  // call mountShell in their own init; that's idempotent and confirms the state.
  try{
    const f=(location.pathname.split('/').pop()||'index.html');
    const map={'':'dashboard','index.html':'dashboard','sounds.html':'sfx','music.html':'music',
      'pricing.html':'pricing','playlists.html':'playlists',
      'favorites.html':'favorites','recent.html':'recent',
      'downloads.html':'downloads','plugins.html':'plugins','account.html':null};
    if(document.getElementById('sb') && Object.prototype.hasOwnProperty.call(map,f)) mountShell(map[f]);
  }catch(_){}
})(window);
