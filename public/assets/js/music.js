/* =====================================================================
   Music tab — themed 1:1 of the production Music view.
   Landing: Latest/Popular cards · Top tracks · Genres grid · Moods grid.
   Browse: filtered/sorted track list (reuses .sfx-lib .track styling),
   with the shared production player for playback.
   ===================================================================== */
(function (global) {
  'use strict';
  const U = global.USFX;
  const esc = U.esc;
  const PER = 60;

  const MU_GENRES = [
    {key:'pop',       label:'Pop',        img:'1493225457124-a3eb161ffa5f'},
    {key:'jazz',      label:'Jazz',       img:'1415201364774-f6f0bb35f28f'},
    {key:'electronic',label:'Electronic', img:'1473341304170-971dccb5ac1e'},
    {key:'hip-hop',   label:'Hip-Hop',    img:'1601643157091-ce5c665179ab'},
    {key:'rock',      label:'Rock',       img:'1498038432885-c6f3f1b912ee'},
    {key:'cinematic', label:'Cinematic',  img:'1451187580459-43490279c0fa'},
    {key:'classical', label:'Classical',  img:'1465847899084-d164df4dedc6'},
    {key:'ambient',   label:'Ambient',    img:'1506905925346-21bda4d32df4'},
    {key:'lofi',      label:'Lo-Fi',      img:'1519389950473-47ba0277781c'},
    {key:'rnb',       label:'R&B',        img:'1516450360452-9312f5e86fc7'},
    {key:'world',     label:'World',      img:'1514320291840-2e0a9bf2a9ae'},
    {key:'other',     label:'Other',      img:'1511379938547-c1f69419868d'},
  ];
  const MU_MOODS = [
    {label:'Epic',      genre:'cinematic', img:'1451187580459-43490279c0fa'},
    {label:'Chill',     genre:'lofi',      img:'1507838153414-b4b713384a76'},
    {label:'Dreamy',    genre:'ambient',   img:'1506905925346-21bda4d32df4'},
    {label:'Dark',      genre:'rock',      img:'1516410529446-2c777cb7366d'},
    {label:'Energetic', genre:'electronic',img:'1473341304170-971dccb5ac1e'},
    {label:'Romantic',  genre:'rnb',       img:'1516450360452-9312f5e86fc7'},
    {label:'Focus',     genre:'ambient',   img:'1451187580459-43490279c0fa'},
    {label:'Nostalgic', genre:'jazz',      img:'1526170375885-4d8ecf77b99f'},
    {label:'Happy',     genre:'pop',       img:'1493225457124-a3eb161ffa5f'},
    {label:'Cinematic', genre:'cinematic', img:'1440404653325-ab127d49abc1'},
    {label:'Nature',    genre:'ambient',   img:'1448375240586-882707db888b'},
    {label:'Upbeat',    genre:'pop',       img:'1540575467063-178a50c2df87'},
  ];
  const GENRE_IMG = {}; MU_GENRES.forEach(g=>GENRE_IMG[g.key]=g.img);
  const gImg = (genre,w)=>`https://images.unsplash.com/photo-${GENRE_IMG[genre]||'1511379938547-c1f69419868d'}?w=${w||96}&q=70&auto=format&fit=crop`;

  const IP='<svg class="ip" viewBox="0 0 10 12"><path d="M0 0l10 6-10 6V0z" fill="currentColor"/></svg>';
  const IPA='<svg class="ipa" viewBox="0 0 10 12"><rect x="0" y="0" width="3.5" height="12" fill="currentColor"/><rect x="6.5" y="0" width="3.5" height="12" fill="currentColor"/></svg>';
  const I_SHARE='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="16" cy="4" r="2"/><circle cx="4" cy="10" r="2"/><circle cx="16" cy="16" r="2"/><path d="M6 9l8-4M6 11l8 4"/></svg>';
  const I_DL='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12h12M8 2v8m-3-3l3 3 3-3"/></svg>';
  const PLAY='<svg viewBox="0 0 12 12"><path d="M0 0l10 6-10 6V0z" fill="currentColor"/></svg>';
  const I_FAV='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>';
  const favBtn=(url,cls)=>{ const on=U.favs&&U.favs.has(url); return `<button class="${cls}${on?' faved':''}" data-act="fav" aria-pressed="${on?'true':'false'}" title="${on?'Remove from':'Add to'} Favorites">${I_FAV}</button>`; };

  function wave(seed,n,cls){ const s=((seed||0)*1664525+1013904223)>>>0; const ph=[(s&0xFF)/255,(s>>8&0xFF)/255,(s>>16&0xFF)/255,(s>>24&0xFF)/255].map(v=>v*Math.PI*2); let h=(s*1664525+1013904223)>>>0; const am=Array.from({length:4},()=>{h=(h*1664525+1013904223)>>>0;return 0.12+((h&0xFF)/255)*0.3;}); const tot=am.reduce((a,b)=>a+b,0),fr=[1,2.5,4.3,8.1],N=n||30,maxH=(cls==='mu-t10-wb'?22:28); return Array.from({length:N},(_,i)=>{const t=i/(N-1),env=Math.sin(t*Math.PI);let v=0;for(let j=0;j<4;j++)v+=am[j]*(Math.sin(t*Math.PI*2*fr[j]+ph[j])*0.5+0.5);v=v/tot*0.78+0.1;return `<div class="${cls}" style="height:${Math.max(2,Math.round(v*maxH*(env*0.6+0.4)))}px"></div>`;}).join(''); }
  function durSec(d){ if(!d) return 0; const p=String(d).split(':'); return p.length===2?(+p[0]*60+ +p[1]):(+d||0); }

  let DATA=[], filtered=[], page=1, mode='all', genre='', q='', sortMode='default', title='All tracks';

  /* ---------- landing ---------- */
  function renderTop(){
    const el=document.getElementById('muTop10');
    const want=['cinematic','electronic','lofi','pop','hip-hop','ambient','rock','jazz'];
    const picks=[], used=new Set();
    for(const g of want){ const t=DATA.find(m=>m.g===g&&!used.has(m.f)); if(t){picks.push(t);used.add(t.f);} }
    for(const m of DATA){ if(picks.length>=8)break; if(!used.has(m.f)){picks.push(m);used.add(m.f);} }
    el.innerHTML=picks.map((m,i)=>`<div class="mu-t10-row" data-url="${esc(U.musicURL(m.f))}" data-name="${esc(m.t)}" data-cat="${esc(U.titleCase(m.g)+' · '+(m.a||''))}">
      <span class="mu-t10-rank">${i+1}</span>
      <div class="mu-t10-art"><img src="${gImg(m.g)}" alt="" loading="lazy"></div>
      <div class="mu-t10-info"><div class="mu-t10-name">${esc(U.titleCase(m.t))}</div><div class="mu-t10-meta">${esc(m.a||'Unknown artist')} · ${esc(U.titleCase(m.g))}</div></div>
      <div class="mu-t10-wave">${wave(i+7,40,'mu-t10-wb')}</div>
      <div class="mu-t10-dur">${esc(m.d||'')}</div>
      <button class="mu-t10-play" data-act="play" aria-label="Play">${PLAY}</button>
    </div>`).join('');
    picks.slice(0,5).forEach(m=>U.prefetch(U.musicURL(m.f))); // warm top tracks for instant play
  }
  function buildGenres(){ document.getElementById('muGenreGrid').innerHTML=MU_GENRES.map(g=>`<div class="mu-genre-tile" data-genre="${g.key}"><img src="${gImg(g.key,400)}" alt="${esc(g.label)}" loading="lazy"><div class="mu-genre-name">${esc(g.label)}</div></div>`).join(''); }
  function buildMoods(){ document.getElementById('muMoodGrid').innerHTML=MU_MOODS.map(m=>`<div class="mu-mood-tile" data-genre="${m.genre}" data-label="${esc(m.label)}"><div class="mu-mood-img-wrap"><img src="https://images.unsplash.com/photo-${m.img}?w=400&q=70&auto=format&fit=crop" alt="${esc(m.label)}" loading="lazy"></div><div class="mu-mood-name">${esc(m.label)}</div></div>`).join(''); }

  /* ---------- view switch ---------- */
  function showLanding(){ document.getElementById('muBrowse').style.display='none'; document.getElementById('muLanding').style.display=''; q=''; const s=document.getElementById('libSearch'); if(s)s.value=''; document.querySelector('.main').scrollTo({top:0,behavior:'smooth'}); }
  function showBrowse(t){ document.getElementById('muLanding').style.display='none'; document.getElementById('muBrowse').style.display=''; document.getElementById('muTitle').textContent=t||'All tracks'; document.querySelector('.main').scrollTo({top:0,behavior:'smooth'}); }
  function navBrowse(m,g,t){ mode=m; genre=g||''; q=''; const s=document.getElementById('libSearch'); if(s)s.value=''; title=t||(g?U.titleCase(g):(m==='latest'?'Latest tracks':m==='popular'?'Popular tracks':'All tracks')); sortMode=(m==='latest')?'latest':(m==='popular')?'popular':'default'; const sel=document.getElementById('muSort'); if(sel)sel.value='default'; showBrowse(title); applyAll(); }

  /* ---------- browse ---------- */
  function applyAll(reset){
    const ql=q.trim();
    // smart-search (ranked over title/artist/genre) when there's a query, then
    // narrow by the active genre; otherwise browse the whole library.
    const base = ql ? (U.smartSearchMusic(ql, DATA) || []) : DATA;
    filtered = base.filter(m=> !(genre && m.g!==genre));
    if(mode==='latest') filtered=filtered.slice().reverse();
    else if(mode==='popular') filtered=filtered.slice().sort((a,b)=>((U.hash(a.f)>>>0)%1000)-((U.hash(b.f)>>>0)%1000));
    if(sortMode==='name') filtered.sort((a,b)=>(a.t||'').localeCompare(b.t||''));
    else if(sortMode==='name-z') filtered.sort((a,b)=>(b.t||'').localeCompare(a.t||''));
    else if(sortMode==='artist') filtered.sort((a,b)=>(a.a||'').localeCompare(b.a||''));
    else if(sortMode==='shortest') filtered.sort((a,b)=>durSec(a.d)-durSec(b.d));
    else if(sortMode==='longest') filtered.sort((a,b)=>durSec(b.d)-durSec(a.d));
    if(reset!==false) page=1;
    document.getElementById('count').textContent=filtered.length.toLocaleString()+' tracks';
    renderPage();
  }
  function renderPage(){
    const el=document.getElementById('list');
    if(!filtered.length){ el.innerHTML=`<div class="state-msg"><p>No tracks found.</p><p style="font-size:13px;color:var(--text-dim)"><a href="#" onclick="muBrowseAll();return false" style="color:var(--primary)">Browse everything</a></p></div>`; document.getElementById('pager').innerHTML=''; return; }
    const slice=filtered.slice((page-1)*PER,page*PER), frag=document.createDocumentFragment();
    slice.forEach((m,i)=>{
      const gi=(page-1)*PER+i, url=U.musicURL(m.f);
      const row=document.createElement('div'); row.className='track';
      row.dataset.url=url; row.dataset.name=m.t||''; row.dataset.cat=U.titleCase(m.g||'')+' · '+(m.a||'');
      row.style.animationDelay=Math.min(i*0.01,0.25)+'s';
      row.innerHTML=
        `<div class="ti-cell"><span class="tnum">${gi+1}</span><button class="tplay" data-act="play" aria-label="Play">${IP}${IPA}</button></div>`+
        `<div class="t-info"><div class="t-art"><img src="${gImg(m.g)}" alt="" loading="lazy"></div>`+
          `<div class="t-body"><div class="t-name">${esc(U.titleCase(m.t))}</div>`+
          `<div class="t-meta"><span class="t-cat">${esc(m.a||'Unknown artist')} · ${esc(U.titleCase(m.g))}</span><span class="t-fmt">MP3</span></div></div></div>`+
        `<div class="t-wave">${wave(gi+7,30,'wb')}</div>`+
        `<div class="t-dur">${esc(m.d||'—')}</div>`+
        `<div class="t-acts">${favBtn(url,'ta')}<button class="ta" data-act="share" title="Share">${I_SHARE}</button><button class="ta ta-dl" data-act="dl" title="Download">${I_DL}</button></div>`;
      frag.appendChild(row);
    });
    el.innerHTML=''; el.appendChild(frag); renderPager();
    slice.slice(0,5).forEach(m=>U.prefetch(U.musicURL(m.f))); // warm the first rows so a cold click is instant
  }
  function renderPager(){
    const total=Math.ceil(filtered.length/PER), el=document.getElementById('pager');
    if(total<=1){el.innerHTML='';return;}
    let h=`<div class="pgb arr" data-go="${page-1}">←</div>`;
    for(let i=1;i<=total;i++){ if(i===1||i===total||Math.abs(i-page)<=2) h+=`<div class="pgb${i===page?' active':''}" data-go="${i}">${i}</div>`; else if(Math.abs(i-page)===3) h+=`<div class="pgdots">…</div>`; }
    h+=`<div class="pgb arr" data-go="${page+1}">→</div>`; el.innerHTML=h;
  }
  function goP(p){ const tot=Math.ceil(filtered.length/PER); if(p<1||p>tot)return; page=p; renderPage(); document.querySelector('.main').scrollTo({top:0,behavior:'smooth'}); }

  /* ---------- play / share / download ---------- */
  function play(row){ U.playTrack({url:row.dataset.url,name:row.dataset.name,cat:row.dataset.cat,row,btn:null}); }
  let _shareUrl='';
  function muShare(name){ document.getElementById('shareN').textContent=name; _shareUrl='https://unstuntedsfx.net/music'; document.getElementById('shareU').textContent=_shareUrl; const b=document.getElementById('shareCopyBtn'); b.textContent='Copy'; b.className='share-copy'; document.getElementById('moShare').classList.add('open'); }
  function muCopyLink(){ if(!_shareUrl)return; const b=document.getElementById('shareCopyBtn'); navigator.clipboard.writeText(_shareUrl).then(()=>{b.textContent='Copied!';b.className='share-copy ok';setTimeout(()=>{b.textContent='Copy';b.className='share-copy';},2000);}).catch(()=>U.toast(_shareUrl)); }
  function muCloseMo(id){ document.getElementById(id).classList.remove('open'); }
  function muDl(url,name){
    // Opens the shared Download MP3 / Trim & Download modal instead of downloading straight away.
    if(window.USFXDownloadModal){ window.USFXDownloadModal.open({url,name,cat:'Music'}); return; }
    let tries=0;
    const iv=setInterval(()=>{
      tries++;
      if(window.USFXDownloadModal){ clearInterval(iv); window.USFXDownloadModal.open({url,name,cat:'Music'}); }
      else if(tries>60){ clearInterval(iv);
        if(!U.requirePro('download',{allowFree:true,kind:'exports'})) return;
        const fn=(name||'track').replace(/[<>:"/\\|?*]/g,'_')+'.mp3'; U.toast('Downloading…');
        fetch(url,{mode:'cors'}).then(r=>r.blob()).then(b=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=fn;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3e4);try{let h=JSON.parse(localStorage.getItem('usfx_dls')||'[]');const f=decodeURIComponent(url.split('/').pop());h=h.filter(x=>x.f!==f);h.unshift({n:name,c:'Music',f,ts:Date.now()});localStorage.setItem('usfx_dls',JSON.stringify(h.slice(0,500)));}catch(_){}U.toast('Downloaded!');}).catch(()=>{const a=document.createElement('a');a.href=url;a.download=fn;a.click();});
      }
    },50);
  }

  /* ---------- wiring ---------- */
  function delegate(container){
    container.addEventListener('click',e=>{
      const row=e.target.closest('.track,.mu-t10-row'); if(!row) return;
      const act=e.target.closest('[data-act]')?.dataset.act;
      if(act==='share') return muShare(row.dataset.name);
      if(act==='dl')    return muDl(row.dataset.url,row.dataset.name);
      play(row);
    });
    const seen=new Set();
    container.addEventListener('mouseover',e=>{ const row=e.target.closest('.track,.mu-t10-row'); if(row&&row.dataset.url&&!seen.has(row.dataset.url)){ seen.add(row.dataset.url); U.prefetch(row.dataset.url); } });
  }

  function wire(){
    const search=document.getElementById('libSearch');
    const runSearch=v=>{ if(!v){ q=''; showLanding(); return; } mode='search'; genre=''; sortMode='default'; const sel=document.getElementById('muSort'); if(sel)sel.value='default'; q=v; showBrowse('Search: “'+v+'”'); applyAll(); };
    U.attachSearchSuggest(search, {
      pool:()=>DATA, mode:'music',
      onType:runSearch,                 // live-filter the list as you type
      onCommit:runSearch,               // Enter / picking an artist or track
      onGenre:g=>navBrowse('genre',g),  // picking a genre suggestion
    });
    document.getElementById('muBack').onclick=showLanding;
    document.getElementById('muSort').addEventListener('change',e=>{ sortMode=e.target.value; if(mode==='latest'||mode==='popular')mode='all'; applyAll(); });
    document.getElementById('pager').addEventListener('click',e=>{ const b=e.target.closest('[data-go]'); if(b) goP(parseInt(b.dataset.go,10)); });

    document.querySelectorAll('#muLanding [data-mode]').forEach(el=>el.addEventListener('click',e=>{ e.stopPropagation(); navBrowse(el.dataset.mode); }));
    document.getElementById('muGenreGrid').addEventListener('click',e=>{ const tile=e.target.closest('[data-genre]'); if(tile) navBrowse('genre',tile.dataset.genre); });
    document.getElementById('muMoodGrid').addEventListener('click',e=>{ const tile=e.target.closest('[data-genre]'); if(tile) navBrowse('genre',tile.dataset.genre,tile.dataset.label); });

    delegate(document.getElementById('muTop10'));
    delegate(document.getElementById('list'));
    document.addEventListener('keydown',e=>{ if(e.key==='Escape') muCloseMo('moShare'); });
  }

  async function load(){
    try{ DATA=await U.loadMusic(); }catch(_){ document.getElementById('muTop10').innerHTML='<div class="state-msg">Could not reach the music library.</div>'; return; }
    document.getElementById('muCount').textContent=DATA.length.toLocaleString()+' tracks';
    renderTop(); buildGenres(); buildMoods();
  }

  Object.assign(global,{ muCopyLink, muCloseMo, muBrowseAll(){ navBrowse('all'); } });
  document.addEventListener('DOMContentLoaded',()=>{ U.mountShell('music'); buildGenres(); buildMoods(); wire(); load(); });
})(window);
