/* 459 — 3D 입체 투어 목록 조회(배지·필터용). 사진을 받기 전에 /tour/index.json 한 장만 보고 판단한다.
   KTSTourData.ready(fn)  : 인덱스를 받은 뒤 fn(tours) — tours = { "<매물ID>": {type,n,updated} }
   KTSTourData.has(id)    : 받은 뒤에는 동기 조회
   KTSTourData.badge()    : '<span class="kts-tour-badge">🔄 3D 입체</span>'
   KTSTourData.base(id)   : '/tour/<id>/' */
(function (root) {
  var T = null, wait = [], url = '/tour/index.json?v=' + Math.floor(Date.now() / 600000);
  function done(t) { T = t || {}; var w = wait; wait = []; w.forEach(function (f) { try { f(T); } catch (e) {} }); }
  try {
    fetch(url, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : { tours: {} }; })
      .then(function (j) { done((j && j.tours) || {}); }, function () { done({}); });
  } catch (e) { done({}); }
  root.KTSTourData = {
    ready: function (fn) { if (T) fn(T); else wait.push(fn); },
    has: function (id) { return !!(T && id && T[id]); },
    info: function (id) { return T && T[id] || null; },
    base: function (id) { return '/tour/' + encodeURIComponent(id) + '/'; },
    badge: function () { return '<span class="kts-tour-badge" aria-label="3D 입체 투어 있음">🔄 3D 입체</span>'; },
    _set: function (t) { done(t); }        /* 시험용 */
  };
})(window);
