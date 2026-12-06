/* =====================================================================
   Sound Effects page — 1:1 layout + functions of the production
   unstuntedsfx.net SFX view (Featured hero, AI Hum card, Featured list,
   full Categories grid, browse results with sort/filters/pager and
   share / trim / download), running inside the SaaS shell.
   ===================================================================== */
(function (global) {
  'use strict';
  const U = global.USFX;
  const BASE = 'https://unstuntedsfx.net';
  const PER = 50;
  const esc = U.esc;

  /* ---------- category colours + icons (tonal dark surfaces — same hues as the
     old bright tiles, saturation/lightness pulled down to sit with the app palette) */
  const CAT_COLOR = {
    'Aircraft':'#325176','Alarms & Signals':'#763232','Ambience':'#3C6D5B','Animals':'#5B7237','Boats':'#346C75',
    'Cartoon':'#765132','Crowds':'#6D3276','Electricity & Energy':'#766832','Foley':'#685340','Horror':'#553276',
    'Human Sounds':'#753456','Impacts':'#764E32','Impacts & Destruction':'#764E32','Industrial':'#455263',
    'Miscellaneous':'#455163','Musical Elements':'#323976','Nature':'#3A6E4D','Objects':'#765132',
    'Retro Game':'#353674','Risers':'#766332','Sci-Fi & Fantasy':'#326176','Transitions':'#543276',
    'Transitions & Design Elements':'#543276','UI':'#323976','UI & Technology':'#323976','Vehicles':'#765D32',
    'Water':'#336176','Weapons':'#743434','Weather':'#325276','Whooshes & Movement':'#3B6D67',
  };
  function txtFor(hex){ const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16); return (r*299+g*587+b*114)/1000>145?'#000':'#fff'; }
  const D = 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
  const CAT_SVG = {
    'Aircraft':`<path ${D} d="M21 16v-2l-8-5V3.5a1.5 1.5 0 00-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19z"/>`,
    'Alarms & Signals':`<path ${D} d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0"/>`,
    'Ambience':`<path ${D} d="M1.5 9.5a11 11 0 0121 0M5.5 13a8 8 0 0013 0M9.5 16.5a5 5 0 005 0M12 20v.5"/>`,
    'Animals':`<circle cx="9" cy="8" r="1.5" fill="currentColor"/><circle cx="15" cy="8" r="1.5" fill="currentColor"/><circle cx="6" cy="12" r="1.5" fill="currentColor"/><circle cx="18" cy="12" r="1.5" fill="currentColor"/><path ${D} d="M8 17c0-2.21 1.79-4 4-4s4 1.79 4 4v1H8v-1z"/>`,
    'Boats':`<path ${D} d="M3 17l2 4h14l2-4M5 17L12 4l7 13H5zM12 4v9"/>`,
    'Cartoon':`<path ${D} d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>`,
    'Crowds':`<path ${D} d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path ${D} d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/>`,
    'Electricity & Energy':`<polygon ${D} points="13,2 3,14 12,14 11,22 21,10 12,10"/>`,
    'Foley':`<path ${D} d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/>`,
    'Horror':`<path ${D} d="M12 3a7 7 0 00-7 7c0 3 1.5 5.5 4 7v2h6v-2c2.5-1.5 4-4 4-7a7 7 0 00-7-7z"/><path ${D} d="M9 17h6M10 13v-2M14 13v-2"/>`,
    'Human Sounds':`<rect x="9" y="2" width="6" height="12" rx="3" ${D}/><path ${D} d="M19 10a7 7 0 01-14 0M12 19v3M9 22h6"/>`,
    'Impacts':`<path ${D} d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>`,
    'Impacts & Destruction':`<path ${D} d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>`,
    'Industrial':`<circle cx="12" cy="12" r="3" ${D}/><path ${D} d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/>`,
    'Miscellaneous':`<circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="19" cy="12" r="1" fill="currentColor"/><circle cx="5" cy="12" r="1" fill="currentColor"/>`,
    'Musical Elements':`<path ${D} d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3" ${D}/><circle cx="18" cy="16" r="3" ${D}/>`,
    'Nature':`<path ${D} d="M17 8C8 10 5.9 16.17 3.82 22H5.8l4.2-8c2 2 5.5 2.5 8 1-1.5 3-4 5-8 5-1.3 0-2.5-.3-3.5-.8M17 8c1.5-1.5 2.5-4 1-7-2 .5-4.5 2-5 5"/>`,
    'Objects':`<path ${D} d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/><path ${D} d="M3.27 6.96L12 12.01l8.73-5.05M12 22.08V12"/>`,
    'Retro Game':`<rect x="2" y="6" width="20" height="12" rx="2" ${D}/><path ${D} d="M6 12h4M8 10v4"/><circle cx="16" cy="11" r="1" fill="currentColor"/><circle cx="19" cy="13" r="1" fill="currentColor"/>`,
    'Risers':`<path ${D} d="M22 12h-4l-3 9L9 3l-3 9H2"/>`,
    'Sci-Fi & Fantasy':`<path ${D} d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 00-2.91-.09z"/><path ${D} d="M12 15l-3-3a22 22 0 012-3.95A12.88 12.88 0 0122 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 01-4 2z"/>`,
    'Transitions & Design Elements':`<path ${D} d="M5 4h14M5 20h14M12 4v16M4 12h16"/>`,
    'UI & Technology':`<rect x="2" y="3" width="20" height="14" rx="2" ${D}/><path ${D} d="M8 21h8M12 17v4"/>`,
    'Vehicles':`<path ${D} d="M5 17H3a2 2 0 01-2-2V9a2 2 0 012-2h2l2-4h10l2 4h2a2 2 0 012 2v6a2 2 0 01-2 2h-2"/><circle cx="7" cy="17" r="2" ${D}/><circle cx="17" cy="17" r="2" ${D}/>`,
    'Water':`<path ${D} d="M12 2.69l5.66 5.66a8 8 0 11-11.31 0z"/>`,
    'Weapons':`<path ${D} d="M14.5 17.5L3 6V3h3l11.5 11.5-3 3zM13 19l6-6M2 15l3.75 3.75M9.5 2l5 5"/>`,
    'Weather':`<path ${D} d="M17.5 19H9a7 7 0 116.71-9h1.79a4.5 4.5 0 110 9z"/>`,
    'Whooshes & Movement':`<path ${D} d="M5 12h14M15 6l6 6-6 6M9 18l-6-6 6-6"/>`,
  };
  const DEFAULT_SVG = `<path ${D} d="M3 14v-4M6 14V9M9 14V6M12 14V9M15 14v-4M18 14v-2"/>`;

  /* ---------- cover art ---------- */
  const CAT_IMG = {
    'Aircraft':'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?w=96&q=70&auto=format&fit=crop',
    'Alarms & Signals':'https://images.unsplash.com/photo-1517524008697-84bbe3c3fd98?w=96&q=70&auto=format&fit=crop',
    'Ambience':'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=96&q=70&auto=format&fit=crop',
    'Animals':'https://images.unsplash.com/photo-1474511320723-9a56873867b5?w=96&q=70&auto=format&fit=crop',
    'Cartoon':'https://images.unsplash.com/photo-1513151233558-d860c5398176?w=96&q=70&auto=format&fit=crop',
    'Foley':'https://images.unsplash.com/photo-1453738773917-9c3eff1db985?w=96&q=70&auto=format&fit=crop',
    'Horror':'https://images.unsplash.com/photo-1509248961158-e54f6934749c?w=96&q=70&auto=format&fit=crop',
    'Human Sounds':'https://images.unsplash.com/photo-1491438590914-bc09fcaaf77a?w=96&q=70&auto=format&fit=crop',
    'Impacts & Destruction':'https://images.unsplash.com/photo-1547826039-bfc35e0f1ea8?w=96&q=70&auto=format&fit=crop',
    'Industrial':'https://images.unsplash.com/photo-1504328345606-18bbc8c9d7d1?w=96&q=70&auto=format&fit=crop',
    'Miscellaneous':'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=96&q=70&auto=format&fit=crop',
    'Musical Elements':'https://images.unsplash.com/photo-1507838153414-b4b713384a76?w=96&q=70&auto=format&fit=crop',
    'Nature':'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=96&q=70&auto=format&fit=crop',
    'Objects':'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=96&q=70&auto=format&fit=crop',
    'Retro Game':'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=96&q=70&auto=format&fit=crop',
    'Sci-Fi & Fantasy':'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=96&q=70&auto=format&fit=crop',
    'UI & Technology':'https://images.unsplash.com/photo-1518770660439-4636190af475?w=96&q=70&auto=format&fit=crop',
    'Vehicles':'https://images.unsplash.com/photo-1485291571150-772bcfc10da5?w=96&q=70&auto=format&fit=crop',
    'Water':'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=96&q=70&auto=format&fit=crop',
    'Weapons':'https://images.unsplash.com/photo-1617619684349-a5f3a494c0ff?w=96&q=70&auto=format&fit=crop',
    'Weather':'https://images.unsplash.com/photo-1472120435266-53107fd0c44a?w=96&q=70&auto=format&fit=crop',
  };
  const FB_IMG = 'https://images.unsplash.com/photo-1511379938547-c1f69419868d?w=96&q=70&auto=format&fit=crop';
  const gImg = c => CAT_IMG[c] || FB_IMG;

  /* ---------- seeded waveform (matches production) ---------- */
  function _mkWaveHTML(seed,n,maxH,cls){
    const s=seed>>>0;
    const ph=[(s&0xFF)/255,(s>>8&0xFF)/255,(s>>16&0xFF)/255,(s>>24&0xFF)/255].map(v=>v*Math.PI*2);
    let h=(s*1664525+1013904223)>>>0;
    const am=Array.from({length:4},()=>{ h=(h*1664525+1013904223)>>>0; return 0.12+((h&0xFF)/255)*0.3; });
    const tot=am.reduce((a,b)=>a+b,0), fr=[1.0,2.5,4.3,8.1];
    return Array.from({length:n},(_,i)=>{
      const t=i/(n-1), env=Math.sin(t*Math.PI); let v=0;
      for(let j=0;j<4;j++) v+=am[j]*(Math.sin(t*Math.PI*2*fr[j]+ph[j])*0.5+0.5);
      v=v/tot*0.78+0.1;
      return `<div class="${cls}" style="height:${Math.max(2,Math.round(v*maxH*(env*0.6+0.4)))}px"></div>`;
    }).join('');
  }
  const mkWave = id => _mkWaveHTML(((id||0)*2654435761)>>>0,30,30,'wb');
  const trWave = id => _mkWaveHTML(((id||0)*2654435761)>>>0,30,24,'tr-wb');

  /* ---------- icons ---------- */
  const IP='<svg class="ip" viewBox="0 0 10 12"><path d="M0 0l10 6-10 6V0z" fill="currentColor"/></svg>';
  const IPA='<svg class="ipa" viewBox="0 0 10 12"><rect x="0" y="0" width="3.5" height="12" fill="currentColor"/><rect x="6.5" y="0" width="3.5" height="12" fill="currentColor"/></svg>';
  const I_PL='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 6h14M3 10h10M3 14h7"/><path d="M15 13v6M12 16h6"/></svg>';
  const I_SHARE='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="16" cy="4" r="2"/><circle cx="4" cy="10" r="2"/><circle cx="16" cy="16" r="2"/><path d="M6 9l8-4M6 11l8 4"/></svg>';
  const I_TRIM='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="5" cy="5" r="2"/><circle cx="5" cy="15" r="2"/><path d="M7 5h9M7 15h9M5 7v6"/><path d="M8 10l7 4M8 10l7-4" stroke-linecap="round"/></svg>';
  const I_DL='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12h12M8 2v8m-3-3l3 3 3-3"/></svg>';
  const I_FOLDER='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>';
  const I_FAV='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>';
  const favBtn=(url,cls)=>{ const on=U.favs&&U.favs.has(url); return `<button class="${cls}${on?' faved':''}" data-act="fav" aria-pressed="${on?'true':'false'}" title="${on?'Remove from':'Add to'} Favorites" aria-label="${on?'Remove from':'Add to'} Favorites">${I_FAV}</button>`; };

  /* ---------- state ---------- */
  let DATA=[], catCounts={}, filtered=[], page=1, activeCat='', q='', dur='', sortMode='default';

  function _fmtSec(sec){ if(!isFinite(sec)||sec<=0) return null; if(sec>=60) return `${Math.floor(sec/60)}:${String(Math.round(sec%60)).padStart(2,'0')}`; return `${Math.round(sec)}s`; }
  function _cleanTags(t){ return (t||[]).filter(x=>{ x=String(x); return x && x.length<=16 && /[a-z]/i.test(x) && !/^\d+$/.test(x) && x.toLowerCase()!=='freesound'; }).slice(0,2); }

  /* =====================================================================
     Landing — featured list + categories grid
     ===================================================================== */
  function computeCounts(){ catCounts={}; for(const s of DATA){ const c=s.c||'Miscellaneous'; catCounts[c]=(catCounts[c]||0)+1; } }

  function pickFeatured(){
    const want=['Impacts & Destruction','Horror','Whooshes & Movement','Nature','UI & Technology','Foley','Musical Elements','Water'];
    // never feature junk titles (numeric/test/foreign-word names) — same filter the search uses
    const ok=s=>s && (!U.isGoodTitle || U.isGoodTitle(s.n));
    const out=[], used=new Set();
    for(const c of want){ const t=DATA.find(s=>s.c===c && ok(s) && !used.has(s.f)); if(t){ out.push(t); used.add(t.f); } }
    for(const s of DATA){ if(out.length>=8) break; if(ok(s) && !used.has(s.f)){ out.push(s); used.add(s.f); } }
    return out.slice(0,8);
  }

  function renderFeatured(){
    const el=document.getElementById('featured');
    const list=pickFeatured();
    el.innerHTML=list.map((t,i)=>{
      const url=U.soundURL(t.f), ct=t.c||'Miscellaneous', bg=CAT_COLOR[ct]||'#455163', tx=txtFor(bg);
      const thumb=CAT_IMG[ct]?`<img src="${CAT_IMG[ct]}" alt="" style="width:100%;height:100%;object-fit:cover;position:absolute;inset:0">`
        :`<svg viewBox="0 0 24 24" style="color:${tx};width:18px;height:18px;position:relative">${CAT_SVG[ct]||DEFAULT_SVG}</svg>`;
      return `<div class="tr-row" data-url="${esc(url)}" data-name="${esc(t.n)}" data-cat="${esc(ct)}" data-id="${t.i!=null?t.i:''}">
        <div class="tr-rank">${i+1}</div>
        <button class="tr-play-btn" data-act="play" aria-label="Play">${IP}${IPA}</button>
        <div class="tr-main">
          <div class="tr-thumb" style="background:${bg}">${thumb}</div>
          <div class="tr-body"><div class="tr-name">${esc(U.titleCase(t.n))}</div><div class="tr-cat">${esc(ct)}</div></div>
        </div>
        <div class="tr-wave">${trWave(t.i||i)}</div>
        <div class="tr-dur" id="fdur_${i}"></div>
        <div class="tr-acts">
          ${favBtn(url,'tr-act')}
          <button class="tr-act" data-act="pl" title="Add to playlist" aria-label="Add to playlist">${I_PL}</button>
          <button class="tr-act" data-act="share" title="Share" aria-label="Share">${I_SHARE}</button>
          <button class="tr-act tr-act-dl" data-act="dl" title="Download" aria-label="Download">${I_DL}</button>
        </div>
      </div>`;
    }).join('');
    list.forEach((t,i)=>_loadDur(U.soundURL(t.f),'fdur_'+i));
  }

  function buildCatGrid(){
    const cats=Object.entries(catCounts).sort((a,b)=>b[1]-a[1]);
    const total=DATA.length;
    const allCard=`<button class="cat-card" type="button" onclick="browseAll()" style="grid-column:span 2;aspect-ratio:2/1">
      <div class="cat-bg" style="background:linear-gradient(135deg,#13252a 0%,#16213e 55%,#0f3460 100%)"></div>
      <div style="position:absolute;right:20px;top:50%;transform:translateY(-50%);width:56px;height:56px;opacity:.2">
        <svg viewBox="0 0 24 24" style="color:#fff;width:56px;height:56px" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M3 14v-4M6 14V9M9 14V6M12 14V9M15 14v-4M18 14v-2"/></svg>
      </div>
      <div style="position:relative;z-index:1;padding:0 18px;text-align:left;width:100%">
        <div style="font-size:18px;font-weight:800;color:#fff;letter-spacing:-.3px;margin-bottom:5px">All Sounds</div>
        <div style="font-size:12px;color:rgba(255,255,255,.55)">${total.toLocaleString()} free sound effects</div>
      </div>
    </button>`;
    document.getElementById('catGrid').innerHTML=allCard+cats.map(([name])=>{
      const bg=CAT_COLOR[name]||'#455163', tx=txtFor(bg), icon=CAT_SVG[name]||DEFAULT_SVG;
      return `<button class="cat-card" type="button" onclick="filterCat('${String(name).replace(/'/g,"\\'")}')">
        <div class="cat-bg" style="background:${bg}"></div>
        <div class="cat-icon-wrap"><svg viewBox="0 0 24 24" style="color:${tx}">${icon}</svg></div>
        <div class="cat-name" style="color:${tx}">${esc(name)}</div>
      </button>`;
    }).join('');
  }

  /* =====================================================================
     View switching
     ===================================================================== */
  function showLanding(){
    document.getElementById('sfxBrowse').style.display='none';
    document.getElementById('sfxLanding').style.display='';
    q=''; activeCat=''; dur='';
    const s=document.getElementById('libSearch'); if(s) s.value='';
    document.querySelectorAll('#filterRow .dur-pill').forEach(p=>p.classList.remove('active'));
    document.querySelector('.main').scrollTo({top:0,behavior:'smooth'});
  }
  function showBrowse(title){
    document.getElementById('sfxLanding').style.display='none';
    document.getElementById('sfxBrowse').style.display='';
    document.getElementById('browseTitle').textContent=title||'All Sound Effects';
    document.querySelector('.main').scrollTo({top:0,behavior:'smooth'});
  }
  function filterCat(cat){ activeCat=cat; q=''; const s=document.getElementById('libSearch'); if(s)s.value=''; showBrowse(cat); applyAll(); }
  function browseAll(){ activeCat=''; q=''; const s=document.getElementById('libSearch'); if(s)s.value=''; showBrowse('All Sound Effects'); applyAll(); }

  /* =====================================================================
     Browse — filter / sort / render / pager
     ===================================================================== */
  function durMatch(s){
    if(!dur) return true;
    const d=parseFloat(s.d); if(!(d>0)) return true;
    if(dur==='short')  return d<=5;
    if(dur==='medium') return d>5 && d<=30;
    if(dur==='long')   return d>30 && d<=120;
    if(dur==='xlong')  return d>120;
    return true;
  }
  function sortFiltered(){
    const m=sortMode;
    if(m==='name') filtered.sort((a,b)=>(a.n||'').localeCompare(b.n||''));
    else if(m==='name-z') filtered.sort((a,b)=>(b.n||'').localeCompare(a.n||''));
    else if(m==='cat') filtered.sort((a,b)=>(a.c||'').localeCompare(b.c||'')||(a.n||'').localeCompare(b.n||''));
    else if(m==='shortest') filtered.sort((a,b)=>(parseFloat(a.d)||1e9)-(parseFloat(b.d)||1e9));
    else if(m==='longest') filtered.sort((a,b)=>(parseFloat(b.d)||-1)-(parseFloat(a.d)||-1));
  }
  function applyAll(resetPage){
    const ql=q.trim();
    // smart-search the full catalog (synonyms, spell-correct, fuzzy, ranking),
    // then narrow by the active category / duration facets.
    const base = ql ? (U.smartSearch(ql, DATA) || []) : DATA;
    filtered=base.filter(s=>{
      if(activeCat && s.c!==activeCat) return false;
      if(!durMatch(s)) return false;
      return true;
    });
    // smartSearch already ranks by relevance; sortFiltered only reorders for an
    // explicit sort mode ('default' is a no-op, preserving relevance order).
    sortFiltered();
    if(resetPage!==false) page=1;
    document.getElementById('count').textContent=filtered.length.toLocaleString()+' sounds';
    renderPage();
  }
  function renderPage(){
    const el=document.getElementById('list');
    if(!filtered.length){
      el.innerHTML=`<div class="state-msg"><p>No sounds found for “${esc(q||activeCat||'your search')}”.</p><p style="font-size:13px;color:var(--text-dim)"><a href="#" onclick="browseAll();return false" style="color:var(--primary)">Browse everything</a></p></div>`;
      document.getElementById('pager').innerHTML=''; return;
    }
    const slice=filtered.slice((page-1)*PER,page*PER);
    const frag=document.createDocumentFragment();
    slice.forEach((s,i)=>{
      const gi=(page-1)*PER+i, ct=s.c||'Miscellaneous', url=U.soundURL(s.f), tags=_cleanTags(s.t);
      const row=document.createElement('div'); row.className='track';
      row.dataset.gi=gi; row.dataset.url=url; row.dataset.name=s.n||''; row.dataset.cat=ct; row.dataset.id=(s.i!=null?s.i:'');
      row.style.animationDelay=Math.min(i*0.01,0.25)+'s';
      row.innerHTML=
        `<div class="ti-cell"><span class="tnum">${gi+1}</span><button class="tplay" data-act="play" aria-label="Play">${IP}${IPA}</button></div>`+
        `<div class="t-info"><div class="t-art"><img src="${gImg(ct)}" alt="" loading="lazy"></div>`+
          `<div class="t-body"><div class="t-name">${esc(U.titleCase(s.n))}</div>`+
          `<div class="t-meta"><span class="t-cat">${esc(ct)}</span><span class="t-fmt">MP3</span>`+
          `<div class="t-tags">${tags.map(t=>`<span class="ttag">${esc(t)}</span>`).join('')}</div></div></div></div>`+
        `<div class="t-wave">${mkWave(s.i||gi)}</div>`+
        `<div class="t-dur" id="d_${gi}">${(s.d&&parseFloat(s.d)>0?_fmtSec(parseFloat(s.d)):null)||''}</div>`+
        `<div class="t-acts">`+
          favBtn(url,'ta')+
          `<button class="ta" data-act="pl" title="Add to playlist" aria-label="Add to playlist">${I_PL}</button>`+
          `<button class="ta" data-act="share" title="Share" aria-label="Share">${I_SHARE}</button>`+
          `<button class="ta" data-act="trim" title="Trim" aria-label="Trim">${I_TRIM}</button>`+
          `<button class="ta ta-dl" data-act="dl" title="Download" aria-label="Download">${I_DL}</button>`+
        `</div>`;
      frag.appendChild(row);
    });
    el.innerHTML=''; el.appendChild(frag);
    renderPager();
    slice.forEach((s,i)=>{ if(!(s.d&&parseFloat(s.d)>0)) _loadDur(U.soundURL(s.f),'d_'+((page-1)*PER+i),s); });
  }
  function renderPager(){
    const total=Math.ceil(filtered.length/PER), el=document.getElementById('pager');
    if(total<=1){el.innerHTML='';return;}
    let h=`<div class="pgb arr" data-go="${page-1}">←</div>`;
    for(let i=1;i<=total;i++){
      if(i===1||i===total||Math.abs(i-page)<=2) h+=`<div class="pgb${i===page?' active':''}" data-go="${i}">${i}</div>`;
      else if(Math.abs(i-page)===3) h+=`<div class="pgdots">…</div>`;
    }
    h+=`<div class="pgb arr" data-go="${page+1}">→</div>`; el.innerHTML=h;
  }
  function goP(p){ const tot=Math.ceil(filtered.length/PER); if(p<1||p>tot)return; page=p; renderPage(); document.querySelector('.main').scrollTo({top:0,behavior:'smooth'}); }

  function _loadDur(url,elId,store){
    if(!url) return;
    const a=new Audio(); a.preload='metadata'; a.crossOrigin='anonymous';
    a.addEventListener('loadedmetadata',()=>{ const d=_fmtSec(a.duration); if(!d)return; if(store)store.d=String(a.duration); const el=document.getElementById(elId); if(el&&!el.textContent.trim())el.textContent=d; },{once:true});
    a.src=url;
  }

  /* ---------- play ---------- */
  function togglePlay(row){ U.playTrack({url:row.dataset.url,name:row.dataset.name,cat:row.dataset.cat,row,btn:null}); }

  /* =====================================================================
     Modals
     ===================================================================== */
  function openMo(id){ document.getElementById(id).classList.add('open'); }
  function closeMo(id){ document.getElementById(id).classList.remove('open'); }

  function _toSlug(s){ return String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,''); }
  let _shareUrl='';
  function openSfxShare(url,name){
    document.getElementById('shareN').textContent=name;
    _shareUrl=BASE+'/sounds/'+_toSlug(name);
    document.getElementById('shareU').textContent=_shareUrl;
    const btn=document.getElementById('shareCopyBtn'); btn.textContent='Copy'; btn.className='share-copy';
    openMo('moShare');
  }
  function sfxCopyLink(){
    if(!_shareUrl) return; const btn=document.getElementById('shareCopyBtn');
    navigator.clipboard.writeText(_shareUrl).then(()=>{ btn.textContent='Copied!'; btn.className='share-copy ok'; setTimeout(()=>{btn.textContent='Copy';btn.className='share-copy';},2000); }).catch(()=>U.toast(_shareUrl));
  }

  function _recordDl(name,cat,url){
    try{
      const f=decodeURIComponent(String(url).split('/').pop()||'');
      const KEY='usfx_dls'; let a=JSON.parse(localStorage.getItem(KEY)||'[]');
      a=a.filter(x=>x.f!==f); a.unshift({n:name,c:cat||'',f,ts:Date.now()});
      localStorage.setItem(KEY,JSON.stringify(a.slice(0,500)));
    }catch(_){}
  }
  function openSfxDl(url,name,cat){
    global._dlUrl=url; global._dlName=name; global._dlCat=cat||'';
    document.getElementById('dlN').textContent=name;
    document.getElementById('dlDoLbl').textContent='Download MP3';
    document.getElementById('dlDoBtn').disabled=false;
    const txt=document.getElementById('dlUpsellText');
    if(txt){
      const left=U.usageLeft?U.usageLeft('exports'):null;
      txt.textContent=U.isPro()?'Pro active: unlimited exports, WAV workflow, and commercial receipts are unlocked.'
        :(left!=null?`${left} free MP3 export${left===1?'':'s'} left today. Pro unlocks unlimited downloads + WAV.`
        :'Free includes 1 MP3 export/day. Pro unlocks unlimited downloads + WAV.');
    }
    openMo('moDl');
  }
  function sfxExecDl(){
    const url=global._dlUrl, name=global._dlName, btn=document.getElementById('dlDoBtn'), lbl=document.getElementById('dlDoLbl');
    if(!url){ closeMo('moDl'); return; }
    if(!U.requirePro('download',{allowFree:true,kind:'exports'})) return;
    btn.disabled=true; lbl.textContent='Downloading…';
    const fname=name.replace(/[<>:"/\\|?*]/g,'_')+'.mp3';
    fetch(url,{mode:'cors'}).then(r=>{ if(!r.ok) throw new Error(r.status); return r.blob(); })
      .then(blob=>{ const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=fname; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),30000); _recordDl(name,global._dlCat,url); lbl.textContent='Downloaded ✓'; setTimeout(()=>{btn.disabled=false;lbl.textContent='Download MP3';closeMo('moDl');},1400); U.toast('Downloaded!'); })
      .catch(()=>{ const a=document.createElement('a'); a.href=url; a.download=fname; a.target='_self'; document.body.appendChild(a); a.click(); a.remove(); lbl.textContent='Download MP3'; btn.disabled=false; closeMo('moDl'); });
  }

  /* ---------- trim & download (Web Audio + lamejs) ---------- */
  let _tr={buf:null,peaks:null,startT:0,endT:0,totalT:0,src:null,actx:null,playing:false,raf:null,sStart:0};
  let _trBufP=null,_trBuf=null,_trName='';
  function openSfxTrim(url,name){
    _trName=name; document.getElementById('trimN').textContent=name;
    const ld=document.getElementById('trimLoad'); ld.style.display='flex'; ld.textContent='Loading audio…';
    document.getElementById('trimPvBtn').disabled=true; document.getElementById('trimDlBtn').disabled=true; document.getElementById('trimPvLbl').textContent='Preview';
    _sfxTrimStop(); _tr={buf:null,peaks:null,startT:0,endT:0,totalT:0,src:null,actx:null,playing:false,raf:null,sStart:0}; _trBuf=null; _trBufP=null;
    openMo('moTrim');
    if(!url){ ld.textContent='No audio for this track.'; return; }
    _sfxEnsureBuf(url).then(buf=>{ _tr.buf=buf; _tr.totalT=buf.duration; _tr.startT=0; _tr.endT=buf.duration; _tr.peaks=_sfxPeaks(buf,180); ld.style.display='none'; document.getElementById('trimPvBtn').disabled=false; document.getElementById('trimDlBtn').disabled=false; _sfxRenderTrim(); _sfxWireTrim(); }).catch(()=>{ ld.textContent='Could not load audio (CORS / network).'; });
  }
  function sfxCloseTrim(){ _sfxTrimStop(); closeMo('moTrim'); }
  function _sfxEnsureBuf(url){
    if(_trBuf) return Promise.resolve(_trBuf); if(_trBufP) return _trBufP;
    const Actx=window.AudioContext||window.webkitAudioContext; if(!Actx) return Promise.reject(new Error('no AudioContext'));
    _trBufP=fetch(url,{mode:'cors'}).then(r=>{ if(!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(ab=>{ const ctx=new Actx(); return new Promise((ok,fail)=>{ const p=ctx.decodeAudioData(ab,buf=>{try{ctx.close();}catch(e){}ok(buf);},err=>{try{ctx.close();}catch(e){}fail(err);}); if(p&&typeof p.then==='function') p.then(buf=>{try{ctx.close();}catch(e){}ok(buf);}).catch(err=>{try{ctx.close();}catch(e){}fail(err);}); }); })
      .then(b=>{ _trBuf=b; return b; }).catch(e=>{ _trBufP=null; throw e; });
    return _trBufP;
  }
  function _sfxPeaks(buf,n){ const ch=buf.getChannelData(0),tot=ch.length,per=Math.max(1,Math.floor(tot/n)); const pk=new Array(n); let mx=0; for(let i=0;i<n;i++){ let s=0,c=0; const st=i*per,en=Math.min(tot,st+per); for(let j=st;j<en;j++){const v=ch[j];s+=v*v;c++;} pk[i]=c?Math.sqrt(s/c):0; if(pk[i]>mx)mx=pk[i]; } if(mx>0) for(let k=0;k<n;k++) pk[k]/=mx; return pk; }
  function _sfxDraw(ph){
    const cv=document.getElementById('trimCanvas'); if(!cv||!_tr.peaks) return;
    const ctx=cv.getContext('2d'),dpr=window.devicePixelRatio||1,rect=cv.getBoundingClientRect(); if(!rect.width) return;
    const pw=Math.round(rect.width*dpr),ph2=Math.round(rect.height*dpr); if(cv.width!==pw||cv.height!==ph2){cv.width=pw;cv.height=ph2;}
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const W=rect.width,H=rect.height,n=_tr.peaks.length,step=W/n,bw=Math.max(1.5,step*0.6),a=_tr.startT/_tr.totalT,b=_tr.endT/_tr.totalT;
    ctx.clearRect(0,0,W,H);
    for(let i=0;i<n;i++){ const x=i*step+(step-bw)/2,bh=Math.max(2,_tr.peaks[i]*H*0.84),y=(H-bh)/2,xr=x/W,inR=xr>=a&&xr<=b; ctx.globalAlpha=inR?1:.28; ctx.fillStyle='#1d9bf6'; ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(x,y,bw,bh,2); else ctx.rect(x,y,bw,bh); ctx.fill(); }
    ctx.globalAlpha=1; if(ph!=null){ ctx.strokeStyle='#1d9bf6'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(ph*W,0); ctx.lineTo(ph*W,H); ctx.stroke(); }
  }
  function _sfxTT(s){ if(!isFinite(s)||s<0)s=0; const m=Math.floor(s/60),sec=Math.floor(s%60),cs=Math.floor((s-Math.floor(s))*100); return m+':'+(sec+'').padStart(2,'0')+'.'+(cs+'').padStart(2,'0'); }
  function _sfxRenderTrim(){ const a=_tr.startT/_tr.totalT,b=_tr.endT/_tr.totalT; _sfxDraw(null); document.getElementById('trimDimL').style.width=(a*100)+'%'; document.getElementById('trimDimR').style.width=((1-b)*100)+'%'; document.getElementById('trimHL').style.left=(a*100)+'%'; document.getElementById('trimHR').style.left=(b*100)+'%'; document.getElementById('trimSt').textContent=_sfxTT(_tr.startT); document.getElementById('trimEn').textContent=_sfxTT(_tr.endT); document.getElementById('trimDr').textContent=_sfxTT(_tr.endT-_tr.startT); }
  function _sfxWireTrim(){
    const wave=document.getElementById('trimWave');
    function drag(which){ return function(e){ e.preventDefault(); const rect=wave.getBoundingClientRect();
      function mv(ev){ const x=(ev.touches?ev.touches[0].clientX:ev.clientX)-rect.left; const pct=Math.min(1,Math.max(0,x/rect.width)),t2=pct*_tr.totalT; if(which==='l') _tr.startT=Math.min(t2,_tr.endT-.05); else _tr.endT=Math.max(t2,_tr.startT+.05); _sfxRenderTrim(); }
      function up(){ window.removeEventListener('mousemove',mv); window.removeEventListener('mouseup',up); window.removeEventListener('touchmove',mv); window.removeEventListener('touchend',up); }
      window.addEventListener('mousemove',mv); window.addEventListener('mouseup',up); window.addEventListener('touchmove',mv,{passive:false}); window.addEventListener('touchend',up); mv(e);
    }; }
    document.getElementById('trimHL').addEventListener('mousedown',drag('l')); document.getElementById('trimHR').addEventListener('mousedown',drag('r'));
    document.getElementById('trimHL').addEventListener('touchstart',drag('l'),{passive:false}); document.getElementById('trimHR').addEventListener('touchstart',drag('r'),{passive:false});
  }
  function _sfxTrimStop(){ if(_tr.src){try{_tr.src.stop(0);}catch(e){}_tr.src=null;} if(_tr.actx){try{_tr.actx.close();}catch(e){}_tr.actx=null;} _tr.playing=false; if(_tr.raf){cancelAnimationFrame(_tr.raf);_tr.raf=null;} const lbl=document.getElementById('trimPvLbl'); if(lbl) lbl.textContent='Preview'; if(_tr.peaks) _sfxRenderTrim(); }
  function sfxTrimPreview(){
    if(!_tr.buf) return; if(_tr.playing){_sfxTrimStop();return;}
    const Actx=window.AudioContext||window.webkitAudioContext; _tr.actx=new Actx(); _tr.src=_tr.actx.createBufferSource(); _tr.src.buffer=_tr.buf; _tr.src.connect(_tr.actx.destination); _tr.src.onended=()=>_sfxTrimStop(); _tr.sStart=_tr.actx.currentTime; _tr.src.start(0,_tr.startT,_tr.endT-_tr.startT); _tr.playing=true; document.getElementById('trimPvLbl').textContent='Stop';
    function frame(){ if(!_tr.playing) return; _sfxDraw((_tr.startT+_tr.actx.currentTime-_tr.sStart)/_tr.totalT); _tr.raf=requestAnimationFrame(frame); } _tr.raf=requestAnimationFrame(frame);
  }
  function sfxTrimDownload(){
    if(!_tr.buf) return; const btn=document.getElementById('trimDlBtn'),lbl=document.getElementById('trimDlLbl'); btn.disabled=true; lbl.textContent='Encoding…';
    if(!U.requirePro('trim')){ btn.disabled=false; lbl.textContent='Trim & Download'; return; }
    const sr=_tr.buf.sampleRate,st=Math.floor(_tr.startT*sr),en=Math.min(_tr.buf.length,Math.floor(_tr.endT*sr)),len=Math.max(1,en-st);
    const tmp=new (window.AudioContext||window.webkitAudioContext)(); const out=tmp.createBuffer(_tr.buf.numberOfChannels,len,sr);
    for(let c=0;c<_tr.buf.numberOfChannels;c++){const s=_tr.buf.getChannelData(c),d=out.getChannelData(c);for(let i=0;i<len;i++) d[i]=s[st+i]||0;}
    try{tmp.close();}catch(e){}
    _sfxEnsureLame().then(()=>{ const blob=_sfxMp3(out),fname=(_trName.replace(/[<>:"/\\|?*]/g,'_'))+'-trim.mp3'; const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=fname; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),30000); lbl.textContent='Downloaded ✓'; setTimeout(()=>{btn.disabled=false;lbl.textContent='Trim & Download';},1600); U.toast('Trimmed & downloaded!'); }).catch(()=>{ lbl.textContent='Error'; setTimeout(()=>{btn.disabled=false;lbl.textContent='Trim & Download';},1600); });
  }
  let _lameP=null;
  function _sfxEnsureLame(){ if(typeof lamejs!=='undefined') return Promise.resolve(); if(_lameP) return _lameP; _lameP=new Promise((ok,fail)=>{ const s=document.createElement('script'); s.src='https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js'; s.onload=ok; s.onerror=()=>{_lameP=null;fail();}; document.head.appendChild(s); }); return _lameP; }
  function _sfxMp3(buf){ const nCh=buf.numberOfChannels,sr=buf.sampleRate,enc=new lamejs.Mp3Encoder(nCh===1?1:2,sr,192),BLOCK=1152,chunks=[]; function f32i16(ch){const f=buf.getChannelData(ch),o=new Int16Array(f.length);for(let i=0;i<f.length;i++){const v=Math.max(-1,Math.min(1,f[i]));o[i]=v<0?v*32768:v*32767;}return o;} const L=f32i16(0),R=nCh>1?f32i16(1):null; for(let i=0;i<L.length;i+=BLOCK){const lc=L.subarray(i,i+BLOCK),mb=R?enc.encodeBuffer(lc,R.subarray(i,i+BLOCK)):enc.encodeBuffer(lc);if(mb.length>0)chunks.push(new Uint8Array(mb));} const tail=enc.flush(); if(tail.length>0)chunks.push(new Uint8Array(tail)); return new Blob(chunks,{type:'audio/mpeg'}); }

  /* ---------- add to playlist (real localStorage collections) ---------- */
  let _addTarget=null; // {url,name,cat,dur}
  let _targetPlaylistId='';
  function openAddPL(url,name,cat,dur){
    _addTarget={ url, name, cat:cat||'', dur:dur||'' };
    if(_targetPlaylistId && U.store.get(_targetPlaylistId)){
      _addToPL(_targetPlaylistId, true);
      return;
    }
    document.getElementById('addPLName').textContent=name;
    _renderAddPL(); openMo('moAddPL');
  }
  function _renderAddPL(){
    const list=document.getElementById('addPLList');
    const pls=U.store.list();
    if(!pls.length){ list.innerHTML='<div class="addpl-empty">No playlists yet — create one below.</div>'; return; }
    const tUrl=_addTarget&&_addTarget.url;
    list.innerHTML=pls.map(p=>{
      const inIt=p.tracks.some(t=>t.url===tUrl);
      return `<button class="addpl-item${inIt?' addpl-item-in':''}" data-id="${p.id}">${I_FOLDER}`+
        `<span class="addpl-item-name">${esc(p.name)}</span>`+
        `<span class="addpl-item-count">${p.count} sound${p.count!==1?'s':''}</span>`+
        (inIt?'<svg class="addpl-check" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="2,7 5.5,11 12,3"/></svg>':'')+
      `</button>`;
    }).join('');
    list.querySelectorAll('.addpl-item').forEach(b=>b.onclick=()=>_addToPL(b.dataset.id));
  }
  function _addToPL(id, keepOpen){
    if(!_addTarget) return;
    const p=U.store.get(id); if(!p){ closeMo('moAddPL'); return; }
    const r=U.store.addTrack(id,_addTarget);
    if(!keepOpen) closeMo('moAddPL');
    U.toast(r==='dup' ? 'Already in “'+p.name+'”' : 'Added to “'+p.name+'” ✓');
  }
  function newPlaylistFromAdd(){
    closeMo('moAddPL'); if(!U.openPlaylistModal) return;
    const target=_addTarget;
    U.openPlaylistModal({ onSubmit:d=>{ const p=U.store.create(d); if(target) U.store.addTrack(p.id,target); U.toast('Created “'+p.name+'”'+(target?' · 1 sound added':'')); } });
  }

  /* =====================================================================
     Wiring + load
     ===================================================================== */
  function rowDelegate(container){
    container.addEventListener('click',e=>{
      const row=e.target.closest('.track,.tr-row'); if(!row) return;
      const actBtn=e.target.closest('[data-act]'); const {url,name,cat:ct}=row.dataset;
      if(actBtn){ const act=actBtn.dataset.act;
        if(act==='play')  return togglePlay(row);
        if(act==='pl')    return openAddPL(url,name,ct,(row.querySelector('.t-dur,.tr-dur')?.textContent||'').trim());
        if(act==='share') return openSfxShare(url,name);
        if(act==='trim')  return openSfxTrim(url,name);
        if(act==='dl')    return openSfxDl(url,name,ct);
        return;
      }
      togglePlay(row);
    });
    const seen=new Set();
    container.addEventListener('mouseover',e=>{ const row=e.target.closest('.track,.tr-row'); if(row&&row.dataset.url&&!seen.has(row.dataset.url)){ seen.add(row.dataset.url); U.prefetch(row.dataset.url); } });
  }

  function wire(){
    const search=document.getElementById('libSearch');
    const runSearch=v=>{ if(!v){ q=''; showLanding(); return; } q=v; activeCat=''; showBrowse('Search: “'+v+'”'); applyAll(); };
    U.attachSearchSuggest(search, {
      pool:()=>DATA,
      onType:runSearch,            // live-filter the list as you type
      onCommit:runSearch,          // Enter / picking a tag or sound
      onCat:c=>filterCat(c),       // picking a category suggestion
    });

    document.getElementById('filterRow').addEventListener('click',e=>{ const pill=e.target.closest('.dur-pill'); if(!pill) return; const d=pill.dataset.dur; if(dur===d){ dur=''; pill.classList.remove('active'); } else { dur=d; [...pill.parentNode.children].forEach(x=>x.classList.remove('active')); pill.classList.add('active'); } applyAll(); });
    document.getElementById('sortSel').addEventListener('change',e=>{ sortMode=e.target.value; applyAll(); });
    document.querySelectorAll('.tl-head .th[data-sort]').forEach(th=>th.addEventListener('click',()=>{ sortMode=sortMode==='name'?'name-z':'name'; document.getElementById('sortSel').value=sortMode; applyAll(); }));
    document.getElementById('pager').addEventListener('click',e=>{ const b=e.target.closest('[data-go]'); if(b) goP(parseInt(b.dataset.go,10)); });

    rowDelegate(document.getElementById('featured'));
    rowDelegate(document.getElementById('list'));

    document.addEventListener('keydown',e=>{ if(e.key==='Escape'){ ['moShare','moDl','moAddPL'].forEach(closeMo); if(document.getElementById('moTrim').classList.contains('open')) sfxCloseTrim(); } });
  }

  function _applyDeepLink(){
    const p=new URLSearchParams(location.search);
    _targetPlaylistId = p.get('playlist') || '';
    if(_targetPlaylistId){
      const target = U.store.get(_targetPlaylistId);
      if(target){
        const hero=document.querySelector('.conversion-card');
        if(hero){
          const note=document.createElement('div');
          note.className='playlist-target-note';
          note.style.cssText='margin-top:14px;padding:10px 12px;border:1px solid rgba(47,107,255,.2);border-radius:12px;background:rgba(47,107,255,.06);color:var(--primary);font-size:13px;font-weight:600)';
          note.textContent='Adding sounds will save directly to "'+target.name+'".';
          hero.appendChild(note);
        }
      }else{
        _targetPlaylistId = '';
      }
    }
    if(p.get('hum')!==null){ HUM.open(); }
    const c=p.get('cat'); const ql=p.get('q');
    if(c){ filterCat(c); }
    else if(ql){ const s=document.getElementById('libSearch'); if(s)s.value=ql; q=ql; activeCat=''; showBrowse('Search: “'+ql+'”'); applyAll(); }
  }
  async function load(){
    try{ DATA=await fetch(`${BASE}/sfx-data-1.json?v=4`).then(r=>r.json()); }
    catch(_){ document.getElementById('featured').innerHTML='<div class="state-msg">Could not reach the library.</div>'; return; }
    computeCounts(); renderFeatured(); buildCatGrid(); _applyDeepLink();
    Promise.all([2,3].map(n=>fetch(`${BASE}/sfx-data-${n}.json?v=4`).then(r=>r.json()).catch(()=>[])))
      .then(rest=>{ DATA=DATA.concat(rest.flat()); computeCounts(); buildCatGrid(); if(document.getElementById('sfxBrowse').style.display!=='none') applyAll(false); });
  }

  Object.assign(global,{ filterCat, browseAll, showLanding, openMo, closeMo, sfxCopyLink, sfxCloseTrim, sfxTrimPreview, sfxTrimDownload, sfxExecDl, openSfxTrim, newPlaylistFromAdd });

  /* =====================================================================
     HUM / AI sound search — wired to the live unstuntedsfx.net /api/search
     (POST audio) and /api/search/text (GET). Polished, two-tab modal.
     ===================================================================== */
  const HUM = (function(){
    const API='https://unstuntedsfx.net/api', REC_MAX=8000;
    let tab='hum', stream=null, recorder=null, actx=null, analyser=null, srcNode=null, recTimer=null, raf=null, recStart=0;
    const resA={}; let playingIdx=null;
    const $c=()=>document.getElementById('hmContent');
    const MIC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 00-3 3v7a3 3 0 006 0V5a3 3 0 00-3-3z"/><path d="M19 10v2a7 7 0 01-14 0v-2M12 19v3M9 22h6"/></svg>';

    function open(){ stopAll(); document.getElementById('humModal').classList.add('show'); tab='hum'; setTabs(); renderIdle(); }
    function close(){ stopAll(); document.getElementById('humModal').classList.remove('show'); }
    function setTabs(){ document.getElementById('hmTabHum').classList.toggle('active',tab==='hum'); document.getElementById('hmTabText').classList.toggle('active',tab==='text'); }
    function switchTab(t){ tab=t; stopAll(); setTabs(); t==='hum'?renderIdle():renderDescribe(); }

    function renderIdle(){
      $c().innerHTML=
        '<div class="hm-orb-stage"><div class="hm-orb-glow"></div><div class="hm-mic-wrap">'+
          '<div class="hm-ring hm-ring-1"></div><div class="hm-ring hm-ring-2"></div><div class="hm-ring hm-ring-3"></div>'+
          '<div class="hm-mic" onclick="HUM.startRecording()">'+MIC+'</div></div></div>'+
        '<div class="hm-tap-chip"><svg viewBox="0 0 24 24"><path d="M12 2a3 3 0 00-3 3v7a3 3 0 006 0V5a3 3 0 00-3-3z"/></svg>Tap the mic to start</div>'+
        '<div class="hm-label">Hum it. We\'ll find it.</div>'+
        '<div class="hm-sub">Hum, whistle, or sing any sound — our AI matches it against 250,000+ effects.</div>';
    }
    function renderDescribe(val){
      $c().innerHTML=
        '<div class="hm-label" style="margin-bottom:4px">Describe the sound</div>'+
        '<div class="hm-sub" style="margin-bottom:18px">Type what you\'re after in plain English — AI finds the closest matches.</div>'+
        '<div class="hm-field"><input class="hm-input" id="hmTextInput" placeholder="e.g. heavy wooden door creaking slowly…" value="'+esc(val||'')+'" autocomplete="off">'+
        '<button class="hm-send" onclick="HUM.searchText()" aria-label="Search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg></button></div>';
      const inp=document.getElementById('hmTextInput'); if(inp){ inp.focus(); inp.onkeydown=e=>{ if(e.key==='Enter')searchText(); }; }
    }

    async function startRecording(){
      stopAll(); recStart=Date.now();
      try{ stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false}); }
      catch(e){ $c().innerHTML='<div class="hm-err">🎤 Microphone access denied. Allow it in your browser and try again.</div><div class="hm-actions"><button onclick="HUM.renderIdle()">Go back</button></div>'; return; }
      actx=new (window.AudioContext||window.webkitAudioContext)(); analyser=actx.createAnalyser(); analyser.fftSize=128;
      srcNode=actx.createMediaStreamSource(stream); srcNode.connect(analyser);
      const mime=MediaRecorder.isTypeSupported('audio/webm;codecs=opus')?'audio/webm;codecs=opus':'audio/webm';
      recorder=new MediaRecorder(stream,{mimeType:mime}); const chunks=[];
      recorder.ondataavailable=e=>{ if(e.data.size>0)chunks.push(e.data); };
      recorder.onstop=()=>{ sendAudio(new Blob(chunks,{type:mime})); };
      recorder.start();
      $c().innerHTML=
        '<div class="hm-orb-stage"><div class="hm-orb-glow" style="background:radial-gradient(circle,rgba(239,68,68,.28),transparent 70%)"></div><div class="hm-mic-wrap">'+
          '<div class="hm-ring hm-ring-1" style="border-color:rgba(239,68,68,.4)"></div><div class="hm-ring hm-ring-2" style="border-color:rgba(239,68,68,.3)"></div><div class="hm-ring hm-ring-3" style="border-color:rgba(239,68,68,.2)"></div>'+
          '<div class="hm-mic" style="background:linear-gradient(145deg,#f87171,#dc2626);box-shadow:0 0 0 1px rgba(255,255,255,.14) inset,0 14px 40px -8px rgba(220,38,38,.55)" onclick="HUM.stopRecording()"><svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="2.5" fill="white"/></svg></div>'+
          '<svg class="hm-timer-wrap" viewBox="0 0 96 96"><circle class="hm-timer-track" cx="48" cy="48" r="44"/><circle class="hm-timer-prog" id="hmTimerProg" cx="48" cy="48" r="44" stroke-dasharray="276.46" stroke-dashoffset="0"/></svg>'+
          '<div class="hm-countdown" id="hmCountdown">8</div></div></div>'+
        '<canvas id="hmCanvas" class="hm-canvas"></canvas>'+
        '<div class="hm-label" style="margin-top:8px">Listening…</div>'+
        '<div class="hm-sub">Hum or whistle the sound you want to find</div>'+
        '<div class="hm-actions"><button onclick="HUM.cancelRecording()" style="background:var(--panel-2);border-color:var(--border-2);color:var(--text-muted)">Cancel</button></div>';
      animWave(); tick(REC_MAX);
      recTimer=setTimeout(()=>stopRecording(),REC_MAX);
    }
    function stopRecording(){ if(recorder&&recorder.state!=='inactive')recorder.stop(); cleanup(); clearTimeout(recTimer); cancelAnimationFrame(raf); renderAnalyzing('hum'); }
    function cancelRecording(){ stopAll(); renderIdle(); }
    function tick(total){ (function loop(){ const el=Date.now()-recStart, rem=Math.max(0,total-el), frac=el/total; const p=document.getElementById('hmTimerProg'), cd=document.getElementById('hmCountdown'); if(p)p.style.strokeDashoffset=(276.46*Math.min(1,frac)).toFixed(2); if(cd)cd.textContent=Math.ceil(rem/1000); if(rem>0&&recorder&&recorder.state!=='inactive')raf=requestAnimationFrame(loop); })(); }
    function animWave(){ const cv=document.getElementById('hmCanvas'); if(!cv||!analyser)return; const ctx=cv.getContext('2d'),dpr=window.devicePixelRatio||1; const buf=new Uint8Array(analyser.frequencyBinCount);
      (function draw(){ if(!analyser)return; const W=cv.offsetWidth,H=cv.offsetHeight; if(cv.width!==W*dpr){cv.width=W*dpr;cv.height=H*dpr;} ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,W,H); analyser.getByteTimeDomainData(buf); ctx.beginPath(); for(let i=0;i<buf.length;i++){ const x=i/(buf.length-1)*W, y=H/2+((buf[i]-128)/128)*(H/2-2); i?ctx.lineTo(x,y):ctx.moveTo(x,y); } ctx.strokeStyle='#1d9bf6'; ctx.lineWidth=2; ctx.lineJoin='round'; ctx.stroke(); raf=requestAnimationFrame(draw); })();
    }

    async function sendAudio(blob){
      const fd=new FormData(); fd.append('audio',blob,'query.webm');
      try{ const r=await fetch(API+'/search?top_k=8',{method:'POST',body:fd}); if(!r.ok)throw 0; renderResults((await r.json()).results,'hum'); }
      catch(e){ renderError('hum'); }
    }
    async function searchText(){
      const inp=document.getElementById('hmTextInput'); const q=inp?inp.value.trim():''; if(!q){ inp&&inp.focus(); return; }
      renderAnalyzing('text',q);
      try{ const r=await fetch(API+'/search/text?query='+encodeURIComponent(q)+'&top_k=8'); if(!r.ok)throw 0; renderResults((await r.json()).results,'text',q); }
      catch(e){ renderError('text',q); }
    }
    function renderAnalyzing(mode,q){
      $c().innerHTML='<div class="hm-spinner"></div><div class="hm-label">'+(mode==='hum'?'Analyzing your hum…':'Searching…')+'</div>'+
        '<div class="hm-sub">'+(mode==='hum'?'Matching your audio against 250K+ sounds':'Finding matches for <em>'+esc(q||'')+'</em>')+'</div>'+
        '<div class="hm-dots"><div class="hm-dot"></div><div class="hm-dot"></div><div class="hm-dot"></div></div>';
    }
    function renderResults(results,mode,q){
      stopResA();
      if(!results||!results.length){ renderError(mode,q,'No matches found — try again.'); return; }
      const max=results[0].score||1;
      const cards=results.map((r,i)=>{ const pct=Math.round((r.score/max)*100), nm=esc(r.name||r.filename||'Sound'), cat=esc(r.category||''), url=esc(r.url);
        return '<div class="hm-res-card"><button class="hm-res-play" id="hmPlay'+i+'" onclick="HUM.toggleResult('+i+',\''+url+'\')"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="white"/></svg></button>'+
          '<div class="hm-res-body"><div class="hm-res-name">'+nm+'</div><div class="hm-res-cat">'+cat+'</div><div class="hm-res-bar-wrap"><div class="hm-res-bar" id="hmBar'+i+'"></div></div></div>'+
          '<div class="hm-res-pct">'+pct+'%</div>'+
          '<button class="hm-res-use" title="Play in player" aria-label="Play in player" onclick="HUM.playInBar(\''+url+'\',\''+nm+'\',\''+cat+'\')"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></button></div>';
      }).join('');
      const again=mode==='hum'?'<button onclick="HUM.renderIdle()">Hum again</button>':'<button onclick="HUM.renderDescribe(\''+esc(q||'')+'\')">Search again</button>';
      $c().innerHTML='<div class="hm-label" style="margin-bottom:2px">Matches found</div><div class="hm-sub" style="margin-bottom:14px">'+results.length+' results — preview, or play in the bar</div>'+
        '<div class="hm-results">'+cards+'</div><div class="hm-actions">'+again+'<button onclick="HUM.close()" style="background:var(--panel-2);border-color:var(--border-2);color:var(--text-muted)">Done</button></div>';
      requestAnimationFrame(()=>results.forEach((r,i)=>{ const b=document.getElementById('hmBar'+i); if(b)setTimeout(()=>{ b.style.width=Math.round((r.score/max)*100)+'%'; },i*60); }));
    }
    function toggleResult(idx,url){
      const playSvg='<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="white"/></svg>', pauseSvg='<svg viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16" fill="white"/><rect x="14" y="4" width="4" height="16" fill="white"/></svg>';
      const btn=document.getElementById('hmPlay'+idx);
      if(playingIdx!==null&&playingIdx!==idx){ const p=resA[playingIdx]; if(p){p.pause();p.currentTime=0;} const pb=document.getElementById('hmPlay'+playingIdx); if(pb)pb.innerHTML=playSvg; playingIdx=null; }
      if(!resA[idx]){ resA[idx]=new Audio(url); resA[idx].crossOrigin='anonymous'; resA[idx].onended=()=>{ if(btn)btn.innerHTML=playSvg; playingIdx=null; }; }
      const a=resA[idx];
      if(a.paused){ a.play().catch(()=>{}); btn.innerHTML=pauseSvg; playingIdx=idx; } else { a.pause(); a.currentTime=0; btn.innerHTML=playSvg; playingIdx=null; }
    }
    function playInBar(url,name,cat){ stopResA(); close(); U.playTrack({url,name,cat,row:null,btn:null}); }
    function renderError(mode,q,msg){
      $c().innerHTML='<div class="hm-err">'+(msg||'Search is unavailable right now — please try again.')+'</div>'+
        '<div class="hm-actions">'+(mode==='hum'?'<button onclick="HUM.renderIdle()">Try again</button>':'<button onclick="HUM.renderDescribe(\''+esc(q||'')+'\')">Try again</button>')+'<button onclick="HUM.close()" style="background:var(--panel-2);border-color:var(--border-2);color:var(--text-muted)">Close</button></div>';
    }
    function stopResA(){ Object.values(resA).forEach(a=>{ try{a.pause();}catch(_){}}); for(const k in resA)delete resA[k]; playingIdx=null; }
    function cleanup(){ if(stream){ stream.getTracks().forEach(t=>t.stop()); stream=null; } if(actx){ try{actx.close();}catch(_){}/**/ actx=null; } analyser=null; srcNode=null; }
    function stopAll(){ if(recorder&&recorder.state!=='inactive'){ try{recorder.stop();}catch(_){}} recorder=null; clearTimeout(recTimer); cancelAnimationFrame(raf); cleanup(); stopResA(); }

    document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&document.getElementById('humModal')?.classList.contains('show'))close(); });
    return { open, close, switchTab, startRecording, stopRecording, cancelRecording, searchText, renderIdle, renderDescribe, toggleResult, playInBar };
  })();
  global.HUM = HUM;

  document.addEventListener('DOMContentLoaded',()=>{ U.mountShell('sfx'); wire(); load(); });
})(window);
