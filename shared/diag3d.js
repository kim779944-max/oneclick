/* shared/diag3d.js — 571(045) 3D 일조·지형 블록 뷰 (독립 모듈 · 버튼을 누를 때만 불러온다)
 * 2026-12-21 (576) — 높이 100m 초과(공개 랜드마크·대상 건물)면 반경·카메라 거리를 자동 넓게 보기(꼭대기와 동지 오후 그림자 끝이 한 화면에) · 일반 필지 기본 화면 그대로(250m/420m)
 *       왼쪽 아래 설명 글은 기본 접어 두고 ‘ⓘ 설명 보기’를 누르면 페침 · 넓게보기에서 MAXB 고층 우선순위 · 그림자·절두체·안개 범위 동시 확장 · 열자마자 자동 순환 유지
 * 2026-12-20 — 건축 조감도 색 구분(주거 크림·상업/근린 청록·업무/공공 슬레이트·대상 오렌지) + 24시간 자동 순환(36초/일, 열면 바로 재생)
 *       하늘·햇빛·그림자·달빛·창문 불빛(emissiveMap)이 시각에 따라 연속으로 바뀐다. 열면 자동 재생, 버튼·프리셋·슬라이더를 만지면 멈춘다.
 * window.KTSDiag3D.open({ addr, lat, lon, pnu, rings, bldg }) → Promise<{ close }>
 *   내 주소 가운데 500m×500m — 위성(국토정보 → Esri) · 지형(terrarium) · 건물(LT_C_BLDGINFO) · 태양 그림자
 *   높이는 받은 값만. 없으면 층수×3.3m 「추정」, 층수도 없으면 6m로 세우고 화면에 그렇게 적는다. 없는 건물은 만들지 않는다.
 * 장면 좌표: 1 = 1m, x=동, y=위, z=남. 가운데 땅 높이 = 0.
 */
