/* الأذان: بيشتغل في وقته والتطبيق مفتوح، ومؤذن تختاره بنفسك. */
(function () {
  'use strict';
  var A = window.APP;
  if (!A) return;

  var MZ = [
    { id: 'makkah',  name: 'الحرم المكي — علي بن أحمد ملا',  url: 'https://media.assabile.com/assabile/adhan_3435370/54944191e2e2.mp3', dur: 246 },
    { id: 'madinah', name: 'الحرم المدني — عصام بخاري',       url: 'https://media.assabile.com/assabile/adhan_3435370/7487fa449eeb.mp3', dur: 281 },
    { id: 'aqsa',    name: 'المسجد الأقصى — ناجي قزاز',       url: 'https://media.assabile.com/assabile/adhan_3435370/c888cbd50d15.mp3', dur: 226 },
    { id: 'baset',   name: 'القاهرة — عبد الباسط عبد الصمد',   url: 'https://media.assabile.com/assabile/adhan_3435370/02f1bec971bb.mp3', dur: 200 },
    { id: 'refaat',  name: 'القاهرة — محمد رفعت',             url: 'https://media.assabile.com/assabile/adhan_3435370/d8a3a72860e8.mp3', dur: 203 },
    { id: 'mustafa', name: 'مصر — مصطفى إسماعيل',             url: 'https://media.assabile.com/assabile/adhan_3435370/dd5f42239b71.mp3', dur: 184 }
  ];
  var PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

  var cfg = A.get('adhan', null) || { on: true, mz: 'makkah' };
  if (!cfg.mz || !find(cfg.mz)) cfg.mz = 'makkah';
  function find(id) { for (var i = 0; i < MZ.length; i++) if (MZ[i].id === id) return MZ[i]; return null; }
  function mz() { return find(cfg.mz) || MZ[0]; }
  function save() { A.set('adhan', cfg); }

  function loc() {
    var l = A.get('loc', null);
    if (l && typeof l.lat === 'number' && typeof l.lon === 'number') return l;
    return { lat: 30.0444, lon: 31.2357, label: 'القاهرة' };
  }

  /* ---------- عنصر الصوت + فتح الصوت بأول لمسة ---------- */
  var audio = new Audio();
  audio.preload = 'none';
  var unlocked = false;
  var SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQAAAAA=';

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    try {
      var a = new Audio(SILENT);
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
      setTimeout(function () { try { a.pause(); } catch (e) {} }, 60);
    } catch (e) {}
  }
  ['pointerdown', 'touchstart', 'click', 'keydown'].forEach(function (ev) {
    document.addEventListener(ev, unlock, { passive: true });
  });

  /* ---------- الشريط اللي فوق ---------- */
  var bar = null, barTxt = null, note = null;
  function buildBar() {
    if (bar) return;
    bar = document.createElement('div');
    bar.id = 'adhanBar';
    bar.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:9999;display:none;' +
      'background:#0f5132;color:#fff;padding:10px 12px;box-shadow:0 4px 16px rgba(0,0,0,.28);' +
      'font-family:inherit;direction:rtl;text-align:right';
    bar.innerHTML =
      '<div style="display:flex;align-items:center;gap:10px">' +
        '<div style="flex:1;min-width:0">' +
          '<div id="adhanTxt" style="font-size:15px;font-weight:600;line-height:1.5">—</div>' +
          '<div id="adhanNote" style="font-size:11.5px;opacity:.85;line-height:1.5"></div>' +
        '</div>' +
        '<button id="adhanStop" style="background:#fff;color:#0f5132;border:0;border-radius:10px;' +
          'padding:8px 14px;font-size:14px;font-family:inherit;font-weight:600">إسكات</button>' +
      '</div>';
    document.body.appendChild(bar);
    barTxt = bar.querySelector('#adhanTxt');
    note = bar.querySelector('#adhanNote');
    bar.querySelector('#adhanStop').addEventListener('click', function () { stop(); });
  }

  function show(msg, sub) {
    buildBar();
    barTxt.textContent = msg;
    note.textContent = sub || '';
    bar.style.display = 'block';
  }
  function hide() { if (bar) bar.style.display = 'none'; }

  function stop() {
    try { audio.pause(); } catch (e) {}
    try { audio.currentTime = 0; } catch (e) {}
    hide();
  }

  /* ---------- التشغيل ---------- */
  function playAdhan(key) {
    var name = (A.NAMES_AR && A.NAMES_AR[key]) || '';
    show('حان الآن وقت صلاة ' + name, 'الأذان: ' + mz().name);
    try {
      audio.src = mz().url;
      audio.currentTime = 0;
      var p = audio.play();
      if (p && p.catch) p.catch(function () {
        note.textContent = 'المتصفح منع الصوت — دوس في أي مكان في الصفحة وهو هيشتغل.';
      });
    } catch (e) {}
  }

  audio.addEventListener('ended', hide);
  audio.addEventListener('error', function () {
    note.textContent = 'مش قادر يحمّل الأذان — اتأكد من النت.';
  });

  /* ---------- الميعاد ---------- */
  var fired = '';
  function tick() {
    var now = new Date();
    var l = loc();
    var t;
    try { t = A.prayerTimes(now, l.lat, l.lon); } catch (e) { return; }
    if (!t) return;
    for (var i = 0; i < PRAYERS.length; i++) {
      var k = PRAYERS[i], d = t[k];
      if (!(d instanceof Date)) continue;
      var diff = (now.getTime() - d.getTime()) / 1000;
      if (diff >= 0 && diff < 50) {
        var tag = k + '|' + now.toDateString();
        if (fired !== tag) {
          fired = tag;
          if (cfg.on) playAdhan(k);
        }
      }
    }
  }

  /* ---------- إعدادات الصفحة ---------- */
  function renderHost() {
    var host = document.getElementById('adhanHost');
    if (!host) return;
    var opts = MZ.map(function (m) {
      return '<option value="' + m.id + '"' + (m.id === cfg.mz ? ' selected' : '') + '>' +
        m.name + ' — ' + fmt(m.dur) + '</option>';
    }).join('');
    host.innerHTML =
      '<h2>الأذان</h2>' +
      '<div class="muted small" style="margin-bottom:8px">اختار المؤذن اللي يعجبك. الأذان بيشتغل في وقته بالظبط والتطبيق مفتوح.</div>' +
      '<select id="mzSel" aria-label="اختر المؤذن" style="width:100%">' + opts + '</select>' +
      '<div class="row" style="margin-top:10px">' +
        '<button class="btn" id="tryBtn">جرّب الأذان</button>' +
        '<button class="btn" id="onBtn">' + (cfg.on ? 'الأذان في وقته: شغال' : 'الأذان في وقته: مقفول') + '</button>' +
      '</div>' +
      '<div class="muted small" id="mzMsg" style="margin-top:8px"></div>';
    var sel = host.querySelector('#mzSel');
    sel.addEventListener('change', function () {
      cfg.mz = sel.value; save();
      host.querySelector('#mzMsg').textContent = 'تم اختيار: ' + mz().name;
    });
    host.querySelector('#tryBtn').addEventListener('click', function () {
      unlock();
      playAdhan(nextKey());
    });
    host.querySelector('#onBtn').addEventListener('click', function () {
      cfg.on = !cfg.on; save();
      this.textContent = cfg.on ? 'الأذان في وقته: شغال' : 'الأذان في وقته: مقفول';
    });
  }
  function nextKey() {
    var l = loc();
    try {
      var n = A.nextPrayer(l.lat, l.lon);
      if (n && n.key && PRAYERS.indexOf(n.key) > -1) return n.key;
    } catch (e) {}
    return 'maghrib';
  }
  function fmt(s) { var m = Math.floor(s / 60); return m + ':' + ('0' + (s % 60)).slice(-2); }

  function boot() {
    renderHost();
    tick();
    setInterval(tick, 15000);
    var q = location.search;
    var m = q.match(/adhan_test=([a-z]+)/);
    if (m && PRAYERS.indexOf(m[1]) > -1) setTimeout(function () { playAdhan(m[1]); }, 1200);
    window.__adhan = {
      test: function (k) { playAdhan(PRAYERS.indexOf(k) > -1 ? k : 'maghrib'); },
      state: function () {
        return { on: cfg.on, mz: mz().id, mzName: mz().name, playing: !audio.paused, t: audio.currentTime || 0, src: audio.src, unlocked: unlocked };
      }
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
