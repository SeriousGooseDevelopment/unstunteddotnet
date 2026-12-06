/* =====================================================================
   Create-playlist modal — cover image (drag/drop + preview, center-cropped
   & downscaled) and a name. Resolves via opts.onSubmit({name, coverImage}).
   ===================================================================== */
(function (global) {
  'use strict';
  const U = global.USFX;

  // center-crop to a 400x400 square JPEG data URL (keeps payload small for D1)
  function squareDataURL(file){
    return new Promise((resolve, reject)=>{
      if(!file || !file.type.startsWith('image/')) return reject(new Error('not an image'));
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = ()=>{
        const size = Math.min(img.width, img.height);
        const c = document.createElement('canvas'); c.width = 400; c.height = 400;
        const sx = (img.width - size)/2, sy = (img.height - size)/2;
        c.getContext('2d').drawImage(img, sx, sy, size, size, 0, 0, 400, 400);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = ()=>{ URL.revokeObjectURL(url); reject(new Error('decode failed')); };
      img.src = url;
    });
  }

  function openPlaylistModal(opts){
    opts = opts || {};
    const prev = document.activeElement;
    let coverData = null;

    const ov = document.createElement('div');
    ov.className = 'modal-overlay';
    ov.setAttribute('role','dialog'); ov.setAttribute('aria-modal','true'); ov.setAttribute('aria-labelledby','plmTitle');
    ov.innerHTML =
      `<div class="modal">
        <div class="modal-head"><h2 id="plmTitle">New playlist</h2>
          <button class="modal-x" type="button" aria-label="Close">${U.svg('close')}</button></div>
        <div class="modal-body">
          <button class="cover-drop" id="plmDrop" type="button" aria-label="Add cover image">
            <span class="hint">${U.svg('upload')}<span>Add cover</span></span>
            <span class="recover">Change cover</span>
          </button>
          <div class="fields">
            <label for="plmName">Playlist name</label>
            <input id="plmName" type="text" maxlength="60" placeholder="e.g. Epic Trailer Hits" autocomplete="off" spellcheck="false">
            <div class="help">Square image looks best · JPG or PNG (optional)</div>
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-ghost" id="plmCancel" type="button">Cancel</button>
          <button class="btn btn-primary" id="plmCreate" type="button" disabled>Create playlist</button>
        </div>
        <input type="file" id="plmFile" accept="image/*" hidden>
      </div>`;
    document.body.appendChild(ov);
    requestAnimationFrame(()=>ov.classList.add('open'));

    const $ = s => ov.querySelector(s);
    const name = $('#plmName'), createB = $('#plmCreate'), drop = $('#plmDrop'), file = $('#plmFile');
    setTimeout(()=>name.focus(), 70);

    const validate = ()=>{ createB.disabled = !name.value.trim(); };
    name.addEventListener('input', validate);
    name.addEventListener('keydown', e=>{ if(e.key==='Enter' && name.value.trim()) submit(); });

    async function setCover(f){
      drop.classList.add('drag');
      try{
        coverData = await squareDataURL(f);
        const hint = drop.querySelector('.hint'); if(hint) hint.remove();
        let img = drop.querySelector('img');
        if(!img){ img = document.createElement('img'); drop.insertBefore(img, drop.firstChild); }
        img.src = coverData;
      }catch(_){ U.toast('Could not read that image'); }
      drop.classList.remove('drag');
    }
    drop.addEventListener('click', ()=>file.click());
    file.addEventListener('change', ()=>{ if(file.files[0]) setCover(file.files[0]); file.value=''; });
    ['dragover','dragenter'].forEach(ev=>drop.addEventListener(ev, e=>{ e.preventDefault(); drop.classList.add('drag'); }));
    ['dragleave'].forEach(ev=>drop.addEventListener(ev, e=>{ e.preventDefault(); drop.classList.remove('drag'); }));
    drop.addEventListener('drop', e=>{ e.preventDefault(); const f = e.dataTransfer && e.dataTransfer.files[0]; if(f) setCover(f); });

    function close(){
      ov.classList.remove('open');
      setTimeout(()=>ov.remove(), 240);
      document.removeEventListener('keydown', onKey);
      if(prev && prev.focus) try{ prev.focus(); }catch(_){}
    }
    function submit(){
      const nm = name.value.trim(); if(!nm) return;
      createB.disabled = true; createB.innerHTML = '<span class="spinner"></span>';
      Promise.resolve(opts.onSubmit && opts.onSubmit({ name: nm, coverImage: coverData }))
        .finally(()=>close());
    }
    function onKey(e){ if(e.key==='Escape') close(); }

    document.addEventListener('keydown', onKey);
    ov.addEventListener('mousedown', e=>{ if(e.target===ov) close(); });
    $('.modal-x').onclick = close;
    $('#plmCancel').onclick = close;
    createB.onclick = submit;
  }

  global.USFX = global.USFX || {};
  global.USFX.openPlaylistModal = openPlaylistModal;
})(window);