(function (g) {
  'use strict';
  if (g.KTSDiag3D) return;
  var VER = '20261221a', RAD = Math.PI / 180, HALF = 250, HALF0 = 250, LV = 3.3, SEG = 128, UP = 1.5, MAXB = 200, DAY_MS = 36000, WIDE_H = 100;
  var NOTE = '※ 참고용 그림자 시뮬레이션 — 법적 일조권 판정이 아닙니다';
  var DIR = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
  var cur = null, dbg = {};
  /* 576 — 높이 100m 초과 자동 넓게보기: 공개된 공식 높이의 랜드마크(넓게보기 기준으로만 쓴다) */
  var LMKH = [
    { n: 'N서울타워', lat: 37.551169, lon: 126.988228, h: 236.7 },
    { n: '롯데월드타워', lat: 37.512500, lon: 127.102500, h: 555 },
    { n: '63빌딩', lat: 37.519722, lon: 126.940278, h: 249 },
    { n: '부산타워', lat: 35.100800, lon: 129.032500, h: 120 },
    { n: '대구 83타워', lat: 35.853300, lon: 128.566400, h: 202 }
  ];
  function wideHalf(list) { var m = HALF0; list.forEach(function (t) { m = Math.max(m, Math.hypot(t.x, t.z) + t.h * 2.2 + 60); }); return Math.max(HALF0, Math.ceil(m / 50) * 50); }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function p2(n) { return ('0' + n).slice(-2); }
  function hm(m) { m = Math.round(m); return p2(Math.floor(m / 60)) + ':' + p2(m % 60); }
  function today() { return new Date(Date.now() + 324e5).toISOString().slice(0, 10); }
  function toast(t) {
    var e = document.getElementById('kToast');
    if (!e) { e = document.createElement('div'); e.id = 'kToast'; e.setAttribute('role', 'status'); document.body.appendChild(e); }
    e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { e.classList.remove('on'); }, 3200);
  }

  /* ---------- 태양 위치 — 주소의 위·경도와 한국 표준시(동경 135도) ---------- */
  function solar(date, min, lat, lon) {
    var d = date.split('-'), N = Math.round((Date.UTC(+d[0], d[1] - 1, +d[2]) - Date.UTC(+d[0], 0, 0)) / 864e5);
    var dec = 23.45 * Math.sin(RAD * 360 * (284 + N) / 365) * RAD, B = RAD * 360 * (N - 81) / 364;
    var eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B), off = (lon - 135) * 4 + eot, f = lat * RAD;
    var H = ((min + off) / 60 - 12) * 15 * RAD, sa = Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(H);
    var alt = Math.asin(clamp(sa, -1, 1)), az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(f) - Math.tan(dec) * Math.cos(f)) / RAD + 180;
    var ch = (Math.sin(-0.833 * RAD) - Math.sin(f) * Math.sin(dec)) / (Math.cos(f) * Math.cos(dec)), w = Math.acos(clamp(ch, -1, 1)) / RAD * 4;
    return { alt: alt / RAD, az: (az + 360) % 360, rise: Math.ceil(720 - w - off), set: Math.floor(720 + w - off) };
  }
  function dir8(a) { return DIR[Math.round(((a % 360) + 360) % 360 / 45) % 8]; }
  function say(date, min, s) {
    var d = date.split('-'), h = +d[1] + '월 ' + +d[2] + '일 ' + hm(min) + ' · ';
    if (s.alt < -6) return h + (min < 720 ? '해 뜨기 전 새벽(고도 ' + s.alt.toFixed(1) + '°) — 건물 불빛이 켜져 있습니다' : '해가 진 밤(고도 ' + s.alt.toFixed(1) + '°) — 건물 불빛이 켜졌습니다');
    if (s.alt < 0) return h + (min < 720 ? '해가 막 뜨는 시간(고도 ' + s.alt.toFixed(1) + '°) — 그림자가 매우 깁니다' : '해가 거의 진 시간(고도 ' + s.alt.toFixed(1) + '°) — 그림자가 사라지고 불빛이 켜집니다');
    if (s.alt < 3) return h + (min < 720 ? '해가 막 뜬 시간입니다' : '해가 거의 진 시간입니다') + ' — 그림자가 매우 깁니다';
    var k = 1 / Math.tan(s.alt * RAD);
    return h + '태양 고도 ' + s.alt.toFixed(1) + '° · ' + dir8(s.az) + '쪽 → 그림자 ' + dir8(s.az + 180) + '쪽 · 길이 건물 높이의 ' + k.toFixed(1) + '배 (30m 건물 → ' + Math.round(30 * k) + 'm)';
  }
  /* 건물 용도 — LT_C_BLDGINFO.usability(건축법 별표1 두 자리 코드) → 조감도 색 묶음 */
  function kindOf(p) {
    var u = String((p && (p.usability || p.useCd || p.mainPurpsCd || p.mainPurpsCdNm)) || '').trim(), c = u.slice(0, 2);
    if (/^\d\d$/.test(c)) {
      if (c === '01' || c === '02') return 'live';
      if (c === '05' || c === '06' || c === '09' || c === '10' || c === '11' || c === '12' || c === '14' || c === '23' || c === '24') return 'biz';
      if (c === '03' || c === '04' || c === '07' || c === '13' || c === '15' || c === '16' || c === '20' || c === '27') return 'shop';
      return 'etc';
    }
    if (/단독주택|공동주택|아파트|빌라|연립|다세대|주거/.test(u)) return 'live';
    if (/근린생활|판매|상가|숙박|운동|위락|문화|종교|자동차|의료/.test(u)) return 'shop';
    if (/업무|교육|연구|공공|관청|학교|노유자|방송|통신|교정|군사/.test(u)) return 'biz';
    return 'etc';
  }

  /* ---------- 자료 받기 ---------- */
  var jn = 0, QN = 0, QQ = [];
  function jsonp(url, ms) {
    return new Promise(function (ok, no) {
      var cb = '__k3d' + (++jn) + '_' + Date.now(), s = document.createElement('script'), t = setTimeout(function () { end(); g[cb] = function () { }; no(new Error('timeout')); }, ms);
      function end() { clearTimeout(t); s.remove(); try { delete g[cb]; } catch (e) { g[cb] = undefined; } }
      g[cb] = function (d) { end(); ok(d); };
      s.onerror = function () { end(); no(new Error('net')); };
      url += '&callback=' + cb; s.src = g.KTS_GOV && g.KTS_GOV.vw ? g.KTS_GOV.vw(url) : url; document.head.appendChild(s);
    });
  }
  function next() { while (QN < 6 && QQ.length) { QN++; QQ.shift()(); } }
  function img1(u) {
    return new Promise(function (ok) {
      var i = new Image(), t = setTimeout(function () { i.onload = i.onerror = null; i.src = ''; ok(null); }, 9000);
      i.crossOrigin = 'anonymous'; i.onload = function () { clearTimeout(t); ok(i); }; i.onerror = function () { clearTimeout(t); ok(null); }; i.src = u;
    });
  }
  function img(u, alive) {          /* 한꺼번에 6장까지 · 실패하면 한 번 더 */
    return new Promise(function (ok) {
      QQ.push(function () {
        (alive() ? img1(u).then(function (i) { return i || !alive() ? i : img1(u + '?r=1'); }) : Promise.resolve(null)).then(function (i) { QN--; ok(i); next(); });
      }); next();
    });
  }
  function tx(lon, z) { return (lon + 180) / 360 * Math.pow(2, z); }
  function ty(lat, z) { var r = lat * RAD; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * Math.pow(2, z); }
  function tiles(box, z, url, alive, tick) {
    var x0 = Math.floor(tx(box[0], z)), x1 = Math.floor(tx(box[2], z)), y0 = Math.floor(ty(box[3], z)), y1 = Math.floor(ty(box[1], z)), a = [];
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) a.push([x, y]);
    tick(a.length, 0);
    return Promise.all(a.map(function (p) { return img(url(z, p[0], p[1]), alive).then(function (i) { tick(0, 1); return [p[0], p[1], i]; }); }));
  }
  function buildings(box, depth) {
    var key = (g.KTS_GOV && g.KTS_GOV.vwKey) || ''; if (!key) return Promise.reject(new Error('key'));
    var u = 'https://api.vworld.kr/req/data?service=data&request=GetFeature&version=2.0&data=LT_C_BLDGINFO&format=json&size=1000&geometry=true&attribute=true&crs=EPSG:4326&geomFilter=BOX(' + box.join(',') + ')&key=' + key + '&domain=autooneclick.com';
    function go(left) {
      return jsonp(u, 9000).then(function (r) {
        r = (r && r.response) || {}; if (r.status === 'NOT_FOUND') return [];
        if (r.status !== 'OK') throw new Error('vw'); return (r.result && r.result.featureCollection && r.result.featureCollection.features) || [];
      }).catch(function (e) { if (left) return go(left - 1); throw e; });
    }
    return go(1).then(function (fs) {
      /* 576 — 한 번에 1,000동 상한을 채우면 네 갈래로 나눠 빈틈없이 받는다 */
      if (fs.length >= 1000 && (depth || 0) < 2) {
        var m0 = (box[0] + box[2]) / 2, m1 = (box[1] + box[3]) / 2, Q = [[box[0], box[1], m0, m1], [m0, box[1], box[2], m1], [box[0], m1, m0, box[3]], [m0, m1, box[2], box[3]]];
        return Promise.all(Q.map(function (s) { return buildings(s, (depth || 0) + 1); })).then(function (A) { return [].concat.apply([], A); });
      }
      return fs;
    });
  }
  function three() {
    if (g.__KTS_THREE) return Promise.resolve(g.__KTS_THREE);
    var U = ['/shared/three.module.min.js', 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js', 'https://unpkg.com/three@0.160.0/build/three.module.min.js'];
    return (function go(i) { return import(U[i]).then(function (T) { return (g.__KTS_THREE = T); }, function (e) { if (i + 1 < U.length) return go(i + 1); throw e; }); })(0);
  }
  function inRing(x, y, r) { var c = false; for (var i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; }
  function area(r) { var a = 0; for (var i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return Math.abs(a / 2); }
  function mid(r) { var s = [0, 0]; r.forEach(function (v) { s[0] += v[0] / r.length; s[1] += v[1] / r.length; }); return s; }

  /* ---------- 화면 ---------- */
  function css() {
    if (document.getElementById('k3dCss')) return;
    var s = document.createElement('style'); s.id = 'k3dCss';
    s.textContent = '#kSun3d::after{content:""!important}'
      + '#k3dWrap{position:fixed;inset:0;z-index:300;display:block;overflow:hidden;background:#0a1224;color:#fff;font-family:inherit;text-align:left}#k3dWrap *,#k3dPrev *{box-sizing:border-box}'
      + '#k3dWrap button,#k3dPrev button{min-height:44px;margin:0;padding:0 12px;border:1px solid #33496d;border-radius:11px;background:#13213b;color:#fff;font:800 13.5px inherit;font-family:inherit;cursor:pointer}'
      + '#k3dWrap button[aria-pressed=true],#k3dWrap .hot,#k3dPrev .hot{background:#ff6b00;border-color:#ff6b00;color:#0a1224}'
      + '#k3dWrap :focus-visible,#k3dPrev :focus-visible{outline:3px solid #ffd48a;outline-offset:2px}'
      + '.k3t{position:absolute;left:0;right:0;top:0;z-index:5;display:flex;align-items:center;gap:10px;padding:8px 8px 22px 12px;background:linear-gradient(180deg,rgba(10,18,36,.9),rgba(10,18,36,0));pointer-events:none}.k3t b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13.5px;text-shadow:0 1px 4px rgba(0,0,0,.7)}.k3t button{flex:0 0 auto;pointer-events:auto;background:rgba(13,26,48,.86)!important}'
      + '.k3c{position:absolute;inset:0;overflow:hidden;background:linear-gradient(#4a86cf,#8bb8e4,#d6ebfb)}.k3c canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab}'
      + '.k3h .k3lg i{display:inline-block;width:9px;height:9px;border-radius:2px;margin:0 3px 0 7px;vertical-align:-1px;box-shadow:0 0 0 1px rgba(255,255,255,.4)}.k3h .k3lg i:first-child{margin-left:0}'
      + '.k3h{position:absolute;left:10px;bottom:58px;max-width:calc(100% - 20px);pointer-events:none;font-size:11.5px;font-weight:700;line-height:1.45;display:flex;flex-direction:column;align-items:flex-start;gap:3px}.k3h .k3ht{pointer-events:auto;min-height:32px!important;padding:0 10px!important;font-size:11.5px!important;border-radius:9px!important;background:rgba(10,18,36,.82)!important}.k3h .k3hi{display:none}.k3h.on .k3hi{display:block}.k3h .k3hi span{display:table;margin-top:3px;padding:2px 8px;border-radius:7px;background:rgba(10,18,36,.78)}'
      /* 576 — 왼쪽 아래 설명 글은 기본 접어 두어 3D 화면을 가리지 않는다(누르면 페침) */
      + '.k3n{position:absolute;right:10px;top:58px;width:40px;height:40px;display:grid;place-items:center;border-radius:50%;background:rgba(10,18,36,.78);font-size:12px;font-weight:900;line-height:1.05;text-align:center;pointer-events:none}.k3n i{display:block;font-style:normal;color:#ff8a33}'
      + '.k3l{position:absolute;left:50%;top:48px;transform:translateX(-50%);max-width:calc(100% - 130px);display:flex;align-items:center;gap:8px;font-size:12px;font-weight:800}.k3l span{padding:6px 10px;border-radius:9px;background:rgba(10,18,36,.82)}.k3l span:empty{display:none}'
      /* 579 — 3D 창은 화면 전체. 조작판·버튼은 기본 숨기고 아래 [조작 ▴] 스위치를 누를 때만 위로 올라온다(겹침·밀림 없음) */
      + '.k3s{position:absolute;left:0;right:0;bottom:0;z-index:6;padding:8px 10px calc(10px + env(safe-area-inset-bottom));background:rgba(10,18,36,.95);border-top:1px solid #22324e;max-height:80vh;overflow-y:auto}.k3p{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.k3p button{padding:0 2px;line-height:1.2}.k3p small{display:block;font-size:11px;font-weight:700}'
      + '.k3t2{display:flex;margin-top:6px}.k3t2 button{flex:1;padding:0 8px;letter-spacing:.1px}'
      + '.k3open{display:none;align-items:center;justify-content:center;gap:6px;width:100%;min-height:46px!important;border-radius:16px 16px 0 0!important;background:rgba(10,18,36,.9)!important;border:1px solid #33496d!important;border-bottom:0!important;color:#ffb877!important;font-size:13px!important}'
      + '.k3s.min{padding:0;background:transparent;border-top:0;overflow:visible}.k3s.min>*{display:none!important}.k3s.min .k3open{display:flex!important}'
      + '.k3r{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:8px;margin-top:4px;font-size:12px;font-weight:800}.k3r output{display:block;text-align:center;font-size:15px;color:#ffb27a;line-height:1}.k3r input{width:100%;height:32px;margin:0;accent-color:#ff6b00}'
      + '.k3d{margin:4px 0 0;font-size:12.5px;font-weight:700;line-height:1.45;min-height:37px}.k3w{margin:3px 0 7px;font-size:11.5px;line-height:1.35;color:#c9d6e6}.k3b{display:grid;grid-template-columns:1fr 1.25fr auto;gap:6px}'
      + '.k3x{position:absolute;inset:0;display:grid;place-content:center;gap:10px;padding:24px;background:#0f1c30;text-align:center;font-size:15px;font-weight:700;line-height:1.55}'
      + '#k3dPrev{position:fixed;inset:0;z-index:320;overflow-y:auto;padding:14px;background:#040912;color:#fff;text-align:center}#k3dPrev img{display:block;width:100%;max-width:560px;margin:0 auto 10px;border-radius:10px}#k3dPrev div{display:grid;gap:8px;max-width:560px;margin:0 auto}#k3dPrev p{margin:0;font-size:12.5px;line-height:1.45}'
      + '@media(min-width:900px){.k3s{padding:10px calc(50% - 360px) 12px}}';
    document.head.appendChild(s);
  }

  /* 068 — 명소는 정밀 3D(/landmark/…)로 연다. 예전 해·그림자 화면은 위쪽 [해·그림자] 단추로 그대로 볼 수 있다 */
  var LM3 = [{ n: '63빌딩', lat: 37.5197, lon: 126.9402, r: 110, u: '/landmark/63/?v=20261226a' }];
  function landmark(o) {
    if (o.sun) return null;
    var hit = LM3.filter(function (m) { return Math.hypot((o.lat - m.lat) * 111132, (o.lon - m.lon) * 111320 * Math.cos(m.lat * Math.PI / 180)) < m.r; })[0];
    if (!hit) return null;
    var w = document.createElement('div'), f = document.createElement('iframe'), ov = document.body.style.overflow, back = document.activeElement;
    w.id = 'kLm3'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', hit.n + ' 3D'); w.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:#05070d';
    f.src = hit.u; f.title = hit.n + ' 3D'; f.allow = 'fullscreen'; f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0';
    function msg(e) { if (e.origin !== location.origin) return; if (e.data === 'kts-landmark-close') close(); if (e.data === 'kts-landmark-sun') old(); }
    function key(e) { if (e.key === 'Escape') close(); }
    function close() { if (!w.isConnected) return; w.remove(); g.removeEventListener('message', msg); g.removeEventListener('keydown', key); document.body.style.overflow = ov; if (back && back.isConnected) back.focus({ preventScroll: true }); }
    function old() { close(); var c = {}; for (var k in o) c[k] = o[k]; c.sun = true; g.KTSDiag3D.open(c); }
    g.addEventListener('message', msg); g.addEventListener('keydown', key); w.appendChild(f); document.body.appendChild(w); document.body.style.overflow = 'hidden'; f.focus();
    return Promise.resolve({ close: close });
  }
  function open(o) {
    if (cur) return Promise.resolve(cur.api);
    var lm = landmark(o); if (lm) return lm;
    css();
    HALF = HALF0;      /* 576 — 앞서 넓게본 반경이 남지 않게 매번 기본 250m에서 시작 */
    var lat = +o.lat, lon = +o.lon, mx = 111320 * Math.cos(lat * RAD), box = [0, 0, 0, 0];
    function setBox(h) { var dA = h / 111132, dO = h / mx; box[0] = lon - dO; box[1] = lat - dA; box[2] = lon + dO; box[3] = lat + dA; }
    /* 686 — 다필지 묶음: 담은 땅이 500m 네모를 넘으면 전부 들어오게 최대 1.2km까지 넓힌다(한 필지·작은 묶음은 그대로 250m) */
    (function () { var m = 0; if (!o.multi) return; (o.rings || []).forEach(function (r) { r.forEach(function (p) { m = Math.max(m, Math.abs(p[0] - lon) * mx, Math.abs(p[1] - lat) * 111132); }); }); if (m > 215) HALF = Math.min(600, Math.ceil((m + 35) / 50) * 50); })();
    var ZK = HALF / HALF0;
    setBox(HALF);
    var dead = false, ov = document.body.style.overflow, back = document.activeElement, sy = g.scrollY, kakao = /^\/kakao\//.test(location.pathname), added = '';
    var Y = today().slice(0, 4), PRE = [['동지', Y + '-12-21'], ['춘분', Y + '-03-20'], ['하지', Y + '-06-21'], ['오늘', today()]];
    var V = { az: 215, el: 45, dist: 420 * ZK, d: today(), t: 840, play: true }, load = { all: 0, done: 0 }, S = null, why = {}, playT = 0, playNow = 0;
    var WIDE = false, AUTO = { on: true }, TALL = [], GMAX = 0, urlDist = false;   /* 576 — WIDE: 높이 100m 초과 자동 넓게보기, AUTO: 직접 당기기 전까지 그림자 끝에 맞춰 거리 자동 조절 */
    function alive() { return !dead; }

    /* 링크로 들어왔으면 그 각도·날짜·시각 그대로 */
    (function () {
      var q = new URLSearchParams(location.search); if (q.get('s3d') !== '1') return;
      [['az', 0, 360], ['el', 5, 85], ['dist', 60, 6000]].forEach(function (k) { var v = parseFloat(q.get(k[0])); if (isFinite(v) && v >= k[1] && v <= k[2]) { V[k[0]] = v; if (k[0] === 'dist') urlDist = true; } });
      var d = q.get('d') || '', t = /^(\d\d):(\d\d)$/.exec(q.get('t') || ''), D = new Date(d + 'T00:00:00Z');
      if (/^20\d\d-\d\d-\d\d$/.test(d) && !isNaN(D) && D.toISOString().slice(0, 10) === d) V.d = d;
      if (t && +t[1] < 24 && +t[2] < 60) V.t = +t[1] * 60 + +t[2];
    })();
    if (urlDist) AUTO.on = false;

    /* 576 — 열기 전에 아는 높은 구조물: 건축물대장 높이 · 공개 랜드마크(LMKH). 100m를 넘으면 처음부터 넓게보기 */
    (function () {
      var b = o.bldg || {}, bh = +b.heit || +b.height || 0;
      if (bh > WIDE_H) TALL.push({ x: 0, z: 0, h: bh, n: '내 건물' });
      LMKH.forEach(function (k) {
        if (!(k.h > WIDE_H)) return;
        var dx = (k.lon - lon) * mx, dz = -(k.lat - lat) * 111132;
        if (Math.abs(dx) <= HALF0 - 5 && Math.abs(dz) <= HALF0 - 5) TALL.push({ x: dx, z: dz, h: k.h, n: k.n });
      });
      if (TALL.length) { WIDE = true; GMAX = Math.max.apply(null, TALL.map(function (t) { return t.h; })); HALF = wideHalf(TALL); setBox(HALF); }
    })();

    var W = document.createElement('div'); W.id = 'k3dWrap'; W.setAttribute('role', 'dialog'); W.setAttribute('aria-modal', 'true'); W.setAttribute('aria-label', '3D 일조·지형 블록 뷰');
    W.innerHTML = '<div class="k3t"><b title="' + esc(o.addr) + '">' + esc(o.addr || '내 주소') + '</b><button type="button" data-k="close" aria-label="3D 닫기">✕ 닫기</button></div>'
      + '<div class="k3c"><div class="k3l"><span role="status"></span><button type="button" data-k="reload" hidden>다시 불러오기</button></div><div class="k3n" aria-hidden="true"><div><i>▲</i>북</div></div><div class="k3h"><button type="button" class="k3ht" data-k="hud" aria-expanded="false">ⓘ 설명 보기</button><div class="k3hi"></div></div></div>'
      + '<div class="k3s min"><button type="button" class="k3open" data-k="open" aria-label="시각·저장 조작 펼치기">☀ 시각·저장 조작 ▴</button><div class="k3p">' + PRE.map(function (p) { return '<button type="button" data-d="' + p[1] + '" aria-pressed="false">' + p[0] + '<small>' + +p[1].slice(5, 7) + '.' + +p[1].slice(8) + '</small></button>'; }).join('') + '</div>'
      + '<div class="k3t2"><button type="button" data-k="play" aria-pressed="false">▶ 24시간 자동변화</button></div>'
      + '<div class="k3r"><span data-v="rise"></span><label><output></output><input type="range" step="1" aria-label="시각 (0~24시)"></label><span data-v="set"></span></div>'
      + '<p class="k3d" aria-live="polite"></p><p class="k3w">' + NOTE + '</p>'
      + '<div class="k3b"><button type="button" data-k="link">링크 복사</button><button type="button" class="hot" data-k="save">이미지/PDF 저장</button><button type="button" data-k="fold" aria-expanded="true">조작 접기 ▾</button></div></div>';
    document.body.appendChild(W); document.body.style.overflow = 'hidden';
    function q(s) { return W.querySelector(s); }
    var stage = q('.k3c'), rng = q('input'), hud = q('.k3h'), hudIn = q('.k3hi'), stat = q('.k3l span');

    /* ---------- 날짜·시각 ---------- */
    var sun;
    function setSun() {
      V.t = ((V.t % 1440) + 1440) % 1440;
      var s = solar(V.d, 720, lat, lon); sun = solar(V.d, V.t, lat, lon);
      rng.min = 0; rng.max = 1439; rng.step = 1; rng.value = Math.round(V.t); rng.setAttribute('aria-valuetext', hm(V.t));
      q('output').textContent = hm(V.t); q('[data-v=rise]').textContent = '일출 ' + hm(s.rise); q('[data-v=set]').textContent = '일몰 ' + hm(s.set);
      q('.k3d').textContent = say(V.d, V.t, sun);
      var hit = false; W.querySelectorAll('[data-d]').forEach(function (b) { var y = !hit && b.dataset.d === V.d; hit = hit || y; b.setAttribute('aria-pressed', y); });
      dbg.sun = { alt: sun.alt, az: sun.az, rise: s.rise, set: s.set, d: V.d, t: V.t }; if (S) S.sun();
    }
    /* ---------- 24시간 자동 순환(36초에 24시간) — 열면 바로 재생, 버튼·프리셋·슬라이더를 만지면 멈춘다 ---------- */
    function setPlay(on) {
      V.play = !!on && !dead; clearTimeout(playT); playT = 0;
      var b = q('[data-k=play]'); if (b) { b.textContent = V.play ? '⏸ 일시정지' : '▶ 24시간 자동변화'; b.setAttribute('aria-pressed', V.play ? 'true' : 'false'); }
      dbg.play = V.play; if (V.play) { playNow = performance.now(); playT = setTimeout(tickPlay, 40); }
    }
    function tickPlay() {
      playT = 0; if (!V.play || dead) return;
      var now = performance.now(), dt = Math.min(180, Math.max(0, now - playNow)); playNow = now;
      V.t = (V.t + dt * 1440 / DAY_MS) % 1440;
      setSun(); playT = setTimeout(tickPlay, 40);
    }
    /* ---------- 주소창 ---------- */
    var wt; function later() { clearTimeout(wt); wt = setTimeout(write, 250); }
    function write(off) {
      clearTimeout(wt); if (dead && off !== true) return;
      var u = new URL(location.href), p = u.searchParams;
      if (off === true) { ['s3d', 'az', 'el', 'dist', 'd', 't'].concat(added || []).forEach(function (k) { p.delete(k); }); }
      else {
        if (!p.get('addr') && !p.get('q') && o.addr) { added = kakao ? 'q' : 'addr'; p.set(added, o.addr); }
        p.set('s3d', '1'); p.set('az', V.az.toFixed(1)); p.set('el', V.el.toFixed(1)); p.set('dist', Math.round(V.dist)); p.set('d', V.d); p.set('t', hm(V.t));
      }
      history.replaceState(history.state, '', u.pathname + u.search.replace(/%3A/g, ':') + u.hash);
    }

    function close() {
      if (dead) return; dead = true; V.play = false; clearTimeout(playT); playT = 0; write(true);
      if (S) S.free(); g.removeEventListener('resize', size); if (g.visualViewport) g.visualViewport.removeEventListener('resize', size); document.removeEventListener('keydown', keys, true);
      var pv = document.getElementById('k3dPrev'); if (pv) pv.remove();
      W.remove(); document.body.style.overflow = ov; g.scrollTo(0, sy); cur = null; HALF = HALF0; if (back && back.isConnected) back.focus({ preventScroll: true });
    }
    function card(t, btns) {
      var c = document.createElement('div'); c.className = 'k3x'; c.innerHTML = '<p>' + esc(t) + '</p>' + btns.map(function (b) { return '<button type="button" data-k="' + b[0] + '"' + (b[2] ? ' class="hot"' : '') + '>' + b[1] + '</button>'; }).join('');
      stage.appendChild(c); stat.textContent = ''; dbg.card = t;
    }
    function broke() { if (dead) return; if (S) { S.free(); S = null; } if (!q('.k3x')) card('3D를 그리지 못했습니다 — 다시 열거나 닫아 주세요', [['again', '다시 열기', 1], ['close', '닫기']]); }

    function copy() {
      write(); var u = location.href, ok = function () { toast('링크를 복사했습니다 — 열면 지금 각도·날짜·시각 그대로 보입니다'); };
      function old() { var a = document.createElement('textarea'); a.value = u; a.style.cssText = 'position:fixed;opacity:0'; W.appendChild(a); a.select(); var y = false; try { y = document.execCommand('copy'); } catch (e) { } a.remove(); if (y) ok(); else toast('복사하지 못했습니다 — 주소창의 주소를 길게 눌러 복사해 주세요'); }
      if (navigator.clipboard && g.isSecureContext) navigator.clipboard.writeText(u).then(ok, old); else old();
    }

    /* ---------- 저장 ---------- */
    function shot() {
      var c = S.canvas(), w = 1080, h = Math.round(w * c.height / c.width), x = document.createElement('canvas').getContext('2d'), F = '"Malgun Gothic","Apple SD Gothic Neo",sans-serif';
      function wrap(t, f) { x.font = f; var out = [], l = ''; t.split(' ').forEach(function (k) { if (l && x.measureText(l + ' ' + k).width > w - 64) { out.push(l); l = k; } else l = l ? l + ' ' + k : k; }); out.push(l); return out; }
      var a = wrap(o.addr || '', '800 36px ' + F), b = wrap(say(V.d, V.t, sun), '700 28px ' + F), n = wrap(S.info().join(' · '), '600 23px ' + F), e = wrap(NOTE + ' · KTS 원클릭', '600 23px ' + F);
      var top = 34 + a.length * 46 + b.length * 38 + 14, bot = 22 + (n.length + e.length) * 33 + 14; h = Math.min(h, 1350);
      x.canvas.width = w; x.canvas.height = top + h + bot; x.fillStyle = '#0a1224'; x.fillRect(0, 0, w, top + h + bot);
      var sky = x.createLinearGradient(0, top, 0, top + h); S.sky().forEach(function (k, i) { sky.addColorStop(i, k); }); x.fillStyle = sky; x.fillRect(0, top, w, h);
      var sh = h * c.width / w; x.drawImage(c, 0, (c.height - sh) / 2, c.width, sh, 0, top, w, h);
      var y = 22; x.textBaseline = 'top';
      function put(L, f, col, step) { x.font = f; x.fillStyle = col; L.forEach(function (t) { x.fillText(t, 32, y); y += step; }); }
      put(a, '800 36px ' + F, '#fff', 46); put(b, '700 28px ' + F, '#ffb27a', 38); y = top + h + 20; put(n, '600 23px ' + F, '#fff', 33); put(e, '600 23px ' + F, '#c9d6e6', 33);
      return x.canvas;
    }
    function save() {
      if (!S) return toast('3D 화면이 준비된 뒤 저장할 수 있습니다');
      var cv, url; try { cv = shot(); url = cv.toDataURL('image/png'); } catch (e) { return toast('이미지를 만들지 못했습니다 — 화면을 캡처해 주세요'); }
      var tt = document.getElementById('kToast'); if (tt) tt.classList.remove('on');
      var M = document.createElement('div'); M.id = 'k3dPrev'; M.setAttribute('role', 'dialog'); M.setAttribute('aria-modal', 'true'); M.setAttribute('aria-label', '저장 미리보기');
      M.innerHTML = '<img alt="3D 일조 그림 미리보기"><div><button type="button" class="hot" data-s="png">이미지 저장(PNG)</button><button type="button" data-s="pdf">PDF 저장(인쇄)</button><button type="button" data-s="x">닫기</button><p>아이폰은 그림을 길게 눌러 사진에 저장할 수 있습니다.</p></div>';
      M.querySelector('img').src = url; document.body.appendChild(M); M.querySelector('button').focus();
      M.addEventListener('click', function (ev) {
        var k = ev.target.dataset.s;
        if (k === 'x') { M.remove(); q('[data-k=save]').focus(); }
        if (k === 'png') {
          var m = /(\S+[동리가읍면로길])\s*(산?\s*\d[\d-]*)\s*$/.exec(o.addr || ''), a = document.createElement('a');
          a.href = url; a.download = '일조_' + ((m ? m[1] + m[2] : o.addr || '내주소').replace(/[^가-힣A-Za-z0-9-]/g, '') || '내주소') + '_' + V.d.replace(/-/g, '') + '_' + hm(V.t).replace(':', '') + '.png';
          document.body.appendChild(a); a.click(); a.remove(); toast('저장했습니다');
        }
        if (k === 'pdf') {
          var w = g.open('', '_blank'); if (!w) return toast('새 창이 막혀 있습니다 — 팝업을 허용하거나 이미지로 저장해 주세요');
          w.document.write('<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>3D 일조 · ' + esc(o.addr) + '</title><style>@page{size:A4;margin:10mm}body{margin:0;text-align:center}img{display:block;margin:0 auto;max-width:100%;max-height:270mm}</style></head><body><img alt="" src="' + url + '"></body></html>');
          w.document.close(); var im = w.document.images[0], go = function () { w.focus(); w.print(); }; if (im.complete) setTimeout(go, 50); else im.onload = go;
        }
      });
    }

    W.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; var k = b.dataset.k;
      if (b.dataset.d) { V.d = b.dataset.d; setPlay(false); setSun(); later(); }
      else if (k === 'play') { setPlay(!V.play); if (!V.play) write(); }
      else if (k === 'close') close();
      else if (k === 'map') { close(); var m = document.getElementById('kMapToggle'); if (m) { if (m.getAttribute('aria-expanded') !== 'true') m.click(); m.scrollIntoView({ block: 'center' }); } }
      else if (k === 'again') { var o2 = o; write(); var keep = location.search; close(); history.replaceState(history.state, '', location.pathname + keep + location.hash); open(o2); }
      else if (k === 'link') copy();
      else if (k === 'save') save();
      else if (k === 'hud') { var hon = hud.classList.toggle('on'); b.textContent = hon ? '설명 접기 ▾' : 'ⓘ 설명 보기'; b.setAttribute('aria-expanded', hon); dbg.hudOn = hon; }
      else if (k === 'open') { q('.k3s').classList.remove('min'); var fb = q('[data-k=fold]'); if (fb) { fb.textContent = '조작 접기 ▾'; fb.setAttribute('aria-expanded', 'true'); } size(); }
      else if (k === 'fold') { var f = q('.k3s').classList.toggle('min'); b.textContent = f ? '조작 펼치기 ▴' : '조작 접기 ▾'; b.setAttribute('aria-expanded', !f); size(); }
      else if (k === 'reload' && S) { b.hidden = true; S.fetch(); }
    });
    rng.addEventListener('input', function () { if (V.play) setPlay(false); V.t = +rng.value; setSun(); later(); });
    function keys(e) {
      var pv = document.getElementById('k3dPrev'), box = pv || W;
      if (e.key === 'Escape') { e.stopPropagation(); if (pv) { pv.remove(); q('[data-k=save]').focus(); } else close(); }
      if (e.key === 'Tab') {
        var f = [].filter.call(box.querySelectorAll('button,input,canvas[tabindex]'), function (x) { return x.getClientRects().length; }), i = f.indexOf(document.activeElement);
        if (i < 0 || (e.shiftKey ? i === 0 : i === f.length - 1)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
      }
    }
    document.addEventListener('keydown', keys, true);
    function size() { if (S) S.size(); }
    g.addEventListener('resize', size); if (g.visualViewport) g.visualViewport.addEventListener('resize', size);
    function tick(a, d) { load.all += a; load.done += d; if (!dead) stat.textContent = load.done < load.all ? '위성·지형·건물 불러오는 중 ' + load.done + '/' + load.all : ''; }

    var api = { close: close }; cur = { api: api };
    dbg = KTS._dbg = { box: box, nBldg: 0, real: 0, guess: 0, none: 0, demOk: null, satOk: null, sat: '', texCount: 0, texRepeat: [], mine: null, renders: 0, disposed: false, view: V, cats: { live: 0, shop: 0, biz: 0, etc: 0 }, play: false, night: 0, emissive: {}, wide: WIDE, auto: AUTO.on, half: HALF, bridgeDrawn: 0 };
    setSun(); q('[data-k=close]').focus(); write();
    var t0 = document.createElement('canvas'), gl = null; try { gl = t0.getContext('webgl2') || t0.getContext('webgl'); } catch (e) { }
    if (!gl) { card('이 기기에서는 3D를 켤 수 없습니다 — 위성 지도·지적도 보기로 확인해 주세요', [['map', '지도·지적도 보기', 1], ['close', '닫기']]); return Promise.resolve(api); }
    var lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    stat.textContent = '3D를 준비하는 중입니다…';
    return three().then(function (T) { if (!dead) { S = scene(T); S.sun(); S.fetch(); setPlay(true); } return api; }).catch(function () { broke(); return api; });

    /* ---------- 장면 ---------- */
    function scene(T) {
      var R = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), el = R.domElement, mob = Math.min(g.innerWidth, g.innerHeight) < 768, raf = 0, texs = [];
      R.setPixelRatio(Math.min(g.devicePixelRatio || 1, 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
      el.tabIndex = 0; el.setAttribute('aria-label', '3D 화면 — 끌어서 돌리고 두 손가락으로 확대합니다'); stage.insertBefore(el, stage.firstChild);
      var sc = new T.Scene(), cam = new T.PerspectiveCamera(47, 1, 1, 5000), FOG = new T.Fog(0xd6ebfb, 700 * ZK, 2200 * ZK); sc.fog = FOG;
      var CTR = new T.Vector3(0, 0, 0);
      var hemi = new T.HemisphereLight(0xdcebff, 0x6b7280, 1.25), light = new T.DirectionalLight(0xffffff, 3), moon = new T.DirectionalLight(0x9db8ff, 0);
      moon.position.set(-280, 520, 260); sc.add(hemi, light, light.target, moon, moon.target);
      light.castShadow = true; light.shadow.mapSize.set(WIDE ? (mob ? 2048 : 4096) : (mob ? 1024 : 2048), WIDE ? (mob ? 2048 : 4096) : (mob ? 1024 : 2048));
      var lc = light.shadow.camera; lc.left = lc.bottom = -360; lc.right = lc.top = 360; lc.near = 10; lc.far = 1600; light.shadow.bias = -0.0006; light.shadow.normalBias = 0.5;   /* 대각선(354m)까지 덮는다 */
      var LSC = 800, MAXD = 900 * ZK;   /* 576 — LSC: 해 빛 거리, MAXD: 최대 줌 거리(넓게보기에서 늘어남) */
      function shadowSet() {
        var Rr = WIDE ? Math.ceil(HALF * 1.45 + 200) : 360 * ZK;
        lc.left = lc.bottom = -Rr; lc.right = lc.top = Rr; lc.near = 10; lc.far = WIDE ? Math.ceil(Rr * 2 + 1600) : 1600 * ZK; lc.updateProjectionMatrix();
        LSC = WIDE ? Math.max(800, Math.ceil(Rr * 1.25)) : 800 * ZK;
        R.shadowMap.needsUpdate = true;
      }
      shadowSet();
      function tex(c, rep) { var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; texs.push(t); dbg.texCount = texs.length; return t; }
      function cvs(n) { var c = document.createElement('canvas'); c.width = c.height = n; return c; }

      /* 유리창 — 한 장에 창 4칸 × 2층. 층수만큼 되풀이된다 */
      function glass(wall, pane, frame, lit) {
        var c = cvs(256), x = c.getContext('2d'); x.fillStyle = wall; x.fillRect(0, 0, 256, 256);
        for (var r = 0; r < 2; r++) for (var i = 0; i < 4; i++) {
          var X = i * 64 + 9, Y2 = r * 128 + 26, on = lit && (i + r * 3) % 4 === 1; if (lit === 'only' && !on) continue;
          x.fillStyle = frame; x.fillRect(X - 2, Y2 - 2, 50, 80); x.fillStyle = on ? '#ffd48a' : pane; x.fillRect(X, Y2, 46, 76); x.fillStyle = frame; x.fillRect(X + 22, Y2, 2, 76);
        }
        return tex(c, true);
      }
      var gC = cvs(1024), gx = gC.getContext('2d');
      (function () { var l = gx.createLinearGradient(0, 0, 1024, 1024); l.addColorStop(0, '#3d5a80'); l.addColorStop(1, '#2b4465'); gx.fillStyle = l; gx.fillRect(0, 0, 1024, 1024); })();
      var gT = tex(gC), G = new T.PlaneGeometry(HALF * 2, HALF * 2, SEG, SEG).rotateX(-Math.PI / 2), H = new Float32Array((SEG + 1) * (SEG + 1));
      var ground = new T.Mesh(G, new T.MeshLambertMaterial({ map: gT })); ground.receiveShadow = true; sc.add(ground);
      /* 건축 조감도 색 — 주거=크림 · 상업·근린=스카이블루/청록 · 업무·공공=슬레이트블루 · 기타=라이트그레이 · 대상=오렌지 */
      var CAT = {
        live: { wall: '#f2e6c9', pane: '#a4c5dc', frame: '#b59c78', roof: 0xd9c7a2, glow: .95 },
        shop: { wall: '#7fc4d5', pane: '#d9f1f6', frame: '#2e6f80', roof: 0x4f96a8, glow: 1.05 },
        biz: { wall: '#7d93b5', pane: '#bcd3ea', frame: '#324560', roof: 0x55698a, glow: .95 },
        etc: { wall: '#b8c1cd', pane: '#dde6ef', frame: '#6a7382', roof: 0x8d97a6, glow: .8 }
      };
      var mats = [], glow = [], MATS = {};
      function lam(o) { var m = new T.MeshLambertMaterial(o); mats.push(m); return m; }
      function rnd(n) { var s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); }
      /* 야경 불빛 — 검은 바탕에 창문 칸(4×2)마다 켜짐/꺼짐·커튼을 다르게. 유리창 격자와 같은 위치 */
      function lights(ck, v) {
        var c = cvs(256), x = c.getContext('2d'), prob = ck === 'own' ? .62 : ck === 'live' ? .36 : ck === 'shop' ? .42 : ck === 'biz' ? .36 : .22, seed = ck === 'live' ? 0 : ck === 'shop' ? 11 : ck === 'biz' ? 23 : ck === 'own' ? 37 : 51;   /* 577 — 불빛 밀도 30~40% (어두운 실루엣 위에 은은하게) */
        x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256);
        for (var r = 0; r < 2; r++) for (var i = 0; i < 4; i++) {
          if (rnd(i * 3.7 + r * 8.3 + v * 17.1 + seed) >= prob) continue;
          var X = i * 64 + 9, Y2 = r * 128 + 26, tone = ['#ffd27a', '#ffc266', '#ffe4ad', '#fff0c8'][(i + r * 2 + v + seed) % 4];
          x.fillStyle = tone; x.fillRect(X, Y2, 46, 76);
          if (rnd(i * 5.1 + r * 2.9 + v * 4.3 + seed) < .35) { x.fillStyle = 'rgba(70,36,0,.35)'; x.fillRect(X, Y2, 46, 16 + Math.floor(rnd(i + r + seed) * 26)); }
          x.fillStyle = '#000'; x.fillRect(X + 22, Y2, 2, 76);
        }
        return tex(c, true);
      }
      ['live', 'shop', 'biz', 'etc'].forEach(function (ck) {
        var K = CAT[ck], mapT = glass(K.wall, K.pane, K.frame);
        var m0 = lam({ map: mapT, emissive: 0xffffff, emissiveMap: lights(ck, 0), emissiveIntensity: 0, vertexColors: true });
        var m1 = lam({ map: mapT, emissive: 0xffffff, emissiveMap: lights(ck, 1), emissiveIntensity: 0, vertexColors: true });
        glow.push({ m: m0, k: K.glow, ph: 0 }, { m: m1, k: K.glow * 1.12, ph: 1 });
        MATS[ck] = { mats: [m0, m1], roof: lam({ color: K.roof }) };
      });
      var mM = lam({ map: glass('#ff7d1f', '#ffe7c4', '#b84800'), emissive: 0xffffff, emissiveMap: lights('own', 0), emissiveIntensity: 0, vertexColors: true });
      glow.push({ m: mM, k: 1.8 });
      var mT = lam({ color: 0xd95a00, emissive: 0x5a2200, emissiveIntensity: .35 });
      glow.push({ m: mT, k: .55, base: .35 });
      var mO = new T.MeshBasicMaterial({ color: 0xff6b00, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), mE = new T.LineBasicMaterial({ color: 0xffc08a });
      mats.push(mO, mE);
      var grp = new T.Group(), feats = null, top = 0; sc.add(grp);

      function xz(v) { return [(v[0] - lon) * mx, -(v[1] - lat) * 111132]; }
      function hAt(x, z) {
        var u = clamp((x + HALF) / (HALF * 2) * SEG, 0, SEG - .001), v = clamp((z + HALF) / (HALF * 2) * SEG, 0, SEG - .001), i = u | 0, j = v | 0, a = u - i, b = v - j, n = SEG + 1;
        return (H[j * n + i] * (1 - a) + H[j * n + i + 1] * a) * (1 - b) + (H[(j + 1) * n + i] * (1 - a) + H[(j + 1) * n + i + 1] * a) * b;
      }
      function rings(gm) {
        var c = (gm && gm.coordinates) || [], P = gm && gm.type === 'MultiPolygon' ? c : gm && gm.type === 'Polygon' ? [c] : [];
        return P.map(function (p) { return p.map(function (r) { r = r.map(xz); var a = r[0], b = r[r.length - 1]; if (a && a[0] === b[0] && a[1] === b[1]) r.pop(); return r; }).filter(function (r) { return r.length > 2; }); }).filter(function (p) { return p.length; });
      }
      var mine = (o.rings || []).map(function (r) { return r.map(xz); }).filter(function (r) { return r.length > 2; });
      function inMine(p) { var c = false; mine.forEach(function (r) { if (inRing(p[0], p[1], r)) c = !c; }); return c; }
      function tall(p, own) {
        var b = own && o.bldg || {}, h = +b.heit || +b.height || +p.height || +p.heit || 0, n = +b.grndFlrCnt || +b.grnd_flr || +p.grnd_flr || +p.grndFlrCnt || 0;
        return h > 0 ? { h: h, n: n || Math.max(1, Math.round(h / LV)), k: 'real' } : n > 0 ? { h: n * LV, n: n, k: 'guess' } : { h: 6, n: 2, k: 'none' };
      }
      function take(list) {
        var a = []; list.forEach(function (f) { var P = rings(f.geometry); if (!P.length) return; P.sort(function (x, y) { return area(y[0]) - area(x[0]); }); var m = mid(P[0][0]); a.push({ p: f.properties || {}, P: P, m: m, r: Math.hypot(m[0], m[1]), a: area(P[0][0]), k: kindOf(f.properties) }); });
        function big(F) { return a.filter(F).sort(function (x, y) { return y.a - x.a; })[0]; }
        var own = (o.pnu && big(function (b) { return String(b.p.pnu || '') === String(o.pnu); })) || big(function (b) { return inRing(0, 0, b.P[0][0]) && (!mine.length || inMine(b.m) || inMine([0, 0])); }) || big(function (b) { return inMine(b.m); }) || null;
        a = a.filter(function (b) { return b === own || (Math.abs(b.m[0]) <= HALF && Math.abs(b.m[1]) <= HALF); }).sort(function (x, y) { return x.r - y.r; });
        a.forEach(function (b) { b.t = tall(b.p, b === own); });
        dbg.total = a.length;
        if (WIDE) {      /* 576 — 넓게보기: 내 건물 · 고층 건물을 먼저 넣어 MAXB 에 밀려나지 않게 */
          var first = [], add1 = function (b) { if (b && first.indexOf(b) < 0) first.push(b); };
          add1(own);
          var rest = a.filter(function (b) { return first.indexOf(b) < 0; });
          var tallB = rest.filter(function (b) { return b.t.h >= 50; }).sort(function (x, y) { return y.t.h - x.t.h; }).slice(0, 70);
          var rest2 = rest.filter(function (b) { return tallB.indexOf(b) < 0; });
          a = first.concat(tallB, rest2).slice(0, 560);   /* 577 — 남산·롯데 넓게보기 2곳은 주변 건물 상한 560동(원거리 경량 블록) */
        } else {
          a = a.slice(0, MAXB); if (own && a.indexOf(own) < 0) a[a.length - 1] = own;
        }
        dbg.real = dbg.guess = dbg.none = 0; dbg.cats = { live: 0, shop: 0, biz: 0, etc: 0 }; a.forEach(function (b) { dbg[b.t.k]++; if (b !== own) dbg.cats[b.k] = (dbg.cats[b.k] || 0) + 1; }); dbg.nBldg = a.length; dbg.mine = own ? { h: own.t.h, floors: own.t.n, kind: own.t.k } : null;
        dbg.texRepeat = a.slice(0, 40).map(function (b) { return { floors: b.t.n, v: b.t.n / 2 }; }); return { list: a, own: own };
      }
      function solid(list, wall, roof, seed) {
        var p = [], uv = [], col = [], tp = [], sd = seed || 0;
        list.forEach(function (b, bi) {
          var tint = .84 + ((bi * 7 + sd * 2) % 5) * .05, jr = 1 + (((bi * 3 + sd) % 3) - 1) * .035, jb = 1 + (((bi * 5 + sd) % 3) - 1) * .035, u0 = rnd(bi * 3.7 + sd * 1.9), vo = (bi + sd) % 2;
          b.P.forEach(function (P) {
            var y0 = Infinity; P[0].forEach(function (v) { y0 = Math.min(y0, hAt(v[0], v[1])); }); var base = y0 - 1.5, y1 = y0 + b.t.h; b.top = Math.max(b.top || -1e9, y1);
            P.forEach(function (r, ri) {
              var s = 0; for (var i = 0, n = r.length; i < n; i++) s += r[i][0] * r[(i + 1) % n][1] - r[(i + 1) % n][0] * r[i][1];
              if ((s > 0) !== (ri > 0)) r = r.slice().reverse();      /* 바깥벽이 밖을 보게 */
              var u = u0; r.forEach(function (A, i) {
                var B = r[(i + 1) % r.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]) / 16, v0 = -1.5 / b.t.h * b.t.n / 2 + vo, v1 = b.t.n / 2 + vo;
                p.push(A[0], base, A[1], B[0], base, B[1], B[0], y1, B[1], A[0], base, A[1], B[0], y1, B[1], A[0], y1, A[1]);
                uv.push(u, v0, u + L, v0, u + L, v1, u, v0, u + L, v1, u, v1); [.62, .62, 1, .62, 1, 1].forEach(function (k) { col.push(k * tint * jr, k * tint, k * tint * jb); }); u += L;
              });
            });
            var V2 = P.map(function (r) { return r.map(function (v) { return new T.Vector2(v[0], v[1]); }); }), all = [].concat.apply([], P), F;
            try { if (T.ShapeUtils.area(V2[0]) < 0) { V2[0].reverse(); all = P[0].slice().reverse().concat([].concat.apply([], P.slice(1))); } F = T.ShapeUtils.triangulateShape(V2[0], V2.slice(1)); } catch (e) { F = []; }
            F.forEach(function (f) { [f[0], f[2], f[1]].forEach(function (i) { tp.push(all[i][0], y1, all[i][1]); }); });
          });
        });
        function mesh(pos, m, extra) { var gm = new T.BufferGeometry(); gm.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); if (extra) { gm.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); gm.setAttribute('color', new T.Float32BufferAttribute(col, 3)); } gm.computeVertexNormals(); var k = new T.Mesh(gm, m); k.castShadow = k.receiveShadow = true; grp.add(k); return k; }
        if (p.length) { var w = mesh(p, wall, true); if (tp.length) mesh(tp, roof); return w; }
      }
      /* 577 — 다리(교량): 오픈스트리트맵(Overpass) bridge=yes 도로·철도. 남산·롯데 넓게보기에서만 받는다. 받는 데 실패해도 나머지는 그대로 */
      var brs = null, osmTw = [], mDeck = lam({ color: 0xc4c9d1 }), mRoad = lam({ color: 0x4f5560 }), mRail = lam({ color: 0x6d6158 }), mPier = lam({ color: 0xaeb4bd });
      var mLamp = new T.MeshBasicMaterial({ color: 0xffcf7a, side: T.DoubleSide }); mats.push(mLamp);   /* 577 — 다리 난간·가로등 불빛(밤에 켜진다) */
      var OVP = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
      function overpass() {
        var bb = [box[1], box[0], box[3], box[2]].map(function (v) { return v.toFixed(6); }).join(','), hw = '^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|service|living_street|road|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link|footway|cycleway|pedestrian|path|track|busway)$';
        var Q = '[out:json][timeout:15];(way["bridge"]["bridge"!="no"]["highway"~"' + hw + '"](' + bb + ');way["bridge"]["bridge"!="no"]["railway"~"^(rail|subway|light_rail|tram|narrow_gauge|monorail)$"](' + bb + ');node["man_made"~"^(tower|mast)$"]["height"](' + bb + ');way["man_made"~"^(tower|mast)$"]["height"](' + bb + '););out tags geom;';
        function go(i) {
          var ac = g.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ac) ac.abort(); }, 16000);
          return fetch(OVP[i] + '?data=' + encodeURIComponent(Q), ac ? { signal: ac.signal } : {}).then(function (r) { clearTimeout(t); if (!r.ok) throw new Error('ovp' + r.status); return r.json(); })
            .catch(function (e) { clearTimeout(t); if (i + 1 < OVP.length && !dead) return go(i + 1); throw e; });
        }
        return go(0).then(function (j) { if (!dead) takeOsm((j && j.elements) || []); });
      }
      function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; }
      function takeOsm(E) {
        var B = [], TW = [];
        E.forEach(function (e) {
          var t = e.tags || {};
          if (e.type === 'way' && t.bridge && (t.highway || t.railway) && e.geometry && e.geometry.length > 1) {
            var pts = e.geometry.map(function (p) { return xz([p.lon, p.lat]); }), hwy = t.highway || '', rail = !!t.railway && !t.highway;
            var w = num(t.width) || (num(t.lanes) ? num(t.lanes) * 3.3 + 1.5 : 0) || (rail ? (t.railway === 'subway' ? 9 : 6) * Math.max(1, num(t.tracks) || 1) * (num(t.tracks) > 1 ? .7 : 1)
              : /^(motorway|trunk)$/.test(hwy) ? 13 : /^primary$/.test(hwy) ? 12 : /^secondary$/.test(hwy) ? 9.5 : /_link$/.test(hwy) ? 6.5 : /^tertiary$/.test(hwy) ? 8 : /^(footway|cycleway|pedestrian|path|track)$/.test(hwy) ? 3 : /^service$/.test(hwy) ? 4.5 : 6.5);
            clipLine(pts).forEach(function (seg) { if (seg.length > 1) B.push({ pts: seg, w: clamp(w, 2, 40), rail: rail, foot: /^(footway|cycleway|pedestrian|path)$/.test(hwy), layer: Math.max(1, Math.round(num(t.layer)) || 1), name: t.name || '' }); });
          } else if (/^(tower|mast)$/.test(t.man_made || '') && num(t.height) >= 30) {
            var ll = e.type === 'node' ? [e.lon, e.lat] : e.geometry && e.geometry.length ? e.geometry.reduce(function (s, p, i, a) { return [s[0] + p.lon / a.length, s[1] + p.lat / a.length]; }, [0, 0]) : null;
            if (ll) TW.push({ n: t['name:ko'] || t.name || (t.man_made === 'mast' ? '송신탑' : '탑'), lat: ll[1], lon: ll[0], h: Math.min(num(t.height), 650), type: 'tower', osm: 1 });
          }
        });
        brs = B; osmTw = TW; dbg.bridges = B.length; dbg.bridgeNames = B.map(function (b) { return b.name; }).filter(function (n, i, a) { return n && a.indexOf(n) === i; }).slice(0, 8);
        build();
      }
      function clipLine(pts) {      /* 500m 네모 안쪽만(선분 자르기) */
        var out = [], cur = [], L = -HALF, Hh = HALF;
        function inb(p) { return p[0] >= L && p[0] <= Hh && p[1] >= L && p[1] <= Hh; }
        for (var i = 0; i < pts.length - 1; i++) {
          var a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t0 = 0, t1 = 1, ok = true;
          [[-dx, a[0] - L], [dx, Hh - a[0]], [-dz, a[1] - L], [dz, Hh - a[1]]].forEach(function (pq) { if (!ok) return; var p = pq[0], q2 = pq[1]; if (p === 0) { if (q2 < 0) ok = false; return; } var r = q2 / p; if (p < 0) { if (r > t1) ok = false; else if (r > t0) t0 = r; } else { if (r < t0) ok = false; else if (r < t1) t1 = r; } });
          if (!ok) { if (cur.length > 1) out.push(cur); cur = []; continue; }
          var A = [a[0] + dx * t0, a[1] + dz * t0], Bp = [a[0] + dx * t1, a[1] + dz * t1];
          if (!cur.length) cur.push(A); cur.push(Bp);
          if (t1 < 1 || !inb(b)) { if (cur.length > 1) out.push(cur); cur = []; }
        }
        if (cur.length > 1) out.push(cur); return out;
      }
      function bridges() {
        if (!brs || !brs.length) return;
        var D = [], R2 = [], Q = [], S = [], F = [], Lm = [];
        function quad(arr, a, b, c, d) { arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]); }
        function box3(arr, cx, cz, y0, y1, hx, hz, ux, uz) {      /* 방향(ux,uz)을 따라 놓인 사각 기둥 */
          var vx = -uz, vz = ux, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (k) { return [cx + ux * hx * k[0] + vx * hz * k[1], cz + uz * hx * k[0] + vz * hz * k[1]]; });
          for (var i = 0; i < 4; i++) { var a = c[i], b = c[(i + 1) % 4]; quad(arr, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]); }
          quad(arr, [c[3][0], y1, c[3][1]], [c[2][0], y1, c[2][1]], [c[1][0], y1, c[1][1]], [c[0][0], y1, c[0][1]]);
        }
        brs.forEach(function (br) {
          /* 4m 간격으로 다시 찍기 */
          var p = [br.pts[0]]; for (var i = 1; i < br.pts.length; i++) { var a = br.pts[i - 1], b = br.pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 4)); for (var k = 1; k <= n; k++) p.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
          if (p.length < 2) return;
          var s = [0]; for (i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
          var Lt = s[s.length - 1]; if (Lt < 6) return;
          var yA = hAt(p[0][0], p[0][1]) + .5, yB = hAt(p[p.length - 1][0], p[p.length - 1][1]) + .5, C = (br.foot ? 4.5 : br.rail ? 6.5 : 6) * br.layer, ramp = Math.min(35, Lt * .3);
          var y = p.map(function (v, i) { var e = Math.min(s[i], Lt - s[i]); return Math.max(yA + (yB - yA) * s[i] / Lt, hAt(v[0], v[1]) + C * smooth(0, ramp, e)); });
          for (var pass = 0; pass < 2; pass++) y = y.map(function (v, i) { return i === 0 || i === y.length - 1 ? v : (y[i - 1] + v * 2 + y[i + 1]) / 4; });
          var hw = br.w / 2, th = br.foot ? .8 : 1.6, rh = br.foot ? 1.1 : 1.0, top = br.rail ? Q : R2;
          var N = p.map(function (v, i) { var a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l, dx / l, dz / l]; });
          for (i = 0; i < p.length - 1; i++) {
            var P0 = p[i], P1 = p[i + 1], n0 = N[i], n1 = N[i + 1], y0 = y[i], y1 = y[i + 1];
            var l0 = [P0[0] + n0[0] * hw, P0[1] + n0[1] * hw], r0 = [P0[0] - n0[0] * hw, P0[1] - n0[1] * hw], l1 = [P1[0] + n1[0] * hw, P1[1] + n1[1] * hw], r1 = [P1[0] - n1[0] * hw, P1[1] - n1[1] * hw];
            quad(top, [l0[0], y0, l0[1]], [l1[0], y1, l1[1]], [r1[0], y1, r1[1]], [r0[0], y0, r0[1]]);                         /* 노면 */
            quad(D, [r0[0], y0 - th, r0[1]], [r1[0], y1 - th, r1[1]], [l1[0], y1 - th, l1[1]], [l0[0], y0 - th, l0[1]]);       /* 밑면 */
            quad(D, [l0[0], y0 - th, l0[1]], [l1[0], y1 - th, l1[1]], [l1[0], y1 + rh, l1[1]], [l0[0], y0 + rh, l0[1]]);       /* 옆면+난간 */
            quad(D, [r1[0], y1 - th, r1[1]], [r0[0], y0 - th, r0[1]], [r0[0], y0 + rh, r0[1]], [r1[0], y1 + rh, r1[1]]);
            quad(Lm, [l0[0], y0 + rh, l0[1]], [l1[0], y1 + rh, l1[1]], [l1[0], y1 + rh + .18, l1[1]], [l0[0], y0 + rh + .18, l0[1]]);   /* 난간 위 불빛 줄 */
            quad(Lm, [r1[0], y1 + rh, r1[1]], [r0[0], y0 + rh, r0[1]], [r0[0], y0 + rh + .18, r0[1]], [r1[0], y1 + rh + .18, r1[1]]);
          }
          /* 가로등 — 24m마다 양쪽(보행교는 한쪽), 밤에 켜진다 */
          for (var dl = 8; dl < Lt - 4; dl += 24) {
            var jl = 0; while (jl < s.length - 1 && s[jl + 1] < dl) jl++;
            var fl2 = (dl - s[jl]) / ((s[jl + 1] - s[jl]) || 1), lx = p[jl][0] + (p[jl + 1][0] - p[jl][0]) * fl2, lz = p[jl][1] + (p[jl + 1][1] - p[jl][1]) * fl2, ly = y[jl] + (y[jl + 1] - y[jl]) * fl2, nn = N[jl];
            (br.foot ? [1] : [1, -1]).forEach(function (sd) {
              var px2 = lx + nn[0] * (hw - .4) * sd, pz2 = lz + nn[1] * (hw - .4) * sd, ph2 = br.foot ? 4 : 8;
              box3(F, px2, pz2, ly, ly + ph2, .18, .18, nn[2], nn[3]); box3(Lm, px2 - nn[0] * .5 * sd, pz2 - nn[1] * .5 * sd, ly + ph2 - .35, ly + ph2, .5, .3, nn[2], nn[3]);
            });
          }
          /* 교각 — 30m마다, 아래가 2.5m 넘게 비어 있을 때만 */
          for (var d = 15; d < Lt - 10; d += 30) {
            var j = 0; while (j < s.length - 1 && s[j + 1] < d) j++;
            var f = (d - s[j]) / ((s[j + 1] - s[j]) || 1), cx = p[j][0] + (p[j + 1][0] - p[j][0]) * f, cz = p[j][1] + (p[j + 1][1] - p[j][1]) * f, yd = y[j] + (y[j + 1] - y[j]) * f - th, gy = hAt(cx, cz);
            if (yd - gy > 2.5) box3(F, cx, cz, gy - 3, yd, Math.min(hw * .7, 7), 1.3, N[j][0], N[j][1]);
          }
          S.push(br);
        });
        function mk(arr, m, sh) { if (!arr.length) return; var gm = new T.BufferGeometry(); gm.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); gm.computeVertexNormals(); var k = new T.Mesh(gm, m); k.castShadow = sh; k.receiveShadow = true; grp.add(k); }
        mk(D, mDeck, true); mk(R2, mRoad, false); mk(Q, mRail, false); mk(F, mPier, true); mk(Lm, mLamp, false);
        dbg.bridgeDrawn = S.length;
      }

      function wipe() { grp.children.slice().forEach(function (c) { c.geometry.dispose(); grp.remove(c); }); }
      function build() {
        wipe(); top = 0;
        if (feats) {
          var others = feats.list.filter(function (b) { return b !== feats.own; });
          ['live', 'shop', 'biz', 'etc'].forEach(function (ck) {
            var sub = others.filter(function (b) { return b.k === ck; }); if (!sub.length) return;
            var M = MATS[ck];
            for (var v = 0; v < M.mats.length; v++) {
              var part = sub.filter(function (b, i) { return i % M.mats.length === v; });
              if (part.length) solid(part, M.mats[v], M.roof, v + 1);
            }
          });
          if (feats.own) { feats.own.top = null; var w = solid([feats.own], mM, mT, 3); if (w) grp.add(new T.LineSegments(new T.EdgesGeometry(w.geometry, 20), mE)); top = feats.own.top || 0; }
        }
        var bw = Math.max(.7, HALF / 420);      /* 576 — 넓게볼 때는 내 땅 경계 띠도 조금 굵게 보이게 */
        var b = []; mine.forEach(function (r) {       /* 내 땅 경계 — 땅을 따라 눕힌 오렌지 띠 */
          r.forEach(function (A, i) {
            var B = r[(i + 1) % r.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < .05) return; var n = Math.ceil(L / 3), ox = -(B[1] - A[1]) / L * bw, oz = (B[0] - A[0]) / L * bw;
            for (var k = 0; k < n; k++) { var a = k / n, c = (k + 1) / n, x0 = A[0] + (B[0] - A[0]) * a, z0 = A[1] + (B[1] - A[1]) * a, x1 = A[0] + (B[0] - A[0]) * c, z1 = A[1] + (B[1] - A[1]) * c, h0 = hAt(x0, z0) + .5, h1 = hAt(x1, z1) + .5;
              b.push(x0 - ox, h0, z0 - oz, x1 - ox, h1, z1 - oz, x1 + ox, h1, z1 + oz, x0 - ox, h0, z0 - oz, x1 + ox, h1, z1 + oz, x0 + ox, h0, z0 + oz); }
          });
        });
        if (b.length) { var gm = new T.BufferGeometry(); gm.setAttribute('position', new T.Float32BufferAttribute(b, 3)); grp.add(new T.Mesh(gm, mO)); }
        var pin = new T.Mesh(new T.ConeGeometry(5, 13, 4).rotateX(Math.PI), mO), at = feats && feats.own ? feats.own.m : [0, 0]; pin.position.set(at[0], (feats && feats.own ? top : hAt(0, 0)) + 13, at[1]); pin.scale.setScalar(Math.max(1, HALF / 300)); grp.add(pin);
        if (WIDE && brs && brs.length) bridges();   /* 577 — 넓게보기(남산·롯데)에서만 교량 입체 */
        applyWide();
        R.shadowMap.needsUpdate = true; info(); draw();
      }

      /* ---------- 576 — 넓게보기 전환 · 꼭대기와 그림자 끝에 맞춘 카메라 거리 ---------- */
      function applyWide() {
        var tl = [];
        if (feats) feats.list.forEach(function (b) { if (b.t.h > WIDE_H && (b === feats.own || Math.hypot(b.m[0], b.m[1]) <= 100)) tl.push({ x: b.m[0], z: b.m[1], h: b.t.h }); });
        if (tl.length) {
          dbg.maxH = Math.max.apply(null, tl.map(function (t) { return t.h; }));
          if (!WIDE) { expandWide(tl); return; }
          TALL = tl; autoFit();
        } else if (WIDE) autoFit();
      }
      function expandWide(tl) {
        if (dead) return;
        var nh = wideHalf(tl);
        WIDE = true; TALL = tl; HALF = Math.max(HALF, nh); GMAX = Math.max(GMAX, Math.max.apply(null, tl.map(function (t) { return t.h; }))); setBox(HALF);
        dbg.wide = true; dbg.half = HALF;
        var G2 = new T.PlaneGeometry(HALF * 2, HALF * 2, SEG, SEG).rotateX(-Math.PI / 2);
        ground.geometry.dispose(); ground.geometry = G2; G = G2; H = new Float32Array((SEG + 1) * (SEG + 1));
        dbg.satOk = false; dbg.demOk = false; dbg.sat = ''; dbg.relief = 0; feats = null;
        shadowSet(); build(); fetchAll(); autoFit();
      }
      function autoFit() {
        if (!WIDE || !TALL.length) return;
        var SH_AZ = 22.7 * RAD, kk = 2.2;   /* 동지 오후 2시 기준 그림자 방향(북동 22.7°) · 길이(높이×2.2) — 자동 순환 중에도 화면이 흔들리지 않게 고정 */
        var dx = Math.sin(SH_AZ), dz = -Math.cos(SH_AZ), pts = [];
        TALL.forEach(function (t) {
          var gy = hAt(t.x, t.z);
          pts.push([t.x, gy + t.h, t.z], [t.x, gy, t.z]);
          var Ls = t.h * kk, Lmax = 1e9;
          if (dx > 1e-4) Lmax = Math.min(Lmax, (HALF - 15 - t.x) / dx); else if (dx < -1e-4) Lmax = Math.min(Lmax, (-HALF + 15 - t.x) / dx);
          if (dz > 1e-4) Lmax = Math.min(Lmax, (HALF - 15 - t.z) / dz); else if (dz < -1e-4) Lmax = Math.min(Lmax, (-HALF + 15 - t.z) / dz);
          Ls = Math.max(0, Math.min(Ls, Lmax));
          var ex = t.x + dx * Ls, ez = t.z + dz * Ls;
          pts.push([ex, hAt(ex, ez), ez]);
        });
        var mnx = 1e9, mny = 1e9, mnz = 1e9, mxx = -1e9, mxy = -1e9, mxz = -1e9;
        pts.forEach(function (p) { mnx = Math.min(mnx, p[0]); mxx = Math.max(mxx, p[0]); mny = Math.min(mny, p[1]); mxy = Math.max(mxy, p[1]); mnz = Math.min(mnz, p[2]); mxz = Math.max(mxz, p[2]); });
        var cx = (mnx + mxx) / 2, cz = (mnz + mxz) / 2, midY = (mny + mxy) / 2, r = 40;
        pts.forEach(function (p) { r = Math.max(r, Math.hypot(p[0] - cx, p[1] - midY, p[2] - cz)); });
        var w = stage.clientWidth || 390, h = stage.clientHeight || 600;
        cam.aspect = w / h; cam.near = 1; cam.far = 60000; cam.updateProjectionMatrix();
        var e2 = V.el * RAD, a2 = V.az * RAD, vv = new T.Vector3(), cy = midY;
        function placeAt(d, ty) { cam.position.set(cx + d * Math.cos(e2) * Math.sin(a2), ty + d * Math.sin(e2), cz - d * Math.cos(e2) * Math.cos(a2)); cam.lookAt(cx, ty, cz); cam.updateMatrixWorld(); }
        function fitsAt(d, ty) { placeAt(d, ty); for (var i = 0; i < pts.length; i++) { vv.set(pts[i][0], pts[i][1], pts[i][2]).project(cam); if (Math.abs(vv.x) > .92 || Math.abs(vv.y) > .92 || vv.z > 1) return false; } return true; }
        function fitFor(ty) { var lo = 40, hi = Math.max(400, r * 6); while (hi < 40000 && !fitsAt(hi, ty)) hi *= 1.5; for (var it = 0; it < 20; it++) { var md = (lo + hi) / 2; if (fitsAt(md, ty)) hi = md; else lo = md; } return hi; }
        var dist = 1e9;
        for (var tq = 0; tq <= 6; tq++) { var ty2 = mny + (mxy - mny) * tq / 6, dd = fitFor(ty2); if (dd < dist - 1) { dist = dd; cy = ty2; } }
        CTR.set(cx, cy, cz);
        if (AUTO.on) V.dist = clamp(dist, 60, 20000);
        var dm = Math.max(V.dist, dist);
        MAXD = Math.max(900, Math.round(dm * 1.6));
        cam.near = clamp(V.dist * 0.01, 1, 60); cam.far = Math.max(5000, Math.round(dm * 2.4 + HALF * 2.4)); cam.updateProjectionMatrix();
        FOG.near = Math.max(700, Math.round(dm * 1.05)); FOG.far = Math.max(2200, Math.round(dm * 2.6 + HALF));
        dbg.fitDist = Math.round(dist); dbg.fitR = Math.round(r); dbg.maxDist = MAXD; dbg.auto = AUTO.on;
      }

      function info() {
        var a = [feats && feats.own ? '오렌지 건물 = 내 건물' + (dbg.mine.kind === 'real' ? '(' + dbg.mine.h.toFixed(1) + 'm)' : '(높이 추정)') : mine.length ? '오렌지 선 = 내 땅' : '오렌지 핀 = 내 주소'];
        if (feats) a.push(dbg.nBldg ? (dbg.total > dbg.nBldg ? '건물 ' + dbg.total + '동 중 가까운 ' + dbg.nBldg + '동' : '건물 ' + dbg.nBldg + '동') + (dbg.guess ? ' · 높이 추정 ' + dbg.guess + '동(층수×3.3m)' : '') + (dbg.none ? ' · 층수 자료 없음 ' + dbg.none + '동은 6m로 표시' : '') : '주변 건물 자료가 없습니다');
        else if (why.bldg) a.push('주변 건물 자료를 불러오지 못했습니다');
        if (WIDE && dbg.bridgeDrawn) a.push('다리(교량) ' + dbg.bridgeDrawn + '곳 — 오픈스트리트맵 교량 자료 · 한강 다리 난간 불빛');
        if (WIDE) a.push('넓게 보기 — 가장 높은 구조물 ' + Math.round(dbg.maxH || GMAX || 0) + 'm · 꼭대기와 그림자 끝이 한 화면에 들어오게 반경 ' + HALF + 'm로 맞췄습니다');
        a.push(dbg.demOk ? '고도 과장 ×1.5 · 그림자 배수는 평지 기준' : '지형 높낮이 없음(평평한 바닥)');
        hudIn.innerHTML = a.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + (feats ? '<span class="k3lg" aria-label="건물 색 안내"><i style="background:#f2e6c9"></i>주거<i style="background:#7fc4d5"></i>상업·근린<i style="background:#7d93b5"></i>업무·공공<i style="background:#ff6b00"></i>내 건물</span>' : ''); return a;
      }
      var skyC = ['#4a86cf', '#8bb8e4', '#d6ebfb'];
      var C = {
        sunLow: new T.Color('#ff8a3f'), sunHigh: new T.Color('#fff7ea'),
        hemiDay: new T.Color('#dcebff'), hemiNight: new T.Color('#5e76b8'), hemiWarm: new T.Color('#ffd7ad'),
        gndDay: new T.Color('#6b7280'), gndNight: new T.Color('#141c30')
      };
      function hex2rgb(h) { h = h.charAt(0) === '#' ? h.slice(1) : h; var n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
      function rgb2hex(c) { return '#' + c.map(function (v) { var s = Math.round(clamp(v, 0, 255)).toString(16); return s.length < 2 ? '0' + s : s; }).join(''); }
      function lerpRgb(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
      function smooth(e0, e1, x) { var t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); }
      function mixv(a, b, k) { return a + (b - a) * k; }
      function skyPrep(A) { return A.map(function (s) { return [s[0], hex2rgb(s[1]), hex2rgb(s[2]), hex2rgb(s[3])]; }); }
      /* 하늘 그라데이션 — 해 고도(°)에 따른 세 정지점: 맑은 낮 · 보라/주황 노을 · 딥네이비 밤 (아침은 살짝 분홍빛) */
      var SKYE = skyPrep([[-24, '#081128', '#0c1a3a', '#142345'], [-9, '#0b1633', '#152546', '#22335f'], [-3, '#182a5a', '#4b3f7e', '#a85a72'], [1, '#3a4f8e', '#94548c', '#ff8f55'], [6, '#5478b6', '#a08ab0', '#ffb377'], [14, '#4c85cd', '#8fb8e4', '#cfe6f8'], [28, '#4a86cf', '#8bb8e4', '#d6ebfb']]);
      var SKYM = skyPrep([[-24, '#081128', '#0c1a3a', '#142345'], [-9, '#0b1633', '#152546', '#263866'], [-3, '#1a2c5c', '#50447f', '#b56c7c'], [1, '#3d5492', '#a06490', '#ffa66a'], [6, '#577db9', '#a894b0', '#ffc48f'], [14, '#4c85cd', '#8fb8e4', '#cfe6f8'], [28, '#4a86cf', '#8bb8e4', '#d6ebfb']]);
      function skyAt(a, am) {
        var A = am ? SKYM : SKYE, i, k;
        if (a <= A[0][0]) return [rgb2hex(A[0][1]), rgb2hex(A[0][2]), rgb2hex(A[0][3])];
        if (a >= A[A.length - 1][0]) { k = A[A.length - 1]; return [rgb2hex(k[1]), rgb2hex(k[2]), rgb2hex(k[3])]; }
        for (i = 0; i < A.length - 1; i++) if (a <= A[i + 1][0]) { k = smooth(A[i][0], A[i + 1][0], a); return [rgb2hex(lerpRgb(A[i][1], A[i + 1][1], k)), rgb2hex(lerpRgb(A[i][2], A[i + 1][2], k)), rgb2hex(lerpRgb(A[i][3], A[i + 1][3], k))]; }
        return ['#4a86cf', '#8bb8e4', '#d6ebfb'];
      }
      function doSun() {
        var a = sun.alt, A = Math.max(a, .5) * RAD, Z = sun.az * RAD, k = clamp(a / 28, 0, 1), dayF = smooth(-4, 10, a), nightF = 1 - smooth(-6, 2.5, a), low = smooth(-1.5, 3, a), warm = smooth(-3, 2, a) * (1 - smooth(7, 18, a));
        light.position.set(LSC * Math.cos(A) * Math.sin(Z), LSC * Math.sin(A), -LSC * Math.cos(A) * Math.cos(Z));
        light.intensity = low * (.95 + 2.25 * k); light.color.copy(C.sunLow).lerp(C.sunHigh, smooth(2, 22, a));
        hemi.intensity = mixv(.36, .86 + .46 * k, dayF); hemi.color.copy(C.hemiNight).lerp(C.hemiDay, dayF).lerp(C.hemiWarm, warm * .45); hemi.groundColor.copy(C.gndNight).lerp(C.gndDay, dayF);
        moon.intensity = nightF * .8;
        if (WIDE) { var lw = .25 + .95 * nightF * (.72 + .28 * Math.sin((V.t / 1440) * Math.PI * 2 * 14)); mLamp.color.setRGB(Math.min(1, lw), Math.min(.82, lw * .72), Math.min(.52, lw * .42)); }   /* 577 — 다리 불빛이 흐른다 */
        var sw = .5 + .5 * Math.sin((V.t / 1440) * Math.PI * 2 * 4);   /* 577 — 광섬유 액자식 교대: 켜진 창과 꺼진 창이 6시간 주기로 서서히 바뀐다 */
        for (var i = 0; i < glow.length; i++) { var o = glow[i]; o.m.emissiveIntensity = (o.base || 0) + nightF * o.k * (o.ph == null ? 1 : (.4 + .6 * (o.ph ? 1 - sw : sw))); }
        skyC = skyAt(a, V.t < 720); stage.style.background = 'linear-gradient(' + skyC.join(',') + ')'; sc.fog.color.set(skyC[2]);
        dbg.night = +nightF.toFixed(3); dbg.day = +dayF.toFixed(3); dbg.alt = +a.toFixed(2); dbg.sunI = +light.intensity.toFixed(2); dbg.moonI = +moon.intensity.toFixed(2); dbg.sky = skyC.slice();
        dbg.emissive = { target: +mM.emissiveIntensity.toFixed(3), others: +glow[0].m.emissiveIntensity.toFixed(3) };
        if (WIDE) autoFit();
        R.shadowMap.needsUpdate = true; draw();
      }
      function aim() {
        var e = V.el * RAD, a = V.az * RAD, x, z, h;
        if (WIDE) {
          var cx = CTR.x, cy = CTR.y, cz = CTR.z;
          x = cx + V.dist * Math.cos(e) * Math.sin(a); z = cz - V.dist * Math.cos(e) * Math.cos(a); h = cy + V.dist * Math.sin(e);
          if (Math.abs(x) < HALF + 20 && Math.abs(z) < HALF + 20) h = Math.max(h, hAt(x, z) + 4);
          cam.position.set(x, h, z); cam.lookAt(cx, cy, cz);
        } else {
          var y = Math.min(top / 3, 15); x = V.dist * Math.cos(e) * Math.sin(a); z = -V.dist * Math.cos(e) * Math.cos(a); h = y + V.dist * Math.sin(e);
          if (Math.abs(x) < HALF + 20 && Math.abs(z) < HALF + 20) h = Math.max(h, hAt(x, z) + 4); cam.position.set(x, h, z); cam.lookAt(0, y, 0);
        }
        q('.k3n').firstChild.style.transform = 'rotate(' + (180 - V.az) + 'deg)';
      }
      function paint() { raf = 0; if (dead) return; aim(); R.render(sc, cam); dbg.renders++; if (!dbg.first) dbg.first = performance.now(); dbg.cam = [Math.round(cam.position.x), Math.round(cam.position.y), Math.round(cam.position.z)]; dbg.look = WIDE ? [Math.round(CTR.x), Math.round(CTR.y), Math.round(CTR.z)] : [0, Math.min(top / 3, 15) | 0, 0]; }
      function draw() { if (!raf && !dead) raf = requestAnimationFrame(paint); }
      function resize() { var w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (WIDE) autoFit(); draw(); }

      /* 한 손가락 = 돌리기 · 두 손가락 = 확대 */
      var P = {}, gap = 0;
      function spread() { var k = Object.keys(P); return k.length > 1 ? Math.hypot(P[k[0]][0] - P[k[1]][0], P[k[0]][1] - P[k[1]][1]) : 0; }
      el.addEventListener('pointerdown', function (e) { P[e.pointerId] = [e.clientX, e.clientY]; gap = spread(); try { el.setPointerCapture(e.pointerId); } catch (x) { } });
      el.addEventListener('pointermove', function (e) {
        var p = P[e.pointerId]; if (!p) return; var dx = e.clientX - p[0], dy = e.clientY - p[1]; P[e.pointerId] = [e.clientX, e.clientY];
        if (Object.keys(P).length > 1) { var s = spread(); if (gap && s) { V.dist = clamp(V.dist * gap / s, 60, MAXD); AUTO.on = false; } gap = s; } else { V.az = (V.az + dx * .4 + 360) % 360; V.el = clamp(V.el + dy * .3, 5, 85); }
        draw();
      });
      ['pointerup', 'pointercancel'].forEach(function (n) { el.addEventListener(n, function (e) { if (!P[e.pointerId]) return; delete P[e.pointerId]; gap = spread(); write(); }); });
      el.addEventListener('wheel', function (e) { e.preventDefault(); V.dist = clamp(V.dist * Math.exp(e.deltaY * .001), 60, MAXD); AUTO.on = false; draw(); later(); }, { passive: false });
      el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      el.addEventListener('keydown', function (e) {
        var k = { ArrowLeft: ['az', -6], ArrowRight: ['az', 6], ArrowUp: ['el', 4], ArrowDown: ['el', -4], '+': ['dist', -30], '-': ['dist', 30] }[e.key]; if (!k) return; e.preventDefault();
        V[k[0]] += k[1]; V.az = (V.az + 360) % 360; V.el = clamp(V.el, 5, 85); if (k[0] === 'dist') AUTO.on = false; V.dist = clamp(V.dist, 60, MAXD); draw(); later();
      });
      function lost(e) { e.preventDefault(); broke(); } el.addEventListener('webglcontextlost', lost);

      /* ---------- 위성 · 지형 · 건물 ---------- */
      function bldBox() { var bh = WIDE ? Math.min(HALF, 1000) : HALF, dA = bh / 111132, dO = bh / mx; return [lon - dO, lat - dA, lon + dO, lat + dA]; }   /* 577 — 남산·롯데 넓게보기는 반경 1km까지(기본은 250m 그대로) */
      function sat(src) {
        var key = (g.KTS_GOV && g.KTS_GOV.vwKey) || '', z = HALF > 400 ? 16 : 17;   /* 576 — 넓게보기(반경 400m 초과)에서는 위성 타일을 한 단계 넓게(z16) */
        return tiles(box, z, function (z, x, y) { return src === 'vw' ? 'https://api.vworld.kr/req/wmts/1.0.0/' + key + '/Satellite/' + z + '/' + y + '/' + x + '.jpeg' : 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/' + z + '/' + y + '/' + x; }, alive, tick).then(function (L) {
          if (dead) return true; if (L.some(function (t) { return !t[2]; })) { if (src === 'vw') return sat('esri'); throw new Error('sat'); }
          var X0 = tx(box[0], z), X1 = tx(box[2], z), Y0 = ty(box[3], z), Y1 = ty(box[1], z), sx = 1024 / (X1 - X0), sy2 = 1024 / (Y1 - Y0);
          var lg = gx.createLinearGradient(0, 0, 1024, 1024); lg.addColorStop(0, '#3d5a80'); lg.addColorStop(1, '#2b4465'); gx.fillStyle = lg; gx.fillRect(0, 0, 1024, 1024);
          L.forEach(function (t) { gx.drawImage(t[2], (t[0] - X0) * sx, (t[1] - Y0) * sy2, sx + .5, sy2 + .5); });
          gT.needsUpdate = true; dbg.satOk = true; dbg.sat = src; draw(); return true;
        });
      }
      function dem() {
        var m = Math.max(.0012, HALF / 111132 * .15), b = [box[0] - m, box[1] - m, box[2] + m, box[3] + m];
        return tiles(b, 15, function (z, x, y) { return 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/' + z + '/' + x + '/' + y + '.png'; }, alive, tick).then(function (L) {
          if (dead) return; var D = {}; L.forEach(function (t) { if (!t[2]) return; var c = cvs(256), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(t[2], 0, 0); D[t[0] + '/' + t[1]] = x.getImageData(0, 0, 256, 256).data; });
          function px(i, j) { var t = D[Math.floor(i / 256) + '/' + Math.floor(j / 256)]; if (!t) return NaN; var k = (((j % 256) * 256) + (i % 256)) * 4; return t[k] * 256 + t[k + 1] + t[k + 2] / 256 - 32768; }
          function at(x, z) { var u = tx(lon + x / mx, 15) * 256 - .5, v = ty(lat - z / 111132, 15) * 256 - .5, i = Math.floor(u), j = Math.floor(v), a = u - i, c = v - j; return (px(i, j) * (1 - a) + px(i + 1, j) * a) * (1 - c) + (px(i, j + 1) * (1 - a) + px(i + 1, j + 1) * a) * c; }
          var c0 = at(0, 0), n = SEG + 1, N = new Float32Array(n * n), lo = 1e9, hi = -1e9;
          for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) { var h = at(i / SEG * (HALF * 2) - HALF, j / SEG * (HALF * 2) - HALF); if (!isFinite(h) || !isFinite(c0)) throw new Error('dem'); lo = Math.min(lo, h); hi = Math.max(hi, h); N[j * n + i] = (h - c0) * UP; }
          H = N; var p = G.attributes.position; for (var k = 0; k < N.length; k++) p.setY(k, N[k]); p.needsUpdate = true; G.computeVertexNormals(); G.computeBoundingSphere(); dbg.demOk = true; dbg.relief = hi - lo; build();
        });
      }
      function fetchAll() {
        var bad = []; load.all = load.done = 0; why = {};
        var J = [];
        if (!dbg.satOk) J.push(sat('vw').catch(function () { dbg.satOk = false; bad.push('위성'); }));
        if (!dbg.demOk) J.push(dem().catch(function () { dbg.demOk = false; bad.push('지형'); }));
        if (WIDE && !brs) J.push(overpass().catch(function () { why.br = 1; }));   /* 577 — 남산·롯데만 교량 자료 */
        if (!feats) { tick(1, 0); J.push(buildings(bldBox()).then(function (f) { if (dead) return; feats = take(f); build(); }).catch(function () { why.bldg = 1; bad.push('건물'); }).then(function () { tick(0, 1); })); }
        Promise.all(J).then(function () {
          if (dead) return; build(); dbg.ready = performance.now(); stat.textContent = ''; q('[data-k=reload]').hidden = !bad.length; if (!bad.length) return;
          toast(bad.length > 1 ? bad.join('·') + ' 자료를 불러오지 못했습니다 — 받은 것만 보여 드립니다. 잠시 뒤 다시 불러오기' : bad[0] === '위성' ? '위성 자료를 불러오지 못해 그림자 지형만 보여 드립니다 — 잠시 뒤 다시 보기' : bad[0] === '지형' ? '지형 고도를 불러오지 못해 평평한 화면으로 보여 드립니다' : '주변 건물 자료를 불러오지 못했습니다 — 잠시 뒤 다시 불러오기');
        }).catch(broke);
      }
      resize(); build();
      return {
        size: resize, sun: doSun, fetch: fetchAll, info: info, sky: function () { return skyC; },
        canvas: function () { if (raf) cancelAnimationFrame(raf); paint(); return el; },
        free: function () {
          cancelAnimationFrame(raf); el.removeEventListener('webglcontextlost', lost); wipe(); G.dispose(); [ground.material].concat(mats).forEach(function (m) { m.dispose(); }); texs.forEach(function (t) { t.dispose(); });
          light.shadow.dispose(); R.dispose(); R.forceContextLoss(); el.remove(); dbg.disposed = true;
        }
      };
    }
  }

  var KTS = g.KTSDiag3D = { open: open, close: function () { if (cur) cur.api.close(); }, version: VER, solar: solar, say: say, _dbg: dbg };
})(window);
