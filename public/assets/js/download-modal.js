/* =====================================================================
   USFXDownloadModal — shared "Download MP3 / Trim & Download" modal.
   Used by every page that isn't sounds.html (which already has its own
   equivalent, purpose-built modal). Ports the same real Web-Audio trim +
   lamejs MP3 export sounds.js uses, so trimming behaves identically
   everywhere — no fake/placeholder export.

   Usage:  window.USFXDownloadModal.open({ url, name, cat })
   Every page loads shell.js, which already normalizes row downloads
   (data-act="dl"/"download", .dl/.ta-dl, aria-label="Download") to call
   this instead of downloading straight away.
   ===================================================================== */
(function (global) {
  'use strict';
  var D = document;

  /* ---------------------------------------------------------- styles --- */
  function ensureStyles() {
    if (D.getElementById('usfxDlStyle')) return;
    var css =
      '.usfx-dl-ov{position:fixed;inset:0;z-index:600;background:rgba(15,23,42,.55);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:20px;opacity:0;pointer-events:none;transition:opacity .18s ease}' +
      '.usfx-dl-ov.open{opacity:1;pointer-events:auto}' +
      '.usfx-dl-box{background:#fff;border:1px solid #ecedf1;border-radius:18px;padding:26px;width:100%;max-width:400px;position:relative;transform:scale(.96) translateY(6px);transition:transform .18s ease;max-height:88vh;overflow-y:auto;box-shadow:0 30px 80px -20px rgba(15,23,42,.4);box-sizing:border-box}' +
      '.usfx-dl-ov.open .usfx-dl-box{transform:none}' +
      '.usfx-dl-box.wide{max-width:520px}' +
      'html[data-theme="dark"] .usfx-dl-box{background:#181c22;border-color:rgba(235,245,240,.09);box-shadow:0 30px 80px -20px rgba(0,0,0,.8)}' +
      '.usfx-dl-box h3{font-size:16px;font-weight:700;letter-spacing:-.2px;margin:0 0 5px;color:#0f172a}' +
      'html[data-theme="dark"] .usfx-dl-box h3{color:#f1f3f7}' +
      '.usfx-dl-tname{font-size:13px;color:#667085;margin-bottom:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.usfx-dl-x{position:absolute;top:14px;right:14px;width:34px;height:34px;border-radius:50%;border:0;background:#f3f5f9;display:flex;align-items:center;justify-content:center;color:#667085;cursor:pointer;transition:background .12s}' +
      '.usfx-dl-x:hover{background:#e9ecf2;color:#0f172a}' +
      '.usfx-dl-x svg{width:12px;height:12px}' +
      'html[data-theme="dark"] .usfx-dl-x{background:rgba(255,255,255,.08);color:#c3c9d4}' +
      'html[data-theme="dark"] .usfx-dl-x:hover{background:rgba(255,255,255,.16);color:#fff}' +
      '.usfx-dl-btn{width:100%;min-height:44px;padding:12px 14px;border-radius:11px;font-size:13.5px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;font-family:inherit;transition:opacity .12s,background .12s,border-color .12s;margin-bottom:8px;box-sizing:border-box;border:1px solid transparent}' +
      '.usfx-dl-btn:last-child{margin-bottom:0}' +
      '.usfx-dl-btn svg{width:15px;height:15px;flex:none}' +
      '.usfx-dl-btn:disabled{opacity:.5;cursor:not-allowed}' +
      '.usfx-dl-btn-primary{background:#2f6bff;color:#fff}' +
      '.usfx-dl-btn-primary:hover{background:#2159e0}' +
      '.usfx-dl-btn-outline{background:transparent;border-color:#e4e7ec;color:#344054}' +
      '.usfx-dl-btn-outline:hover{border-color:#c7ccd6;background:#f8f9fb}' +
      'html[data-theme="dark"] .usfx-dl-btn-outline{border-color:rgba(235,245,240,.14);color:#e7e9ee}' +
      'html[data-theme="dark"] .usfx-dl-btn-outline:hover{background:rgba(255,255,255,.06)}' +
      '.usfx-dl-foot{text-align:center;font-size:11px;color:#98a2b3;margin-top:12px;letter-spacing:.01em}' +
      '.usfx-dl-upsell{background:rgba(47,107,255,.08);border:1px solid rgba(47,107,255,.18);border-radius:11px;padding:10px 13px;font-size:12px;color:#475467;margin-bottom:14px;display:flex;align-items:flex-start;gap:8px;line-height:1.45}' +
      '.usfx-dl-upsell svg{width:14px;height:14px;color:#2f6bff;flex:none;margin-top:1px}' +
      '.usfx-dl-upsell a{color:#2f6bff;font-weight:600;text-decoration:none;white-space:nowrap}' +
      'html[data-theme="dark"] .usfx-dl-upsell{background:rgba(47,107,255,.12);border-color:rgba(47,107,255,.24);color:#c3c9d4}' +
      /* trim tool */
      '.usfx-trim-wave{position:relative;width:100%;height:96px;background:#f6f7f9;border:1px solid #ecedf1;border-radius:11px;overflow:hidden;margin:14px 0 8px;user-select:none;touch-action:none}' +
      'html[data-theme="dark"] .usfx-trim-wave{background:#11151b;border-color:rgba(235,245,240,.1)}' +
      '.usfx-trim-wave canvas{width:100%;height:100%;display:block}' +
      '.usfx-trim-dim{position:absolute;top:0;bottom:0;background:rgba(15,23,42,.42);pointer-events:none}' +
      'html[data-theme="dark"] .usfx-trim-dim{background:rgba(0,0,0,.5)}' +
      '.usfx-trim-dim-l{left:0}.usfx-trim-dim-r{right:0}' +
      '.usfx-trim-hl{position:absolute;top:0;bottom:0;width:3px;background:#2f6bff;transform:translateX(-50%);cursor:ew-resize;z-index:2}' +
      '.usfx-trim-hl::before,.usfx-trim-hl::after{content:"";position:absolute;left:50%;transform:translateX(-50%);width:12px;height:14px;background:#2f6bff;border-radius:3px}' +
      '.usfx-trim-hl::before{top:-1px}.usfx-trim-hl::after{bottom:-1px}' +
      '.usfx-trim-times{display:flex;justify-content:space-between;font-variant-numeric:tabular-nums;font-size:11px;color:#667085;margin-bottom:14px;padding:0 2px}' +
      '.usfx-trim-times b{color:#0f172a;font-weight:600;font-size:12px;display:inline-block;margin-right:2px}' +
      'html[data-theme="dark"] .usfx-trim-times b{color:#f1f3f7}' +
      '.usfx-trim-row{display:flex;gap:8px;margin-top:2px}' +
      '.usfx-trim-row .usfx-dl-btn{margin-bottom:0;flex:1}' +
      '.usfx-trim-load{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:12px;color:#667085;background:#f6f7f9}' +
      'html[data-theme="dark"] .usfx-trim-load{background:#11151b;color:#9aa4b2}' +
      '.usfx-trim-hint{font-size:11px;color:#98a2b3;text-align:center;margin-top:10px}';
    var style = D.createElement('style'); style.id = 'usfxDlStyle'; style.textContent = css; D.head.appendChild(style);
  }

  /* ------------------------------------------------------------- icons --- */
  var X_ICON = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M1 1l10 10M11 1L1 11"/></svg>';
  var DL_ICON = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3v10m0 0-4-4m4 4 4-4"/><path d="M3 16h14"/></svg>';
  var TRIM_ICON = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="16" x2="16" y2="4"/><polyline points="12 4 16 4 16 8"/><line x1="4" y1="10" x2="10" y2="10"/><line x1="4" y1="13" x2="7" y2="13"/></svg>';
  var PLAY_ICON = '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M6.3 2.841A1.5 1.5 0 004 4.11V15.89a1.5 1.5 0 002.3 1.269l9.344-5.89a1.5 1.5 0 000-2.538L6.3 2.84z"/></svg>';

  /* --------------------------------------------------------------- DOM --- */
  var choiceEl = null, trimEl = null;
  function ensureDom() {
    ensureStyles();
    if (!choiceEl) {
      choiceEl = D.createElement('div');
      choiceEl.className = 'usfx-dl-ov'; choiceEl.id = 'usfxDlChoice';
      choiceEl.innerHTML =
        '<div class="usfx-dl-box">' +
          '<button class="usfx-dl-x" type="button" id="usfxDlClose" aria-label="Close">' + X_ICON + '</button>' +
          '<h3>Download</h3>' +
          '<div class="usfx-dl-tname" id="usfxDlName">—</div>' +
          '<div class="usfx-dl-upsell" id="usfxDlUpsell" style="display:none"></div>' +
          '<button class="usfx-dl-btn usfx-dl-btn-primary" type="button" id="usfxDlGo">' + DL_ICON + '<span id="usfxDlGoLbl">Download MP3</span></button>' +
          '<button class="usfx-dl-btn usfx-dl-btn-outline" type="button" id="usfxDlTrimBtn">' + TRIM_ICON + 'Trim &amp; Download</button>' +
          '<p class="usfx-dl-foot">Royalty-free · Free for commercial use</p>' +
        '</div>';
      D.body.appendChild(choiceEl);
      choiceEl.addEventListener('click', function (e) { if (e.target === choiceEl) closeChoice(); });
      choiceEl.querySelector('#usfxDlClose').addEventListener('click', closeChoice);
      choiceEl.querySelector('#usfxDlGo').addEventListener('click', execDirectDownload);
      choiceEl.querySelector('#usfxDlTrimBtn').addEventListener('click', function () { closeChoice(); openTrim(); });
    }
    if (!trimEl) {
      trimEl = D.createElement('div');
      trimEl.className = 'usfx-dl-ov'; trimEl.id = 'usfxDlTrim';
      trimEl.innerHTML =
        '<div class="usfx-dl-box wide">' +
          '<button class="usfx-dl-x" type="button" id="usfxTrimClose" aria-label="Close">' + X_ICON + '</button>' +
          '<h3>Trim &amp; Download</h3>' +
          '<div class="usfx-dl-tname" id="usfxTrimName">—</div>' +
          '<div class="usfx-trim-wave" id="usfxTrimWave">' +
            '<canvas id="usfxTrimCanvas"></canvas>' +
            '<div class="usfx-trim-dim usfx-trim-dim-l" id="usfxTrimDimL"></div>' +
            '<div class="usfx-trim-dim usfx-trim-dim-r" id="usfxTrimDimR"></div>' +
            '<div class="usfx-trim-hl" id="usfxTrimHL" tabindex="0" aria-label="Start"></div>' +
            '<div class="usfx-trim-hl" id="usfxTrimHR" tabindex="0" aria-label="End"></div>' +
            '<div class="usfx-trim-load" id="usfxTrimLoad">Loading audio…</div>' +
          '</div>' +
          '<div class="usfx-trim-times"><span><b id="usfxTrimSt">0:00.00</b> start</span><span><b id="usfxTrimDr">0:00.00</b> duration</span><span><b id="usfxTrimEn">0:00.00</b> end</span></div>' +
          '<div class="usfx-trim-row">' +
            '<button class="usfx-dl-btn usfx-dl-btn-outline" id="usfxTrimPvBtn" disabled type="button">' + PLAY_ICON + '<span id="usfxTrimPvLbl">Preview</span></button>' +
            '<button class="usfx-dl-btn usfx-dl-btn-primary" id="usfxTrimDlBtn" disabled type="button">' + DL_ICON + '<span id="usfxTrimDlLbl">Trim &amp; Download</span></button>' +
          '</div>' +
          '<p class="usfx-trim-hint">Drag the handles to set start and end points.</p>' +
        '</div>';
      D.body.appendChild(trimEl);
      trimEl.addEventListener('click', function (e) { if (e.target === trimEl) closeTrim(); });
      trimEl.querySelector('#usfxTrimClose').addEventListener('click', closeTrim);
      trimEl.querySelector('#usfxTrimPvBtn').addEventListener('click', trimPreview);
      trimEl.querySelector('#usfxTrimDlBtn').addEventListener('click', trimDownload);
      D.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        if (choiceEl.classList.contains('open')) closeChoice();
        if (trimEl.classList.contains('open')) closeTrim();
      });
    }
  }

  /* -------------------------------------------------------- helpers --- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function toast(msg) {
    if (global.USFX && global.USFX.toast) { global.USFX.toast(msg); return; }
    var t = D.createElement('div'); t.textContent = msg;
    t.style.cssText = 'position:fixed;left:50%;bottom:26px;transform:translateX(-50%);background:#0f172a;color:#fff;padding:10px 16px;border-radius:10px;font-size:13.5px;z-index:700;box-shadow:0 10px 30px rgba(0,0,0,.25)';
    D.body.appendChild(t); setTimeout(function () { t.remove(); }, 2200);
  }
  function recordDownload(name, cat, url) {
    try {
      var f = decodeURIComponent(String(url).split('/').pop() || '');
      var KEY = 'usfx_dls'; var a = JSON.parse(localStorage.getItem(KEY) || '[]');
      a = a.filter(function (x) { return x.f !== f; });
      a.unshift({ n: name, c: cat || '', f: f, ts: Date.now() });
      localStorage.setItem(KEY, JSON.stringify(a.slice(0, 500)));
    } catch (_) {}
  }
  function safeName(name) { return String(name || 'sound').replace(/[<>:"/\\|?*]/g, '_'); }
  function requirePro(action) {
    if (global.USFX && typeof global.USFX.requirePro === 'function') return global.USFX.requirePro(action, { allowFree: true, kind: 'exports' });
    return true; // pages without the Pro-gate module (e.g. shell-only pages) don't gate
  }

  /* -------------------------------------------------------- choice UI --- */
  var current = { url: '', name: '', cat: '' };
  function closeChoice() { if (choiceEl) choiceEl.classList.remove('open'); }
  function open(track) {
    ensureDom();
    current = { url: (track && track.url) || '', name: (track && track.name) || 'Sound', cat: (track && track.cat) || '' };
    D.getElementById('usfxDlName').textContent = current.name;
    var goBtn = D.getElementById('usfxDlGo'), lbl = D.getElementById('usfxDlGoLbl');
    goBtn.disabled = false; lbl.textContent = 'Download MP3';
    var upsell = D.getElementById('usfxDlUpsell');
    if (global.USFX && global.USFX.usageLeft && global.USFX.isPro) {
      var left = global.USFX.usageLeft('exports');
      upsell.style.display = 'flex';
      upsell.innerHTML = '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"/></svg>' +
        '<span>' + (global.USFX.isPro() ? 'Pro active: unlimited exports and trimming are unlocked.' : (left != null ? esc(left) + ' free MP3 export' + (left === 1 ? '' : 's') + ' left today.' : 'Free includes 1 MP3 export/day.')) + ' <a href="pricing.html">Upgrade →</a></span>';
    } else { upsell.style.display = 'none'; }
    if (!current.url) { goBtn.disabled = true; lbl.textContent = 'No audio available'; }
    choiceEl.classList.add('open');
  }
  function execDirectDownload() {
    var btn = D.getElementById('usfxDlGo'), lbl = D.getElementById('usfxDlGoLbl');
    if (!current.url) { closeChoice(); return; }
    if (!requirePro('download')) return;
    btn.disabled = true; lbl.textContent = 'Downloading…';
    var fname = safeName(current.name) + '.mp3';
    fetch(current.url, { mode: 'cors' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); })
      .then(function (blob) {
        var a = D.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname; D.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 30000);
        recordDownload(current.name, current.cat, current.url);
        lbl.textContent = 'Downloaded ✓'; toast('Downloaded!');
        setTimeout(function () { btn.disabled = false; lbl.textContent = 'Download MP3'; closeChoice(); }, 1300);
      })
      .catch(function () {
        var a = D.createElement('a'); a.href = current.url; a.download = fname; a.target = '_self'; D.body.appendChild(a); a.click(); a.remove();
        recordDownload(current.name, current.cat, current.url);
        btn.disabled = false; lbl.textContent = 'Download MP3'; closeChoice();
      });
  }

  /* --------------------------------------------------- trim & download --- */
  var tr = { buf: null, peaks: null, startT: 0, endT: 0, totalT: 0, src: null, actx: null, playing: false, raf: null, sStart: 0 };
  var trBufP = null, trBuf = null, trUrl = '';

  function ensureBuf(url) {
    if (trBuf && trUrl === url) return Promise.resolve(trBuf);
    if (trBufP && trUrl === url) return trBufP;
    trUrl = url; trBuf = null;
    var Actx = global.AudioContext || global.webkitAudioContext;
    if (!Actx) return Promise.reject(new Error('no AudioContext'));
    trBufP = fetch(url, { mode: 'cors' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(function (ab) {
        var ctx = new Actx();
        return new Promise(function (ok, fail) {
          var p = ctx.decodeAudioData(ab, function (buf) { try { ctx.close(); } catch (e) {} ok(buf); }, function (err) { try { ctx.close(); } catch (e) {} fail(err); });
          if (p && typeof p.then === 'function') p.then(function (buf) { try { ctx.close(); } catch (e) {} ok(buf); }).catch(function (err) { try { ctx.close(); } catch (e) {} fail(err); });
        });
      })
      .then(function (b) { trBuf = b; return b; })
      .catch(function (e) { trBufP = null; throw e; });
    return trBufP;
  }
  function peaks(buf, n) {
    var ch = buf.getChannelData(0), tot = ch.length, per = Math.max(1, Math.floor(tot / n));
    var pk = new Array(n), mx = 0;
    for (var i = 0; i < n; i++) {
      var s = 0, c = 0, st = i * per, en = Math.min(tot, st + per);
      for (var j = st; j < en; j++) { var v = ch[j]; s += v * v; c++; }
      pk[i] = c ? Math.sqrt(s / c) : 0; if (pk[i] > mx) mx = pk[i];
    }
    if (mx > 0) for (var k = 0; k < n; k++) pk[k] /= mx;
    return pk;
  }
  function draw(ph) {
    var cv = D.getElementById('usfxTrimCanvas'); if (!cv || !tr.peaks) return;
    var ctx = cv.getContext('2d'), dpr = global.devicePixelRatio || 1, rect = cv.getBoundingClientRect(); if (!rect.width) return;
    var pw = Math.round(rect.width * dpr), ph2 = Math.round(rect.height * dpr);
    if (cv.width !== pw || cv.height !== ph2) { cv.width = pw; cv.height = ph2; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var W = rect.width, H = rect.height, n = tr.peaks.length, step = W / n, bw = Math.max(1.5, step * 0.6), a = tr.startT / tr.totalT, b = tr.endT / tr.totalT;
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < n; i++) {
      var x = i * step + (step - bw) / 2, bh = Math.max(2, tr.peaks[i] * H * 0.84), y = (H - bh) / 2, xr = x / W, inR = xr >= a && xr <= b;
      ctx.globalAlpha = inR ? 1 : .28; ctx.fillStyle = '#2f6bff';
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, bw, bh, 2); else ctx.rect(x, y, bw, bh); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (ph != null) { ctx.strokeStyle = '#2f6bff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ph * W, 0); ctx.lineTo(ph * W, H); ctx.stroke(); }
  }
  function tt(s) { if (!isFinite(s) || s < 0) s = 0; var m = Math.floor(s / 60), sec = Math.floor(s % 60), cs = Math.floor((s - Math.floor(s)) * 100); return m + ':' + (sec + '').padStart(2, '0') + '.' + (cs + '').padStart(2, '0'); }
  function renderTrim() {
    var a = tr.startT / tr.totalT, b = tr.endT / tr.totalT;
    draw(null);
    D.getElementById('usfxTrimDimL').style.width = (a * 100) + '%';
    D.getElementById('usfxTrimDimR').style.width = ((1 - b) * 100) + '%';
    D.getElementById('usfxTrimHL').style.left = (a * 100) + '%';
    D.getElementById('usfxTrimHR').style.left = (b * 100) + '%';
    D.getElementById('usfxTrimSt').textContent = tt(tr.startT);
    D.getElementById('usfxTrimEn').textContent = tt(tr.endT);
    D.getElementById('usfxTrimDr').textContent = tt(tr.endT - tr.startT);
  }
  function wireTrim() {
    var wave = D.getElementById('usfxTrimWave');
    function drag(which) {
      return function (e) {
        e.preventDefault();
        var rect = wave.getBoundingClientRect();
        function mv(ev) {
          var x = (ev.touches ? ev.touches[0].clientX : ev.clientX) - rect.left;
          var pct = Math.min(1, Math.max(0, x / rect.width)), t2 = pct * tr.totalT;
          if (which === 'l') tr.startT = Math.min(t2, tr.endT - .05); else tr.endT = Math.max(t2, tr.startT + .05);
          renderTrim();
        }
        function up() {
          global.removeEventListener('mousemove', mv); global.removeEventListener('mouseup', up);
          global.removeEventListener('touchmove', mv); global.removeEventListener('touchend', up);
        }
        global.addEventListener('mousemove', mv); global.addEventListener('mouseup', up);
        global.addEventListener('touchmove', mv, { passive: false }); global.addEventListener('touchend', up);
        mv(e);
      };
    }
    D.getElementById('usfxTrimHL').addEventListener('mousedown', drag('l'));
    D.getElementById('usfxTrimHR').addEventListener('mousedown', drag('r'));
    D.getElementById('usfxTrimHL').addEventListener('touchstart', drag('l'), { passive: false });
    D.getElementById('usfxTrimHR').addEventListener('touchstart', drag('r'), { passive: false });
  }
  function trimStop() {
    if (tr.src) { try { tr.src.stop(0); } catch (e) {} tr.src = null; }
    if (tr.actx) { try { tr.actx.close(); } catch (e) {} tr.actx = null; }
    tr.playing = false;
    if (tr.raf) { cancelAnimationFrame(tr.raf); tr.raf = null; }
    var lbl = D.getElementById('usfxTrimPvLbl'); if (lbl) lbl.textContent = 'Preview';
    if (tr.peaks) renderTrim();
  }
  function trimPreview() {
    if (!tr.buf) return;
    if (tr.playing) { trimStop(); return; }
    var Actx = global.AudioContext || global.webkitAudioContext;
    tr.actx = new Actx(); tr.src = tr.actx.createBufferSource(); tr.src.buffer = tr.buf; tr.src.connect(tr.actx.destination);
    tr.src.onended = trimStop; tr.sStart = tr.actx.currentTime;
    tr.src.start(0, tr.startT, tr.endT - tr.startT); tr.playing = true;
    D.getElementById('usfxTrimPvLbl').textContent = 'Stop';
    function frame() { if (!tr.playing) return; draw((tr.startT + tr.actx.currentTime - tr.sStart) / tr.totalT); tr.raf = requestAnimationFrame(frame); }
    tr.raf = requestAnimationFrame(frame);
  }
  var lameP = null;
  function ensureLame() {
    if (typeof global.lamejs !== 'undefined') return Promise.resolve();
    if (lameP) return lameP;
    lameP = new Promise(function (ok, fail) {
      var s = D.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js';
      s.onload = ok; s.onerror = function () { lameP = null; fail(); }; D.head.appendChild(s);
    });
    return lameP;
  }
  function encodeMp3(buf) {
    var nCh = buf.numberOfChannels, sr = buf.sampleRate, enc = new global.lamejs.Mp3Encoder(nCh === 1 ? 1 : 2, sr, 192), BLOCK = 1152, chunks = [];
    function f32i16(ch) {
      var f = buf.getChannelData(ch), o = new Int16Array(f.length);
      for (var i = 0; i < f.length; i++) { var v = Math.max(-1, Math.min(1, f[i])); o[i] = v < 0 ? v * 32768 : v * 32767; }
      return o;
    }
    var L = f32i16(0), R = nCh > 1 ? f32i16(1) : null;
    for (var i = 0; i < L.length; i += BLOCK) {
      var lc = L.subarray(i, i + BLOCK), mb = R ? enc.encodeBuffer(lc, R.subarray(i, i + BLOCK)) : enc.encodeBuffer(lc);
      if (mb.length > 0) chunks.push(new Uint8Array(mb));
    }
    var tail = enc.flush(); if (tail.length > 0) chunks.push(new Uint8Array(tail));
    return new Blob(chunks, { type: 'audio/mpeg' });
  }
  function closeTrim() { trimStop(); if (trimEl) trimEl.classList.remove('open'); }
  function openTrim() {
    ensureDom();
    D.getElementById('usfxTrimName').textContent = current.name;
    var ld = D.getElementById('usfxTrimLoad'); ld.style.display = 'flex'; ld.textContent = 'Loading audio…';
    D.getElementById('usfxTrimPvBtn').disabled = true; D.getElementById('usfxTrimDlBtn').disabled = true;
    D.getElementById('usfxTrimPvLbl').textContent = 'Preview';
    trimStop();
    tr = { buf: null, peaks: null, startT: 0, endT: 0, totalT: 0, src: null, actx: null, playing: false, raf: null, sStart: 0 };
    trimEl.classList.add('open');
    if (!current.url) { ld.textContent = 'No audio for this track.'; return; }
    ensureBuf(current.url).then(function (buf) {
      tr.buf = buf; tr.totalT = buf.duration; tr.startT = 0; tr.endT = buf.duration; tr.peaks = peaks(buf, 180);
      ld.style.display = 'none';
      D.getElementById('usfxTrimPvBtn').disabled = false; D.getElementById('usfxTrimDlBtn').disabled = false;
      renderTrim(); wireTrim();
    }).catch(function () { ld.textContent = 'Could not load audio (CORS / network).'; });
  }
  function trimDownload() {
    if (!tr.buf) return;
    var btn = D.getElementById('usfxTrimDlBtn'), lbl = D.getElementById('usfxTrimDlLbl');
    btn.disabled = true; lbl.textContent = 'Encoding…';
    if (!requirePro('trim')) { btn.disabled = false; lbl.textContent = 'Trim & Download'; return; }
    var sr = tr.buf.sampleRate, st = Math.floor(tr.startT * sr), en = Math.min(tr.buf.length, Math.floor(tr.endT * sr)), len = Math.max(1, en - st);
    var Actx = global.AudioContext || global.webkitAudioContext;
    var tmp = new Actx(); var out = tmp.createBuffer(tr.buf.numberOfChannels, len, sr);
    for (var c = 0; c < tr.buf.numberOfChannels; c++) { var s = tr.buf.getChannelData(c), d = out.getChannelData(c); for (var i = 0; i < len; i++) d[i] = s[st + i] || 0; }
    try { tmp.close(); } catch (e) {}
    ensureLame().then(function () {
      var blob = encodeMp3(out), fname = safeName(current.name) + '-trim.mp3';
      var a = D.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname; D.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 30000);
      recordDownload(current.name + ' (trim)', current.cat, current.url);
      lbl.textContent = 'Downloaded ✓'; toast('Trimmed & downloaded!');
      setTimeout(function () { btn.disabled = false; lbl.textContent = 'Trim & Download'; }, 1500);
    }).catch(function () {
      lbl.textContent = 'Error'; setTimeout(function () { btn.disabled = false; lbl.textContent = 'Trim & Download'; }, 1500);
    });
  }

  global.USFXDownloadModal = { open: open };
})(window);
