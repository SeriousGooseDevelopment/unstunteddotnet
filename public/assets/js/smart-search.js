/* =====================================================================
   UnstuntedSFX SaaS — smart search engine
   Ported verbatim from the production unstuntedsfx.net search (synonyms,
   spell-correct, multi-pass AND/OR, fuzzy fallback, field-weighted scoring),
   plus the autocomplete suggestion dropdown. Operates on the live catalog
   shape {i,n,c,t,d,f}. Exposes USFX.smartSearch / searchSuggest / attachSearchSuggest.
   ===================================================================== */
(function (global) {
  'use strict';
  const USFX = global.USFX = global.USFX || {};

  /* ── junk-title filter (matches the live catalog) ── */
  const _BAD_START=/^\d/;
  const _TEST_WORDS=/\b(testing|test|temp|draft|ariana)\b/i;
  const _FOREIGN=/\b(puste|zapalka|trzepak|mlotek|drzwi|moneta|brzek|autobus|odsuwanie|pieczatka|dluzej|zasuwanie)\b/i;
  function isGoodTitle(n){
    if(!n) return false;
    if(_BAD_START.test(n.trim())) return false;
    if(_TEST_WORDS.test(n)) return false;
    if(_FOREIGN.test(n)) return false;
    return true;
  }

  /* Spelling corrections — covers the most common SFX search typos */
  const _SPELL={
    'expolsion':'explosion','explosoin':'explosion','expliion':'explosion','exploion':'explosion','xplosion':'explosion',
    'gunshut':'gunshot','gunsot':'gunshot','gunshott':'gunshot','gushot':'gunshot',
    'wosh':'whoosh','whoose':'whoosh','woosh':'whoosh','whosh':'whoosh','swoosh':'whoosh',
    'footsep':'footstep','foodstep':'footstep','footseps':'footsteps',
    'lighning':'lightning','ligtning':'lightning','lightnng':'lightning',
    'tunder':'thunder','thundr':'thunder','thuder':'thunder','thundre':'thunder',
    'scifi':'sci-fi','scify':'sci-fi','sciency':'science','sciense':'science',
    'ambiance':'ambience','ambeince':'ambience','ambiece':'ambience',
    'cartooon':'cartoon','carton':'cartoon',
    'vehicule':'vehicle','vehical':'vehicle',
    'atmosfere':'atmosphere','atmoshere':'atmosphere',
    'musiic':'music','musicc':'music',
    'hearbeat':'heartbeat','hertbeat':'heartbeat',
    'lazer':'laser','lasar':'laser',
    'claping':'clapping','clappping':'clapping',
    'droping':'dropping','drippping':'dripping',
    'footsteps':'footstep','steps':'footstep',
    'swords':'sword','knifes':'knife','knives':'knife',
    'forrest':'forest','froest':'forest',
    'wheather':'weather','wether':'weather',
    'croud':'crowd','crowd':'crowd',
    'applaus':'applause','applaude':'applause',
    'elecric':'electric','electirc':'electric',
    'notifiction':'notification','notifcation':'notification',
    'alaram':'alarm','alarrm':'alarm',
    'sireen':'siren','sirene':'siren',
  };

  /* Synonym dictionary — bidirectional concept expansion */
  const _SYN={
    explosion:['boom','blast','bang','detonate','impact','kaboom','explode','burst'],
    boom:['explosion','blast','bang','impact','thud'],
    blast:['explosion','boom','bang','impact'],
    impact:['crash','hit','smash','thud','boom','explosion','collision'],
    crash:['collision','smash','impact','crunch','bang','destroy'],
    gunshot:['gun','shot','pistol','rifle','firearm','weapon','bullet','bang','shoot'],
    gun:['gunshot','pistol','rifle','firearm','weapon','shoot','fire'],
    footstep:['footsteps','walking','walk','steps','run','running','feet','foot','stomp','march'],
    walking:['footstep','steps','feet','walk','march'],
    running:['footstep','run','feet','sprint','jog'],
    rain:['rainfall','raindrop','drizzle','storm','shower','patter','wet'],
    thunder:['lightning','storm','thunderstorm','rumble','crack'],
    storm:['thunder','lightning','rain','wind','weather'],
    water:['ocean','sea','river','stream','waterfall','splash','drip','waves','lake','brook'],
    ocean:['sea','waves','water','beach','shore','surf'],
    waves:['ocean','sea','water','beach','surf','splash'],
    bird:['birds','tweet','chirp','wings','feathers','flock','sing','tweet'],
    wind:['breeze','gust','whoosh','swish','air','draft'],
    whoosh:['swish','wind','rush','air','speed','swoosh'],
    car:['vehicle','automobile','engine','motor','drive','road','traffic'],
    vehicle:['car','truck','engine','motor','drive','road'],
    engine:['motor','car','vehicle','machine','mechanical','rumble'],
    door:['doorbell','knock','creak','slam','open','close','hinge','wood'],
    creak:['door','wood','hinge','floor','squeak','old'],
    laugh:['laughter','chuckle','giggle','funny','ha','comedy'],
    scary:['horror','spooky','creepy','eerie','suspense','dark','fear','ghost','haunted'],
    horror:['scary','spooky','creepy','eerie','suspense','dark','fear','ghost'],
    spooky:['horror','scary','creepy','ghost','haunted','eerie'],
    click:['button','tap','press','switch','tick','type','keyboard','mouse'],
    button:['click','press','beep','interface','ui','tech'],
    beep:['button','click','alarm','notification','interface','digital','tech','ping'],
    notification:['beep','alert','ding','bell','chime','ui','ping'],
    bell:['ding','chime','ring','notification','church'],
    ding:['bell','chime','notification','alert'],
    nature:['outdoor','forest','birds','wind','rain','ambient','trees','leaves','wilderness'],
    forest:['nature','trees','birds','outdoor','wind','leaves','woods','jungle'],
    ambient:['atmosphere','background','room','nature','outdoor','environment'],
    'sci-fi':['scifi','space','laser','robot','futuristic','alien','science','future','digital'],
    space:['sci-fi','cosmos','galaxy','alien','planet','stars','cosmos'],
    laser:['sci-fi','beam','zap','ray','futuristic','tech'],
    robot:['mechanical','machine','motor','tech','sci-fi','digital','android'],
    sword:['blade','metal','slice','medieval','weapon','fight','battle','clang'],
    fire:['flame','burning','crackle','heat','campfire','fireplace','blaze'],
    electricity:['electric','spark','buzz','zap','lightning','power','static'],
    static:['noise','buzz','electric','white noise','hiss','radio','interference'],
    alarm:['warning','alert','siren','emergency','beep','buzzer'],
    siren:['alarm','emergency','police','ambulance','warning','wail'],
    crowd:['people','audience','cheering','clapping','applause','noise','chatter','murmur'],
    applause:['clapping','crowd','cheering','hands','audience'],
    heartbeat:['heart','pulse','beat','thump','rhythm','cardiac'],
    magic:['spell','enchant','fairy','sparkle','shimmer','mystical','fantasy'],
    coin:['money','metal','jingle','cash','ching','currency'],
    glass:['break','shatter','crack','bottle','crystal','smash'],
    wood:['creak','knock','crack','timber','floor','planks'],
    metal:['clink','clank','scrape','ring','iron','steel','clash'],
    cartoon:['funny','comedy','boing','squeak','pop','silly','comic','slapstick'],
    boing:['cartoon','spring','bounce','funny','pop','twang'],
    ui:['interface','button','click','beep','notification','digital','app','tech'],
    game:['retro','8-bit','arcade','pixel','chiptune','video game'],
    retro:['8-bit','arcade','game','chiptune','classic','vintage','old school'],
    explosion_cartoon:['cartoon explosion','funny explosion','comic bomb'],
    bubble:['pop','water','fizz','liquid','underwater'],
    fizz:['bubble','soda','liquid','pop','carbonated'],
    punch:['fight','hit','impact','slap','fist','battle','combat'],
    swoosh:['whoosh','swish','wind','speed','rush','air'],
    drip:['water','drop','leak','tap','faucet','rain'],
    tick:['clock','timer','countdown','ticking','watch'],
    clock:['tick','timer','countdown','ticking','watch','chime'],
    fire_crack:['campfire','fire','crackle','wood','burning','flame'],
    animal:['animals','wildlife','nature','creature'],
    cat:['meow','feline','purr','hiss','kitten'],
    dog:['bark','woof','growl','howl','canine'],
    horse:['gallop','neigh','whinny','hooves','stable'],
    helicopter:['chopper','rotor','aircraft','propeller','blade'],
    airplane:['aircraft','jet','engine','takeoff','landing','plane'],
    train:['railway','rail','track','locomotive','chug','whistle'],
    phone:['ring','ringtone','call','telephone','mobile'],
    keyboard:['typing','keys','type','click','mechanical'],
    typing:['keyboard','keys','type','click','keystrokes'],
    scream:['yell','shout','shriek','cry','vocal','human'],
    whistle:['blow','wind','steam','train','human'],
    splash:['water','drop','plunk','pond','lake','rain'],
    hit:['impact','punch','slap','strike','combat','fight'],
    swing:['whoosh','swoosh','baseball','axe','sword','weapon'],
    bounce:['boing','ball','spring','elastic','cartoon'],
    zip:['zipper','whoosh','fast','speed','fabric'],
    rip:['tear','fabric','paper','cloth','shred'],
    snap:['finger','twig','crack','break','pop'],
    thud:['impact','fall','drop','heavy','boom'],
    crack:['wood','break','snap','thunder','bone','lightning'],
    hiss:['steam','snake','pressure','air','gas','cat'],
    buzz:['electric','fly','bee','insect','electricity'],
    hum:['machine','engine','electric','ambient','tone'],
    pop:['bubble','gun','balloon','cork','cartoon'],
    whoosh:['swish','wind','speed','air','movement'],
    rumble:['thunder','engine','ground','earthquake','bass'],
    screech:['brake','tire','car','bird','metal','scratch'],
    crunch:['snow','gravel','food','impact','footstep'],
  };

  /* Filler words that add no search value */
  const _FILLER=new Set(['the','a','an','of','with','for','in','on','at','to','and','or','but','that','this','is','was','are','were','be','been','being','have','has','had','do','does','did','will','would','could','should','its','my','your','our','their','it']);

  /* Category → keyword mappings for implicit category matching */
  const _CAT_KW={
    'impacts & destruction':['explosion','crash','boom','blast','bang','impact','hit','smash','collapse','fall','shatter','debris'],
    'nature & weather':['rain','thunder','wind','storm','bird','birds','water','ocean','waves','forest','nature','leaves','weather'],
    'ui & technology':['beep','click','button','notification','digital','interface','tech','alarm','ping','error','success'],
    'sci-fi & fantasy':['laser','space','robot','sci-fi','magic','spell','futuristic','alien','portal','energy'],
    'horror':['scary','horror','spooky','creepy','eerie','ghost','dark','monster','scream','terror','haunted'],
    'foley':['footstep','walking','door','creak','cloth','movement','rustle','paper','fabric'],
    'vehicles':['car','engine','motor','truck','traffic','vehicle','drive','accelerate','brake','horn'],
    'human sounds':['laugh','voice','breath','heartbeat','crowd','cough','yawn','sneeze','clap'],
    'cartoon':['boing','funny','cartoon','silly','comic','pop','squeak','spring','bounce'],
    'animals':['bird','dog','cat','animal','wildlife','bark','meow','growl','roar'],
    'weapons':['gun','gunshot','sword','explosion','fight','reload','bullet','blade'],
    'retro & game':['retro','8-bit','arcade','game','chiptune','pixel','beep'],
    'musical instruments':['piano','guitar','drum','violin','melody','note','chord','strum'],
  };

  /* Normalize — lowercase, strip punctuation, collapse whitespace */
  function _norm(s){ return (s||'').toLowerCase().replace(/[^\w\s-]/g,' ').replace(/\s+/g,' ').trim(); }
  /* Spell-correct a single word */
  function _fix(w){ return _SPELL[w]||w; }
  /* Tokenise — split, strip filler, correct spelling, deduplicate */
  function _tokenize(q){
    return [...new Set(
      q.split(/\s+/)
       .map(w=>_fix(w.toLowerCase().replace(/[^\w-]/g,'')))
       .filter(w=>w.length>1&&!_FILLER.has(w))
    )];
  }
  /* Expand a term list with synonyms (one level deep) */
  function _expand(terms){
    const out=new Set(terms);
    for(const t of terms){
      (_SYN[t]||[]).forEach(s=>out.add(s));
      for(const [k,v] of Object.entries(_SYN)){ if(v.includes(t)) out.add(k); }
    }
    return [...out];
  }
  /* Score a single sound against the search context */
  function _score(s, terms, expanded, rawQ){
    const name=_norm(s.n);
    const cat=_norm(s.c||'');
    const tags=(s.t||[]).map(_norm);
    let sc=0;
    if(name===rawQ) return 100000;
    if(name.startsWith(rawQ+' ')||name===rawQ) sc+=8000;
    if(name.includes(rawQ)&&rawQ.length>3) sc+=3000;
    for(const t of terms){
      if(name===t)                                    sc+=600;
      else if(name.startsWith(t+' '))                 sc+=400;
      else if(new RegExp(`\\b${t}\\b`).test(name))    sc+=250;
      else if(name.includes(t)&&t.length>2)           sc+=100;
      if(cat===t)                                     sc+=200;
      else if(new RegExp(`\\b${t}\\b`).test(cat))     sc+=120;
      else if(cat.includes(t))                        sc+=60;
      if(tags.some(tg=>tg===t))                       sc+=180;
      else if(tags.some(tg=>new RegExp(`\\b${t}\\b`).test(tg))) sc+=90;
      else if(tags.some(tg=>tg.includes(t)))          sc+=40;
    }
    const synOnly=expanded.filter(e=>!terms.includes(e));
    for(const t of synOnly){
      if(name.includes(t)&&t.length>2)  sc+=30;
      if(cat.includes(t))               sc+=20;
      if(tags.some(tg=>tg.includes(t))) sc+=12;
    }
    for(const [catKey,kws] of Object.entries(_CAT_KW)){
      if(cat.includes(catKey.split(' ')[0])){
        for(const t of terms){ if(kws.includes(t)) sc+=80; }
      }
    }
    if(sc>0) sc += Math.max(0, 30 - name.length);
    return sc;
  }
  /* Character-level fuzzy similarity 0–1 (used only as last resort) */
  function _fuzzy(a,b){
    if(!a||!b) return 0;
    if(a===b) return 1;
    const len=Math.max(a.length,b.length);
    let matches=0;
    for(let i=0;i<Math.min(a.length,b.length);i++) if(a[i]===b[i]) matches++;
    return matches/len;
  }

  /* ── Main search — returns sorted array (best→worst) or null (= show all) ── */
  let _lastMeta={corrected:false,broadened:false,q:''};
  function smartSearch(q, pool){
    if(!q||!q.trim()) return null;
    const raw=_norm(q);
    const terms=_tokenize(raw);
    if(!terms.length) return [];
    const base=(pool||[]).filter(s=>isGoodTitle(s.n));
    const expanded=_expand(terms);
    _lastMeta={corrected:false,broadened:false,q:raw};

    /* Pass 1: AND on raw terms (exact substring) */
    let hits=base.filter(s=>{
      const n=_norm(s.n), c=_norm(s.c||''), tgs=(s.t||[]).map(_norm);
      return terms.every(t=>n.includes(t)||c.includes(t)||tgs.some(tg=>tg.includes(t)));
    });
    /* Pass 2: AND on expanded synonyms */
    if(hits.length<6){
      const h2=base.filter(s=>{
        const n=_norm(s.n), c=_norm(s.c||''), tgs=(s.t||[]).map(_norm);
        return terms.every(t=>{
          const syns=[t,...(_SYN[t]||[])];
          return syns.some(ts=>n.includes(ts)||c.includes(ts)||tgs.some(tg=>tg.includes(ts)));
        });
      });
      if(h2.length>hits.length){ hits=h2; }
    }
    /* Pass 3: OR on expanded synonyms */
    if(hits.length<4&&terms.length>1){
      const h3=base.filter(s=>{
        const n=_norm(s.n), c=_norm(s.c||''), tgs=(s.t||[]).map(_norm);
        return expanded.some(t=>t.length>1&&(n.includes(t)||c.includes(t)||tgs.some(tg=>tg.includes(t))));
      });
      if(h3.length>hits.length){ hits=h3; _lastMeta.broadened=true; }
    }
    /* Pass 4: fuzzy on individual terms (last resort) */
    if(hits.length<3){
      const h4=base.filter(s=>{
        const n=_norm(s.n);
        return terms.some(t=>_fuzzy(t,n.slice(0,t.length+2))>0.75||n.split(' ').some(w=>_fuzzy(t,w)>0.75));
      });
      if(h4.length>hits.length){ hits=h4; _lastMeta.broadened=true; }
    }
    return hits
      .map(s=>({s, sc:_score(s,terms,expanded,raw)}))
      .sort((a,b)=>b.sc-a.sc)
      .map(r=>r.s);
  }

  /* ── Music search — same engine, ranked over title / artist / genre ── */
  function _scoreMusic(m, terms, raw){
    const t=_norm(m.t), a=_norm(m.a||''), g=_norm(m.g||'');
    let sc=0;
    if(t===raw) return 100000;
    if(t.startsWith(raw+' ')) sc+=8000;
    if(t.includes(raw)&&raw.length>2) sc+=2500;
    if(a.includes(raw)&&raw.length>2) sc+=1400;     // artist full match
    for(const term of terms){
      // title (highest)
      if(t===term)                                   sc+=600;
      else if(t.startsWith(term+' '))                sc+=380;
      else if(new RegExp(`\\b${term}\\b`).test(t))   sc+=240;
      else if(t.includes(term)&&term.length>2)       sc+=100;
      // artist
      if(a===term)                                   sc+=340;
      else if(new RegExp(`\\b${term}\\b`).test(a))   sc+=190;
      else if(a.includes(term))                      sc+=70;
      // genre
      if(g===term)                                   sc+=300;
      else if(new RegExp(`\\b${term}\\b`).test(g))   sc+=170;
      else if(g.includes(term))                      sc+=60;
    }
    if(sc>0) sc += Math.max(0, 30 - t.length);
    return sc;
  }
  function smartSearchMusic(q, tracks){
    if(!q||!q.trim()) return null;
    const raw=_norm(q);
    const terms=_tokenize(raw);
    if(!terms.length) return [];
    const base=tracks||[];
    const hay=m=>[_norm(m.t),_norm(m.a||''),_norm(m.g||'')];
    /* Pass 1: AND substring on title/artist/genre */
    let hits=base.filter(m=>{ const [t,a,g]=hay(m); return terms.every(x=>t.includes(x)||a.includes(x)||g.includes(x)); });
    /* Pass 2: OR substring */
    if(hits.length<4&&terms.length>1){
      const h2=base.filter(m=>{ const [t,a,g]=hay(m); return terms.some(x=>x.length>1&&(t.includes(x)||a.includes(x)||g.includes(x))); });
      if(h2.length>hits.length) hits=h2;
    }
    /* Pass 3: fuzzy on title (last resort) */
    if(hits.length<3){
      const h3=base.filter(m=>{ const t=_norm(m.t); return terms.some(x=>_fuzzy(x,t.slice(0,x.length+2))>0.75||t.split(' ').some(w=>_fuzzy(x,w)>0.75)); });
      if(h3.length>hits.length) hits=h3;
    }
    return hits.map(m=>({m, sc:_scoreMusic(m,terms,raw)})).sort((a,b)=>b.sc-a.sc).map(r=>r.m);
  }

  /* ════════════════════════════════════════════════════════════════════════
     AUTOCOMPLETE — category / tag / sound-name suggestions
     ════════════════════════════════════════════════════════════════════════ */
  let _suggPool=null, _suggIdx={cats:[],tags:[],names:[]};
  function _buildSuggIdx(pool){
    const cats=new Map(), tags=new Map();
    for(const s of pool){
      if(s.c){ const k=s.c.trim(); cats.set(k,(cats.get(k)||0)+1); }
      if(s.t) for(const t of s.t){ const k=String(t).trim(); if(k.length>2) tags.set(k,(tags.get(k)||0)+1); }
    }
    _suggIdx={
      cats:[...cats.entries()].sort((a,b)=>b[1]-a[1]).map(e=>e[0]),
      tags:[...tags.entries()].sort((a,b)=>b[1]-a[1]).map(e=>e[0]),
      names:pool.slice(0,8000).map(s=>s.n).filter(Boolean),
    };
    _suggPool=pool;
  }
  function searchSuggest(q, pool){
    pool=pool||[];
    if(pool!==_suggPool || _suggIdx.cats.length+_suggIdx.tags.length===0) _buildSuggIdx(pool);
    const ql=(q||'').toLowerCase().trim();
    if(ql.length<2) return {cats:[],tags:[],names:[]};
    const cats=_suggIdx.cats.filter(c=>c.toLowerCase().includes(ql)).slice(0,4);
    const catSet=new Set(cats.map(c=>c.toLowerCase()));
    const tags=_suggIdx.tags.filter(t=>t.toLowerCase().includes(ql)&&!catSet.has(t.toLowerCase())).slice(0,5);
    const names=_suggIdx.names.filter(n=>n.toLowerCase().includes(ql)).slice(0,3);
    return {cats,tags,names};
  }

  /* music suggestions — genre / artist / track-title */
  let _musicPool=null, _musicIdx={genres:[],artists:[],titles:[]};
  function _buildMusicIdx(pool){
    const genres=new Map(), artists=new Map();
    for(const m of pool){
      if(m.g){ const k=String(m.g).trim(); genres.set(k,(genres.get(k)||0)+1); }
      if(m.a){ const k=String(m.a).trim(); if(k.length>1) artists.set(k,(artists.get(k)||0)+1); }
    }
    _musicIdx={
      genres:[...genres.entries()].sort((a,b)=>b[1]-a[1]).map(e=>e[0]),
      artists:[...artists.entries()].sort((a,b)=>b[1]-a[1]).map(e=>e[0]),
      titles:pool.slice(0,8000).map(m=>m.t).filter(Boolean),
    };
    _musicPool=pool;
  }
  function searchSuggestMusic(q, pool){
    pool=pool||[];
    if(pool!==_musicPool || _musicIdx.genres.length+_musicIdx.artists.length===0) _buildMusicIdx(pool);
    const ql=(q||'').toLowerCase().trim();
    if(ql.length<2) return {genres:[],artists:[],titles:[]};
    const genres=_musicIdx.genres.filter(c=>c.toLowerCase().includes(ql)).slice(0,3);
    const artists=_musicIdx.artists.filter(a=>a.toLowerCase().includes(ql)).slice(0,4);
    const titles=_musicIdx.titles.filter(n=>n.toLowerCase().includes(ql)).slice(0,4);
    return {genres,artists,titles};
  }

  /* ── reusable suggestion dropdown bound to a search <input> ── */
  const _IC_CAT='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';
  const _IC_TAG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/><circle cx="7" cy="7" r="1.5" fill="currentColor" stroke="none"/></svg>';
  const _IC_SND='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';
  const _IC_ARTIST='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>';
  const _escH=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const _tc=s=>{ const f=USFX.titleCase; return f?f(s):s; };

  // section model: {label, type, icon, items:[{label, value}]}. type 'cat'/'genre'
  // are facets (filter the catalog); everything else commits a text query.
  function _sfxSections(q, pool){
    const {cats,tags,names}=searchSuggest(q, pool);
    return [
      {label:'Category', type:'cat',   icon:_IC_CAT, items:cats.map(v=>({label:v,value:v}))},
      {label:'Tag',      type:'tag',   icon:_IC_TAG, items:tags.map(v=>({label:v,value:v}))},
      {label:'Sound',    type:'sound', icon:_IC_SND, items:names.map(v=>({label:v,value:v}))},
    ];
  }
  function _musicSections(q, pool){
    const {genres,artists,titles}=searchSuggestMusic(q, pool);
    return [
      {label:'Genre',  type:'genre',  icon:_IC_CAT,    items:genres.map(v=>({label:_tc(v),value:v}))},
      {label:'Artist', type:'artist', icon:_IC_ARTIST, items:artists.map(v=>({label:v,value:v}))},
      {label:'Track',  type:'track',  icon:_IC_SND,    items:titles.map(v=>({label:v,value:v}))},
    ];
  }

  function attachSearchSuggest(input, opts){
    if(!input || input._suggBound) return; input._suggBound=true;
    opts=opts||{};
    const poolFn = typeof opts.pool==='function' ? opts.pool : (()=>opts.pool||[]);
    const sectionsFor = opts.mode==='music' ? _musicSections : _sfxSections;
    const container = input.closest('.search') || input.parentNode;
    container.classList.add('has-sugg');
    const box=document.createElement('div'); box.className='search-sugg'; container.appendChild(box);
    let items=[], focus=-1, timer;

    function close(){ box.classList.remove('open'); box.innerHTML=''; items=[]; focus=-1; }
    function commit(q){ close(); if(q && opts.onCommit) opts.onCommit(q); }
    function choose(el){
      const v=el.dataset.q, type=el.dataset.type;
      input.value=v;
      if(type==='cat'){ close(); (opts.onCat||opts.onCommit||function(){})(v); }
      else if(type==='genre'){ close(); (opts.onGenre||opts.onCommit||function(){})(v); }
      else commit(v);
    }
    function render(q){
      const sections=sectionsFor(q, poolFn());
      if(!sections.some(s=>s.items.length)){ close(); return; }
      const ql=q.toLowerCase();
      const hi=s=>{ const i=s.toLowerCase().indexOf(ql); if(i<0) return _escH(s); return _escH(s.slice(0,i))+'<mark>'+_escH(s.slice(i,i+q.length))+'</mark>'+_escH(s.slice(i+q.length)); };
      box.innerHTML = sections.filter(s=>s.items.length).map(s=>
        `<div class="sugg-section"><div class="sugg-label">${s.label}</div>`+
        s.items.map(it=>`<div class="sugg-item" data-q="${_escH(it.value).replace(/"/g,'&quot;')}" data-type="${s.type}">${s.icon}<span class="sugg-txt">${hi(it.label)}</span><span class="sugg-kbd">↵</span></div>`).join('')+
        `</div>`).join('');
      box.classList.add('open'); focus=-1;
      items=[...box.querySelectorAll('.sugg-item')];
      items.forEach(el=>el.addEventListener('mousedown',e=>{ e.preventDefault(); choose(el); }));
    }
    function move(dir){
      if(!items.length) return;
      if(focus>=0) items[focus].classList.remove('focused');
      focus=(focus+dir+items.length)%items.length;
      items[focus].classList.add('focused');
      items[focus].scrollIntoView({block:'nearest'});
    }

    input.addEventListener('input', function(){
      clearTimeout(timer);
      const v=this.value.trim();
      timer=setTimeout(()=>{ render(v); if(opts.onType) opts.onType(v); }, 120);
    });
    input.addEventListener('keydown', function(e){
      if(e.key==='ArrowDown'){ if(items.length){ e.preventDefault(); move(1); } }
      else if(e.key==='ArrowUp'){ if(items.length){ e.preventDefault(); move(-1); } }
      else if(e.key==='Enter'){
        if(focus>=0 && items[focus]){ e.preventDefault(); choose(items[focus]); }
        else { const v=this.value.trim(); if(v) commit(v); }
      }
      else if(e.key==='Escape'){ close(); this.blur(); }
    });
    input.addEventListener('focus', function(){ const v=this.value.trim(); if(v.length>=2) render(v); });
    input.addEventListener('blur', ()=>setTimeout(close,140));
    document.addEventListener('click', e=>{ if(!container.contains(e.target)) close(); });
  }

  Object.assign(USFX, { smartSearch, smartSearchMusic, isGoodTitle, searchSuggest, searchSuggestMusic, attachSearchSuggest, searchMeta:()=>_lastMeta });
})(window);
