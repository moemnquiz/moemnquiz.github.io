/* Shared helpers: navigation, prayer-time calculation, dates, storage. */
(function () {
  'use strict';

  var PAGES = [
    ['index.html', 'الرئيسية'],
    ['prayer.html', 'مواقيت الصلاة'],
    ['quran.html', 'القرآن'],
    ['athkar.html', 'الأذكار'],
    ['duas.html', 'أدعية'],
    ['names.html', 'أسماء الله'],
    ['qibla.html', 'القبلة'],
    ['ruqya.html', 'الرقية'],
    ['hadith.html', 'الأحاديث'],
    ['tafsir.html', 'التفسير'],
    ['qisas.html', 'قصص الأنبياء'],
    ['rare.html', 'تلاوات نادرة'],
    ['tasbih.html', 'السبحة'],
    ['radio3.html', 'الإذاعة'],
    ['surahs.html', 'السور']
  ];

  function here() {
    var p = location.pathname.split('/').pop();
    return p ? p : 'index.html';
  }

  function renderNav() {
    var el = document.getElementById('nav');
    if (!el) return;
    var cur = here();
    el.innerHTML = PAGES.map(function (p) {
      return '<a href="' + p[0] + '"' + (p[0] === cur ? ' class="on"' : '') + '>' + p[1] + '</a>';
    }).join('');
  }

  /* ---------- storage ---------- */
  function get(k, d) {
    try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); }
    catch (e) { return d; }
  }
  function set(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }

  /* ---------- sun & prayer times (Egyptian General Authority of Survey) ---------- */
  var D2R = Math.PI / 180, R2D = 180 / Math.PI;
  function sn(d) { return Math.sin(d * D2R); }
  function cs(d) { return Math.cos(d * D2R); }
  function tn(d) { return Math.tan(d * D2R); }
  function asn(x) { return R2D * Math.asin(x); }
  function acs(x) { return R2D * Math.acos(x); }
  function at2(y, x) { return R2D * Math.atan2(y, x); }
  function fixA(a) { a -= 360 * Math.floor(a / 360); return a < 0 ? a + 360 : a; }
  function fixH(a) { a -= 24 * Math.floor(a / 24); return a < 0 ? a + 24 : a; }

  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }

  function sunPos(jd) {
    var D = jd - 2451545.0;
    var g = fixA(357.529 + 0.98560028 * D);
    var q = fixA(280.459 + 0.98564736 * D);
    var L = fixA(q + 1.915 * sn(g) + 0.020 * sn(2 * g));
    var e = 23.439 - 0.00000036 * D;
    var RA = fixH(at2(cs(e) * sn(L), cs(L)) / 15);
    return { decl: asn(sn(e) * sn(L)), eqt: q / 15 - RA };
  }

  function angleTime(angle, decl, lat) {
    var v = (-sn(angle) - sn(decl) * sn(lat)) / (cs(decl) * cs(lat));
    if (v > 1 || v < -1) return NaN;
    return acs(v) / 15;
  }

  /* Returns {fajr,sunrise,dhuhr,asr,maghrib,isha} as hours (0-24) on that date,
     in the device's local clock. Method: Egyptian General Authority of Survey
     (Fajr 19.5 deg, Isha 17.5 deg), Asr: standard shadow factor 1. */
  function prayerTimes(date, lat, lon) {
    var jd = julian(date.getFullYear(), date.getMonth() + 1, date.getDate()) - lon / (15 * 24);
    var sp = sunPos(jd);
    var tz = -date.getTimezoneOffset() / 60;
    var noon = fixH(12 + tz - lon / 15 - sp.eqt);
    var asrAngle = -R2D * Math.atan(1 / (1 + tn(Math.abs(lat - sp.decl))));
    var o = {
      fajr: noon - angleTime(19.5, sp.decl, lat),
      sunrise: noon - angleTime(0.833, sp.decl, lat),
      dhuhr: noon,
      asr: noon + angleTime(asrAngle, sp.decl, lat),
      maghrib: noon + angleTime(0.833, sp.decl, lat),
      isha: noon + angleTime(17.5, sp.decl, lat)
    };
    if (isNaN(o.fajr) || isNaN(o.isha) || isNaN(o.maghrib)) {
      var nightLen = 24 - (o.maghrib - o.sunrise);
      if (isNaN(o.fajr)) o.fajr = o.sunrise - nightLen / 7;
      if (isNaN(o.isha)) o.isha = o.maghrib + nightLen / 7;
    }
    return o;
  }

  var NAMES_AR = {
    fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر',
    asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء'
  };
  var PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

  function hhmm(h) {
    if (isNaN(h)) return '—';
    var m = Math.round(h * 60), hh = Math.floor(m / 60) % 24, mm = m % 60;
    var ap = hh < 12 ? 'ص' : 'م';
    var h12 = hh % 12; if (h12 === 0) h12 = 12;
    return h12 + ':' + (mm < 10 ? '0' + mm : mm) + ' ' + ap;
  }

  function nowHours(d) { return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; }

  /* Next prayer for a location right now. */
  function nextPrayer(lat, lon) {
    var now = new Date(), t = prayerTimes(now, lat, lon), cur = nowHours(now);
    for (var i = 0; i < PRAYERS.length; i++) {
      if (t[PRAYERS[i]] > cur) return { key: PRAYERS[i], name: NAMES_AR[PRAYERS[i]], at: t[PRAYERS[i]], day: 0 };
    }
    var tm = new Date(now.getTime() + 86400000), tt = prayerTimes(tm, lat, lon);
    return { key: 'fajr', name: NAMES_AR.fajr, at: tt.fajr, day: 1 };
  }

  function countdown(lat, lon) {
    var now = new Date();
    var n = nextPrayer(lat, lon);
    var target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + n.day);
    var secs = Math.round(n.at * 3600) - (now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds());
    if (secs < 0) secs += 86400;
    var h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60), s = secs % 60;
    return {
      name: n.name, time: hhmm(n.at), tomorrow: n.day === 1,
      text: (h > 0 ? h + ' ساعة و' : '') + m + ' دقيقة و' + s + ' ثانية'
    };
  }

  /* ---------- dates ---------- */
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  function hijri(d) {
    try {
      var f = new Intl.DateTimeFormat('ar-EG-u-ca-islamic-umalqura-nu-latn',
        { day: 'numeric', month: 'long', year: 'numeric' });
      var s = f.format(d);
      if (s && s.indexOf('هـ') > -1) return s;
      if (s) return s + ' هـ';
    } catch (e) {}
    /* fallback: tabular (Kuwaiti) Islamic calendar */
    var y = d.getFullYear(), m = d.getMonth() + 1, dd = d.getDate();
    var jd = Math.floor((1461 * (y + 4800 + Math.floor((m - 14) / 12))) / 4) +
      Math.floor((367 * (m - 2 - 12 * Math.floor((m - 14) / 12))) / 12) -
      Math.floor((3 * Math.floor((y + 4900 + Math.floor((m - 14) / 12)) / 100)) / 4) + dd - 32075;
    var l = jd - 1948440 + 10632, n = Math.floor((l - 1) / 10631);
    l = l - 10631 * n + 354;
    var j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
      Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
    l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
      Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
    var im = Math.floor((24 * l) / 709), id = l - Math.floor((709 * im) / 24), iy = 30 * n + j - 30;
    var months = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
      'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
    return id + ' ' + months[im - 1] + ' ' + iy + ' هـ';
  }

  var GREG_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  function gregorian(d) {
    return WEEKDAYS[d.getDay()] + ' ' + d.getDate() + ' ' + GREG_MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }
  function toAr(n) {
    return String(n).replace(/[0-9]/g, function (x) { return '٠١٢٣٤٥٦٧٨٩'[+x]; });
  }

  /* ---------- location ---------- */
  function nearestCity(lat, lon) {
    var best = null, bd = 1e9, list = window.CITIES || [];
    for (var i = 0; i < list.length; i++) {
      var dx = (list[i].lat - lat) * 111, dy = (list[i].lon - lon) * 111 * Math.cos(lat * D2R);
      var d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = list[i]; }
    }
    return { city: best, km: Math.sqrt(bd) };
  }


  /* ---------- icons, manifest, offline support (PWA) ---------- */
  function installHead() {
    var base = location.pathname.replace(/[^/]*$/, '');
    function link(rel, href, extra) {
      var l = document.createElement('link');
      l.rel = rel; l.href = base + href;
      if (extra) for (var k in extra) l.setAttribute(k, extra[k]);
      document.head.appendChild(l);
    }
    link('icon', 'icons/icon-32.png', { sizes: '32x32', type: 'image/png' });
    link('icon', 'icons/icon-192.png', { sizes: '192x192', type: 'image/png' });
    link('apple-touch-icon', 'icons/icon-180.png', { sizes: '180x180' });
    link('manifest', 'manifest.webmanifest');
    var m = document.createElement('meta');
    m.name = 'theme-color'; m.content = '#0f5132';
    document.head.appendChild(m);
    if (!document.getElementById('playerCss')) {
      var pc = document.createElement('link');
      pc.id = 'playerCss'; pc.rel = 'stylesheet'; pc.href = base + 'player.css?v=5';
      document.head.appendChild(pc);
    }
    if (!window.PLAYER && !document.getElementById('playerJs')) {
      var pj = document.createElement('script');
      pj.id = 'playerJs'; pj.src = base + 'player.js?v=5';
      document.body.appendChild(pj);
    }
    if (!window.__adhan && !document.getElementById('adhanJs')) {
      var aj = document.createElement('script');
      aj.id = 'adhanJs'; aj.src = base + 'adhan.js?v=1';
      document.body.appendChild(aj);
    }
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register(base + 'sw.js').then(function (reg) {
        reg.update().catch(function () {});
        if (reg.waiting) reg.waiting.postMessage('skip');
      }).catch(function () {});
    }
  }
  /* surah audio through the Cloudflare worker (falls back to the direct CDN) */
  window.MP3W = 'https://quran-radio-cairo.momenmohamady6.workers.dev/surah/';
  window.mp3 = function (u) {
    try {
      if (!window.MP3W || !u) return u;
      return String(u).replace('https://cdn.mp3quran.net/audio/', window.MP3W);
    } catch (e) { return u; }
  };
  installHead();

  /* install button: shows only when the browser offers it */
  var deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    var b = document.getElementById('installBtn');
    if (b) { b.style.display = 'inline-flex'; }
  });
  window.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('installBtn');
    if (!b) return;
    b.addEventListener('click', function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      deferredPrompt = null;
      b.style.display = 'none';
    });
  });

  window.APP = {
    renderNav: renderNav, get: get, set: set,
    prayerTimes: prayerTimes, nextPrayer: nextPrayer, countdown: countdown,
    hhmm: hhmm, hijri: hijri, gregorian: gregorian, pad2: pad2,
    nearestCity: nearestCity, PRAYERS: PRAYERS, NAMES_AR: NAMES_AR, toAr: toAr
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderNav);
  } else { renderNav(); }
})();
