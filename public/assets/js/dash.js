/* =====================================================================
   Dashboard interactions — visual layer only (real features wired later)
   ===================================================================== */
(function(){
  'use strict';
  var doc = document;

  // ---- entrance: flip on the staggered reveal once painted ----
  requestAnimationFrame(function(){
    doc.documentElement.classList.add('app-ready');
    var uc = doc.querySelector('.user-card');
    if(uc) requestAnimationFrame(function(){ uc.classList.add('lit'); });
  });

  // ---- build randomized-but-stable waveforms for each row ----
  doc.querySelectorAll('.wave').forEach(function(w){
    var seed = (w.dataset.seed ? +w.dataset.seed : 7) * 2.399;
    var n = 46, html = '';
    for(var i=0;i<n;i++){
      var h = 24 + Math.round(Math.abs(Math.sin(i*0.6+seed))*54 + Math.abs(Math.cos(i*0.27+seed))*20);
      h = Math.max(16, Math.min(100, h));
      html += '<i style="height:'+h+'%;animation-delay:'+(i*0.03).toFixed(2)+'s"></i>';
    }
    w.innerHTML = html;
  });

  // ---- draw the Creator Pro flowing waveform ----
  var flow = doc.getElementById('proFlow');
  if(flow){
    var W=170, H=150, lines=5, out='';
    for(var l=0;l<lines;l++){
      var y0 = 30 + l*22, amp = 10 + l*2, pts='';
      for(var x=0;x<=W;x+=8){
        var y = y0 + Math.sin((x/W)*Math.PI*2 + l*0.9)*amp;
        pts += (x===0?'M':'L')+x+' '+y.toFixed(1)+' ';
      }
      var op = (0.5 - l*0.07).toFixed(2);
      out += '<path d="'+pts+'" fill="none" stroke="url(#pg)" stroke-width="2" opacity="'+op+'">'
        +'<animateTransform attributeName="transform" type="translate" values="0 0; -8 3; 0 0" dur="'+(4+l)+'s" repeatCount="indefinite"/></path>';
    }
    flow.innerHTML =
      '<defs><linearGradient id="pg" x1="0" y1="0" x2="1" y2="0">'
      +'<stop offset="0" stop-color="#2f74ff"/><stop offset="1" stop-color="#2fd4c4"/>'
      +'</linearGradient></defs>'+out;
  }

  // ---- search: chips fill the box; refresh spins ----
  var input = doc.getElementById('search');
  doc.querySelectorAll('.chip[data-q]').forEach(function(c){
    c.addEventListener('click', function(){
      if(input){ input.value = c.dataset.q; input.focus(); }
    });
  });
  var refresh = doc.getElementById('chipRefresh');
  if(refresh){
    refresh.addEventListener('click', function(){
      refresh.classList.add('spin');
      setTimeout(function(){ refresh.classList.remove('spin'); }, 520);
    });
  }

  // ---- play buttons toggle a single active row ----
  var current = null;
  doc.querySelectorAll('.rec-row').forEach(function(row){
    var btn = row.querySelector('.play');
    var wave = row.querySelector('.wave');
    if(!btn) return;
    btn.addEventListener('click', function(){
      var on = btn.classList.contains('on');
      if(current && current !== btn){
        current.classList.remove('on');
        current.innerHTML = PLAY;
        var pw = current.closest('.rec-row').querySelector('.wave');
        if(pw) pw.classList.remove('playing');
      }
      if(on){
        btn.classList.remove('on'); btn.innerHTML = PLAY;
        if(wave) wave.classList.remove('playing');
        current = null;
      } else {
        btn.classList.add('on'); btn.innerHTML = PAUSE;
        if(wave) wave.classList.add('playing');
        current = btn;
      }
    });
  });
  var PLAY  = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
  var PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zm6 0h4v14h-4z"/></svg>';

  // ---- trending pack horizontal scroll ----
  var rail = doc.getElementById('packRail');
  var scrollBtn = doc.getElementById('packScroll');
  if(rail && scrollBtn){
    scrollBtn.addEventListener('click', function(){
      rail.scrollBy({ left: 460, behavior:'smooth' });
    });
  }

  // ---- tiny "sent" feel on the AI mini-composer ----
  var aiInput = doc.getElementById('aiInput');
  var aiSend = doc.getElementById('aiSend');
  function send(){
    if(!aiInput || !aiInput.value.trim()) return;
    aiSend.animate(
      [{transform:'scale(1)'},{transform:'scale(.8)'},{transform:'scale(1)'}],
      {duration:220, easing:'ease'}
    );
    aiInput.value = '';
    aiInput.placeholder = 'Working on it…';
    setTimeout(function(){ aiInput.placeholder = 'Ask me anything…'; }, 1400);
  }
  if(aiSend) aiSend.addEventListener('click', send);
  if(aiInput) aiInput.addEventListener('keydown', function(e){ if(e.key==='Enter') send(); });
})();
