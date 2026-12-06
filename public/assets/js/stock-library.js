(function(){
  'use strict';
  var D=document;
  var state={type:'photos',q:'',page:1,order:'popular',orientation:'all',loading:false,total:0};
  var els={};
  var fallback={photos:'editorial workspace',videos:'cinematic b roll'};

  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function fmt(n){n=+n||0; if(n>=1000000)return (n/1000000).toFixed(1).replace('.0','')+'M'; if(n>=1000)return (n/1000).toFixed(1).replace('.0','')+'K'; return String(n);}
  function dur(s){s=+s||0; var m=Math.floor(s/60), r=Math.floor(s%60); return m+':'+(r<10?'0':'')+r;}
  function toast(msg){ if(window.USFX&&window.USFX.toast) window.USFX.toast(msg); }
  function setType(type){
    state.type=type==='videos'?'videos':'photos'; state.page=1;
    D.body.dataset.stockType=state.type;
    els.tabs.forEach(function(b){b.classList.toggle('active',b.dataset.type===state.type);});
    els.search.placeholder=state.type==='videos'?'Search stock video: drone city, product b-roll, ocean...':'Search photos: workspace, mountains, creator desk...';
    search();
  }
  function currentQ(){ return (els.search.value||'').trim() || fallback[state.type]; }
  function params(){
    var p=new URLSearchParams();
    p.set('type',state.type); p.set('q',currentQ()); p.set('page',state.page); p.set('per_page','24');
    p.set('order',state.order); p.set('orientation',state.orientation);
    return p;
  }
  function skeleton(){
    els.grid.innerHTML=Array.from({length:12}).map(function(_,i){return '<div class="stock-skel" style="--d:'+(i%6*.03)+'s"></div>';}).join('');
  }
  function empty(msg){
    els.grid.innerHTML='<div class="stock-empty"><span class="stock-empty-ic" aria-hidden="true">⌕</span><b>No matching results</b><p>'+esc(msg||'Try a broader search like “office”, “city”, “nature”, or “product”.')+'</p></div>';
  }
  function searchError(err){
    var detail=(err&&err.message)||'';
    var limited=/rate.?limit/i.test(detail);
    els.count.textContent=limited?'Pixabay rate limit reached':'Search temporarily unavailable';
    var message=limited
      ? 'Pixabay has temporarily limited requests for this API key. Your search is saved; wait a little before trying again.'
      : 'Stock search is temporarily unavailable. Your search is still here; try again in a moment.';
    els.grid.innerHTML='<div class="stock-empty stock-error" role="alert"><span class="stock-empty-ic" aria-hidden="true">!</span><b>'+(limited?'Pixabay is rate limiting searches':'We couldn’t load results')+'</b><p>'+esc(message)+'</p><button type="button" class="stock-retry" data-stock-retry>Try again</button></div>';
    els.prev.disabled=true; els.next.disabled=true;
  }
  function card(item){
    var tags=(item.tags||[]).slice(0,3).map(function(t){return '<span>'+esc(t)+'</span>';}).join('');
    var meta=item.type==='video'
      ? '<span>'+dur(item.duration)+'</span><span>'+fmt(item.views)+' views</span>'
      : '<span>'+fmt(item.downloads)+' downloads</span><span>'+fmt(item.likes)+' likes</span>';
    var media=item.type==='video'
      ? '<video muted loop playsinline preload="none" poster="'+esc(item.thumb)+'" data-src="'+esc(item.preview)+'"></video><span class="stock-play">Preview</span>'
      : '<img src="'+esc(item.thumb||item.preview)+'" alt="'+esc(item.title)+'" loading="lazy">';
    return '<article class="stock-card" data-id="'+esc(item.id)+'" data-download="'+esc(item.download||item.preview)+'" data-page="'+esc(item.pageUrl||'')+'">'+
      '<div class="stock-media">'+media+'</div>'+
      '<div class="stock-card-body">'+
        '<div class="stock-card-top"><b>'+esc((item.title||'').split(',').slice(0,3).join(', ')||'Pixabay asset')+'</b><span>'+esc(item.width||0)+'×'+esc(item.height||0)+'</span></div>'+
        '<div class="stock-tags">'+tags+'</div>'+
        '<div class="stock-meta">'+meta+'</div>'+
        '<div class="stock-credit">by <a href="'+esc(item.userUrl||'https://pixabay.com/')+'" target="_blank" rel="noopener">'+esc(item.user||'Pixabay creator')+'</a></div>'+
        '<div class="stock-actions"><a class="stock-btn primary" href="'+esc(item.download||item.preview)+'" target="_blank" rel="noopener">Download</a><a class="stock-btn" href="'+esc(item.pageUrl||'https://pixabay.com/')+'" target="_blank" rel="noopener">View source</a></div>'+
      '</div>'+
    '</article>';
  }
  function render(data){
    state.total=data.total||0;
    els.count.textContent=fmt(state.total)+' '+(state.type==='videos'?'videos':'photos');
    els.license.textContent=data.license||'Pixabay Content License';
    els.prev.disabled=state.page<=1;
    els.next.disabled=state.page*24>=state.total;
    els.page.textContent='Page '+state.page;
    if(!data.items||!data.items.length){ empty(); return; }
    els.grid.innerHTML=data.items.map(card).join('');
    wireVideos();
  }
  function wireVideos(){
    els.grid.querySelectorAll('video[data-src]').forEach(function(v){
      var card=v.closest('.stock-card');
      card.addEventListener('mouseenter',function(){ if(!v.src) v.src=v.dataset.src; v.play().catch(function(){}); });
      card.addEventListener('mouseleave',function(){ v.pause(); try{v.currentTime=0;}catch(_){} });
    });
  }
  function search(){
    if(state.loading) return;
    var cacheKey='unstunted:pixabay:'+params().toString();
    try {
      var cached=JSON.parse(sessionStorage.getItem(cacheKey)||'null');
      if(cached&&Date.now()-cached.savedAt<180000){ render(cached.data); return; }
    } catch(_) {}
    state.loading=true; els.count.textContent='Searching Pixabay…'; skeleton();
    fetch('/api/pixabay/search?'+params().toString())
      .then(function(r){
        return r.json().then(function(j){ if(!r.ok) throw new Error(j.error||'Search failed'); return j; });
      })
      .then(function(data){
        try { sessionStorage.setItem(cacheKey,JSON.stringify({savedAt:Date.now(),data:data})); } catch(_) {}
        render(data);
      })
      .catch(searchError)
      .finally(function(){ state.loading=false; });
  }
  function boot(){
    els.grid=D.getElementById('stockGrid');
    els.search=D.getElementById('stockSearch');
    els.form=D.getElementById('stockForm');
    els.tabs=Array.prototype.slice.call(D.querySelectorAll('[data-type]'));
    els.order=D.getElementById('stockOrder');
    els.orientation=D.getElementById('stockOrientation');
    els.count=D.getElementById('stockCount');
    els.license=D.getElementById('stockLicense');
    els.prev=D.getElementById('stockPrev');
    els.next=D.getElementById('stockNext');
    els.page=D.getElementById('stockPage');
    els.tabs.forEach(function(b){b.addEventListener('click',function(){setType(b.dataset.type);});});
    els.form.addEventListener('submit',function(e){e.preventDefault(); state.page=1; search();});
    els.order.addEventListener('change',function(){state.order=els.order.value; state.page=1; search();});
    els.orientation.addEventListener('change',function(){state.orientation=els.orientation.value; state.page=1; search();});
    els.prev.addEventListener('click',function(){ if(state.page>1){state.page--; search();} });
    els.next.addEventListener('click',function(){ state.page++; search(); });
    D.querySelectorAll('[data-stock-suggest]').forEach(function(b){ b.addEventListener('click',function(){ els.search.value=b.dataset.stockSuggest; state.page=1; search(); }); });
    els.grid.addEventListener('click',function(e){
      if(e.target.closest('[data-stock-retry]')){ search(); return; }
      var copy=e.target.closest('[data-copy]');
      if(copy){ navigator.clipboard&&navigator.clipboard.writeText(copy.dataset.copy).then(function(){toast('Copied link');}); }
    });
    setType(new URLSearchParams(location.search).get('type')==='videos'?'videos':'photos');
  }
  D.addEventListener('DOMContentLoaded',boot);
})();
