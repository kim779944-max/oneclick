/* 029 — /kakao/ 두 단계 화면. 여기는 단계 전환·입력·무료 횟수·공용 조회만. 서버 저장 0. 새 전역은 KTSK 하나 */
(function (g) {
  'use strict';
  var $ = function (s) { return document.querySelector(s); }, root = $('#kakao'), D = root.dataset, P = new URLSearchParams(location.search);
  var K = g.KTSK = { state: {}, svc: {} }, seq = 0, file = null, svc = 'land', demo = P.get('demo') === '1';
  var VW = '0C4AD93D-75D2-447B-B533-C5ADDD4A5B2F', DOM = 'autooneclick.com', n = 0;   /* 저장소 공용 지도 키(도메인 전용) */
  var TITLE = { land: '1초 토지·건물 종합진단', deed: '등기부 1초 진단' };
  var NOTE = {
    land: '공개 지형·지적 자료 기반 1차 참고용이며 법적 측량·인허가 결과가 아닙니다.<br>건축 가능 여부·도로 폭·소유자는 토지대장·지적도·현장 확인이 필요합니다.',
    deed: '입력한 파일·텍스트는 저장하지 않고 분석 직후 즉시 파기합니다. 서버로 보내지 않습니다.<br>등기부 글자를 규칙으로 읽은 1차 참고용이며 법률 판단이 아닙니다. <a href="/privacy.html">개인정보처리방침</a>'
  };
  function err() { D.errs = +D.errs + 1; }
  g.addEventListener('error', function (e) { if (e.message) err(); }); g.addEventListener('unhandledrejection', err);

  /* ---------- 공용 도구 ---------- */
  K.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  K.num = function (v, d) { return Number(v).toLocaleString('ko-KR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  K.wait = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
  K.set = function (k, h) { var e = $('#kOut [data-k="' + k + '"]'); if (e) e.innerHTML = h; };
  K.hide = function (k) { var e = $('#kOut [data-k="' + k + '"]'); if (e) e.remove(); };
  K.data = D;
  K.median = function (a) { a = a.slice().sort(function (x, y) { return x - y; }); var m = a.length >> 1; return !a.length ? 0 : a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
  function jsonp(url) {   /* 외부 조회 서버는 CORS 가 없다. 늦게 온 응답이 에러가 되지 않게 빈 함수로 남겨 둔다 */
    return new Promise(function (ok, no) {
      var cb = '__ktsk' + (++n), s = document.createElement('script'), end = false;
      function done(f, v) { if (end) return; end = true; clearTimeout(t); s.remove(); g[cb] = function () { }; setTimeout(function () { delete g[cb]; }, 60000); f(v); }
      var t = setTimeout(function () { done(no, new Error('timeout')); }, 9000);
      g[cb] = function (d) { done(ok, d); }; s.onerror = function () { done(no, new Error('net')); };
      s.src = url + '&callback=' + cb; document.head.appendChild(s);
    });
  }
  /* 한 건씩 줄 세워 부르고, 끊기면 두 번 더 묻는다 */
  var line = Promise.resolve();
  K.vw = function (path, q) {
    var url = 'https://api.vworld.kr/' + path + '?' + Object.keys(q).map(function (k) { return k + '=' + encodeURIComponent(q[k]); }).join('&') + '&format=json&key=' + VW + '&domain=' + DOM;
    function go(left) { return jsonp(url).catch(function (e) { if (!left) throw e; return K.wait(left === 2 ? 700 : 1600).then(function () { return go(left - 1); }); }); }
    var p = line.then(function () { return go(2); }); line = p.catch(function () { }); return p;
  };
  K.feat = function (data, geom, size) {
    return K.vw('req/data', { service: 'data', request: 'GetFeature', version: '2.0', data: data, geometry: 'true', attribute: 'true', crs: 'EPSG:4326', size: size, geomFilter: geom }).then(function (r) {
      r = (r && r.response) || {}; if (r.status === 'NOT_FOUND') return []; if (r.status !== 'OK') throw new Error('data');
      return r.result.featureCollection.features || [];
    });
  };
  K.geo = function (q) {
    function one(type) {
      return K.vw('req/address', { service: 'address', request: 'getcoord', version: '2.0', crs: 'EPSG:4326', type: type, address: q }).then(function (r) {
        r = (r && r.response) || {}; if (r.status === 'NOT_FOUND') return null; if (r.status !== 'OK') throw new Error(/PARAM|RANGE|TYPE/.test((r.error || {}).code) ? 'addr' : 'net');
        var f = r.refined || {}; return { lat: +r.result.point.y, lon: +r.result.point.x, addr: f.text || q, pnu: (f.structure || {}).level4LC || '' };
      });
    }
    D.geoCalls = +(D.geoCalls || 0) + 1;
    return one('parcel').then(function (a) { return a || one('road'); }).then(function (a) { if (!a) throw new Error('addr'); return a; });
  };

  /* ---------- 하루 3곳 ---------- */
  function day() { return new Date(Date.now() + 324e5).toISOString().slice(0, 10); }
  K.free = function () { var u = 0; try { if (localStorage.getItem('kts_kakao_day') === day()) u = +localStorage.getItem('kts_kakao_used') || 0; } catch (e) { } return { day: day(), used: u, left: Math.max(0, 3 - u) }; };
  function spend() { if (demo) return; try { var f = K.free(); localStorage.setItem('kts_kakao_day', f.day); localStorage.setItem('kts_kakao_used', f.used + 1); } catch (e) { } }

  /* ---------- 단계 ---------- */
  function count() { D.btns = root.querySelectorAll('section:not([hidden]) button, section:not([hidden]) .btn').length; }
  function ready() { $('#kGo').disabled = svc === 'land' ? $('#kAddr').value.trim().length < 2 : !file && $('#kText').value.trim().length < 2; }
  K.step = function (s) {
    D.step = s; [1, 2].forEach(function (i) { $('section[data-step="' + i + '"]').hidden = i !== s; });
    if (s === 1) {
      seq++; $('#kOut').innerHTML = ''; K.state = {};
      ['frameMs', 'geoCalls', 'slope', 'slope15', 'meng', 'roadJibun', 'jiga', 'risks', 'safety'].forEach(function (k) { delete D[k]; });
      var f = K.free(); $('#kFree').textContent = demo ? '하루 3곳 무료' : '오늘 무료 ' + f.left + '/3'; ready();
    }
    count(); g.scrollTo(0, 0);
  };
  function fail(h) { K.step(1); if (history.state && history.state.k === 2) { skip = true; history.back(); } var e = $('#kErr'); e.innerHTML = h; e.hidden = false; }
  function pick(v) {
    svc = v === 'deed' ? 'deed' : 'land'; D.svc = svc; $('#ttl').textContent = TITLE[svc]; $('#kErr').hidden = true;
    root.querySelectorAll('.tab').forEach(function (t) { t.setAttribute('aria-selected', t.dataset.svc === svc); });
    root.querySelectorAll('[data-form]').forEach(function (f) { f.hidden = f.dataset.form !== svc; }); ready(); count();
  }
  /* 결과 틀을 먼저 세우고(1초 안), 값은 받는 대로 채운다 */
  K.run = function (s, input) {
    var t0 = performance.now(), my = ++seq, S = K.svc[s]; $('#kErr').hidden = true;
    var over = !demo && K.free().left <= 0;
    K.state = { service: s, input: s === 'land' ? input.addr : '' };
    $('#kOut').innerHTML = over ? '<p class="q">오늘 무료 3회를 다 썼습니다</p><div class="card"><p style="margin:0">내일 다시 보시거나, 전문 정밀 분석을 이용해 주세요.</p></div>' : S.frame(input);
    $('#kCta').href = 'https://autooneclick.com/?from=kakao_' + s; $('#kNote').innerHTML = NOTE[s] + (demo ? ' <span>demo</span>' : '');
    K.step(2); history.pushState({ k: 2 }, '');
    D.frameMs = Math.round(performance.now() - t0);
    if (over) return Promise.resolve(K.state);
    return S.run(input, function () { return my === seq; }, spend).then(function () { return K.state; }, function (e) {
      if (my !== seq) return null; if (e && e.say) fail(e.say); else { err(); fail('잠시 문제가 생겼습니다 — 다시 조회해 주세요'); } return null;
    });
  };
  K.say = function (h) { var e = new Error('say'); e.say = h; return e; };
  function won(s) {   /* '2억 4천' · '24,000'(만원) · '2억4000만' → 원 */
    s = String(s || '').replace(/[,\s원]/g, ''); if (!s) return 0;
    if (/^\d+$/.test(s)) return +s >= 1e6 ? +s : +s * 1e4;
    var e = s.match(/([\d.]+)억/), r = s.replace(/.*억/, ''), m = r.match(/(?:([\d.]+)천)?(?:([\d.]+)백)?(\d+)?만?$/) || [];
    return Math.round((e ? +e[1] * 1e8 : 0) + (+m[1] || 0) * 1e7 + (+m[2] || 0) * 1e6 + (+m[3] || 0) * 1e4);
  }
  K.won = won;
  function go() {
    if ($('#kGo').disabled) return; if (document.activeElement) document.activeElement.blur();
    if (svc === 'land') { K.run('land', { addr: $('#kAddr').value.trim() }); return; }
    var i = { file: file, text: $('#kText').value, addr: $('#kDeedAddr').value.trim(), dep: won($('#kDep').value) };
    /* 등기부는 넘긴 즉시 화면에서도 지운다 */
    file = null; $('#kFile').value = ''; $('#kText').value = ''; $('#kFileName').textContent = '등기부 PDF 고르기'; K.run('deed', i);
  }

  var skip = false;
  g.addEventListener('popstate', function () { if (skip) { skip = false; return; } if (+D.step === 2) K.step(1); });
  $('#kBack').addEventListener('click', function (e) { e.preventDefault(); if (history.state && history.state.k === 2) history.back(); else K.step(1); });
  root.querySelectorAll('.tab').forEach(function (t) {
    t.addEventListener('click', function () { pick(t.dataset.svc); });
    t.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(t.dataset.svc); } });
  });
  ['#kAddr', '#kText'].forEach(function (i) { $(i).addEventListener('input', ready); });
  ['#kAddr', '#kDeedAddr', '#kDep'].forEach(function (i) { $(i).addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); }); });
  $('#kFile').addEventListener('change', function () { file = this.files[0] || null; $('#kFileName').textContent = file ? '고른 파일: ' + file.name : '등기부 PDF 고르기'; ready(); });
  $('#kGo').addEventListener('click', go);
  if (history.state && history.state.k === 2) history.replaceState(null, '');
  pick(P.get('svc') || (P.get('from') === 'kakao_deed' ? 'deed' : 'land')); K.step(1);
  if (P.get('q')) { $('#kAddr').value = P.get('q'); ready(); }
})(window);
