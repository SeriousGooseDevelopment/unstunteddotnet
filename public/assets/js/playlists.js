(function(global){
  'use strict';

  const U = global.USFX;
  const esc = U.esc;
  const META_KEY = 'usfx_playlist_meta';
  const I_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5.5v13l11-6.5z"/></svg>';
  const I_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
  const I_STAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1L3.2 9.4l6.1-.9z"/></svg>';
  const I_DOTS = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>';
  const I_DL = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12h12M8 2v8m-3-3l3 3 3-3"/></svg>';
  const I_X = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M1 1l10 10M11 1L1 11"/></svg>';

  let activeFilter = 'all';
  let selectedId = null;

  const rowsEl = document.getElementById('playlistRows');
  const panelEl = document.getElementById('playlistPanel');
  const statsEl = document.getElementById('playlistStats');
  const searchEl = document.getElementById('playlistSearch');
  const sortEl = document.getElementById('sortSelect');
  const bannerEl = document.getElementById('playlistBanner');
  const browseBtn = document.getElementById('browseSoundsBtn');

  function readMeta(){
    try{ return JSON.parse(localStorage.getItem(META_KEY) || '{}') || {}; }
    catch(_){ return {}; }
  }
  function writeMeta(meta){
    try{ localStorage.setItem(META_KEY, JSON.stringify(meta)); }catch(_){}
  }
  function metaFor(id){
    const meta = readMeta();
    return meta[id] || { starred:false };
  }
  function setStar(id, on){
    const meta = readMeta();
    meta[id] = Object.assign({}, meta[id], { starred:on });
    writeMeta(meta);
  }

  function parseDuration(value){
    const str = String(value || '').trim();
    if(!str) return 0;
    const parts = str.split(':').map(Number);
    if(parts.some(Number.isNaN)) return 0;
    if(parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if(parts.length === 2) return parts[0] * 60 + parts[1];
    return Number(parts[0]) || 0;
  }
  function formatDuration(total){
    if(!total) return '-';
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = Math.floor(total % 60);
    if(hours) return String(hours).padStart(2,'0') + ':' + String(minutes).padStart(2,'0') + ':' + String(seconds).padStart(2,'0');
    return String(minutes).padStart(2,'0') + ':' + String(seconds).padStart(2,'0');
  }
  function typeFromTracks(tracks){
    let music = 0;
    let sfx = 0;
    (tracks || []).forEach(track=>{
      const cat = String((track && track.cat) || '').toLowerCase();
      if(cat.includes('music') || cat.includes('song') || cat.includes('score') || cat.includes('ambient') || cat.includes('lofi') || cat.includes('rock') || cat.includes('pop') || cat.includes('jazz') || cat.includes('cinematic')) music += 1;
      else sfx += 1;
    });
    if(music && sfx) return 'mixed';
    return music ? 'music' : 'sound-effects';
  }
  function subtitleFor(tracks){
    let music = 0;
    let sfx = 0;
    (tracks || []).forEach(track=>{
      if(typeFromTracks([track]) === 'music') music += 1;
      else sfx += 1;
    });
    const parts = [];
    if(sfx) parts.push(sfx + ' sound' + (sfx === 1 ? '' : 's'));
    if(music) parts.push(music + ' track' + (music === 1 ? '' : 's'));
    return parts.join(' · ') || 'Empty playlist';
  }
  function typeBadge(type){
    const map = {
      'mixed': ['Mixed', 'type-mixed'],
      'sound-effects': ['Sound Effects', 'type-sfx'],
      'music': ['Music', 'type-music']
    };
    const entry = map[type] || map.mixed;
    return '<span class="playlist-type '+entry[1]+'">'+entry[0]+'</span>';
  }
  function relativeOrDate(ts){
    if(!ts) return 'Just now';
    const diff = Date.now() - ts;
    const day = 86400000;
    if(diff < 3600000) return Math.max(1, Math.round(diff / 60000)) + 'm ago';
    if(diff < day) return Math.max(1, Math.round(diff / 3600000)) + 'h ago';
    if(diff < day * 2) return 'Yesterday';
    if(diff < day * 7) return Math.round(diff / day) + ' days ago';
    return new Date(ts).toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' });
  }
  function totalTrackTime(tracks){
    return (tracks || []).reduce((sum, track)=>sum + parseDuration(track.dur), 0);
  }
  function hydratePlaylist(p){
    const tracks = Array.isArray(p.tracks) ? p.tracks : [];
    const meta = metaFor(p.id);
    return {
      id: p.id,
      name: p.name || 'Untitled',
      coverImage: p.coverImage || null,
      tracks,
      items: tracks.length,
      type: typeFromTracks(tracks),
      subtitle: subtitleFor(tracks),
      duration: formatDuration(totalTrackTime(tracks)),
      updatedLabel: relativeOrDate(p.updatedAt),
      updatedMeta: 'You',
      updatedTs: p.updatedAt || p.createdAt || Date.now(),
      starred: !!meta.starred,
      source: 'personal'
    };
  }
  // Real team sound bins (functions/api/team/playlists.js) — populated by
  // loadTeamPlaylists() when the signed-in account has team access. Track
  // lists are fetched lazily (only when a bin is opened) via teamItemsCache.
  let teamPlaylists = [];
  const teamItemsCache = {};
  function isTeamId(id){ return typeof id === 'string' && id.indexOf('tpl_') === 0; }
  function hydrateTeamPlaylist(p){
    const meta = metaFor(p.id);
    const cached = teamItemsCache[p.id];
    const count = cached ? cached.length : (p.count || 0);
    return {
      id: p.id,
      name: p.name || 'Untitled',
      coverImage: null,
      tracks: cached || [],
      items: count,
      type: cached ? typeFromTracks(cached) : 'mixed',
      subtitle: count + ' sound' + (count === 1 ? '' : 's') + ' · Team',
      duration: formatDuration(totalTrackTime(cached || [])),
      updatedLabel: relativeOrDate(p.updatedAt),
      updatedMeta: 'Team',
      updatedTs: p.updatedAt || 0,
      starred: !!meta.starred,
      source: 'team'
    };
  }
  function loadTeamPlaylists(){
    if(!global.USFXTeam) return Promise.resolve();
    return global.USFXTeam.load().then(s=>{
      if(!s || !s.me || !s.me.hasTeamAccess) return;
      return global.USFXTeam.teamFetch('/api/team/playlists').then(r=>r.ok ? r.json() : null).then(j=>{
        teamPlaylists = ((j && j.playlists) || []).map(hydrateTeamPlaylist);
      }).catch(()=>{});
    }).catch(()=>{});
  }
  function allPlaylists(){
    return U.store.list().map(hydratePlaylist).concat(teamPlaylists);
  }
  function currentPlaylist(){
    if(!selectedId) return null;
    if(isTeamId(selectedId)){
      const raw = teamPlaylists.find(p=>p.id===selectedId);
      return raw || null;
    }
    const p = U.store.get(selectedId);
    return p ? hydratePlaylist(p) : null;
  }
  function memberStack(item){
    if(item.source === 'team'){
      return '<span class="team-tag"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M17 5.2a3.4 3.4 0 0 1 0 6.4M18.5 20a6.5 6.5 0 0 0-3-5.5"/></svg>Team</span>';
    }
    return '<span class="muted" style="font-size:12.5px">Just you</span>';
  }
  function coverMarkup(item, cls){
    return '<span class="'+cls+'">' + U.playlistArt(item, cls === 'panel-cover' ? 220 : 120) + '</span>';
  }
  function playlistMatches(item){
    if(activeFilter === 'starred' && !item.starred) return false;
    if(activeFilter !== 'all' && activeFilter !== 'starred' && item.type !== activeFilter) return false;
    const query = searchEl.value.trim().toLowerCase();
    if(!query) return true;
    return [item.name, item.subtitle, item.type].join(' ').toLowerCase().includes(query);
  }
  function sorted(items){
    const list = items.slice();
    if(sortEl.value === 'name') list.sort((a,b)=>a.name.localeCompare(b.name));
    else if(sortEl.value === 'items') list.sort((a,b)=>b.items - a.items);
    else list.sort((a,b)=>b.updatedTs - a.updatedTs);
    return list;
  }
  function visiblePlaylists(){
    return sorted(allPlaylists().filter(playlistMatches));
  }

  function statCard(icon, value, label){
    if(+value===0) return '';
    return '<div class="playlist-stat">'+icon+'<div><b>'+value+'</b><span>'+label+'</span></div></div>';
  }
  function renderStats(playlists){
    let totalSounds = 0;
    let totalMusic = 0;
    playlists.forEach(item=>{
      item.tracks.forEach(track=>{
        if(typeFromTracks([track]) === 'music') totalMusic += 1;
        else totalSounds += 1;
      });
    });
    statsEl.innerHTML =
      statCard('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M4 12h16M4 17h16"/><path d="M8 5v14"/></svg>', String(playlists.length), 'Playlists') +
      statCard('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h2l2-6 3.5 15 3-11 1.8 5H21"/></svg>', String(totalSounds), 'Saved sounds') +
      statCard('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l10-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/></svg>', String(totalMusic), 'Music tracks') +
      statCard('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M17 5.2a3.4 3.4 0 0 1 0 6.4M18.5 20a6.5 6.5 0 0 0-3-5.5"/></svg>', String(playlists.filter(p=>p.items > 0).length), 'Active collections');
  }
  function rowHTML(item){
    return '<tr data-id="'+item.id+'"'+(item.id === selectedId ? ' class="active"' : '')+'>' +
      '<td><div class="playlist-name">'+coverMarkup(item, 'playlist-cover')+'<div class="playlist-copy"><div class="playlist-title"><span>'+esc(item.name)+'</span>'+(item.source==='team'?'<span class="team-tag"><svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M17 5.2a3.4 3.4 0 0 1 0 6.4M18.5 20a6.5 6.5 0 0 0-3-5.5"/></svg>Team</span>':'')+'</div><div class="playlist-meta">'+esc(item.subtitle)+'</div></div></div></td>' +
      '<td>'+typeBadge(item.type)+'</td>' +
      '<td class="owner-cell">'+item.items+' items</td>' +
      '<td class="owner-cell">'+item.duration+'</td>' +
      '<td class="updated-cell">'+esc(item.updatedLabel)+'<span>'+esc(item.updatedMeta)+'</span></td>' +
      '<td>'+memberStack(item)+'</td>' +
      '<td><button class="icon-lite'+(item.starred ? ' on' : '')+'" data-star="'+item.id+'" type="button" aria-label="Toggle starred">'+I_STAR+'</button></td>' +
      '<td><button class="icon-lite" data-open="'+item.id+'" type="button" aria-label="Open playlist">'+I_DOTS+'</button></td>' +
    '</tr>';
  }
  function renderRows(){
    const items = visiblePlaylists();
    renderStats(items.length ? items : allPlaylists());
    if(!items.length){
      rowsEl.innerHTML = '<tr><td colspan="8"><div class="table-empty"><h3>No playlists yet</h3><p>Create a playlist, then add sounds from the library and they will show up here with full playback controls.</p><button class="btn btn-primary" id="emptyCreateBtn" type="button">Create playlist</button></div></td></tr>';
      panelEl.classList.add('hidden');
      panelEl.innerHTML = '';
      return;
    }
    if(selectedId && !items.some(item=>item.id === selectedId)) selectedId = items[0].id;
    rowsEl.innerHTML = items.map(rowHTML).join('');
    if(selectedId) renderPanel();
    else panelEl.classList.add('hidden');
  }

  function belongsToCurrentAudio(item){
    const audio = U.audio;
    return !!(audio && audio.src && item.tracks.some(track=>track.url === audio.src));
  }
  function playPlaylist(item){
    if(!item || !item.tracks.length) return;
    if(belongsToCurrentAudio(item) && U.audio.paused){ U.audio.play().catch(()=>{}); return; }
    if(belongsToCurrentAudio(item) && !U.audio.paused){ U.audio.pause(); return; }
    const firstRow = panelEl.querySelector('.track-row[data-url]');
    if(firstRow) playRow(firstRow);
    else{
      const first = item.tracks[0];
      U.playTrack({ url:first.url, name:first.name, cat:first.cat, row:null });
    }
  }
  function playRow(row){
    U.playTrack({
      url: row.dataset.url,
      name: row.dataset.name,
      cat: row.dataset.cat,
      row: row
    });
    syncPlayingRows();
  }
  function syncPlayingRows(){
    const audio = U.audio;
    panelEl.querySelectorAll('.track-row[data-url]').forEach(row=>{
      const on = !!(audio && !audio.paused && row.dataset.url === audio.src);
      row.classList.toggle('playing', on);
      const btn = row.querySelector('.track-play');
      if(btn) btn.innerHTML = on ? I_PAUSE : I_PLAY;
    });
  }
  function downloadTrack(url, name, cat){
    // Opens the shared Download MP3 / Trim & Download modal instead of downloading straight away.
    if(window.USFXDownloadModal){ window.USFXDownloadModal.open({url,name,cat}); return; }
    let tries=0;
    const iv=setInterval(()=>{
      tries++;
      if(window.USFXDownloadModal){ clearInterval(iv); window.USFXDownloadModal.open({url,name,cat}); }
      else if(tries>60){ clearInterval(iv);
        if(!U.requirePro('download', { allowFree:true, kind:'exports' })) return;
        fetch(url, { mode:'cors' })
          .then(r=>r.blob())
          .then(blob=>{
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = (name || 'sound').replace(/[<>:"/\\|?*]/g,'_') + '.mp3';
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(()=>URL.revokeObjectURL(a.href), 30000);
            U.toast('Downloaded!');
          })
          .catch(()=>U.toast('Download failed'));
      }
    },50);
  }
  async function downloadAll(item){
    if(!item || !item.tracks.length || !U.requirePro('playlist')) return;
    const { default: JSZip } = await import('https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm');
    const zip = new JSZip();
    const folder = zip.folder(String(item.name).replace(/[<>:"/\\|?*]/g, '_'));
    await Promise.allSettled(item.tracks.map(async(track, index)=>{
      const res = await fetch(track.url, { mode:'cors' });
      if(!res.ok) throw new Error('download');
      folder.file(String(index + 1).padStart(2, '0') + ' - ' + String(track.name || 'sound').replace(/[<>:"/\\|?*]/g, '_') + '.mp3', await res.blob());
    }));
    const blob = await zip.generateAsync({ type:'blob' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = String(item.name).replace(/[<>:"/\\|?*]/g, '_') + '.zip';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href), 30000);
    U.toast('Downloaded "' + item.name + '"');
  }
  function trackRowHTML(track, index, isTeam){
    return '<div class="track-row tr-row" data-url="'+esc(track.url)+'" data-name="'+esc(track.name || 'Untitled')+'" data-cat="'+esc(track.cat || '')+'">' +
      '<span class="track-num">'+String(index + 1).padStart(2, '0')+'</span>' +
      '<div class="track-main"><button class="track-play" data-act="play" type="button" aria-label="Play">'+I_PLAY+'</button><span class="track-art"><img src="'+U.coverFor(track.cat, 96)+'" alt="" loading="lazy"></span><div class="track-copy"><b>'+esc(track.name || 'Untitled')+'</b><small>'+esc(track.cat || 'Sound effect')+'</small></div></div>' +
      '<span class="track-dur">'+esc(track.dur || '—')+'</span>' +
      '<button class="icon-lite" data-act="download" type="button" aria-label="Download">'+I_DL+'</button>' +
      (isTeam ? '<span></span>' : '<button class="icon-lite" data-act="remove" type="button" aria-label="Remove from playlist">'+I_X+'</button>') +
    '</div>';
  }
  function renderPanel(){
    const item = currentPlaylist();
    if(!item){ panelEl.classList.add('hidden'); panelEl.innerHTML = ''; return; }
    const isTeam = item.source === 'team';
    panelEl.classList.remove('hidden');
    browseBtn.href = 'sounds.html?playlist=' + encodeURIComponent(item.id);
    const loading = isTeam && !teamItemsCache[item.id];
    panelEl.innerHTML =
      '<div class="panel-head">' +
        '<div class="panel-summary">' +
          coverMarkup(item, 'panel-cover') +
          '<div class="panel-copy">' +
            '<h2>'+esc(item.name)+(isTeam?' <span class="team-tag">Team</span>':'')+'</h2>' +
            '<p>'+esc(item.subtitle)+'</p>' +
            '<div class="panel-kpis"><span>'+item.items+' items</span><span>'+item.duration+'</span><span>Updated '+esc(item.updatedLabel)+'</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="panel-actions">' +
          '<button class="btn btn-primary" id="playAllBtn" type="button">'+I_PLAY+'Play all</button>' +
          (isTeam ? '' : '<a class="btn btn-outline" href="sounds.html?playlist='+encodeURIComponent(item.id)+'">Add sounds</a><button class="btn btn-outline" id="renameBtn" type="button">Rename</button>') +
          '<button class="btn btn-outline" id="downloadAllBtn" type="button">Download all</button>' +
          (isTeam ? '' : '<button class="btn btn-ghost" id="deleteBtn" type="button">Delete</button>') +
        '</div>' +
      '</div>' +
      (loading
        ? '<div class="track-empty"><h3>Loading…</h3><p>Fetching this team playlist’s sounds.</p></div>'
        : item.tracks.length
          ? '<div class="tracks-head"><span>#</span><span>Track</span><span>Duration</span><span></span><span></span></div><div class="tracks">'+item.tracks.map((t,i)=>trackRowHTML(t,i,isTeam)).join('')+'</div>'
          : '<div class="track-empty"><h3>No sounds yet</h3><p>'+(isTeam?'This team bin is ready. Save sounds to it from Create or the library.':'This playlist is ready. Add sounds from the library and they will appear here with playback and download controls.')+'</p>'+(isTeam?'':'<a class="btn btn-primary" href="sounds.html?playlist='+encodeURIComponent(item.id)+'">Browse sounds</a>')+'</div>');
    syncPlayingRows();
  }

  function openSelected(id){
    selectedId = id;
    renderRows();
    if(isTeamId(id) && !teamItemsCache[id]){
      renderPanel();
      global.USFXTeam.teamFetch('/api/team/playlists?id='+encodeURIComponent(id)).then(r=>r.ok?r.json():null).then(j=>{
        teamItemsCache[id] = ((j && j.items) || []).map(it=>({ url: it.url, name: it.name, cat: it.category || '', dur: '' }));
        const raw = teamPlaylists.find(p=>p.id===id);
        if(raw) teamPlaylists[teamPlaylists.indexOf(raw)] = hydrateTeamPlaylist({ id, name: raw.name, updatedAt: raw.updatedTs, count: teamItemsCache[id].length });
        if(selectedId===id){ renderRows(); renderPanel(); }
      }).catch(()=>{});
    } else {
      renderPanel();
    }
    const item = currentPlaylist();
    if(!item) return;
    bannerEl.hidden = false;
    bannerEl.textContent = item.source === 'team'
      ? 'This is a shared team playlist — everyone on your team can see it.'
      : 'Adding from the library will target "' + item.name + '" when you open sounds from this page.';
  }
  function renameSelected(){
    const item = currentPlaylist();
    if(!item || item.source === 'team') return;
    const name = prompt('Rename playlist', item.name);
    if(!name) return;
    U.store.rename(item.id, name);
    renderRows();
  }
  function deleteSelected(){
    const item = currentPlaylist();
    if(!item || item.source === 'team') return;
    if(!confirm('Delete "' + item.name + '"? This cannot be undone.')) return;
    U.store.remove(item.id);
    selectedId = null;
    renderRows();
    U.toast('Playlist deleted');
  }
  function removeTrack(url){
    const item = currentPlaylist();
    if(!item || item.source === 'team') return;
    U.store.removeTrack(item.id, url);
    renderRows();
  }
  function createPlaylist(){
    U.openPlaylistModal({
      onSubmit(data){
        const p = U.store.create(data);
        selectedId = p.id;
        renderRows();
        U.toast('Created "' + p.name + '"');
      }
    });
  }

  function wire(){
    document.getElementById('newPlaylistBtn').addEventListener('click', createPlaylist);
    document.getElementById('filterChips').addEventListener('click', e=>{
      const btn = e.target.closest('[data-filter]');
      if(!btn) return;
      activeFilter = btn.dataset.filter;
      document.querySelectorAll('.playlist-chip').forEach(chip=>chip.classList.toggle('active', chip === btn));
      renderRows();
    });
    searchEl.addEventListener('input', renderRows);
    sortEl.addEventListener('change', renderRows);
    rowsEl.addEventListener('click', e=>{
      const star = e.target.closest('[data-star]');
      if(star){
        e.stopPropagation();
        const id = star.dataset.star;
        setStar(id, !metaFor(id).starred);
        renderRows();
        return;
      }
      const openBtn = e.target.closest('[data-open]');
      if(openBtn){
        e.stopPropagation();
        openSelected(openBtn.dataset.open);
        return;
      }
      const row = e.target.closest('tr[data-id]');
      if(row) openSelected(row.dataset.id);
    });
    rowsEl.addEventListener('click', e=>{
      if(e.target.id === 'emptyCreateBtn') createPlaylist();
    });
    panelEl.addEventListener('click', e=>{
      const row = e.target.closest('.track-row');
      const act = e.target.closest('[data-act]');
      if(e.target.id === 'playAllBtn'){ playPlaylist(currentPlaylist()); return; }
      if(e.target.id === 'renameBtn'){ renameSelected(); return; }
      if(e.target.id === 'deleteBtn'){ deleteSelected(); return; }
      if(e.target.id === 'downloadAllBtn'){ downloadAll(currentPlaylist()).catch(()=>U.toast('Download failed')); return; }
      if(act && row){
        if(act.dataset.act === 'play') return playRow(row);
        if(act.dataset.act === 'download') return downloadTrack(row.dataset.url, row.dataset.name, row.dataset.cat);
        if(act.dataset.act === 'remove') return removeTrack(row.dataset.url);
      }
      if(row) playRow(row);
    });
    if(U.audio && !U.audio._playlistPageBound){
      U.audio._playlistPageBound = true;
      ['play','pause','ended','loadeddata'].forEach(ev=>U.audio.addEventListener(ev, syncPlayingRows));
    }
    global.addEventListener('storage', e=>{
      if(e.key === 'usfx_playlists' || e.key === META_KEY) renderRows();
    });
  }

  function applyDeepLink(){
    const params = new URLSearchParams(location.search);
    const open = params.get('open') || params.get('playlist');
    if(open && U.store.get(open)) selectedId = open;
    else{
      const first = allPlaylists()[0];
      if(first) selectedId = first.id;
    }
    if(open && params.get('added') === '1'){
      const item = U.store.get(open);
      if(item){
        bannerEl.hidden = false;
        bannerEl.textContent = 'Added sounds can be reviewed and played right here in "' + item.name + '".';
      }
    }
    renderRows();
    if(params.get('play') === '1' && selectedId){
      setTimeout(()=>{
        const item = currentPlaylist();
        if(item && item.tracks.length) playPlaylist(item);
      }, 120);
    }
  }

  document.addEventListener('DOMContentLoaded', ()=>{
    wire();
    applyDeepLink();
    loadTeamPlaylists().then(()=>{ if(teamPlaylists.length) renderRows(); });
  });
})(window);
