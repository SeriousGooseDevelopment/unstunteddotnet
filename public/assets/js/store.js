/* =====================================================================
   Playlist store — real, localStorage-backed collections of saved sounds,
   mirroring unstuntedsfx.net. A playlist is { id, name, coverImage?, tracks[],
   createdAt, updatedAt }; a track is { url, name, cat, dur }. Shared by the
   Dashboard, the Playlists page and the Add-to-playlist modal.
   ===================================================================== */
(function (global) {
  'use strict';
  const KEY = 'usfx_playlists';

  // verified stable cover photos (Unsplash CDN) for mosaic fallbacks
  const IMG = ['1501139083538-0139583c060f','1486915309851-b0cc1f8a0084','1564982752979-3f7bc974d29a','1504674900247-0877df9cc836','1428592953211-077101b2021b','1519681393784-d120267933ba','1492321936769-b49830bc1d1e','1502920917128-1aa500764cbd'];
  const plImg = i => `https://images.unsplash.com/photo-${IMG[((i%IMG.length)+IMG.length)%IMG.length]}?w=200&h=200&fit=crop&q=60`;

  function _read(){ try{ return JSON.parse(localStorage.getItem(KEY)) || []; }catch(_){ return []; } }
  function _write(a){ try{ localStorage.setItem(KEY, JSON.stringify(a)); }catch(_){} }
  function _decorate(p){ p.count = (p.tracks && p.tracks.length) || 0; return p; }
  function genId(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,6); }

  /* ---- queries (newest-updated first) ---- */
  function list(){ return _read().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).map(_decorate); }
  function recent(n){ return list().slice(0, n || 4); }
  function get(id){ const p = _read().find(x=>x.id===id); return p ? _decorate(p) : null; }
  function has(id, url){ const p = get(id); return !!(p && p.tracks.some(t=>t.url===url)); }

  /* ---- mutations ---- */
  function create(data){
    data = data || {};
    const all = _read();
    const p = { id: genId(), name: (data.name||'Untitled').trim() || 'Untitled',
                coverImage: data.coverImage || null, tracks: [],
                createdAt: Date.now(), updatedAt: Date.now() };
    all.unshift(p); _write(all);
    return _decorate(p);
  }
  function remove(id){ _write(_read().filter(p=>p.id!==id)); return true; }
  function rename(id, name){
    const all = _read(), p = all.find(x=>x.id===id);
    if(p){ p.name = (name||'').trim() || p.name; p.updatedAt = Date.now(); _write(all); }
    return p ? _decorate(p) : null;
  }
  function touch(id){
    const all = _read(), p = all.find(x=>x.id===id);
    if(p){ p.updatedAt = Date.now(); _write(all); }
  }
  // returns true (added) | 'dup' (already there) | false (no such playlist)
  function addTrack(id, track){
    const all = _read(), p = all.find(x=>x.id===id);
    if(!p) return false;
    if(p.tracks.some(t=>t.url===track.url)) return 'dup';
    p.tracks.push({ url: track.url, name: track.name||'Untitled', cat: track.cat||'', dur: track.dur||'' });
    p.updatedAt = Date.now(); _write(all);
    return true;
  }
  function removeTrack(id, url){
    const all = _read(), p = all.find(x=>x.id===id);
    if(!p) return;
    p.tracks = p.tracks.filter(t=>t.url!==url);
    p.updatedAt = Date.now(); _write(all);
  }

  function timeAgo(ts){
    if(!ts) return 'just now';
    const s=(Date.now()-ts)/1000;
    if(s<60) return 'just now';
    const m=s/60; if(m<60) return Math.floor(m)+'m ago';
    const h=m/60; if(h<24) return Math.floor(h)+'h ago';
    const d=h/24; if(d<7)  return Math.floor(d)+'d ago';
    const w=d/7;  if(w<5)  return Math.floor(w)+'w ago';
    return Math.floor(d/30)+'mo ago';
  }

  global.USFX = global.USFX || {};
  global.USFX.store = { list, recent, get, has, create, remove, rename, touch, addTrack, removeTrack };
  global.USFX.plImg = plImg;
  global.USFX.timeAgo = timeAgo;
})(window);
