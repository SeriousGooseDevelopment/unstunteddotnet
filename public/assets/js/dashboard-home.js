/* Dashboard — new homepage layout adapted to the original UnstuntedSFX theme. */
(function (global) {
  'use strict';
  const U = global.USFX;

  function readList(k){ try{ const a=JSON.parse(localStorage.getItem(k)); return Array.isArray(a)?a:[]; }catch(_){ return []; } }
  function readStr(k, d){ try{ const v=JSON.parse(localStorage.getItem(k)); return (typeof v==='string'&&v)?v:d; }catch(_){ return d; } }

  function buildGreeting(plN){
    const h=new Date().getHours();
    const part = h<5?'Good evening' : h<12?'Good morning' : h<17?'Good afternoon' : 'Good evening';
    const hi=document.getElementById('greetHi'); if(hi) hi.textContent=part+', Tim';
    const dls=readList('usfx_dls').length;
    const plan=(U.getPlan ? U.getPlan().name : readStr('usfx_plan','Free'));
    const meta=document.getElementById('greetMeta');
    if(meta){
      const activity = (plN || dls)
        ? `<span><b>${plN}</b> playlist${plN===1?'':'s'}</span><span class="g-dot"></span>`+
          `<span><b>${dls}</b> download${dls===1?'':'s'}</span>`
        : '<span><b>Ready</b> for your next edit</span>';
      // free plan: surface remaining exports here (the fixed plan pill is
      // hidden on the dashboard — it collided with the aside's AI panel)
      const p = U.getPlan ? U.getPlan() : null;
      const left = (p && !p.pro && U.usageLeft) ? U.usageLeft('exports') : null;
      const usage = left==null ? '' :
        `<span class="g-dot"></span><span><b>${left}</b> free export${left===1?'':'s'} left today</span>`;
      meta.innerHTML = activity + '<span class="g-dot"></span>' +
        `<span class="g-plan">${U.svg('pricing')}${U.esc(plan)}</span>` + usage;
    }
  }

  const COVERS = [
    { cap:'Cinematic Whoosh Rise 04', q:'whoosh', tags:['Whoosh','Rise','Cinematic'], dur:'0:04' },
    { cap:'Impact Hit - Deep 02', q:'impact hit', tags:['Impact','Hit','Deep'], dur:'0:02',
      seed:{ f:'Shipboard_Railgun_155790.mp3', c:'Weapons' }, hot:true },
    { cap:'Footsteps - Wood Floor', q:'footsteps', tags:['Footsteps','Wood','Foley'], dur:'0:06' },
    { cap:'Rain - Light in Forest', q:'rain', tags:['Rain','Nature','Ambience'], dur:'1:30' },
    { cap:'Camera Shutter - Clean', q:'camera shutter', tags:['Camera','Click'], dur:'0:03' },
  ];

  function waveHTML(seed){
    const n=52, h=Math.abs(U.hash(seed||'wave'));
    return Array.from({length:n}).map((_,i)=>{
      const v=18+Math.abs(Math.sin((i+1)*(h%13+3)*0.11))*54+((h>>i%8)&7)*3;
      return `<i style="height:${Math.min(92,Math.round(v))}%"></i>`;
    }).join('');
  }

  function compactWaveHTML(seed){
    const n=28, h=Math.abs(U.hash(seed||'collection'));
    return Array.from({length:n}).map((_,i)=>{
      const v=16+Math.abs(Math.cos((i+2)*(h%11+5)*0.13))*64;
      return `<i style="height:${Math.round(v)}%"></i>`;
    }).join('');
  }

  function download(url,name,cat){
    if(!url) return;
    U.toast('Downloading...');
    const fn=(name||'sound').replace(/[<>:"/\\|?*]/g,'_')+'.mp3';
    fetch(url,{mode:'cors'}).then(r=>r.blob()).then(b=>{
      const a=document.createElement('a');
      a.href=URL.createObjectURL(b); a.download=fn;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      U.toast('Downloaded!');
    }).catch(()=>{
      const a=document.createElement('a');
      a.href=url; a.download=fn; a.click();
    });
  }

  async function buildCovers(){
    const rail=document.getElementById('rail');
    if(!rail) return;
    rail.innerHTML = Array.from({length:5}).map(()=>'<div class="skel recommend-skel"></div>').join('');
    let covers={};
    try{
      const lp=await fetch('assets/landing-sfx.json?v=47').then(r=>r.ok?r.json():null);
      covers=(lp&&lp.covers)||{};
    }catch(_){}

    rail.innerHTML='';
    COVERS.forEach((c,idx)=>{
      const snd=covers[c.q]||c.seed||null;
      const url=snd?U.soundURL(snd.f):null;
      const cat=snd?U.titleCase(snd.c||'Sound effect'):'Sound effect';
      const el=document.createElement('article');
      el.className='rec-row' + (c.hot?' is-hot':'');
      el.tabIndex=0;
      el.setAttribute('role','button');
      el.setAttribute('aria-label','Play '+c.cap);
      el.style.animation=`fadeUp .42s var(--ease) both`;
      el.style.animationDelay=(idx*0.04)+'s';
      if(url){ el.dataset.url=url; el.dataset.name=c.cap; el.dataset.cat=cat; }
      el.innerHTML =
        `<button class="rec-play" type="button" aria-label="Play ${U.esc(c.cap)}">${U.svg('play')}</button>`+
        `<div class="rec-main"><h3>${U.esc(c.cap)}</h3><div class="rec-tags">${c.tags.map(t=>`<span>${U.esc(t)}</span>`).join('')}</div></div>`+
        `<div class="rec-wave" aria-hidden="true">${waveHTML(c.cap)}</div>`+
        `<div class="rec-license">CC0</div>`+
        `<div class="rec-dur">${c.dur}</div>`+
        `<button class="rec-act rec-export" type="button" aria-label="Download ${U.esc(c.cap)}">${U.svg('download')}</button>`+
        `<a class="rec-act rec-more" href="sounds.html?q=${encodeURIComponent(c.q)}" aria-label="More like ${U.esc(c.cap)}">${U.svg('chev')}</a>`;
      const play=()=>U.playTrack({ url, name:c.cap, cat, row:el, btn:null });
      if(url){
        el.onmouseenter=()=>U.prefetch(url);
        el.onclick=e=>{ if(e.target.closest('.rec-act')) return; play(); };
        el.onkeydown=e=>{
          if(e.target.closest('.rec-act')) return;
          if(e.key==='Enter'||e.key===' '){ e.preventDefault(); play(); }
        };
        el.querySelector('.rec-play').onclick=e=>{ e.stopPropagation(); play(); };
        el.querySelector('.rec-export').onclick=e=>{ e.stopPropagation(); download(url,c.cap,cat); };
      } else {
        el.onclick=()=>location.href='sounds.html?q='+encodeURIComponent(c.q);
        el.onkeydown=e=>{
          if(e.key==='Enter'||e.key===' '){ e.preventDefault(); el.click(); }
        };
      }
      rail.appendChild(el);
    });
  }

  const EQ = '<span class="t-eq"><span></span><span></span><span></span></span>';
  function recentTile(t){
    const cat=t.cat||'Sound effect';
    const el=document.createElement('button');
    el.type='button'; el.className='snd-tile';
    el.dataset.url=t.url; el.dataset.name=t.name||'Untitled'; el.dataset.cat=cat;
    el.innerHTML =
      `<span class="snd-thumb"><img src="${U.coverFor(cat,92)}" alt="" width="46" height="46" loading="lazy" onerror="this.style.opacity=0">`+
      `<span class="t-play">${U.svg('play')}</span>${EQ}</span>`+
      `<span class="snd-meta"><span class="snd-nm">${U.esc(t.name||'Untitled')}</span>`+
      `<span class="snd-ct">${U.esc(cat)}</span></span>`;
    el.onmouseenter=()=>U.prefetch(t.url);
    el.onclick=()=>U.playTrack({ url:t.url, name:t.name, cat, row:el });
    return el;
  }

  function buildRecent(){
    const rail=document.getElementById('jumpRail'); if(!rail) return;
    const played=readList('usfx_played').filter(t=>t&&t.url).slice(0,8);
    if(!played.length){
      rail.outerHTML =
        `<div class="shelf-empty"><span class="se-ic">${U.svg('sfx')}</span>`+
        `<span class="se-txt"><b>Nothing played yet</b><p>Preview any sound and it will show up here so you can pick up where you left off.</p></span>`+
        `<a class="btn btn-primary" href="sounds.html">Browse sounds</a></div>`;
      return;
    }
    rail.innerHTML='';
    played.forEach((t,i)=>{ const el=recentTile(t); el.style.animationDelay=(i*0.04)+'s'; rail.appendChild(el); });
  }

  function plCover(p){ return U.playlistArt(p, 120); }
  function plHref(p){ return 'playlists.html?open='+encodeURIComponent(p.id); }
  function plCard(p){
    return `<a class="pl-card" href="${plHref(p)}" data-id="${p.id}">`+
      `<div class="pl-cover">${plCover(p)}<span class="play-all" aria-hidden="true">${U.svg('play')}</span></div>`+
      `<div class="pl-info"><div class="pl-name">${U.esc(p.name)}</div>`+
      `<div class="pl-sub">${p.count||0} sound${p.count===1?'':'s'}<span class="dot"></span>${U.timeAgo(p.updatedAt)}</div></div></a>`;
  }

  function emptyPlaylists(){
    return `<div class="pl-empty"><div class="ic">${U.svg('playlists')}</div>`+
      `<h3>No playlists yet</h3><p>Save sounds into playlists to reuse them across projects. Start your first one.</p>`+
      `<button class="btn btn-primary" id="plCreate" type="button">${U.svg('plus')} Add playlist</button></div>`;
  }

  async function buildPlaylists(){
    const wrap=document.getElementById('playlists-dash');
    if(!wrap) return;
    wrap.className='pl-grid';
    wrap.innerHTML=Array.from({length:2}).map(()=>'<div class="skel" style="height:98px;border-radius:16px"></div>').join('');
    let pls=[];
    try{ pls=await U.store.recent(4); }catch(_){}
    buildGreeting(pls.length);
    if(!pls.length){
      wrap.className='';
      wrap.innerHTML=emptyPlaylists();
      document.getElementById('plCreate').onclick=newPlaylist;
      return;
    }
    wrap.className='pl-grid';
    wrap.innerHTML=pls.map(plCard).join('')+
      `<button class="pl-new" id="plNew" type="button">${U.svg('plus')} New playlist</button>`;
    document.getElementById('plNew').onclick=newPlaylist;
  }

  function newPlaylist(){
    U.openPlaylistModal({ onSubmit: async ({name, coverImage})=>{
      try{ const p=await U.store.create({ name, coverImage }); await buildPlaylists(); U.toast('Created "'+p.name+'"'); }
      catch(e){ U.toast('Could not create playlist'); }
    }});
  }

  const COLLECTIONS = [
    { name:'Cinematic Impacts', tag:'Film & trailer', cat:'Impacts & Destruction', count:'428 sounds', use:'Reveals, hits, rises', moments:['Hooks','Transitions'] },
    { name:'Horror Essentials', tag:'Tension & dread', cat:'Horror', count:'312 sounds', use:'Stingers, drones, scares', moments:['Tension','Pacing'] },
    { name:'Nature & Ambience', tag:'Outdoors', cat:'Nature', count:'690 sounds', use:'Beds, weather, texture', moments:['Atmosphere','B-roll'] },
    { name:'UI & Technology', tag:'App & product', cat:'UI & Technology', count:'246 sounds', use:'Clicks, devices, motion', moments:['Product UI','Explainers'] },
    { name:'Sci-Fi & Fantasy', tag:'Futuristic', cat:'Sci-Fi & Fantasy', count:'384 sounds', use:'Power-ups, portals, ships', moments:['Worldbuilding','Energy'] },
    { name:'Foley', tag:'Everyday motion', cat:'Foley', count:'810 sounds', use:'Steps, cloth, handling', moments:['Dialogue','Movement'] },
  ];
  function buildCollections(){
    const el=document.getElementById('collRail'); if(!el) return;
    el.innerHTML=COLLECTIONS.map((c,i)=>
      `<a class="coll-card dash-coll-card" data-cat="${U.esc(c.cat)}" href="sounds.html?cat=${encodeURIComponent(c.cat)}" aria-label="${U.esc(c.name)}">`+
        `<div class="coll-visual" style="--tone:${(i*32+202)%360}">${compactWaveHTML(c.name)}</div>`+
        `<div class="coll-meta"><div class="coll-top"><span class="coll-tag">${U.esc(c.tag)}</span><span class="coll-count">${U.esc(c.count)}</span></div>`+
        `<div class="coll-name">${U.esc(c.name)}</div><div class="coll-use">${U.esc(c.use)}</div>`+
        `<div class="coll-moments">${(c.moments||[]).map(m=>`<span>${U.esc(m)}</span>`).join('')}</div>`+
        `<div class="coll-open">Open pack ${U.svg('chev')}</div></div></a>`
    ).join('');
  }

  function wireCollectionFilters(){
    const filters=Array.from(document.querySelectorAll('.collection-filter'));
    const cards=Array.from(document.querySelectorAll('.coll-card'));
    if(!filters.length || !cards.length) return;
    const apply=(value)=>{
      filters.forEach(btn=>btn.classList.toggle('is-active', btn.dataset.filter===value));
      cards.forEach((card,idx)=>{
        const match=value==='all' || card.dataset.cat===value;
        card.classList.toggle('is-muted', !match);
        card.style.order = match ? 0 : 1;
        if(match) card.style.animationDelay=(idx*0.03)+'s';
      });
      const first=cards.find(card=>!card.classList.contains('is-muted'));
      if(first) first.scrollIntoView({inline:'start',block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    };
    filters.forEach(btn=>btn.addEventListener('click',()=>apply(btn.dataset.filter||'all')));
  }

  function wireSearch(){
    const s=document.getElementById('dashSearch');
    if(s){
      let POOL=[], warmDone=false;
      const warm=()=>{ if(warmDone) return; warmDone=true; U.loadSFX().then(d=>{ POOL=d||[]; }).catch(()=>{}); };
      s.addEventListener('focus', warm, {once:true});
      s.addEventListener('pointerenter', warm, {once:true});
      U.attachSearchSuggest(s, {
        pool:()=>POOL,
        onCommit:q=>{ location.href='sounds.html?q='+encodeURIComponent(q); },
        onCat:c=>{ location.href='sounds.html?cat='+encodeURIComponent(c); },
      });
      document.querySelectorAll('.suggestions [data-q]').forEach(b=>b.addEventListener('click',()=>{
        s.value=b.dataset.q||''; location.href='sounds.html?q='+encodeURIComponent(s.value);
      }));
      const ai=document.getElementById('searchAiBtn');
      if(ai) ai.addEventListener('click',()=>{
        const ci=document.getElementById('chatInput');
        if(ci){ ci.value='Build a three-layer sound pass for a cinematic reveal with a clean transition'; ci.focus(); }
        document.querySelector('.dash-aside')?.scrollIntoView({block:'nearest',behavior:'smooth'});
      });
    }
  }

  function wireChecklist(){
    const card=document.querySelector('.conversion-checklist');
    if(!card) return;
    const items=Array.from(card.querySelectorAll('li'));
    const smooth=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
    const setStep=(target)=>{
      const li=target?.closest('li');
      const idx=items.indexOf(li);
      if(idx<0) return;
      items.forEach((item,i)=>{
        item.classList.toggle('is-complete', i<idx);
        item.classList.toggle('is-active', i===idx);
      });
    };
    const focusSearch=()=>{
      const s=document.getElementById('dashSearch');
      if(!s) return;
      s.scrollIntoView({block:'center',behavior:smooth()});
      s.focus({preventScroll:true});
      if(!s.value) s.value='cinematic product reveal with clean whoosh';
      s.select();
    };
    const playRecommended=()=>{
      const row=document.querySelector('.rec-row');
      if(!row){ U.toast('Recommendations are still loading'); return; }
      row.scrollIntoView({block:'center',behavior:smooth()});
      const play=row.querySelector('.rec-play');
      if(play) play.click(); else row.click();
    };
    const askAi=()=>{
      const btn=document.getElementById('searchAiBtn');
      if(btn) btn.click();
    };
    const createPlaylist=()=>{
      const btn=document.getElementById('collectionCreate') || document.getElementById('plNew') || document.getElementById('plCreate');
      if(btn) btn.click();
    };
    const openCollections=()=>{
      const panel=document.querySelector('.collection-strip');
      const first=document.querySelector('.coll-card');
      if(panel) panel.scrollIntoView({block:'center',behavior:smooth()});
      if(first) setTimeout(()=>first.focus({preventScroll:true}),280);
    };
    card.addEventListener('click',e=>{
      const control=e.target.closest('[data-tour]');
      if(!control) return;
      setStep(control);
      const action=control.dataset.tour;
      if(action==='search') focusSearch();
      if(action==='listen') playRecommended();
      if(action==='ai') askAi();
      if(action==='playlist') createPlaylist();
      if(action==='collections') openCollections();
    });
  }

  document.addEventListener('DOMContentLoaded',()=>{
    U.mountShell('dashboard');
    buildGreeting(0);
    buildCovers();
    buildRecent();
    buildPlaylists();
    buildCollections();
    wireCollectionFilters();
    wireSearch();
    wireChecklist();
    U.initChat({ greeting:true });
    U.revealOnScroll();
    const pd=document.getElementById('playlists-dash');
    if(pd) pd.addEventListener('click',e=>{
      const pb=e.target.closest('.play-all'); if(!pb) return;
      const card=pb.closest('[data-id]'); if(!card) return;
      e.preventDefault();
      location.href='playlists.html?open='+encodeURIComponent(card.dataset.id)+'&play=1';
    });
    const create=document.getElementById('collectionCreate');
    if(create) create.onclick=newPlaylist;
    // already Pro: the aside card shouldn't pitch an upgrade you own
    if(U.isPro && U.isPro()){
      const kicker=document.querySelector('.pro-card .pro-kicker');
      if(kicker) kicker.textContent='Your plan is active';
      const cta=document.querySelector('.pro-card .btn-primary');
      if(cta){ cta.textContent='Manage your plan'; cta.href='account.html'; }
    }
  });
})(window);
