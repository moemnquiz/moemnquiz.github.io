/* Global surah player: one audio element that survives page changes (soft navigation). */
(function () {
  'use strict';

  var A = window.APP;
  var KEY = 'player-state';

  /* ---------- state ---------- */
  function readState() {
    try { return JSON.parse(sessionStorage.getItem(KEY)) || null; } catch (e) { return null; }
  }
  function writeState(s) {
    try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
  }
  var st = readState() || { url: '', name: '', reciter: '', t: 0, rate: 1, playing: false };

  /* ---------- audio ---------- */
  var audio = new Audio();
  audio.preload = 'metadata';

  /* ---------- ui ---------- */
  var bar = document.createElement('div');
  bar.className = 'mini';
  bar.id = 'miniPlayer';
  bar.innerHTML =
    '<div class="mini-row">' +
      '<button class="mbtn mplay" id="mPlay" aria-label="تشغيل">▶</button>' +
      '<div class="minfo"><b id="mName">—</b><small id="mRec"></small></div>' +
      '<button class="mbtn" id="mSpeed" aria-label="سرعة">1×</button>' +
      '<button class="mbtn" id="mClose" aria-label="إغلاق">✕</button>' +
    '</div>' +
    '<div class="mini-seek"><span id="mCur">00:00</span>' +
      '<input type="range" id="mSeek" min="0" max="1000" value="0" step="1" aria-label="مقدار التقدم">' +
      '<span id="mRest">-00:00</span></div>' +
    '<div class="mini-row mini-acts">' +
      '<button class="mbtn sm" id="mBack">↺ ١٥</button>' +
      '<button class="mbtn sm" id="mFwd">↻ ١٥</button>' +
      '<button class="mbtn sm" id="mDl" aria-label="تحميل السورة">⭳ تحميل</button>' +
    '</div>';
  document.body.appendChild(bar);

  var mPlay = bar.querySelector('#mPlay');
  var mName = bar.querySelector('#mName');
  var mRec = bar.querySelector('#mRec');
  var mSeek = bar.querySelector('#mSeek');
  var mCur = bar.querySelector('#mCur');
  var mRest = bar.querySelector('#mRest');
  var mSpeed = bar.querySelector('#mSpeed');
  var dragging = false;

  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    var h = Math.floor(m / 60);
    if (h > 0) return h + ':' + ('0' + (m % 60)).slice(-2) + ':' + ('0' + s).slice(-2);
    return ('0' + m).slice(-2) + ':' + ('0' + s).slice(-2);
  }

  function show() { bar.classList.add('on'); }

  function paint() {
    if (!audio.src) return;
    var d = audio.duration || 0;
    var c = audio.currentTime || 0;
    mCur.textContent = fmt(c);
    mRest.textContent = '-' + fmt(Math.max(0, d - c));
    if (!dragging && d) mSeek.value = Math.round(c / d * 1000);
    mPlay.textContent = audio.paused ? '▶' : '❚❚';
  }

  audio.addEventListener('timeupdate', paint);
  audio.addEventListener('loadedmetadata', function () {
    paint();
    st.t = 0;
    writeState(st);
  });
  audio.addEventListener('durationchange', paint);
  function broadcast() {
    try {
      document.dispatchEvent(new CustomEvent('player:state', {
        detail: { url: st.url, name: st.name, reciter: st.reciter, playing: !audio.paused }
      }));
    } catch (e) {}
  }
  audio.addEventListener('play', function () { st.playing = true; writeState(st); paint(); broadcast(); });
  audio.addEventListener('pause', function () { st.playing = false; writeState(st); paint(); broadcast(); });
  audio.addEventListener('error', function () {
    if (st.direct && audio.src && audio.src.indexOf('workers.dev') >= 0) {
      var d = st.direct;
      st.direct = '';
      audio.src = d;
      audio.play().catch(function () {});
      return;
    }
    mName.textContent = 'مش قادر يشغّل السورة';
    mRec.textContent = 'اتأكد من النت';
  });

  function save() {
    st.t = audio.currentTime || 0;
    writeState(st);
  }
  setInterval(function () {
    if (!audio.paused) { save(); broadcast(); }
  }, 1000);

  /* ---------- api ---------- */
  function play(url, name, reciter) {
    var direct = url;
    if (window.mp3) url = window.mp3(url);
    st.direct = direct;
    var same = st.url === url;
    st.url = url; st.name = name; st.reciter = reciter;
    if (!same) { st.t = 0; st.playing = true; }
    writeState(st);
    mName.textContent = name;
    mRec.textContent = reciter;
    show();
    if (!same) {
      audio.src = url;
      audio.currentTime = 0;
      audio.playbackRate = st.rate || 1;
      mSpeed.textContent = (st.rate || 1) + '×';
      audio.play().catch(function () { mPlay.textContent = '▶'; });
    } else {
      audio.paused ? audio.play().catch(function(){}) : audio.pause();
    }
    paint();
    broadcast();
  }

  mPlay.addEventListener('click', function () {
    if (!audio.src) return;
    audio.paused ? audio.play().catch(function(){}) : audio.pause();
  });
  bar.querySelector('#mClose').addEventListener('click', function () {
    audio.pause(); bar.classList.remove('on');
  });
  bar.querySelector('#mDl').addEventListener('click', function () {
    if (!st.url) return;
    var nm = (st.name || 'سورة') + (st.reciter ? ' - ' + st.reciter : '') + '.mp3';
    var b = bar.querySelector('#mDl');
    b.textContent = '...';
    fetch(st.url).then(function (r) {
      if (!r.ok) throw new Error('bad');
      return r.blob();
    }).then(function (blob) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = nm;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
      b.textContent = '✓ تم';
      setTimeout(function () { b.textContent = '⭳ تحميل'; }, 4000);
    }).catch(function () {
      b.textContent = '⭳ تحميل';
      window.open(st.url, '_blank');
    });
  });
  bar.querySelector('#mBack').addEventListener('click', function () {
    audio.currentTime = Math.max(0, audio.currentTime - 15); paint();
  });
  bar.querySelector('#mFwd').addEventListener('click', function () {
    if (audio.duration) audio.currentTime = Math.min(audio.duration, audio.currentTime + 15); paint();
  });
  mSpeed.addEventListener('click', function () {
    var rates = [0.75, 1, 1.25, 1.5];
    var i = rates.indexOf(st.rate || 1);
    st.rate = rates[(i + 1) % rates.length];
    audio.playbackRate = st.rate;
    mSpeed.textContent = st.rate + '×';
    writeState(st);
  });
  mSeek.addEventListener('input', function () { dragging = true; });
  mSeek.addEventListener('change', function () {
    dragging = false;
    if (audio.duration) { audio.currentTime = audio.duration * (mSeek.value / 1000); paint(); }
  });
  mSeek.addEventListener('pointerup', function () { dragging = false; });

  window.PLAYER = { play: play, audio: audio, state: function () { return { url: st.url, name: st.name, reciter: st.reciter, playing: !audio.paused, t: audio.currentTime || 0, dur: audio.duration || 0 }; } };

  /* ---------- restore after (soft) navigation ---------- */
  function restore() {
    if (!st.url) return;
    mName.textContent = st.name || '—';
    mRec.textContent = st.reciter || '';
    show();
    audio.src = st.url;
    audio.playbackRate = st.rate || 1;
    mSpeed.textContent = (st.rate || 1) + '×';
    var go = function () {
      try { if (st.t) audio.currentTime = st.t; } catch (e) {}
      if (st.playing) audio.play().catch(function () { mPlay.textContent = '▶'; });
      paint();
    };
    if (audio.readyState >= 1) go();
    else audio.addEventListener('loadedmetadata', function once() {
      audio.removeEventListener('loadedmetadata', once); go();
    });
  }
  restore();

  /* ---------- soft navigation: keep the audio alive ---------- */
  var loadedScripts = {};
  Array.prototype.forEach.call(document.scripts, function (s) { if (s.src) loadedScripts[s.src] = 1; });

  function isInternal(a) {
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return false;
    var href = a.getAttribute('href') || '';
    if (!href || href.charAt(0) === '#') return false;
    var u;
    try { u = new URL(a.href, location.href); } catch (e) { return false; }
    if (u.origin !== location.origin) return false;
    if (!/\.html$/.test(u.pathname)) return false;
    return true;
  }

  function runInline(doc) {
    var scripts = doc.querySelectorAll('script');
    var externals = [];
    Array.prototype.forEach.call(scripts, function (sc) {
      if (sc.src) {
        var abs = new URL(sc.getAttribute('src'), location.href).href;
        if (!loadedScripts[abs]) externals.push(abs);
      }
    });
    var chain = Promise.resolve();
    externals.forEach(function (src) {
      chain = chain.then(function () {
        return new Promise(function (res) {
          var el = document.createElement('script');
          el.src = src;
          el.onload = el.onerror = function () { loadedScripts[src] = 1; res(); };
          document.head.appendChild(el);
        });
      });
    });
    chain.then(function () {
      Array.prototype.forEach.call(scripts, function (sc) {
        if (sc.src) return;
        var el = document.createElement('script');
        el.textContent = sc.textContent;
        document.body.appendChild(el);
      });
    });
  }

  function swap(html, href, push) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    document.title = doc.title;
    ['header.top', 'nav.nav', 'main.wrap', 'footer'].forEach(function (sel) {
      var n = doc.querySelector(sel), o = document.querySelector(sel);
      if (n && o) o.replaceWith(document.importNode(n, true));
      else if (n && !o) document.body.appendChild(document.importNode(n, true));
      else if (!n && o) o.remove();
    });
    if (push !== false) { try { history.pushState({ soft: 1 }, '', href); } catch (e) {} }
    if (window.APP && window.APP.renderNav) window.APP.renderNav();
    runInline(doc);
    window.scrollTo(0, 0);
  }

  function navigate(href, push) {
    fetch(href, { credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error('bad'); return r.text(); })
      .then(function (html) { swap(html, href, push); })
      .catch(function () { location.href = href; });
  }

  document.addEventListener('click', function (e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    var a = e.target.closest ? e.target.closest('a') : null;
    if (!isInternal(a)) return;
    e.preventDefault();
    navigate(a.href);
  });

  window.addEventListener('popstate', function () {
    if (!document.querySelector('#miniPlayer')) return;
    navigate(location.href, false);
  });
})();
