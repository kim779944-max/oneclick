/* diag3d-v3.js — 1초 진단 실연결판(/diag/v3/) 전용 사본 (2026-12-22, diag3d-next.js 20261221c 기준)
 *  · 창 불빛 항상 약 35%만 켜짐(건물 묶음별 목표치), 켜진 창 약 1/3이 꺼지면 꺼진 창에서 같은 수가 켜져 지그재그로 옮겨 다님
 *  · 넓게보기(높이 100m 넘는 건물)일 때 건물 입체를 반경 1.4km까지, 최대 1,100동(가까운 곳 자세히 + 먼 곳은 높은 건물 위주)
 *  · (b) 사장님 확인 뒤: 롯데타워를 사진처럼(둥근 사각 붓 모양·네 모서리 이음선·두 갈래 분홍 꼭대기), 창 불빛 1.9배·크게,
 *        다리 난간 6m마다 화면 고정 크기 불빛 점(멀리서도 보임), 남산·롯데(200m 넘는 랜드마크)는 반경 1.8km까지 — 일반 주소는 그대로
 *  · (c) 사장님 야경 사진 6장: 롯데 꼭대기 16% 마름모 격자 조명(분홍·빨강·흰빛 순환), 몸통 층별 가로 불빛 띠·빨강 점, 모서리·면 가운데 흰 세로선,
 *        다리 색 대부분 주황·일부 파랑/보라, 남산·롯데 넓게보기에서 큰길(고속·간선) 18m마다 주황 가로등 점
 *  · (d) 롯데 자리 건물 자료 상자(내 건물 포함)·주황 역원뿔 숨김 → 한 동만, 남산·롯데는 내 땅이어도 실제 색, 낮엔 푸른 유리,
 *        다리 자료 가볍게(큰 다리만)·큰길은 따로 받기, 남산·롯데는 남남서에서 북쪽을 보고 가까운 다리까지 한 화면에
 *  · 기존 /diag/ · /kakao/ 의 diag3d.js · diag3d-next.js 는 그대로 둔다
 */
/* shared/diag3d-next.js — 시험판(diag/?d3=next 일 때만 불러온다 · 기존 shared/diag3d.js 는 그대로) — 571(045) 3D 일조·지형 블록 뷰 (독립 모듈 · 버튼을 누를 때만 불러온다)
 * 2026-12-21 (576) — 높이 100m 초과(공개 랜드마크·대상 건물)면 반경·카메라 거리를 자동 넓게 보기(꼭대기와 동지 오후 그림자 끝이 한 화면에) · 일반 필지 기본 화면 그대로(250m/420m)
 *       내 땅 위 랜드마크(롯데월드타워 등)를 내 건물 오렌지로 강조 · 넓게보기에서 MAXB 고층 우선순위 · 그림자·절두체·안개 범위 동시 확장 · 열자마자 자동 순환 유지
 * 2026-12-21(h) — 대표님 요청: 창 불빛 평균 절반쯤 · 켜진 창이 꺼지고 꺼진 창이 다른 색으로 켜지며 일부는 천천히 깜빡(1.1초마다 조금씩) · 남산타워 첨탑 끝까지 불빛
 * 2026-12-20 — 건축 조감도 색 구분(주거 크림·상업/근린 청록·업무/공공 슬레이트·대상 오렌지) + 24시간 자동 순환(36초/일, 열면 바로 재생)
 *       하늘·햇빛·그림자·달빛·창문 불빛(emissiveMap)이 시각에 따라 연속으로 바뀐다. 열면 자동 재생, 버튼·프리셋·슬라이더를 만지면 멈춘다.
 * 2026-12-20(c) — 대표님 요청 4+1가지
 *   ① 설명 글은 평소 숨김 → 화면을 톡 누르거나 ⓘ를 누르면 4초 떴다가 사라진다(세이캡처럼). 처음 다 불러왔을 때 한 번 보여 준다.
 *   ② ⛶ 넓게 보기 — 위 제목줄·아래 조작판을 숨기고 3D만 화면 가득(되면 브라우저 전체 화면까지). 작게/재생/시각만 떠 있다.
 *   ③ 밤 불빛 — 주변 건물 창문을 따뜻한 노랑·흰빛·푸른 TV빛·간판 네온으로 섞고 일부는 은은히 깜빡. 상가 1층엔 간판 띠. 내 건물 오렌지 강조는 그대로.
 *   ④ 다리 — 오픈스트리트맵 교량(bridge=yes) 도로·철도를 받아 지형 위에 뜬 상판·난간·교각으로 세운다. 높이 자료가 없어 양끝 땅높이를 잇고, 아래 땅에서 최소 6m(층마다) 띄운다.
 *   ⑤ 랜드마크 — N서울타워·롯데월드타워·63빌딩 등은 공개된 공식 높이로 바로잡는다. 건물 자료에 있으면 그 건물 높이를 보정하고, 없으면 따로 세운다. 탑은 탑 모양으로.
 * window.KTSDiag3D.open({ addr, lat, lon, pnu, rings, bldg }) → Promise<{ close }>
 *   내 주소 가운데 500m×500m — 위성(국토정보 → Esri) · 지형(terrarium) · 건물(LT_C_BLDGINFO) · 태양 그림자
 *   높이는 받은 값만. 없으면 층수×3.3m 「추정」, 층수도 없으면 6m로 세우고 화면에 그렇게 적는다. 없는 건물은 만들지 않는다.
 * 장면 좌표: 1 = 1m, x=동, y=위, z=남. 가운데 땅 높이 = 0.
 */
(function (g) {
  'use strict';
  if (g.KTSDiag3D) return;
  var VER = '20261223v3af', RAD = Math.PI / 180, HALF = 250, HALF0 = 250, LV = 3.3, SEG = 128, UP = 1.5, MAXB = 200, MAXB_W = 1100, NEAR_W = 450, DAY_MS = 36000, WIDE_H = 100;
  var NOTE = '※ 참고용 그림자 시뮬레이션 — 법적 일조권 판정이 아닙니다';
  var DIR = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
  var cur = null, dbg = {};
  /* 576 — 높이 100m 초과 자동 넓게보기: 공개된 공식 높이(위키백과 등) 랜드마크. 건물 자료에 있으면 높이를 보정하고 없으면 따로 세운다 */
  var LMK = [
    { n: 'N서울타워', lat: 37.551169, lon: 126.988228, h: 236.7, type: 'tower' },
    { n: '롯데월드타워', lat: 37.512500, lon: 127.102500, h: 555, type: 'bldg', r: [42, 13], seg: 8, shape: 'lotte' },
    { n: '63빌딩', lat: 37.519722, lon: 126.940278, h: 249, type: 'bldg', r: [30, 22], seg: 4, gold: 1, shape: '63' },
    { n: '부산타워', lat: 35.100800, lon: 129.032500, h: 120, type: 'tower' },
    { n: '대구 83타워', lat: 35.853300, lon: 128.566400, h: 202, type: 'tower' }
  ];
  /* 넓게보기 반경 — 가장 높은 구조물의 발밑부터 동지 오후 그림자 끝(높이×2.2)까지 + 여유 60m. 50m 단위 올림 */
  function wideHalf(list) {
    var m = HALF0;
    list.forEach(function (t) { m = Math.max(m, Math.hypot(t.x, t.z) + t.h * 2.2 + 60); });
    return Math.max(HALF0, Math.ceil(m / 50) * 50);
  }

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
      /* 576 — 한 번에 1,000동 상한을 채우면 네 갈래로 나눠 빈틈없이 받는다(넓게보기 반경에서 핵심 건물이 빠지지 않게) */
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
      + '#k3dWrap{position:fixed;inset:0;z-index:300;display:flex;flex-direction:column;background:#0a1224;color:#fff;font-family:inherit;text-align:left}#k3dWrap *,#k3dPrev *{box-sizing:border-box}'
      + '#k3dWrap button,#k3dPrev button{min-height:44px;margin:0;padding:0 12px;border:1px solid #33496d;border-radius:11px;background:#13213b;color:#fff;font:800 13.5px inherit;font-family:inherit;cursor:pointer}'
      + '#k3dWrap button[aria-pressed=true],#k3dWrap .hot,#k3dPrev .hot{background:#ff6b00;border-color:#ff6b00;color:#0a1224}'
      + '#k3dWrap :focus-visible,#k3dPrev :focus-visible{outline:3px solid #ffd48a;outline-offset:2px}'
      + '.k3t{display:flex;align-items:center;gap:10px;padding:6px 8px 6px 14px;background:#0a1224}.k3t b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14.5px}.k3t button{flex:0 0 auto}'
      + '.k3c{position:relative;flex:1;min-height:0;overflow:hidden;background:linear-gradient(#4a86cf,#8bb8e4,#d6ebfb)}.k3c canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab}'
      + '.k3h .k3lg i{display:inline-block;width:9px;height:9px;border-radius:2px;margin:0 3px 0 7px;vertical-align:-1px;box-shadow:0 0 0 1px rgba(255,255,255,.4)}.k3h .k3lg i:first-child{margin-left:0}'
      + '.k3h{position:absolute;left:10px;bottom:8px;max-width:calc(100% - 66px);pointer-events:none;font-size:11.5px;font-weight:700;line-height:1.45;opacity:0;transform:translateY(6px);transition:opacity .45s,transform .45s}.k3h.on{opacity:1;transform:none}.k3h span{display:table;margin-top:3px;padding:2px 8px;border-radius:7px;background:rgba(10,18,36,.78)}'
      + '.k3n{position:absolute;right:10px;top:10px;width:40px;height:40px;display:grid;place-items:center;border-radius:50%;background:rgba(10,18,36,.78);font-size:12px;font-weight:900;line-height:1.05;text-align:center;pointer-events:none}.k3n i{display:block;font-style:normal;color:#ff8a33}'
      + '.k3l{position:absolute;left:10px;top:10px;display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:800}.k3l span{padding:7px 11px;border-radius:9px;background:rgba(10,18,36,.82)}.k3l span:empty{display:none}'
      + '.k3s{padding:8px 10px calc(10px + env(safe-area-inset-bottom));background:#0a1224;border-top:1px solid #22324e}.k3p{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.k3p button{padding:0 2px;line-height:1.2}.k3p small{display:block;font-size:11px;font-weight:700}'
      + '.k3t2{display:flex;margin-top:6px}.k3t2 button{flex:1;padding:0 8px;letter-spacing:.1px}.k3s.min .k3t2{display:none}'
      + '.k3r{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:8px;margin-top:4px;font-size:12px;font-weight:800}.k3r output{display:block;text-align:center;font-size:15px;color:#ffb27a;line-height:1}.k3r input{width:100%;height:32px;margin:0;accent-color:#ff6b00}'
      + '.k3d{margin:4px 0 0;font-size:12.5px;font-weight:700;line-height:1.45;min-height:37px}.k3w{margin:3px 0 7px;font-size:11.5px;line-height:1.35;color:#c9d6e6}.k3b{display:grid;grid-template-columns:1fr 1.25fr auto;gap:6px}'
      + '.k3s.min .k3r,.k3s.min .k3w{display:none}.k3s.min .k3b{grid-template-columns:1fr}.k3s.min .k3b button:not([data-k=fold]){display:none}.k3s.min .k3d{min-height:0;margin:6px 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
      + '#k3dWrap .k3q{position:absolute;right:10px;bottom:10px;width:42px;min-height:42px;padding:0;border-radius:50%;background:rgba(10,18,36,.8);font-size:17px;line-height:1}'
      + '#k3dWrap .k3e{position:absolute;right:58px;top:10px;display:none;align-items:center;gap:6px}#k3dWrap .k3e button{min-height:40px;background:rgba(10,18,36,.82)}#k3dWrap .k3e output{padding:9px 10px;border-radius:9px;background:rgba(10,18,36,.82);font-size:13px;font-weight:900;color:#ffb27a}'
      + '#k3dWrap.wide .k3t,#k3dWrap.wide .k3s{display:none}#k3dWrap.wide .k3e{display:flex}#k3dWrap.wide .k3h{bottom:10px}'
      + '.k3x{position:absolute;inset:0;display:grid;place-content:center;gap:10px;padding:24px;background:#0f1c30;text-align:center;font-size:15px;font-weight:700;line-height:1.55}'
      + '#k3dPrev{position:fixed;inset:0;z-index:320;overflow-y:auto;padding:14px;background:#040912;color:#fff;text-align:center}#k3dPrev img{display:block;width:100%;max-width:560px;margin:0 auto 10px;border-radius:10px}#k3dPrev div{display:grid;gap:8px;max-width:560px;margin:0 auto}#k3dPrev p{margin:0;font-size:12.5px;line-height:1.45}'
      + '@media(min-width:900px){.k3s{padding:10px calc(50% - 360px) 12px}}'
      /* v3 — 대표님: 위아래 막대·조작판을 얇게, 3D 화면이 최대한 많이 보이게 */
      + '#k3dWrap .k3t{gap:6px;padding:2px 4px 2px 10px}#k3dWrap .k3t b{font-size:13px}#k3dWrap .k3t button{min-height:34px;padding:0 9px;font-size:12.5px}'
      + '#k3dWrap .k3s{padding:4px 8px calc(4px + env(safe-area-inset-bottom))}#k3dWrap .k3s button{min-height:34px;font-size:12.5px;border-radius:9px}'
      + '#k3dWrap .k3p{gap:4px}#k3dWrap .k3p small{display:none}#k3dWrap .k3t2{margin-top:4px}'
      + '#k3dWrap .k3r{margin-top:2px;gap:6px}#k3dWrap .k3r output{font-size:13px}#k3dWrap .k3r input{height:22px}'
      + '#k3dWrap .k3d{min-height:0;margin:3px 0 4px;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#k3dWrap .k3w{display:none}'
      + '@media(min-width:900px){#k3dWrap .k3s{padding:4px calc(50% - 360px) 6px}}';
    document.head.appendChild(s);
  }

  /* 068 — 명소는 정밀 3D(/landmark/…)로 연다. 해·그림자는 그 안에 합쳤다(069). 예전 일조 화면은 [해·그림자] 안의 [예전 일조 화면] 단추로 열린다 */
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
    var WIDE = false, PRIDE = false, AUTO = { on: true }, TALL = [], GMAX = 0, urlDist = false;   /* 576 — WIDE: 높이 100m 초과 자동 넓게보기, AUTO: 사용자가 직접 당기기 전까지 그림자 끝에 맞춰 거리 자동 조절 */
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

    /* 576 — 열기 전에 아는 높은 구조물: 건축물대장 높이 · 공개 랜드마크(LMK). 100m를 넘으면 처음부터 넓게보기 */
    (function () {
      var b = o.bldg || {}, bh = +b.heit || +b.height || 0;
      if (bh > WIDE_H) TALL.push({ x: 0, z: 0, h: bh, n: '내 건물' });
      LMK.forEach(function (k) {
        if (!(k.h > WIDE_H)) return;
        var dx = (k.lon - lon) * mx, dz = -(k.lat - lat) * 111132;
        if (Math.abs(dx) <= HALF0 - 5 && Math.abs(dz) <= HALF0 - 5) { TALL.push({ x: dx, z: dz, h: k.h, n: k.n }); if (k.h >= 200) PRIDE = true; }   /* v3 — 남산·롯데 같은 200m 넘는 랜드마크면 '자존심' 넓게보기 */
      });
      if (TALL.length) { WIDE = true; GMAX = Math.max.apply(null, TALL.map(function (t) { return t.h; })); HALF = Math.max(wideHalf(TALL), PRIDE ? 1800 : 0); setBox(HALF); }
      if (PRIDE && !new URLSearchParams(location.search).get('az')) { V.az = 200; V.el = 32; }   /* v3(d) — 남남서에서 북쪽(한강·다리)을 보도록 */
    })();

    var W = document.createElement('div'); W.id = 'k3dWrap'; W.setAttribute('role', 'dialog'); W.setAttribute('aria-modal', 'true'); W.setAttribute('aria-label', '3D 일조·지형 블록 뷰');
    W.innerHTML = '<div class="k3t"><b title="' + esc(o.addr) + '">' + esc(o.addr || '내 주소') + '</b><button type="button" data-k="wide" aria-label="3D를 화면 가득 넓게 보기">⛶ 넓게</button><button type="button" data-k="close" aria-label="3D 닫기">✕ 닫기</button></div>'
      + '<div class="k3c"><div class="k3l"><span role="status"></span><button type="button" data-k="reload" hidden>다시 불러오기</button></div><div class="k3n" aria-hidden="true"><div><i>▲</i>북</div></div><div class="k3h" aria-live="off"></div>'
      + '<button type="button" class="k3q" data-k="info" aria-label="설명 잠깐 보기">ⓘ</button>'
      + '<div class="k3e"><output aria-label="지금 시각"></output><button type="button" data-k="play" class="mini" aria-pressed="false" aria-label="24시간 자동변화">▶</button><button type="button" data-k="wide" aria-label="원래 크기로">⤡ 작게</button></div></div>'
      + '<div class="k3s"><div class="k3p">' + PRE.map(function (p) { return '<button type="button" data-d="' + p[1] + '" aria-pressed="false">' + p[0] + '<small>' + +p[1].slice(5, 7) + '.' + +p[1].slice(8) + '</small></button>'; }).join('') + '</div>'
      + '<div class="k3t2"><button type="button" data-k="play" aria-pressed="false">▶ 24시간 자동변화</button></div>'
      + '<div class="k3r"><span data-v="rise"></span><label><output></output><input type="range" step="1" aria-label="시각 (0~24시)"></label><span data-v="set"></span></div>'
      + '<p class="k3d" aria-live="polite"></p><p class="k3w">' + NOTE + '</p>'
      + '<div class="k3b"><button type="button" data-k="link">링크 복사</button><button type="button" class="hot" data-k="save">이미지/PDF 저장</button><button type="button" data-k="fold" aria-expanded="true">조작 접기 ▾</button></div></div>';
    document.body.appendChild(W); document.body.style.overflow = 'hidden';
    function q(s) { return W.querySelector(s); }
    var stage = q('.k3c'), rng = q('input'), hud = q('.k3h'), stat = q('.k3l span');

    /* ---------- 날짜·시각 ---------- */
    var sun;
    function setSun() {
      V.t = ((V.t % 1440) + 1440) % 1440;
      var s = solar(V.d, 720, lat, lon); sun = solar(V.d, V.t, lat, lon);
      rng.min = 0; rng.max = 1439; rng.step = 1; rng.value = Math.round(V.t); rng.setAttribute('aria-valuetext', hm(V.t));
      q('.k3r output').textContent = hm(V.t); q('.k3e output').textContent = hm(V.t); q('[data-v=rise]').textContent = '일출 ' + hm(s.rise); q('[data-v=set]').textContent = '일몰 ' + hm(s.set);
      q('.k3d').textContent = say(V.d, V.t, sun);
      var hit = false; W.querySelectorAll('[data-d]').forEach(function (b) { var y = !hit && b.dataset.d === V.d; hit = hit || y; b.setAttribute('aria-pressed', y); });
      dbg.sun = { alt: sun.alt, az: sun.az, rise: s.rise, set: s.set, d: V.d, t: V.t }; if (S) S.sun();
    }
    /* ---------- 24시간 자동 순환(36초에 24시간) — 열면 바로 재생, 버튼·프리셋·슬라이더를 만지면 멈춘다 ---------- */
    function setPlay(on) {
      V.play = !!on && !dead; clearTimeout(playT); playT = 0;
      W.querySelectorAll('[data-k=play]').forEach(function (b) { b.textContent = b.classList.contains('mini') ? (V.play ? '⏸' : '▶') : V.play ? '⏸ 일시정지' : '▶ 24시간 자동변화'; b.setAttribute('aria-pressed', V.play ? 'true' : 'false'); });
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

    /* ---------- 설명 글 — 평소 숨김, 누르면 잠깐(세이캡처럼) ---------- */
    function flash(ms) {
      if (dead || !hud.innerHTML) return; hud.classList.add('on'); dbg.hudOn = true; clearTimeout(flash.t);
      flash.t = setTimeout(function () { hud.classList.remove('on'); dbg.hudOn = false; }, ms || 4000);
    }
    /* ---------- 넓게 보기 — 제목줄·조작판을 숨기고 3D만 화면 가득(되면 브라우저 전체 화면까지) ---------- */
    var fsMine = false;
    function wide(on) {
      if (dead) return; on = !!on; W.classList.toggle('wide', on); dbg.wide = on;
      var fe = document.fullscreenElement || document.webkitFullscreenElement;
      if (on && !fe) { var rq = W.requestFullscreen || W.webkitRequestFullscreen; if (rq) try { var r = rq.call(W); fsMine = true; if (r && r.catch) r.catch(function () { fsMine = false; }); } catch (e) { fsMine = false; } }
      if (!on && fe === W) { var ex = document.exitFullscreen || document.webkitExitFullscreen; fsMine = false; if (ex) try { var r2 = ex.call(document); if (r2 && r2.catch) r2.catch(function () { }); } catch (e) { } }
      var f = W.querySelector(on ? '.k3e [data-k=wide]' : '.k3t [data-k=wide]'); if (f && W.contains(document.activeElement)) f.focus({ preventScroll: true });
      size(); setTimeout(size, 260);
    }
    function fsch() { var fe = document.fullscreenElement || document.webkitFullscreenElement; if (!fe && fsMine) { fsMine = false; if (W.classList.contains('wide')) wide(false); } else size(); }
    document.addEventListener('fullscreenchange', fsch); document.addEventListener('webkitfullscreenchange', fsch);

    function close() {
      if (dead) return; clearTimeout(flash.t); if (W.classList.contains('wide')) wide(false); document.removeEventListener('fullscreenchange', fsch); document.removeEventListener('webkitfullscreenchange', fsch);
      dead = true; V.play = false; clearTimeout(playT); playT = 0; write(true);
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
      else if (k === 'wide') wide(!W.classList.contains('wide'));
      else if (k === 'info') { if (hud.classList.contains('on')) { clearTimeout(flash.t); hud.classList.remove('on'); dbg.hudOn = false; } else flash(5000); }
      else if (k === 'map') { close(); var m = document.getElementById('kMapToggle'); if (m) { if (m.getAttribute('aria-expanded') !== 'true') m.click(); m.scrollIntoView({ block: 'center' }); } }
      else if (k === 'again') { var o2 = o; write(); var keep = location.search; close(); history.replaceState(history.state, '', location.pathname + keep + location.hash); open(o2); }
      else if (k === 'link') copy();
      else if (k === 'save') save();
      else if (k === 'fold') { var f = q('.k3s').classList.toggle('min'); b.textContent = f ? '조작 펼치기 ▴' : '조작 접기 ▾'; b.setAttribute('aria-expanded', !f); size(); }
      else if (k === 'reload' && S) { b.hidden = true; S.fetch(); }
    });
    rng.addEventListener('input', function () { if (V.play) setPlay(false); V.t = +rng.value; setSun(); later(); });
    function keys(e) {
      var pv = document.getElementById('k3dPrev'), box = pv || W;
      if (e.key === 'Escape') { e.stopPropagation(); if (pv) { pv.remove(); q('[data-k=save]').focus(); } else if (W.classList.contains('wide')) wide(false); else close(); }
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
    dbg = KTS._dbg = { box: box, nBldg: 0, real: 0, guess: 0, none: 0, demOk: null, satOk: null, sat: '', texCount: 0, texRepeat: [], mine: null, renders: 0, disposed: false, view: V, cats: { live: 0, shop: 0, biz: 0, etc: 0 }, play: false, night: 0, emissive: {}, wide: WIDE, auto: AUTO.on, half: HALF };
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
      el.tabIndex = 0; el.setAttribute('aria-label', '3D 화면 — 끌어서 돌리고 두 손가락으로 확대합니다. 톡 누르면 설명이 잠깐 보입니다'); stage.insertBefore(el, stage.firstChild);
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
      /* 야경 불빛 — 검은 바탕에 창문 칸(4×2)마다 켜짐/꺼짐·커튼을 다르게. 유리창 격자와 같은 위치
       *  (c) 한 가지 노란빛이 아니라 용도마다 섞는다 — 주거: 따뜻한 노랑·흰빛·푸른 TV빛, 상가: 흰빛+네온 간판색, 업무: 차가운 흰빛 */
      var TONES = {
        /* (d) 서울 야경 기준으로 차분하게 — 아파트는 따뜻한 주황·연노랑, 사무실은 흰·연노랑 형광등빛, 상가는 흰빛 위주에 간판 몇 곳만 */
        /* (f) 대표님 야경 사진 8장에서 뽑은 색 — 흰빛 #f0f0f0, 연살구 #f0d0b0, 베이지 #d0b090, 주황 #d09070·#d09050, 연보라흰 #d0d0f0, 하늘 #b0d0f0·#90b0d0, 파랑 #5090d0·#7090d0, 분홍 #f0d0d0 */
        live: ['#f0d0b0', '#d0b090', '#e8c49a', '#d09070', '#f2dcb8', '#d0b070', '#f0d0b0', '#d0d0f0'],
        shop: ['#f0f0f0', '#f0d0b0', '#d0b090', '#d0d0f0', '#f0d0d0', '#7090d0', '#d09050', '#b0d0f0', '#e8c49a'],
        biz: ['#f0f0f0', '#d0d0f0', '#b0d0f0', '#f0d0b0', '#e6eef8', '#d0d0b0'],
        etc: ['#d0b090', '#f0f0f0', '#d0d0f0', '#f0d0b0', '#d09070'],
        own: ['#ffd27a', '#ffc266', '#ffe4ad', '#fff0c8']
      };
      /* (h) 살아 있는 창 불빛 — 창 32칸(가로 8×세로 4)을 그린 512 그림을 2×2 타일로 덮는다(반복이 덜 보이게).
       *  밤이면 1.1초마다 그림 4장씩 돌아가며: 켜진 창 하나가 꺼지고, 꺼진 창 하나가 다른 색으로 켜지고, 정해진 창 1~2개는 천천히 깜빡인다.
       *  전체 켜진 비율은 건물 묶음마다 목표치(평균 절반쯤)를 지킨다. 내 건물(오렌지)은 그대로 둔다. */
      var WINS = [], winPtr = 0, winLast = 0, winGap = 1100;
      function winRect(k) { var i = k % 8, r = Math.floor(k / 8); return [(i % 4) * 64 + 9 + 256 * Math.floor(i / 4), (r % 2) * 128 + 26 + 256 * Math.floor(r / 2)]; }
      function winDraw(W, k) {
        var x = W.x, s = W.st[k], R = winRect(k), X = R[0], Y2 = R[1];
        x.globalAlpha = 1; x.fillStyle = '#000'; x.fillRect(X - 6, Y2 - 10, 58, 104);
        if (!s.on) return;      /* v3 — 켜진 창을 크게(창틀 바깥까지 번지게) 그려 멀리서도 보이게 */
        x.globalAlpha = s.dim * .55; x.fillStyle = s.tone; x.fillRect(X - 5, Y2 - 9, 56, 102);
        x.globalAlpha = s.dim; x.fillRect(X - 1, Y2 - 2, 48, 84); x.globalAlpha = 1;
        if (s.cur) { x.fillStyle = 'rgba(70,36,0,.3)'; x.fillRect(X, Y2, 46, s.cur); }
        x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(X + 22, Y2, 2, 76);
      }
      function pickTone(W, not) { for (var t = 0; t < 4; t++) { var c = W.A[Math.floor(Math.random() * W.A.length)]; if (c !== not) return c; } return W.A[0]; }
      function lights(ck, v, pr, still, pal) {
        var c = cvs(512), x = c.getContext('2d'), prob = pr != null ? pr : ck === 'own' ? .78 : ck === 'live' ? .52 : ck === 'shop' ? .66 : ck === 'biz' ? .5 : .32, seed = ck === 'live' ? 0 : ck === 'shop' ? 11 : ck === 'biz' ? 23 : ck === 'own' ? 37 : 51, A = pal || TONES[ck] || TONES.etc;
        x.fillStyle = '#000'; x.fillRect(0, 0, 512, 512);
        var W = { x: x, A: A, p: prob, st: [] };
        var onSet = {}, order = []; for (var k0 = 0; k0 < 32; k0++) order.push([rnd(k0 * 3.7 + v * 17.1 + seed), k0]); order.sort(function (a, b) { return a[0] - b[0]; });
        order.slice(0, Math.round(32 * prob)).forEach(function (o2) { onSet[o2[1]] = 1; });   /* v3 — 켜진 창 수를 목표 비율에 딱 맞춤 */
        for (var k = 0; k < 32; k++) {
          var on = !!onSet[k];
          W.st.push({ on: on, tone: ck === 'own' ? A[(k + v + seed) % A.length] : A[Math.floor(rnd(k * 9.1 + v * 13.3 + seed * 1.3) * A.length) % A.length], dim: .8 + rnd(k * 2.3 + v * 3.9 + seed) * .2,
            cur: rnd(k * 5.1 + v * 4.3 + seed) < .3 ? 16 + Math.floor(rnd(k + seed) * 26) : 0, blink: !still && prob > .05 && rnd(k * 7.3 + v * 1.9 + seed + 4) < .05 });
          winDraw(W, k);
        }
        var t = tex(c, true); t.repeat.set(.5, .5); W.t = t;
        if (!still && prob > 0) WINS.push(W);
        return t;
      }
      function winTick() {
        if (!WINS.length) return false;
        /* v3 — 자연스러운 지그재그: 그림마다 제각각(이번엔 쉬고, 다음엔 몇 개씩) 켜진 창이 꺼지면 꺼져 있던 곳에서 같은 수가 켜진다.
         *  새로 켜질 창은 절반쯤 이웃 창(같은 층 옆 칸) 근처에서 골라 세대·층 단위로 뭉쳐 켜지기도 한다. 켜진 비율(약 35%)은 그대로 */
        function shuf(A) { for (var i = A.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = A[i]; A[i] = A[j]; A[j] = t; } return A; }
        for (var n = 0; n < WINS.length; n++) {
          var W = WINS[n], S = W.st;
          S.forEach(function (s, k) { if (s.blink && Math.random() < .5) { s.on = !s.on; winDraw(W, k); } });
          if (Math.random() > .42) { W.t.needsUpdate = true; continue; }      /* 이번엔 이 그림은 쉼 — 모두 한꺼번에 바뀌지 않게 */
          var on = [], off = [];
          S.forEach(function (s, k) { if (!s.blink) (s.on ? on : off).push(k); });
          if (!on.length || !off.length) continue;
          var mx = Math.max(1, Math.round(on.length * .45)), sw = 1 + Math.floor(Math.random() * Math.random() * mx);
          shuf(on); var gone = on.slice(0, Math.min(sw, off.length));
          gone.forEach(function (a) { S[a].on = false; winDraw(W, a); });
          var pool = off.slice(), add = [];
          while (add.length < gone.length && pool.length) {
            var pick = -1;
            if (Math.random() < .5) {      /* 이웃 칸(같은 층 옆) — 뭉쳐 켜지기 */
              var base = add.length && Math.random() < .6 ? add[add.length - 1] : on[Math.floor(Math.random() * on.length)];
              var cand = [base - 1, base + 1].filter(function (c) { return c >= 0 && c < 32 && Math.floor(c / 8) === Math.floor(base / 8) && pool.indexOf(c) >= 0; });
              if (cand.length) pick = cand[Math.floor(Math.random() * cand.length)];
            }
            if (pick < 0) pick = pool[Math.floor(Math.random() * pool.length)];
            pool.splice(pool.indexOf(pick), 1); add.push(pick);
          }
          add.forEach(function (b) { var sb = S[b]; sb.on = true; sb.tone = pickTone(W, sb.tone); sb.dim = .8 + Math.random() * .2; sb.cur = Math.random() < .3 ? 16 + Math.floor(Math.random() * 26) : 0; winDraw(W, b); });
          W.t.needsUpdate = true;
        }
        dbg.winTicks = (dbg.winTicks || 0) + 1; return true;
      }
      ['live', 'shop', 'biz', 'etc'].forEach(function (ck, ci) {
        var K = CAT[ck], mapT = glass(K.wall, K.pane, K.frame), arr = [];
        /* 켜진 창 비율이 다른 4벌 — 환한 건물 · 보통 · 드문드문(일부 깜빡) · 거의 꺼진 건물. 건물마다 어느 벌인지 위치로 정해진다 */
        var PR = { live: [.47, .37, .27, .1], shop: [.5, .4, .28, .1], biz: [.48, .37, .25, .08], etc: [.37, .27, .17, .05] }[ck];   /* v3 — 대표님: 창 불빛 30~40%만(가중 평균 약 35%) */   /* (h) 평균 절반쯤 켜짐 */
        /* v3 — 건물마다 불빛 성격: 전부 흰빛(사무실 형광등) · 전부 주황(따뜻한 집) · 섞임(섞는 비율도 둘) — 멀리서도 건물별 색이 갈린다 */
        var PAL = { W: ['#f0f0f0', '#e6eef8', '#f4f6ff', '#eef2f6'], O: ['#d09050', '#d09070', '#e8a060', '#f0b070', '#e09a58'], M: TONES[ck] || TONES.etc, M2: ['#d09070', '#e8c49a', '#f0d0b0', '#d09050', '#f0f0f0', '#e8a060'] };
        var TC = ['W', 'O', 'M', 'W', 'M2', 'W', 'O', 'O'];   /* v(0~3)=켜짐 정도, +4 = 두 번째 성격 */
        for (var v = 0; v < 8; v++) {
          var m = lam({ map: mapT, emissive: 0xffffff, emissiveMap: lights(ck, v, PR[v % 4], false, PAL[TC[v]]), emissiveIntensity: 0, vertexColors: true });
          glow.push({ m: m, k: K.glow * 1.9 * [1.05, .95, .85, .7][v % 4], fl: 0, ph: ci * 1.7 + v }); arr.push(m);   /* v3 — 밤 창 불빛 세기 1.9배 */
        }
        MATS[ck] = { mats: arr, roof: lam({ color: K.roof }) };
      });
      var mM = lam({ map: glass('#ff7d1f', '#ffe7c4', '#b84800'), emissive: 0xffffff, emissiveMap: lights('own', 0, null, true), emissiveIntensity: 0, vertexColors: true });
      glow.push({ m: mM, k: 1.8 });
      var mT = lam({ color: 0xd95a00, emissive: 0x5a2200, emissiveIntensity: .35 });
      glow.push({ m: mT, k: .55, base: .35 });
      var mO = new T.MeshBasicMaterial({ color: 0xff6b00, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), mE = new T.LineBasicMaterial({ color: 0xffc08a });
      mats.push(mO, mE);
      var grp = new T.Group(), feats = null, top = 0, ownMark = null; sc.add(grp);
      /* ---------- (c) 간판 띠 · 다리 · 랜드마크 · 밤 깜빡임 ---------- */
      var nightNow = 0, idleT = 0, extra = [];      /* extra = 밤에 밝기가 바뀌는 재질 {m, day, night, fl, ph, hue} */
      function basic(o) { var m = new T.MeshBasicMaterial(o); mats.push(m); return m; }
      var mSign = [basic({ vertexColors: true, side: T.DoubleSide }), basic({ vertexColors: true, side: T.DoubleSide })];
      extra.push({ m: mSign[0], day: .42, night: .9 }, { m: mSign[1], day: .42, night: .9, fl: .35, ph: 2.1 });
      var NEON = ['#f0d0b0', '#d09050', '#f0f0f0', '#5090d0', '#f0d0d0', '#7090d0', '#d0b070', '#b0d0f0'];
      function c3(h) { var r = hex2rgb(h); return [r[0] / 255, r[1] / 255, r[2] / 255]; }
      /* 상가(근린·판매) 1층 간판 띠 — 벽에서 30cm 띄운 1m 높이 띠, 건물마다 색이 다르다 */
      function signs(list) {
        var P2 = [[], []], C2 = [[], []];
        list.forEach(function (b, bi) {
          if (b.k !== 'shop' || !(b.t.h >= 4.5) || rnd(bi * 1.37 + 5.1) < .45) return;      /* 상가 절반쯤만 간판 */
          var k = bi % 3 === 0 ? 1 : 0, col = c3(NEON[(bi * 5 + 3) % NEON.length]);
          b.P.forEach(function (P) {
            var r = P[0], y0 = Infinity; r.forEach(function (v) { y0 = Math.min(y0, hAt(v[0], v[1])); });
            var lo = y0 + 2.7, hi = y0 + 3.7, cx = 0, cz = 0; r.forEach(function (v) { cx += v[0] / r.length; cz += v[1] / r.length; });
            r.forEach(function (A, i) {
              var B = r[(i + 1) % r.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 2) return;
              var nx = -(B[1] - A[1]) / L, nz = (B[0] - A[0]) / L; if (nx * ((A[0] + B[0]) / 2 - cx) + nz * ((A[1] + B[1]) / 2 - cz) < 0) { nx = -nx; nz = -nz; }
              var ox = nx * .3, oz = nz * .3, ax = A[0] + ox, az = A[1] + oz, bx = B[0] + ox, bz = B[1] + oz;
              P2[k].push(ax, lo, az, bx, lo, bz, bx, hi, bz, ax, lo, az, bx, hi, bz, ax, hi, az);
              for (var j = 0; j < 6; j++) C2[k].push(col[0], col[1], col[2]);
            });
          });
        });
        var n = 0; [0, 1].forEach(function (k) {
          if (!P2[k].length) return; var gm = new T.BufferGeometry(); gm.setAttribute('position', new T.Float32BufferAttribute(P2[k], 3)); gm.setAttribute('color', new T.Float32BufferAttribute(C2[k], 3));
          grp.add(new T.Mesh(gm, mSign[k])); n += P2[k].length / 18;
        });
        dbg.signs = n;
      }

      /* 다리 — 오픈스트리트맵(Overpass) bridge=yes 도로·철도 + 높이(height) 붙은 탑. 받는 데 실패해도 나머지는 그대로 */
      var brs = null, osmTw = [], rds = [], mDeck = lam({ color: 0xc4c9d1 }), mRoad = lam({ color: 0x4f5560 }), mRail = lam({ color: 0x6d6158 }), mPier = lam({ color: 0xaeb4bd });
      var mLamp = basic({ color: 0xffcf7a, side: T.DoubleSide }); extra.push({ m: mLamp, day: .3, night: .75, c: [1, .55, .26] });
      /* v3 — 다리 옆선 물결 조명: 빛이 다리를 따라 왔다 갔다 흐르고, 다리마다 색이 다르며 천천히 바뀐다(밤에만, 셰이더 한 장) */
      var mWave = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
        uniforms: { uT: { value: 0 }, uN: { value: 0 } },
        vertexShader: 'attribute float aS; attribute float aH; varying float vS; varying float vH; void main(){ vS = aS; vH = aH; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform float uT; uniform float uN; varying float vS; varying float vH;'
          + 'vec3 hsv(float h, float s, float v){ vec3 k = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); return v * mix(vec3(1.0), k, s); }'
          + 'void main(){ float sw = sin(uT * 0.45 + vH * 6.2831); float ph = vS * 0.045 - uT * 1.6;'
          + ' float w = pow(0.5 + 0.5 * sin(ph), 5.0) + 0.6 * pow(0.5 + 0.5 * sin(ph * 0.53 + 1.7), 7.0);'
          + ' vec3 c = vec3(1.0, 0.52, 0.24); gl_FragColor = vec4(c * uN * (0.12 + 0.35 * w), 1.0); }' });   /* v3(e) — 옆선도 약한 전구색 */
      mats.push(mWave); extra.push({ m: mWave, wave: 1 });
      /* v3 — 다리 불빛 점: 화면에서 일정한 크기(멀리서도 보임), 물결처럼 흐르고 다리마다 색이 다름 */
      var mDot = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        uniforms: { uT: { value: 0 }, uN: { value: 0 }, uPx: { value: 4 * R.getPixelRatio() } },   /* v3(i) — 작은 전구 4px */
        vertexShader: 'attribute float aS; attribute float aH; uniform float uPx; varying float vS; varying float vH; void main(){ vS = aS; vH = aH; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = uPx; }',
        fragmentShader: 'uniform float uT; uniform float uN; varying float vS; varying float vH;'
          + 'vec3 hsv(float h, float s, float v){ vec3 k = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); return v * mix(vec3(1.0), k, s); }'
          + 'void main(){ vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.05, length(d)); float sw = sin(uT * 0.45 + vH * 6.2831); float ph = vS * 0.045 - uT * 1.6;'
          + ' float w = pow(0.5 + 0.5 * sin(ph), 4.0) + 0.6 * pow(0.5 + 0.5 * sin(ph * 0.53 + 1.7), 6.0);'
          + ' vec3 c = vec3(1.0, 0.52, 0.24); gl_FragColor = vec4(c * a * uN * (0.42 + 0.4 * w), 1.0); }' });   /* v3(i) — 사장님: 불빛은 약하게(약 2200K 전구색), 흐름은 은은하게 */   /* v3(e) — 붉은 기 도는 아주 약한 전구색(약 2200K), 흐름은 은은하게 */
      mats.push(mDot); extra.push({ m: mDot, wave: 1 });
      var mDotW = mDot.clone(); mDotW.fragmentShader = mDot.fragmentShader.replace('(0.42 + 0.4 * w)', '(0.28 + 0.3 * w)'); mDotW.uniforms.uPx.value = 3 * R.getPixelRatio(); mats.push(mDotW); extra.push({ m: mDotW, wave: 1 });   /* v3af — 산속 길은 약하게 */
      var mRefl = basic({ color: 0x000000, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending }); extra.push({ m: mRefl, day: 0, night: .3, c: [1, .52, .24] });   /* v3 — 다리 아래 물빛(밤에만) */   /* 사진 속 주황 가로등·다리 불빛 #d09050 */
      var OVP = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];   /* v3(l) — 공개 서버 하나 더 */
      function overpass() {
        var bb = [box[1], box[0], box[3], box[2]].map(function (v) { return v.toFixed(6); }).join(','), hw = '^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|service|living_street|road|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link|footway|cycleway|pedestrian|path|track|busway)$';
        if (PRIDE) hw = '^(motorway|trunk|primary|secondary|tertiary|motorway_link|trunk_link|primary_link|footway|cycleway)$';   /* v3(d) — 넓은 곳은 큰 다리만(가볍게) */
        var Q = '[out:json][timeout:25];(way["bridge"]["bridge"!="no"]["highway"~"' + hw + '"](' + bb + ');way["bridge"]["bridge"!="no"]["railway"~"^(rail|subway|light_rail|tram|narrow_gauge|monorail)$"](' + bb + ');' + (PRIDE ? '' : 'node["man_made"~"^(tower|mast)$"]["height"](' + bb + ');way["man_made"~"^(tower|mast)$"]["height"](' + bb + ');') + ');out tags geom;';   /* v3(l) — 넓은 곳은 다리만(가볍게) */
        function go(i) {
          var ac = g.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ac) ac.abort(); }, 12000);
          return fetch(OVP[i] + '?data=' + encodeURIComponent(Q), ac ? { signal: ac.signal } : {}).then(function (r) { clearTimeout(t); if (!r.ok) throw new Error('ovp' + r.status); return r.json(); })
            .catch(function (e) { clearTimeout(t); if (i + 1 < OVP.length && !dead) return go(i + 1); throw e; });
        }
        var CK = 'kts3d_ovp2_' + bb + (PRIDE ? '_w' : ''), cached = null; try { cached = JSON.parse(g.localStorage.getItem(CK) || 'null'); } catch (e) { cached = null; }
        if (cached && cached.t > Date.now() - 7 * 864e5 && cached.j) { var pc = Promise.resolve(cached.j); return pc.then(function (j) { if (!dead) { takeOsm((j && j.elements) || []); dbg.ovpCache = 1; if (AUTO.on && WIDE) autoFit(); } }); }   /* v3(g) — 7일 동안 다시 받지 않음 */
        return go(0).then(function (j) { try { if (j && j.elements && j.elements.length) g.localStorage.setItem(CK, JSON.stringify({ t: Date.now(), j: { elements: j.elements } })); } catch (e) { } return j; }).then(function (j) { if (!dead) { takeOsm((j && j.elements) || []); if (AUTO.on && WIDE) autoFit(); } });
      }
      /* v3(d) — 큰길 가로등 자료는 다리와 따로(실패해도 다리는 그대로) */
      function roadsOsm(bb) {      /* v3(l) — 큰길(올림픽대로·강변북로 등 고속·도시고속) 자료는 다리와 따로 받고 7일 보관. 다리 실패와 상관없이 받는다 */
        var OL = olympic(); if (OL.length) { rds = OL; dbg.roads = OL.length; build(); if (AUTO.on && WIDE) autoFit(); return; }   /* v3ac — 롯데 둘레는 내장 올림픽대로 두 줄만, 외부 서버를 기다리지 않는다 */
        if (roadsOsm.busy) return; roadsOsm.busy = 1;
        var CK2 = 'kts3d_rd1_' + bb, c2 = null; try { c2 = JSON.parse(g.localStorage.getItem(CK2) || 'null'); } catch (e) { c2 = null; }
        function use(j) { if (dead) return; var RD = []; ((j && j.elements) || []).forEach(function (e) { var t = e.tags || {}, one = t.oneway === 'yes' || t.oneway === '1' || /^motorway/.test(t.highway || '') ? 1 : t.oneway === '-1' ? -1 : 0; if (e.geometry && e.geometry.length > 1) clipLine(e.geometry.map(function (p) { return xz([p.lon, p.lat]); })).forEach(function (sg) { if (sg.length > 1) { sg.one = one; RD.push(sg); } }); }); rds = RD; dbg.roads = RD.length; build(); }
        if (c2 && c2.t > Date.now() - 7 * 864e5 && c2.j) { use(c2.j); return; }
        var Q2 = '[out:json][timeout:25];(way["highway"~"^(motorway|trunk|motorway_link)$"](' + bb + ');way["highway"]["name"~"(올림픽대로|강변북로|동부간선|분당수서)"](' + bb + '););out geom;';
        function go2(i) { var ac = g.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ac) ac.abort(); }, 12000);
          return fetch(OVP[i] + '?data=' + encodeURIComponent(Q2), ac ? { signal: ac.signal } : {}).then(function (r) { clearTimeout(tm); if (!r.ok) throw new Error('ovp'); return r.json(); }).catch(function (e) { clearTimeout(tm); if (i + 1 < OVP.length && !dead) return go2(i + 1); throw e; }); }
        go2(0).then(function (j) { try { if (j && j.elements && j.elements.length) g.localStorage.setItem(CK2, JSON.stringify({ t: Date.now(), j: { elements: j.elements } })); } catch (e) { } use(j); }).catch(function () { dbg.roads = -1; why.rd = 1; info(); });
      }
      function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; }
      /* v3(g) — 강 건너는 다리인지: 이름이 ○○대교·철교이거나, 길이 250m 넘는 다리 중 이름이 '…대로·…로·…길·고가·IC·JC'가 아닌 것(철도 다리 포함). 올림픽대로·강변북로 고가는 고정 가로등 */
      function flowOf(t, pts) {
        var bn = String(t['bridge:name'] || '').trim(), nm = String(t.name || '').trim();
        if (/(대교|철교|Bridge)/i.test(bn) || /(대교|철교|Bridge)/i.test(nm)) return true;
        var L = 0; for (var i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        if (L < 250) return false;
        if (/(대로|로|길|고가|고가도로|IC|JC|나들목|분기점)$/.test(bn || nm) && !t.railway) return false;
        return true;
      }
      /* v3(j) — 지도 자료(Overpass)가 안 오거나 다리 이름이 빠져도 롯데 주변 강 다리는 항상 켜지게 내장.
       *  v3ae — 실제 다리 자리의 가운데 선(남→북)과 폭. © OpenStreetMap contributors (ODbL), 2026-12-23 받음. 손으로 고치지 말 것 */
      var BUILTIN_BR = [
        { name: '잠실대교', pts: [[127.095802,37.518794],[127.095201,37.519638],[127.094604,37.520484],[127.093985,37.52132],[127.093351,37.522149],[127.092717,37.522978],[127.092083,37.523807],[127.091447,37.524635],[127.09081,37.525463],[127.090167,37.526288],[127.08953,37.527115],[127.088867,37.527929],[127.088238,37.528761]], w: 36, rail: false },
        { name: '잠실철교', pts: [[127.102725,37.522529],[127.102134,37.523517],[127.10152,37.524496],[127.100904,37.525475],[127.100285,37.526453],[127.099661,37.527428],[127.099037,37.528404],[127.098413,37.529379],[127.09779,37.530355],[127.097167,37.531331],[127.096543,37.532306],[127.095917,37.533281],[127.095263,37.534244]], w: 22, rail: true }
      ];
      function builtinBridges(have) {
        var out = [];
        BUILTIN_BR.forEach(function (k) {
          if ((have || []).some(function (b) { return String(b.name || '').indexOf(k.name) >= 0; })) return;
          var pts = k.pts.map(xz);
          clipLine(pts).forEach(function (seg) { if (seg.length > 1) out.push({ pts: seg, w: k.w, rail: k.rail, foot: false, layer: 2, name: k.name, flow: true, builtin: 1 }); });
        });
        return out;
      }
      /* v3ac — 올림픽대로 실제 좌표(청담~천호). 눈대중이 아니라 지도 자료 그대로이니 손으로 고치지 말 것.
       *  © OpenStreetMap contributors (ODbL), 2026-12-23 받음. 점 순서 = 차가 가는 방향 */
      var OLYMPIC = [
        [[127.120627,37.545037],[127.120152,37.544034],[127.119822,37.543273],[127.119425,37.542608],[127.119065,37.542161],[127.118262,37.541304],[127.117048,37.540334],[127.116058,37.539469],[127.115519,37.539019],[127.115251,37.538803],[127.11432,37.538044],[127.113663,37.537537],[127.11273,37.536745],[127.111971,37.536078],[127.111607,37.535749],[127.111326,37.535464],[127.111016,37.535109],[127.110858,37.53485],[127.110586,37.534459],[127.110276,37.533957],[127.110106,37.533636],[127.109964,37.533346],[127.109877,37.533138],[127.109813,37.532971],[127.109526,37.532034],[127.109366,37.531512],[127.109199,37.530954],[127.108858,37.530178],[127.108717,37.529918],[127.108244,37.529048],[127.107767,37.528453],[127.107555,37.528241],[127.106958,37.527645],[127.105467,37.526343],[127.105033,37.525952],[127.104836,37.525798],[127.10337,37.524566],[127.102593,37.523973],[127.101855,37.523484],[127.100704,37.522808],[127.099708,37.522199],[127.099471,37.522063],[127.098759,37.521651],[127.09812,37.521276],[127.097336,37.520826],[127.096213,37.520179],[127.095001,37.519458],[127.094528,37.519243],[127.093996,37.518994],[127.093172,37.518707],[127.091688,37.518263],[127.091343,37.518146],[127.090631,37.517903],[127.089741,37.517657],[127.088876,37.517449],[127.088293,37.517361],[127.087156,37.517213],[127.085927,37.517106],[127.084213,37.517],[127.083165,37.516952],[127.081823,37.516931],[127.080826,37.517036],[127.08001,37.517073],[127.07916,37.517182],[127.078369,37.517305],[127.077446,37.517477],[127.077153,37.51753],[127.076639,37.517625],[127.075638,37.517818],[127.074815,37.517966],[127.074459,37.518028],[127.074062,37.518112],[127.073701,37.518177],[127.07333,37.518243],[127.072955,37.518308],[127.072749,37.518337],[127.072556,37.518359],[127.072247,37.518382],[127.071891,37.518403],[127.071558,37.518419],[127.071324,37.51842],[127.071103,37.518412],[127.070829,37.518405],[127.070431,37.518408],[127.069884,37.518442],[127.06898,37.518483],[127.067322,37.518552],[127.067048,37.51857],[127.066775,37.518598],[127.066522,37.518638],[127.066274,37.518684],[127.066118,37.518729],[127.065857,37.518815],[127.065741,37.518857],[127.065614,37.518907],[127.065367,37.519028],[127.065145,37.51916],[127.064924,37.519302],[127.064729,37.519454],[127.064616,37.519563]],   /* 김포공항 방향 */
        [[127.065466,37.518493],[127.065799,37.518353],[127.065979,37.518315],[127.066241,37.518254],[127.068284,37.518175],[127.069858,37.518108],[127.07015,37.518078],[127.070368,37.518075],[127.070612,37.518091],[127.070974,37.518133],[127.071236,37.518165],[127.071503,37.51819],[127.071771,37.5182],[127.071977,37.518194],[127.07218,37.518174],[127.072417,37.518146],[127.072744,37.518088],[127.073304,37.517983],[127.073842,37.517876],[127.074429,37.517764],[127.075904,37.517462],[127.077578,37.517138],[127.078699,37.516938],[127.079279,37.516853],[127.079781,37.516798],[127.080411,37.516739],[127.081199,37.516688],[127.081815,37.516658],[127.082394,37.516645],[127.083257,37.516658],[127.08428,37.516713],[127.085362,37.516789],[127.08768,37.516977],[127.088748,37.517122],[127.089427,37.517285],[127.089912,37.517415],[127.090515,37.5176],[127.091257,37.517831],[127.091998,37.518063],[127.093669,37.518589],[127.094413,37.518849],[127.095006,37.519082],[127.095383,37.519241],[127.096195,37.519692],[127.097358,37.520338],[127.098558,37.521037],[127.098862,37.521217],[127.099988,37.521827],[127.100297,37.522002],[127.102577,37.523449],[127.103073,37.523813],[127.103776,37.524404],[127.104946,37.5254],[127.105952,37.526383],[127.106275,37.526704],[127.106634,37.527061],[127.106916,37.527283],[127.107244,37.527558],[127.107717,37.528019],[127.109162,37.529515],[127.109384,37.529769],[127.109508,37.52993],[127.109593,37.530067],[127.109651,37.530188],[127.109741,37.530391],[127.10981,37.53057],[127.10989,37.530797],[127.109949,37.531031],[127.109983,37.53125],[127.110014,37.531608],[127.110038,37.531914],[127.110111,37.532625],[127.110155,37.532879],[127.110203,37.533102],[127.110268,37.533321],[127.110365,37.533584],[127.110501,37.533865],[127.110665,37.53419],[127.110821,37.534452],[127.111032,37.534776],[127.111157,37.534949],[127.111291,37.535099],[127.111457,37.535265],[127.111693,37.535489],[127.11197,37.535737],[127.112253,37.535964],[127.112706,37.536323],[127.113058,37.53662],[127.114098,37.53743],[127.115028,37.538211],[127.11543,37.538546],[127.115748,37.538808],[127.11651,37.539412],[127.117802,37.540516],[127.118308,37.540956],[127.118741,37.541387],[127.119179,37.541905],[127.11968,37.542569],[127.120057,37.543161],[127.120668,37.544381],[127.120954,37.544989]]    /* 하남 방향 */
      ];
      /* v3af — 남산타워 둘레: 소월로(양방향 두 줄)와 남산공원길(산속 한 줄, 약하게). 실제 좌표이니 손으로 고치지 말 것.
       *  © OpenStreetMap contributors (ODbL), 2026-12-23 받음(2m 안쪽으로 점만 솎음) */
      var NAMSAN_RD = [
        { pts: [[126.975495,37.560398],[126.975675,37.56029],[126.975732,37.560191],[126.975709,37.559227],[126.975733,37.559054],[126.976324,37.557678],[126.976446,37.556803],[126.976679,37.55637],[126.976971,37.55595],[126.976893,37.555897],[126.976644,37.555475],[126.976623,37.555225],[126.97765,37.55471],[126.978729,37.554082],[126.97883,37.55399],[126.978865,37.55389],[126.978882,37.5535],[126.979005,37.553199],[126.979483,37.552771],[126.980011,37.55242],[126.980283,37.55226],[126.980586,37.552154],[126.981763,37.552237],[126.981996,37.55221],[126.982688,37.551622],[126.983374,37.550754],[126.983468,37.550589],[126.983541,37.550417],[126.983765,37.54932],[126.984343,37.5484],[126.984414,37.547987],[126.984394,37.547169],[126.984486,37.546994],[126.985301,37.546544],[126.985632,37.546399],[126.985806,37.546342],[126.987391,37.546028],[126.987808,37.54604],[126.988605,37.546218],[126.988877,37.546238],[126.989166,37.546174],[126.989499,37.546005],[126.990197,37.545532],[126.990348,37.545398],[126.990972,37.544417],[126.991127,37.54428],[126.991189,37.544117],[126.991159,37.543688],[126.991198,37.54332],[126.991305,37.543027],[126.991479,37.542824],[126.991865,37.542674],[126.993088,37.542654],[126.993528,37.542597],[126.994465,37.542249],[126.995295,37.542104],[126.995578,37.541971],[126.996291,37.541544],[126.996815,37.541161],[126.997116,37.541042],[126.997489,37.540961],[126.997767,37.54092],[126.998176,37.540956],[126.998499,37.541053],[126.998892,37.541246],[127.000237,37.542377],[127.001458,37.543164],[127.002231,37.543882],[127.002367,37.544114],[127.002423,37.544352],[127.00261,37.545524],[127.002574,37.545765]], dim: 0 },
        { pts: [[126.99888,37.550799],[126.998822,37.550245],[126.998787,37.550168],[126.998571,37.549993],[126.998512,37.549882],[126.998829,37.549281],[126.999343,37.547696],[126.99937,37.547437],[126.9993,37.547161],[126.999232,37.547055],[126.9989,37.54678],[126.998652,37.546069],[126.998482,37.545923],[126.998295,37.545823],[126.998044,37.545458],[126.998034,37.545381],[126.997711,37.545154],[126.997316,37.54477],[126.996826,37.544393],[126.996693,37.544357],[126.99653,37.544356],[126.996338,37.544427],[126.996062,37.545017],[126.995933,37.545188],[126.994452,37.545707],[126.994094,37.545777],[126.994017,37.545839],[126.993866,37.546098],[126.993808,37.546138],[126.993694,37.546194],[126.993342,37.54628],[126.99322,37.546356],[126.993236,37.546823],[126.993595,37.547347],[126.993653,37.547518],[126.993143,37.548768],[126.993178,37.549271],[126.992785,37.549719],[126.992406,37.55009],[126.991716,37.550377],[126.991219,37.550867],[126.990946,37.551056],[126.990729,37.551068],[126.990275,37.551226],[126.989855,37.551226],[126.989369,37.551044],[126.988721,37.550683],[126.98842,37.550429],[126.987732,37.549947],[126.98759,37.549796],[126.987496,37.549617],[126.98745,37.549303],[126.987579,37.54866],[126.987565,37.548469],[126.987486,37.548368],[126.987386,37.548305],[126.987102,37.548226],[126.986948,37.548224],[126.986856,37.54825],[126.986772,37.548329],[126.986428,37.54888],[126.9855,37.549493],[126.984959,37.549788],[126.984885,37.549941],[126.985069,37.550446],[126.985094,37.550542],[126.985065,37.550618],[126.984532,37.550951],[126.984164,37.551392],[126.983507,37.551632],[126.98257,37.55222],[126.982231,37.552295],[126.981996,37.55221]], dim: 1 },
        { pts: [[126.998383,37.550775],[126.997805,37.550815],[126.997585,37.550902],[126.997417,37.551151],[126.997421,37.551304],[126.997866,37.552244],[126.998384,37.553231],[126.998491,37.554034],[126.998588,37.554258],[126.999443,37.554547],[126.999739,37.554683],[126.99994,37.554838],[127.000275,37.555206],[127.000337,37.555338],[127.000341,37.555464],[127.00029,37.555532],[127.000073,37.55563],[126.999233,37.555765],[126.998689,37.555755],[126.998506,37.555702],[126.998198,37.555519],[126.997785,37.55516],[126.99745,37.554936],[126.997412,37.554811],[126.99745,37.554407],[126.997431,37.553586],[126.997495,37.553023],[126.997294,37.552512],[126.997128,37.552306],[126.996296,37.551789],[126.996122,37.551736],[126.995907,37.55177],[126.995712,37.551887],[126.995248,37.552259],[126.995092,37.552281],[126.994781,37.552253],[126.994604,37.5523],[126.994515,37.552412],[126.994518,37.552555],[126.994641,37.552953],[126.994649,37.553114],[126.994585,37.553382],[126.99444,37.553478],[126.994207,37.553512],[126.994065,37.553588],[126.993989,37.553744],[126.994078,37.55425],[126.993995,37.55436],[126.993874,37.554449],[126.993689,37.554506],[126.993086,37.554594],[126.991522,37.555268],[126.991423,37.555419],[126.991438,37.555545],[126.991948,37.55641],[126.991973,37.556576],[126.991938,37.556772],[126.991822,37.556891],[126.991514,37.557031],[126.991369,37.557033],[126.991232,37.556982],[126.990862,37.556734],[126.99074,37.556721],[126.990348,37.556876],[126.990152,37.556895],[126.989854,37.556752],[126.989647,37.556574],[126.989481,37.556521],[126.98907,37.556502],[126.988912,37.556418],[126.988312,37.555373],[126.988233,37.55526],[126.988159,37.555215],[126.987982,37.555178],[126.987817,37.555272],[126.987714,37.555653],[126.987619,37.555789],[126.987395,37.55587],[126.987008,37.555876],[126.986716,37.555765],[126.986627,37.555644],[126.986626,37.555332],[126.986563,37.555215],[126.986437,37.555192],[126.986311,37.5552],[126.98622,37.555263],[126.985965,37.555595],[126.985654,37.555793],[126.985429,37.555837],[126.985346,37.555816],[126.985267,37.555707],[126.98508,37.555554],[126.984844,37.555546],[126.984519,37.555611],[126.984378,37.555588],[126.984297,37.555492],[126.98414,37.555089],[126.983811,37.554857],[126.983722,37.554688],[126.983613,37.554578],[126.983333,37.554497],[126.983123,37.554527]], dim: 1 }
      ];
      function olympic() {
        var out = []; OLYMPIC.forEach(function (k) { clipLine(k.map(xz)).forEach(function (sg) { if (sg.length > 1) { sg.one = 1; out.push(sg); } }); }); NAMSAN_RD.forEach(function (k) { clipLine(k.pts.map(xz)).forEach(function (sg) { if (sg.length > 1) { sg.one = k.dim; sg.dim = k.dim; out.push(sg); } }); }); return out;
      }
      function takeOsm(E) {
        var B = [], TW = [], RD = [];
        E.forEach(function (e) {
          var t = e.tags || {};
          if (e.type === 'way' && t.bridge && (t.highway || t.railway) && e.geometry && e.geometry.length > 1) {
            var pts = e.geometry.map(function (p) { return xz([p.lon, p.lat]); }), hwy = t.highway || '', rail = !!t.railway && !t.highway;
            var w = num(t.width) || (num(t.lanes) ? num(t.lanes) * 3.3 + 1.5 : 0) || (rail ? (t.railway === 'subway' ? 9 : 6) * Math.max(1, num(t.tracks) || 1) * (num(t.tracks) > 1 ? .7 : 1)
              : /^(motorway|trunk)$/.test(hwy) ? 13 : /^primary$/.test(hwy) ? 12 : /^secondary$/.test(hwy) ? 9.5 : /_link$/.test(hwy) ? 6.5 : /^tertiary$/.test(hwy) ? 8 : /^(footway|cycleway|pedestrian|path|track)$/.test(hwy) ? 3 : /^service$/.test(hwy) ? 4.5 : 6.5);
            clipLine(pts).forEach(function (seg) { if (seg.length > 1) B.push({ pts: seg, w: clamp(w, 2, 40), rail: rail, foot: /^(footway|cycleway|pedestrian|path)$/.test(hwy), layer: Math.max(1, Math.round(num(t.layer)) || 1), name: t['bridge:name'] || t.name || '', flow: flowOf(t, pts) }); });   /* v3(f) — 흐르는 불빛은 강 건너는 다리(○○대교·철교)만, 올림픽대로 같은 고가도로는 고정 가로등 */
          } else if (e.type === 'way' && !t.bridge && /^(motorway|trunk|primary)$/.test(t.highway || '') && e.geometry && e.geometry.length > 1) {
            clipLine(e.geometry.map(function (p) { return xz([p.lon, p.lat]); })).forEach(function (seg) { if (seg.length > 1) RD.push(seg); });   /* v3(c) — 큰길 가로등 줄 */
          } else if (/^(tower|mast)$/.test(t.man_made || '') && num(t.height) >= 30) {
            var ll = e.type === 'node' ? [e.lon, e.lat] : e.geometry && e.geometry.length ? e.geometry.reduce(function (s, p, i, a) { return [s[0] + p.lon / a.length, s[1] + p.lat / a.length]; }, [0, 0]) : null;
            if (ll) TW.push({ n: t['name:ko'] || t.name || (t.man_made === 'mast' ? '송신탑' : '탑'), lat: ll[1], lon: ll[0], h: Math.min(num(t.height), 650), type: 'tower', osm: 1 });
          }
        });
        if (PRIDE) B = B.concat(builtinBridges(B));   /* v3(j) — 자료에 없으면 내장 다리로 */
        brs = B; osmTw = TW; dbg.bridges = B.length; dbg.bridgeNames = B.map(function (b) { return b.name; }).filter(function (n, i, a) { return n && a.indexOf(n) === i; }).slice(0, 8);
        var old = marks; marks = makeMarks(); marks.forEach(function (m) { old.forEach(function (o2) { if (o2.L === m.L) { m.found = o2.found; m.b = o2.b; if (o2.snap) { m.x = o2.x; m.z = o2.z; m.snap = 1; } } }); });
        dbg.marks = marks.map(function (m) { return { n: m.L.n, h: m.L.h, type: m.L.type, found: m.found }; }); build();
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
      /* v3(c) — 남산·롯데 넓게보기: 큰길(고속·간선) 따라 18m마다 주황 가로등 점(화면 고정 크기, 밤에만) */
      var mStreet = new T.PointsMaterial({ color: 0x000000, size: 3.2 * R.getPixelRatio(), sizeAttenuation: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending }); mats.push(mStreet); extra.push({ m: mStreet, day: 0, night: 1, c: [1, .62, .26] });
      function roadLights() {
        if (!rds || !rds.length) return;
        var P = [], PS = [], PH = [], Pw = [], PSw = [], PHw = [], cnt = 0;      /* v3(k) — 사장님: 올림픽대로 등 큰길도 다리처럼 약한 전구색 불빛이 왔다 갔다 흐르게 */
        rds.forEach(function (pts, ri) { var p0 = pts.dim ? Pw : P, s0 = pts.dim ? PSw : PS, h0 = pts.dim ? PHw : PH, acc = 6, run = 0, hh = rnd(ri * 3.1 + 1.7), lanes = pts.one ? [[0, pts.one]] : [[4, 1], [-4, -1]]; for (var i = 1; i < pts.length && cnt < 9000; i++) { var a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .01) continue; var rx = -(b[1] - a[1]) / L, rz = (b[0] - a[0]) / L; while (acc < L) { var f = acc / L, px = a[0] + (b[0] - a[0]) * f, pz = a[1] + (b[1] - a[1]) * f; lanes.forEach(function (ln) { var qx = px + rx * ln[0], qz = pz + rz * ln[0]; p0.push(qx, hAt(qx, qz) + 9, qz); s0.push(ln[1] * (run + acc)); h0.push(hh); cnt++; }); acc += 12; } acc -= L; run += L; } });   /* v3(m) — 차가 가는 방향(일방은 한 줄, 양방향은 오른쪽 차로 앞으로·왼쪽 차로 반대로) */
        [[P, PS, PH, mDot], [Pw, PSw, PHw, mDotW]].forEach(function (A) { if (!A[0].length) return; var gp = new T.BufferGeometry(); gp.setAttribute('position', new T.Float32BufferAttribute(A[0], 3)); gp.setAttribute('aS', new T.Float32BufferAttribute(A[1], 1)); gp.setAttribute('aH', new T.Float32BufferAttribute(A[2], 1)); var pt = new T.Points(gp, A[3]); pt.frustumCulled = false; pt.renderOrder = 4; grp.add(pt); }); dbg.streetLights = cnt;
      }
      function bridges() {
        if (!brs || !brs.length) return;
        var D = [], R2 = [], Q = [], S = [], F = [], Lm = [], WR = [], WV = [], WS = [], WH = [], DP = [], DS = [], DH = [], SL = [], SLS = [];
        function quad(arr, a, b, c, d) { arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]); }
        function box3(arr, cx, cz, y0, y1, hx, hz, ux, uz) {      /* 방향(ux,uz)을 따라 놓인 사각 기둥 */
          var vx = -uz, vz = ux, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (k) { return [cx + ux * hx * k[0] + vx * hz * k[1], cz + uz * hx * k[0] + vz * hz * k[1]]; });
          for (var i = 0; i < 4; i++) { var a = c[i], b = c[(i + 1) % 4]; quad(arr, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]); }
          quad(arr, [c[3][0], y1, c[3][1]], [c[2][0], y1, c[2][1]], [c[1][0], y1, c[1][1]], [c[0][0], y1, c[0][1]]);
        }
        brs.forEach(function (br, bi) {
          var hr = rnd(bi * 4.13 + 2.7), hue = hr < .68 ? .06 + hr * .04 : .6 + (hr - .68) * .55;   /* v3(c) — 사진처럼 대부분 주황, 일부 파랑·보라 */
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
            quad(Lm, [l0[0], y0 + rh, l0[1]], [l1[0], y1 + rh, l1[1]], [l1[0], y1 + rh + .32, l1[1]], [l0[0], y0 + rh + .32, l0[1]]);   /* 난간 위 불빛 줄 */
            quad(Lm, [r1[0], y1 + rh, r1[1]], [r0[0], y0 + rh, r0[1]], [r0[0], y0 + rh + .32, r0[1]], [r1[0], y1 + rh + .32, r1[1]]);
            quad(Lm, [r0[0], y0 - th - .05, r0[1]], [r1[0], y1 - th - .05, r1[1]], [r1[0], y1 - th + .35, r1[1]], [r0[0], y0 - th + .35, r0[1]]);   /* v3 — 상판 옆선 불빛 줄 */
            quad(Lm, [l1[0], y1 - th - .05, l1[1]], [l0[0], y0 - th - .05, l0[1]], [l0[0], y0 - th + .35, l0[1]], [l1[0], y1 - th + .35, l1[1]]);
            if (!br.foot && br.flow) [1, -1].forEach(function (sd) {      /* v3 — 옆면 물결 조명 띠(상판 옆, 바깥 8cm) · 강 다리만 */
              var o0 = hw + .08, a0 = [P0[0] + n0[0] * o0 * sd, P0[1] + n0[1] * o0 * sd], a1 = [P1[0] + n1[0] * o0 * sd, P1[1] + n1[1] * o0 * sd], lo = -th + .4, hi = rh - .05;
              WV.push(a0[0], y0 + lo, a0[1], a1[0], y1 + lo, a1[1], a1[0], y1 + hi, a1[1], a0[0], y0 + lo, a0[1], a1[0], y1 + hi, a1[1], a0[0], y0 + hi, a0[1]);
              WS.push(sd * s[i], sd * s[i + 1], sd * s[i + 1], sd * s[i], sd * s[i + 1], sd * s[i]); WH.push(hue, hue, hue, hue, hue, hue);
            });
          }
          /* v3 — 난간 따라 6m마다 불빛 점(양쪽) */
          if (!br.flow && !br.foot) for (var ds = 6; ds < Lt - 1; ds += 12) { var js = 0; while (js < s.length - 1 && s[js + 1] < ds) js++; var fs = (ds - s[js]) / ((s[js + 1] - s[js]) || 1); var sx0 = p[js][0] + (p[js + 1][0] - p[js][0]) * fs, sz0 = p[js][1] + (p[js + 1][1] - p[js][1]) * fs, sy0 = y[js] + (y[js + 1] - y[js]) * fs + 9, nq = N[js]; [1, -1].forEach(function (sd) { SL.push(sx0 + nq[0] * hw * .5 * sd, sy0, sz0 + nq[1] * hw * .5 * sd); SLS.push(sd * ds); }); }   /* v3(k) — 고가도로도 흐르는 전구 점 */
          for (var dd = 2; br.flow && dd < Lt - 1; dd += 6) {
            var jd = 0; while (jd < s.length - 1 && s[jd + 1] < dd) jd++;
            var fd = (dd - s[jd]) / ((s[jd + 1] - s[jd]) || 1), dx2 = p[jd][0] + (p[jd + 1][0] - p[jd][0]) * fd, dz2 = p[jd][1] + (p[jd + 1][1] - p[jd][1]) * fd, dy2 = y[jd] + (y[jd + 1] - y[jd]) * fd + rh + .4, nd = N[jd];
            (br.foot ? [1] : [1, -1]).forEach(function (sd) { DP.push(dx2 + nd[0] * (hw + .1) * sd, dy2, dz2 + nd[1] * (hw + .1) * sd); DS.push(sd * dd);   /* v3(m) — 차가 가는 방향: 오른쪽 차로는 앞으로, 왼쪽 차로는 반대로 */ DH.push(hue); });
          }
          /* 가로등 — 24m마다 양쪽(보행교는 한쪽), 밤에 켜진다 */
          for (var dl = 8; dl < Lt - 4; dl += 16) {   /* v3 — 가로등 16m 간격 */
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
            if (yd - gy > 2.5) { box3(F, cx, cz, gy - 3, yd, Math.min(hw * .7, 7), 1.3, N[j][0], N[j][1]); box3(Lm, cx, cz, yd - 1.6, yd - .6, Math.min(hw * .7, 7) + .08, 1.38, N[j][0], N[j][1]);   /* v3 — 교각 머리 조명 띠 */
              if (!br.foot) [1, -1].forEach(function (sd) { var wx = cx + N[j][0] * (hw + 2) * sd, wz = cz + N[j][1] * (hw + 2) * sd, wy = gy + .25, L2 = Math.min(26, (yd - gy) * 2.2 + 6); quad(WR, [wx - N[j][2] * 1.2, wy, wz - N[j][3] * 1.2], [wx + N[j][2] * 1.2, wy, wz + N[j][3] * 1.2], [wx + N[j][2] * .5 + N[j][0] * L2 * sd, wy, wz + N[j][3] * .5 + N[j][1] * L2 * sd], [wx - N[j][2] * .5 + N[j][0] * L2 * sd, wy, wz - N[j][3] * .5 + N[j][1] * L2 * sd]); }); }   /* v3 — 물에 비치는 빛 줄 */
          }
          S.push(br);
        });
        function mk(arr, m, sh) { if (!arr.length) return; var gm = new T.BufferGeometry(); gm.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); gm.computeVertexNormals(); var k = new T.Mesh(gm, m); k.castShadow = sh; k.receiveShadow = true; grp.add(k); }
        mk(D, mDeck, true); mk(R2, mRoad, false); mk(Q, mRail, false); mk(F, mPier, true); mk(Lm, mLamp, false); mk(WR, mRefl, false);
        if (SL.length) { var gl2 = new T.BufferGeometry(); gl2.setAttribute('position', new T.Float32BufferAttribute(SL, 3)); gl2.setAttribute('aS', new T.Float32BufferAttribute(SLS, 1)); gl2.setAttribute('aH', new T.Float32BufferAttribute(SLS.map(function () { return .5; }), 1)); var pl2 = new T.Points(gl2, mDot); pl2.frustumCulled = false; grp.add(pl2); }
        dbg.bridgeFlow = brs.filter(function (b) { return b.flow; }).length;
        if (DP.length) { var gd = new T.BufferGeometry(); gd.setAttribute('position', new T.Float32BufferAttribute(DP, 3)); gd.setAttribute('aS', new T.Float32BufferAttribute(DS, 1)); gd.setAttribute('aH', new T.Float32BufferAttribute(DH, 1)); var kd = new T.Points(gd, mDot); kd.renderOrder = 4; kd.frustumCulled = false; grp.add(kd); dbg.bridgeDots = DP.length / 3; }
        if (WV.length) { var gw = new T.BufferGeometry(); gw.setAttribute('position', new T.Float32BufferAttribute(WV, 3)); gw.setAttribute('aS', new T.Float32BufferAttribute(WS, 1)); gw.setAttribute('aH', new T.Float32BufferAttribute(WH, 1)); var kw = new T.Mesh(gw, mWave); kw.renderOrder = 3; grp.add(kw); dbg.bridgeWave = WV.length / 18; }
        dbg.bridgeDrawn = S.length;
      }

      function makeMarks() {
        var L = LMK.concat(osmTw.filter(function (t) { return !LMK.some(function (k) { return Math.hypot((k.lon - t.lon) * mx, (k.lat - t.lat) * 111132) < 90; }); }));
        return L.map(function (k) { var p = xz([k.lon, k.lat]); return { L: k, x: p[0], z: p[1], found: null, b: null }; }).filter(function (m) { return Math.abs(m.x) <= HALF - 5 && Math.abs(m.z) <= HALF - 5; });
      }
      var marks = makeMarks();
      function matchMarks(list) {
        marks.forEach(function (m) {
          if (m.L.osm) return;
          var hit = list.filter(function (b) { return b.P.some(function (P) { return inRing(m.x, m.z, P[0]); }); })[0];
          if (!hit) { var best = null, bd = 50; list.forEach(function (b) { var d = Math.hypot(b.m[0] - m.x, b.m[1] - m.z); if (d < bd) { bd = d; best = b; } }); hit = best; }
          if (!hit) return;
          if (!m.found) m.found = { n: hit.t.n, h: +hit.t.h.toFixed(1), k: hit.t.k, use: hit.p.usability || '' };
          m.b = hit;
          if (m.L.shape) { if (hit.t.h > 40 || hit.t.n > 12) hit.t = { h: 12, n: 3, k: hit.t.k, lm: m.L.n }; }    /* 실제 모양을 따로 세우니 자료 속 네모 상자는 받침 높이로 */
          else if (m.L.type === 'bldg') hit.t = { h: m.L.h, n: hit.t.n > 20 ? hit.t.n : Math.round(m.L.h / 4.2), k: 'real', lm: m.L.n };
          else if (hit.t.h > 40) hit.t = { h: 12, n: 3, k: hit.t.k, lm: m.L.n };    /* 탑 자리의 받침 건물(식당·전망대 입구)만 남기고 탑은 따로 */
        });
        dbg.marks = marks.map(function (m) { return { n: m.L.n, h: m.L.h, type: m.L.type, found: m.found }; });
      }
      var mTw = lam({ color: 0xf1f0ec, emissive: 0xf4f8ff, emissiveIntensity: 0 }), mTwPod = lam({ color: 0x9fb4c8, emissive: 0xffffff, emissiveIntensity: 0 }), mAnt = lam({ color: 0xd6d6d6 }), mRed = basic({ color: 0xff2a1a });
      var mSp = lam({ color: 0x9db3c9, emissive: 0xa9d4ff, emissiveIntensity: 0 }), mGold = lam({ color: 0xd8b25c, emissive: 0xffd88a, emissiveIntensity: 0 });
      extra.push({ m: mTwPod, hue: 1 }, { m: mSp, ei: .55 }, { m: mGold, ei: .5 }, { m: mRed, blink: 1 }, { m: mTw, nsc: 1 });
      /* N서울타워 전용 — 전망대 둘레 색 조명 띠(파랑·청록·초록·보라가 둘레를 따라 돈다) · 유리층 · 빨강/흰 줄 안테나 */
      function stripTex(cols, w, h, vert) { var c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d'), n = cols.length; for (var i = 0; i < n; i++) { x.fillStyle = cols[i]; if (vert) x.fillRect(0, i * h / n, w, h / n + 1); else x.fillRect(i * w / n, 0, w / n + 1, h); } return tex(c, true); }
      var bandT = stripTex(['#ffffff', '#9a9a9a', '#d8d8d8', '#6a6a6a', '#ffffff', '#9a9a9a', '#d8d8d8', '#6a6a6a'], 256, 8);   /* (g) 밝기 무늬만 — 색은 아래 색 순환이 입힌다 */   /* (e) 사진처럼 파랑·보라 */
      var mBand = lam({ color: 0x8fa3b8, map: bandT, emissive: 0x5090d0, emissiveMap: bandT, emissiveIntensity: 0 });
      /* (g) 전망대 바둑판 창 — 창마다 밝기가 조금씩 다른 격자, 색은 파랑→보라→분홍→금빛으로 천천히 바뀐다 */
      var gridT = (function () { var c = cvs(256), x = c.getContext('2d'); x.fillStyle = '#05070c'; x.fillRect(0, 0, 256, 256); for (var r = 0; r < 8; r++) for (var i = 0; i < 16; i++) { x.globalAlpha = .7 + rnd(r * 4.1 + i * 2.3 + 17) * .3; x.fillStyle = '#ffffff'; x.fillRect(i * 16 + 2, r * 32 + 4, 12, 24); } x.globalAlpha = 1; return tex(c, true); })();
      gridT.repeat.set(3, 1);
      /* (g) 기둥 업라이트 — 밑에서 위로 쏘아 올린 빛: 아래가 가장 밝고 위로 갈수록 은은하게 */
      var upT = (function () { var c = document.createElement('canvas'); c.width = 4; c.height = 256; var x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(70,74,90,1)'); gr.addColorStop(.55, 'rgba(150,156,175,1)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); x.fillStyle = gr; x.fillRect(0, 0, 4, 256); return tex(c, false); })();
      var mShaft = lam({ color: 0xf1f0ec, emissive: 0xfff6ea, emissiveMap: upT, emissiveIntensity: 0 });
      var CYC = [new T.Color('#5090d0'), new T.Color('#7a6cd8'), new T.Color('#e890c8'), new T.Color('#f0c070'), new T.Color('#70c0d8')], cycC = new T.Color();
      function cycle(t, per) { var u = (t / per) % 1 * CYC.length, i = Math.floor(u), f = u - i; f = f * f * (3 - 2 * f); return cycC.copy(CYC[i % CYC.length]).lerp(CYC[(i + 1) % CYC.length], f); }
      var mGlass = lam({ color: 0x7f95aa, map: gridT, emissive: 0xc9d2ff, emissiveMap: gridT, emissiveIntensity: 0 });
      var antT = stripTex(['#f4f4f4', '#d9261c', '#f4f4f4', '#d9261c', '#f4f4f4', '#d9261c', '#f4f4f4', '#d9261c'], 4, 64, 1);
      var mAntRW = lam({ color: 0xffffff, map: antT, emissive: 0xffffff, emissiveMap: antT, emissiveIntensity: 0 });
      extra.push({ m: mBand, band: bandT }, { m: mGlass, cyc: 16, ei: 1.5 }, { m: mAntRW, ei: 1.15 }, { m: mShaft, ei: 1.1 });
      /* [바닥비율, 위비율, 아래반지름, 위반지름, 재질] — 가늘고 하얀 기둥 → 여러 층 둥근 전망대(가운데 원반이 가장 넓다) → 길고 가는 첨탑 */
      var NAMSAN = [
        [0, .53, 6.2, 4.3, 'shaft'],
        [.53, .555, 4.3, 7.5, 'tw'],
        [.555, .575, 9, 10.5, 'glass'], [.575, .585, 10.5, 10.5, 'band'],
        [.585, .6, 12, 12.5, 'glass'], [.6, .607, 14.5, 14.5, 'tw'], [.607, .617, 14.5, 14.5, 'band'], [.617, .624, 14.5, 13, 'tw'],
        [.624, .64, 12, 12, 'glass'], [.64, .648, 11, 11, 'band'],
        [.648, .662, 10, 8.5, 'glass'], [.662, .675, 8.5, 4.5, 'tw'],
        [.675, .76, 3.4, 2.6, 'tw'], [.76, .97, 2.2, .7, 'ant'], [.97, 1, .7, .3, 'tw']
      ];
      function cyl(m, x, z, y0, y1, r0, r1, seg) { var gm = new T.CylinderGeometry(r1, r0, Math.max(.1, y1 - y0), seg || 24); gm.translate(x, (y0 + y1) / 2, z); var k = new T.Mesh(gm, m); k.castShadow = k.receiveShadow = true; grp.add(k); return k; }
      /* 롯데월드타워 — 아래가 넓고 위로 부드럽게 가늘어지는 붓 모양, 은회색 유리, 꼭대기는 트인 왕관(기둥 8개+고리) */
      var lotT = (function () {      /* (e) 사진처럼 촘촘한 창빛 — 흰·연노랑 70%쯤 + 세로 줄 */
        var c = cvs(256), x = c.getContext('2d'), A = ['#f0f0f0', '#f0d0b0', '#d0d0f0', '#d0b090', '#b0d0f0'];
        x.fillStyle = '#04070d'; x.fillRect(0, 0, 256, 256);
        for (var r = 0; r < 24; r++) for (var i = 0; i < 16; i++) { if (rnd(r * 3.1 + i * 7.7 + 9) > .7) continue; x.globalAlpha = .55 + rnd(r * 1.7 + i * 2.9) * .45; x.fillStyle = A[Math.floor(rnd(r * 5.3 + i * 1.1) * A.length) % A.length]; x.fillRect(i * 16 + 2, r * 10.67 + 2, 12, 7); }
        x.globalAlpha = 1; x.fillStyle = '#dfe9ff'; for (var v = 0; v < 256; v += 64) x.fillRect(v, 0, 2, 256);
        return tex(c, true);
      })();
      lotT.repeat.set(10, 9);   /* v3 — 몸통 한 바퀴 10장 × 높이 9장(약 120층 촘촘히) */
      var mLot = lam({ color: 0x9fb8d6, emissive: 0xffffff, emissiveMap: lotT, emissiveIntensity: 0 }), mCrown = lam({ color: 0xdfe5ea, emissive: 0xdbe8ff, emissiveIntensity: 0 });
      var mGold63 = lam({ color: 0xd9b25a, emissive: 0xffd27a, emissiveMap: lotT, emissiveIntensity: 0 });
      /* 576 — 내 땅 위의 랜드마크(롯데월드타워·N서울타워 등)는 내 건물처럼 오렌지로 강조한다 */
      var mLotO = lam({ map: glass('#ff7d1f', '#ffe7c4', '#b84800'), emissive: 0xffffff, emissiveMap: lights('own', 0, null, true), emissiveIntensity: 0 });
      var mCrownO = lam({ color: 0xff8530, emissive: 0xff7a20, emissiveIntensity: 0 }), mGoldO = lam({ color: 0xff8530, emissive: 0xff7a20, emissiveMap: lotT, emissiveIntensity: 0 });
      var mTwO = lam({ color: 0xff8530, emissive: 0xff7a20, emissiveIntensity: 0 });
      glow.push({ m: mLotO, k: 1.7 }, { m: mCrownO, k: .9, base: .22 }, { m: mGoldO, k: 1.1 }, { m: mTwO, k: 1.0, base: .14 });
      extra.push({ m: mLot, ei: 1.6 }, { m: mCrown, cyc: 24, ei: 1.6 }, { m: mGold63, ei: .7 });
      /* 롯데타워 꼭대기 서치라이트 — 밤에만 흐린 빛줄기 4개가 천천히 돈다 */
      var mBeam = new T.MeshBasicMaterial({ color: 0xcfe2ff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false }); mats.push(mBeam); extra.push({ m: mBeam, beam: 1 });
      var beams = [];
      function octa(m, x, z, y0, y1, r0, r1, sx, sz) { var gm = new T.CylinderGeometry(r1, r0, Math.max(.1, y1 - y0), 8, 1, false); gm.rotateY(Math.PI / 8); if (sx || sz) gm.scale(sx || 1, 1, sz || 1); gm.translate(x, (y0 + y1) / 2, z); var k = new T.Mesh(gm, m); k.castShadow = k.receiveShadow = true; grp.add(k); return k; }
      /* v3 — 롯데월드타워(사장님 사진 기준): 바닥은 넓은 둥근 사각, 위로 갈수록 곡선으로 매끈하게 좁아지는 붓 모양,
       *  네 모서리 세로 이음선(밝은 줄, 꼭대기까지), 꼭대기는 가운데가 갈라진 두 갈래(분홍·보라 조명), 은청색 유리 커튼월 */
      var mLotSeam = basic({ color: 0xdfe9ff }); extra.push({ m: mLotSeam, day: .55, night: 1.6, c: [.95, .97, 1] });
      /* v3(c) — 사장님 야경 사진: 몸통은 층마다 가로로 듬성듬성 켜진 띠(따뜻한 흰빛·노랑, 군데군데 빨강 점) */
      var lotB = (function () {
        var c = cvs(256), x = c.getContext('2d'), A = ['#fff4dc', '#ffe6b0', '#f8f0e0', '#ffd890', '#ffffff'];
        x.fillStyle = '#05080f'; x.fillRect(0, 0, 256, 256);
        for (var r = 0; r < 24; r++) {
          var yy = r * 10.67 + 3, n = rnd(r * 7.1 + 3) < .3 ? 0 : 1 + Math.floor(rnd(r * 3.3 + 1) * 3);
          for (var k = 0; k < n; k++) { var x0 = Math.floor(rnd(r * 5.7 + k * 9.1) * 200), w = 20 + Math.floor(rnd(r * 2.9 + k * 4.4) * 90); x.globalAlpha = .7 + rnd(r + k * 1.3) * .3; x.fillStyle = A[Math.floor(rnd(r * 1.9 + k * 6.1) * A.length) % A.length]; x.fillRect(x0, yy, Math.min(w, 256 - x0), 5); }
          if (rnd(r * 11.3 + 5) < .22) { x.globalAlpha = 1; x.fillStyle = '#ff3030'; x.fillRect(Math.floor(rnd(r * 13.7) * 240), yy, 6, 5); }
        }
        x.globalAlpha = .35; x.fillStyle = '#9fb4d8'; for (var v = 0; v < 256; v += 16) x.fillRect(v, 0, 1, 256);
        x.globalAlpha = 1; return tex(c, true);
      })();
      lotB.repeat.set(10, 9);
      var lotD = (function () { var c = cvs(256), x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, '#7f9fc8'); gr.addColorStop(.5, '#b4cbe6'); gr.addColorStop(1, '#86a6cc'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
        x.fillStyle = 'rgba(40,60,95,.35)'; for (var r = 0; r < 256; r += 10.67) x.fillRect(0, Math.round(r), 256, 2); x.fillStyle = 'rgba(235,242,252,.5)'; for (var v = 0; v < 256; v += 16) x.fillRect(v, 0, 1, 256); return tex(c, true); })();
      lotD.repeat.set(10, 9);   /* v3(d) — 낮: 푸른빛 유리 커튼월(사진 6번) */
      var mLotB = lam({ color: 0xffffff, map: lotD, emissive: 0xffffff, emissiveMap: lotB, emissiveIntensity: 0 }); extra.push({ m: mLotB, ei: 1.7 });
      /* 꼭대기 마름모 격자 조명 — 분홍·빨강·흰빛으로 천천히 바뀜 */
      var latT = (function () {
        var c = cvs(256), x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256);
        x.strokeStyle = '#fff'; x.lineWidth = 14; x.lineCap = 'square';
        [[0, 0, 256, 256], [256, 0, 0, 256], [-128, 0, 128, 256], [128, 0, 384, 256], [384, 0, 128, 256], [128, 0, -128, 256]].forEach(function (l) { x.beginPath(); x.moveTo(l[0], l[1]); x.lineTo(l[2], l[3]); x.stroke(); });
        return tex(c, true);
      })();
      latT.repeat.set(8, 17);
      var mLat = lam({ color: 0xffffff, map: lotD, emissive: 0xff4fb0, emissiveMap: latT, emissiveIntensity: 0, side: T.DoubleSide }); extra.push({ m: mLat, lat: 1 });
      var NSC = [new T.Color('#ffffff'), new T.Color('#7fc8ff'), new T.Color('#b98cff'), new T.Color('#5fe0c8'), new T.Color('#ffd0f0')], nscC = new T.Color();
      var LATC = [new T.Color('#ff3fa8'), new T.Color('#ff2a3a'), new T.Color('#ffffff'), new T.Color('#e040ff')], latC = new T.Color();
      var mLotTip = lam({ color: 0xd9cfe8, emissive: 0xff5fc8, emissiveIntensity: 0, side: T.DoubleSide }); extra.push({ m: mLotTip, ei: 1.9 });
      function lotte(x, z, gy, H, own) {
        var bm = own ? mLotO : mLotB, BODY = .905, R0 = 41, R1 = 10.5, NL = 44, NP = 48;
        function hw(t) { return R1 + (R0 - R1) * Math.pow(Math.max(0, 1 - Math.pow(t, 2.3)), .82); }      /* 아래는 거의 곧게, 위에서 곡선으로 좁아짐 */
        function sq(a, w) { var c = Math.cos(a), sn = Math.sin(a), e = 2 / 4.2; return [Math.sign(c) * Math.pow(Math.abs(c), e) * w, Math.sign(sn) * Math.pow(Math.abs(sn), e) * w]; }   /* 둥근 사각(초타원) */
        var P = [], U = [], I = [];
        for (var j = 0; j <= NL; j++) { var t = j / NL, w = hw(t), y = gy - 1.5 + (H * BODY + 1.5) * t; for (var i = 0; i <= NP; i++) { var q = sq(i / NP * Math.PI * 2 + Math.PI / 4, w); P.push(x + q[0], y, z + q[1]); U.push(i / NP, t); } }
        for (j = 0; j < NL; j++) for (i = 0; i < NP; i++) { var A = j * (NP + 1) + i, B = A + NP + 1; I.push(A, B, A + 1, A + 1, B, B + 1); }
        var gm = new T.BufferGeometry(); gm.setAttribute('position', new T.Float32BufferAttribute(P, 3)); gm.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); gm.setIndex(I); gm.computeVertexNormals();
        var LAT0 = Math.round(NL * .84), cut = LAT0 * NP * 6; gm.addGroup(0, cut, 0); gm.addGroup(cut, I.length - cut, 1);   /* 위쪽 16%는 마름모 격자 조명 */
        var body = new T.Mesh(gm, [bm, own ? mCrownO : mLat]); body.castShadow = body.receiveShadow = true; grp.add(body); if (own) grp.add(new T.LineSegments(new T.EdgesGeometry(gm, 30), mE));
        /* 네 모서리 이음선 — 바닥부터 꼭대기까지 밝은 세로 줄 */
        var SP = [];
        [0, 1, 2, 3, 4, 5, 6, 7].forEach(function (k) {      /* 0~3 모서리 · 4~7 면 가운데 세로선 */
          var a0 = k < 4 ? k * Math.PI / 2 + Math.PI / 4 : (k - 4) * Math.PI / 2;
          for (var jj = 0; jj < NL; jj++) {
            var t0 = jj / NL, t1 = (jj + 1) / NL, w0 = hw(t0) + .35, w1 = hw(t1) + .35, y0 = gy + H * BODY * t0, y1 = gy + H * BODY * t1, d = k > 3 ? .6 : 1.25;
            var a = sq(a0 - d / Math.max(w0, 1), w0), b = sq(a0 + d / Math.max(w0, 1), w0), c = sq(a0 + d / Math.max(w1, 1), w1), e = sq(a0 - d / Math.max(w1, 1), w1);
            SP.push(x + a[0], y0, z + a[1], x + b[0], y0, z + b[1], x + c[0], y1, z + c[1], x + a[0], y0, z + a[1], x + c[0], y1, z + c[1], x + e[0], y1, z + e[1]);
          }
        });
        var gs = new T.BufferGeometry(); gs.setAttribute('position', new T.Float32BufferAttribute(SP, 3)); grp.add(new T.Mesh(gs, mLotSeam));
        /* 꼭대기 두 갈래 — 가운데 틈(4m)을 두고 양쪽이 가늘게 솟는다, 안쪽 면 분홍·보라 조명 */
        var y0 = gy + H * BODY, y1 = gy + H, w0 = hw(1), gap = 2.2;
        [1, -1].forEach(function (sd) {
          var NB = 10, M = 18, PP = [], II = [], UU = [];
          for (var jb = 0; jb <= NB; jb++) {
            var tb = jb / NB, wb = w0 * (1 - .78 * Math.pow(tb, 1.3)), yb = y0 + (y1 - y0) * tb;
            for (var ib = 0; ib < M; ib++) { var ang = ib < 17 ? -Math.PI / 2 + ib / 16 * Math.PI : -Math.PI / 2, qq = sq(ang, wb); PP.push(x + sd * (qq[0] + gap), yb, z + qq[1]); UU.push(ib / (M - 1) * .5, tb * .12); }
          }
          for (jb = 0; jb < NB; jb++) for (var ib2 = 0; ib2 < M - 1; ib2++) { var A2 = jb * M + ib2, B2 = A2 + M; II.push(A2, B2, A2 + 1, A2 + 1, B2, B2 + 1); }
          var top0 = NB * M; for (ib2 = 1; ib2 < 16; ib2++) II.push(top0, top0 + ib2, top0 + ib2 + 1);
          var gb = new T.BufferGeometry(); gb.setAttribute('position', new T.Float32BufferAttribute(PP, 3)); gb.setAttribute('uv', new T.Float32BufferAttribute(UU, 2)); gb.setIndex(II); gb.computeVertexNormals();
          var mb = new T.Mesh(gb, own ? mCrownO : mLat); mb.castShadow = true; grp.add(mb);
        });
        beams = []; for (var bi = 0; bi < 4; bi++) { var cg = new T.ConeGeometry(26, 420, 12, 1, true); cg.translate(0, -210, 0); cg.rotateX(Math.PI); var bm2 = new T.Mesh(cg, mBeam); bm2.position.set(x, y1, z); bm2.userData.ph = bi * Math.PI / 2; grp.add(bm2); beams.push(bm2); }
      }
      /* 63빌딩 — 금빛 유리, 납작한 판 모양이 위로 살짝 좁아진다 */
      function b63(x, z, gy, H, own) { var mm = own ? mGoldO : mGold63; octa(mm, x, z, gy - 1.5, gy + H * .93, 26, 19, 1, .5); octa(mm, x, z, gy + H * .93, gy + H, 19, 15, 1, .5); }
      function landmarks() {
        var tall = 0;
        marks.forEach(function (m) {
          var L = m.L, H = L.h, gy = hAt(m.x, m.z), x = m.x, z = m.z, own = m === ownMark && !(H >= 200);   /* v3(d) — 남산·롯데는 내 땅이어도 실제 색(사진처럼) */
          if (L.type === 'tower') {
            var f = L.osm ? .5 : 1, MM = { tw: own ? mTwO : mTw, shaft: own ? mTwO : mShaft, glass: mGlass, band: mBand, ant: mAntRW }, pts = L.osm ? [[0, .82, 4 * f + 2, 2.5 * f + 1, own ? mTwO : mTw], [.82, .9, 6 * f + 2, 6 * f + 2, mTwPod], [.9, 1, 1.2, .4, mAnt]]
              : L.n === 'N서울타워' ? NAMSAN.map(function (q) { return [q[0], q[1], q[2], q[3], MM[q[4]]]; })
              : [[0, .55, 7.5, 4.6, own ? mTwO : mTw], [.55, .6, 5, 12.5, own ? mTwO : mTw], [.6, .7, 13, 13, mTwPod], [.7, .735, 13, 7.5, own ? mTwO : mTw], [.735, .8, 3.2, 2.6, mAnt], [.8, 1, 2.2, .5, mAnt]];
            pts.forEach(function (q) { var cy2 = cyl(q[4], x, z, gy + H * q[0], gy + H * q[1], q[2], q[3], 28); if (own && q[4] === mTwO) grp.add(new T.LineSegments(new T.EdgesGeometry(cy2.geometry, 20), mE)); });
            beacon(x, gy + H + 1, z, 1);
            tall = Math.max(tall, H);
          } else if (L.shape) {
            if (L.shape === 'lotte') lotte(x, z, gy, H, own); else b63(x, z, gy, H, own);
            beacon(x, gy + H + 2, z, 1); tall = Math.max(tall, H);
          } else if (m.b) {
            var b = m.b, ty2 = b.top || (gy + H); beacon(b.m[0], ty2 + 2, b.m[1], 1); tall = Math.max(tall, H);
          } else {
            cyl(own ? mTwO : L.gold ? mGold : mSp, x, z, gy - 1.5, gy + H, L.r[0], L.r[1], L.seg); beacon(x, gy + H + 2, z, 1);
            tall = Math.max(tall, H);
          }
        });
        if (!WIDE) MAXD = tall > 180 ? 1400 : 900;
        dbg.maxDist = MAXD;
      }

      /* 밤 깜빡임 · 랜드마크 색 조명 · 항공장애등 — 그릴 때마다 시간에 맞춰 */
      var hueC = new T.Color(), RED = new T.Color(1, .16, .1);
      /* 항공장애등 — 멀리서도 보이게 화면 크기 고정 빛망울(가까이 가도 같은 크기), 2.6초에 한 번 껌뻑. 낮에도 보인다 */
      var glowC = cvs(64), gq = glowC.getContext('2d'), rg = gq.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(.18, 'rgba(255,70,50,1)'); rg.addColorStop(.5, 'rgba(255,30,20,.45)'); rg.addColorStop(1, 'rgba(255,0,0,0)'); gq.fillStyle = rg; gq.fillRect(0, 0, 64, 64);
      var mBeacon = new T.SpriteMaterial({ map: tex(glowC), color: 0xffffff, transparent: true, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: false, fog: false }); mats.push(mBeacon);
      extra.push({ m: mBeacon, beacon: 1 });
      function beacon(x, y, z, big) { var sp = new T.Sprite(mBeacon); sp.position.set(x, y, z); sp.scale.setScalar(big ? .06 : .045); sp.renderOrder = 9; grp.add(sp); var s2 = new T.Mesh(new T.SphereGeometry(1.8, 10, 8), mRed); s2.position.set(x, y, z); grp.add(s2); dbg.beacons = (dbg.beacons || 0) + 1; }
      function anim(now) {
        var t = now / 1000, nf = nightNow;
        for (var i = 0; i < glow.length; i++) { var o = glow[i]; if (!o.fl) continue; var w = .5 + .5 * Math.sin(t * (1.3 + o.ph * .37) + o.ph) * Math.sin(t * .53 + o.ph * 2.1); o.m.emissiveIntensity = (o.base || 0) + nf * o.k * (1 - o.fl * .55 * w); }
        extra.forEach(function (e) {
          if (e.wave) { e.m.uniforms.uT.value = t; e.m.uniforms.uN.value = nf; }
          else if (e.beam) { e.m.opacity = nf * .16; for (var bj = 0; bj < beams.length; bj++) { var bm = beams[bj], an = t * .22 + bm.userData.ph; bm.rotation.set(Math.cos(an) * .55, 0, Math.sin(an) * .55); } }
          else if (e.band) { e.band.offset.x = (t / 9) % 1; e.m.emissive.copy(cycle(t + 4, 16)); e.m.emissiveIntensity = .12 + nf * 1.9; }
          else if (e.nsc) { var nu = (t / 9) % 1 * NSC.length, ni = Math.floor(nu), nf2 = nu - ni; nf2 = nf2 * nf2 * (3 - 2 * nf2); e.m.emissive.copy(nscC.copy(NSC[ni % NSC.length]).lerp(NSC[(ni + 1) % NSC.length], nf2)); e.m.emissiveIntensity = .15 + nf * 1.35; }   /* v3(k) — 남산타워: 흰빛·하늘·보라·청록으로 천천히 바뀌는 몸통 조명 */
          else if (e.lat) { var lu = (t / 7) % 1 * LATC.length, li = Math.floor(lu), lf = lu - li; lf = lf * lf * (3 - 2 * lf); e.m.emissive.copy(latC.copy(LATC[li % LATC.length]).lerp(LATC[(li + 1) % LATC.length], lf)); e.m.emissiveIntensity = nf * 2.2; }
          else if (e.cyc) { e.m.emissive.copy(cycle(t, e.cyc)); e.m.emissiveIntensity = nf * e.ei; }
          else if (e.hue) { hueC.setHSL((t / 14) % 1, .85, .55); e.m.emissive.copy(hueC); e.m.emissiveIntensity = nf * 1.6; }
          else if (e.beacon) { var bp = (t % 2.6) / 2.6, bo = bp < .32 ? Math.sin(bp / .32 * Math.PI) : 0; e.m.opacity = (.08 + .92 * bo) * Math.max(.6, nf); }
          else if (e.blink) { var ph = (t % 2.6) / 2.6, on = ph < .3 ? Math.sin(ph / .3 * Math.PI) : 0; e.m.color.setScalar(.22).lerp(RED, (.12 + .88 * on) * Math.max(.3, nf)); }   /* 항공장애등 — 2.6초에 한 번 천천히 껌뻑 */
          else if (e.ei) e.m.emissiveIntensity = nf * e.ei;
          else { var k = mixv(e.day, e.night, nf); if (e.fl) k *= 1 - e.fl * .5 * (Math.sin(t * 2.3 + e.ph) > .55 ? 1 : 0) * nf; if (e.c) e.m.color.setRGB(e.c[0] * k, e.c[1] * k, e.c[2] * k); else e.m.color.setScalar(k); }
        });
      }
      function idle() {
        idleT = 0; if (dead) return; var now = performance.now();
        if (nightNow > .05 && !document.hidden && now - winLast > winGap) { winLast = now; winGap = 700 + Math.random() * 1300; if (winTick() && V.play) draw(); }
        if ((nightNow > .04 || (dbg.beacons > 0)) && !V.play && !document.hidden) draw();
        idleT = setTimeout(idle, 110);
      }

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
        /* v3(e) — 공개 좌표와 건물 자료 위치가 수십 m 어긋나므로, 반경 150m 안 가장 높은(150m 이상) 자료 건물 자리로 랜드마크를 옮겨 세운다 */
        marks.forEach(function (m) { if (!m.L.shape || m.snap) return; var best = null; a.forEach(function (b) { var d = Math.hypot(b.m[0] - m.x, b.m[1] - m.z); if (d < 150 && b.t.h >= 150 && (!best || b.t.h > best.t.h)) best = b; }); if (best) { m.x = best.m[0]; m.z = best.m[1]; m.snap = 1; } });
        matchMarks(a);
        /* v3(d) — 롯데·63처럼 실제 모양을 따로 세우는 곳은 그 자리(롯데 반경 62m)에 걸친 건물 자료 상자를 모두 숨긴다(내 건물 포함) → 한 동만 보이게 */
        var LMX = marks.filter(function (m) { return m.L.shape; });
        if (LMX.length) a.forEach(function (b) { if (LMX.some(function (m) { var d = Math.hypot(b.m[0] - m.x, b.m[1] - m.z); return d < (m.L.shape === 'lotte' ? 62 : 40) || (d < 110 && (b.t.h >= 100 || (b.t.lm && b.t.lm === m.L.n))) || b.P.some(function (P) { return inRing(m.x, m.z, P[0]); }); })) b.hideLm = true; });   /* v3(e) — 110m 안 100m 넘는 자료 상자도 숨김 */
        /* v3ad — 타워와 같은 땅의 딴 건물이 '내 건물'로 잡혀 대장의 타워 높이로 서던 노란 상자: 제 높이로 되돌려 보통 건물로 두고, 그래도 150m 넘으면 숨긴다 */
        if (own && !own.hideLm && own.t.h >= 150 && LMX.some(function (m) { return +m.L.h >= 200 && (inMine([m.x, m.z]) || (m.b && m.b !== own && String((m.b.p || {}).pnu || '') === String(own.p.pnu || '-'))); })) { own.t = tall(own.p, false); if (own.t.h >= 150) own.hideLm = true; else own = null; dbg.ownFix = 1; }
        var keep = marks.map(function (m) { return m.b; }).filter(Boolean);
        dbg.total = a.length;
        if (WIDE && !PRIDE) {      /* v3 — 일반 넓게보기(100m 넘는 아파트 등)는 기존 그대로 가볍게 */
          var f1 = [], ad1 = function (b) { if (b && f1.indexOf(b) < 0) f1.push(b); }; ad1(own); keep.forEach(ad1);
          var r1 = a.filter(function (b) { return f1.indexOf(b) < 0; }), t1 = r1.filter(function (b) { return b.t.h >= 50; }).sort(function (x, y) { return y.t.h - x.t.h; }).slice(0, 70);
          a = f1.concat(t1, r1.filter(function (b) { return t1.indexOf(b) < 0; })).slice(0, MAXB);
        } else if (WIDE) {      /* 576 — 넓게보기: 내 건물·랜드마크·고층 건물을 먼저 넣어 MAXB 에 밀려나지 않게 */
          var first = [], add1 = function (b) { if (b && first.indexOf(b) < 0) first.push(b); };
          add1(own); keep.forEach(add1);
          var rest = a.filter(function (b) { return first.indexOf(b) < 0; });
          var tallB = rest.filter(function (b) { return b.t.h >= 50; }).sort(function (x, y) { return y.t.h - x.t.h; }).slice(0, 150);
          var rest2 = rest.filter(function (b) { return tallB.indexOf(b) < 0; });
          /* v3 — 가까운 곳(450m)은 가까운 순으로 자세히, 그 밖은 높은 건물부터 채워 먼 곳 스카이라인까지 입체로 */
          var nearB = rest2.filter(function (b) { return b.r <= NEAR_W; }).slice(0, 520);
          var farB = rest2.filter(function (b) { return nearB.indexOf(b) < 0; }).sort(function (x, y) { return y.t.h - x.t.h || x.r - y.r; });
          a = first.concat(tallB, nearB, farB).slice(0, MAXB_W);
        } else {
          a = a.slice(0, MAXB); if (own && a.indexOf(own) < 0) a[a.length - 1] = own;
          keep.forEach(function (b, i) { if (a.indexOf(b) < 0) a[a.length - 2 - i] = b; });
        }
        dbg.real = dbg.guess = dbg.none = 0; dbg.cats = { live: 0, shop: 0, biz: 0, etc: 0 }; a.forEach(function (b) { dbg[b.t.k]++; if (b !== own) dbg.cats[b.k] = (dbg.cats[b.k] || 0) + 1; }); dbg.nBldg = a.length; dbg.mine = own ? { h: own.t.h, floors: own.t.n, kind: own.t.k } : null;
        a = a.filter(function (b) { return !b.hideLm; }); dbg.hiddenUnderLandmark = LMX.length ? 1 : 0;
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
      function wipe() { grp.children.slice().forEach(function (c) { c.geometry.dispose(); grp.remove(c); }); }
      /* ---------- 576 — 내 땅 위의 랜드마크 찾기 · 넓게보기 전환 ---------- */
      function findOwnMark(own) {
        var best = null;
        marks.forEach(function (m) {
          var h = +m.L.h || 0; if (!(h > WIDE_H)) return;
          var d = Math.hypot(m.x, m.z), mineHit = mine.length ? inMine([m.x, m.z]) : false;
          if (mineHit || m.b === own || (own && m.b && String((m.b.p || {}).pnu || '') === String(own.p.pnu || '')) || d <= 45) { if (!best || h > (+best.L.h || 0)) best = m; }
        });
        return best;
      }
      function applyWide() {
        var tl = [], mxh = 0;
        marks.forEach(function (m) { var h = +m.L.h || 0; if (h > WIDE_H) tl.push({ x: m.x, z: m.z, h: h }); if (h >= 200 && !m.L.osm) PRIDE = true; if (h > mxh) mxh = h; });
        if (feats) feats.list.forEach(function (b) { if (b.t.h > WIDE_H && (b === feats.own || Math.hypot(b.m[0], b.m[1]) <= 100)) tl.push({ x: b.m[0], z: b.m[1], h: b.t.h }); });
        dbg.maxH = mxh || GMAX || 0;
        if (!tl.length) return;
        dbg.maxH = Math.max(dbg.maxH, Math.max.apply(null, tl.map(function (t) { return t.h; })));
        if (!WIDE) { expandWide(tl); return; }
        TALL = tl; autoFit();
      }
      function expandWide(tl) {
        if (dead) return;
        var nh = Math.max(wideHalf(tl), PRIDE ? 1800 : 0);   /* v3 — 남산·롯데는 반경 1.8km(한강 다리까지) */
        WIDE = true; TALL = tl; HALF = Math.max(HALF, nh); GMAX = Math.max(GMAX, Math.max.apply(null, tl.map(function (t) { return t.h; }))); setBox(HALF);
        dbg.wide = true; dbg.half = HALF;
        var G2 = new T.PlaneGeometry(HALF * 2, HALF * 2, SEG, SEG).rotateX(-Math.PI / 2);
        ground.geometry.dispose(); ground.geometry = G2; G = G2; H = new Float32Array((SEG + 1) * (SEG + 1));
        dbg.satOk = false; dbg.demOk = false; dbg.sat = ''; dbg.relief = 0;
        feats = null; brs = null; osmTw = []; rds = []; roadsOsm.busy = 0; marks = makeMarks();
        shadowSet(); build(); fetchAll(); autoFit();
      }
      function build() {
        wipe(); top = 0;
        ownMark = feats ? findOwnMark(feats.own) : null; dbg.ownMark = ownMark ? ownMark.L.n : null;
        if (feats) {
          var others = feats.list.filter(function (b) { return b !== feats.own; });
          ['live', 'shop', 'biz', 'etc'].forEach(function (ck) {
            var sub = others.filter(function (b) { return b.k === ck; }); if (!sub.length) return;
            var M = MATS[ck];
            for (var v = 0; v < M.mats.length; v++) {
              var part = sub.filter(function (b) { var r = rnd(b.m[0] * .137 + b.m[1] * .711 + 3.3), w = (r < .3 ? 0 : r < .7 ? 1 : r < .9 ? 2 : 3) + (rnd(b.m[0] * .533 + b.m[1] * .291 + 7.7) < .5 ? 0 : 4); return w === v; });   /* v3 — 켜짐 정도 × 불빛 성격(건물 단위) */   /* (e) 사진 기준 — 환함 30% · 보통 40% · 드문드문 20% · 꺼짐 10% */
              if (part.length) solid(part, M.mats[v], M.roof, v + 1);
            }
          });
          signs(others);
          if (feats.own && !feats.own.hideLm) { feats.own.top = null; var w = solid([feats.own], mM, mT, 3); if (w) grp.add(new T.LineSegments(new T.EdgesGeometry(w.geometry, 20), mE)); top = feats.own.top || 0; }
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
        if (!(feats && feats.own && feats.own.hideLm) && !(ownMark && (ownMark.L.shape || +ownMark.L.h >= 200))) { var pin = new T.Mesh(new T.ConeGeometry(5, 13, 4).rotateX(Math.PI), mO), at = feats && feats.own ? feats.own.m : [0, 0]; pin.position.set(at[0], (feats && feats.own ? top : hAt(0, 0)) + 13, at[1]); pin.scale.setScalar(Math.max(1, HALF / 300)); grp.add(pin); }   /* v3(d) — 랜드마크 자리에선 주황 역원뿔 표시 생략 */
        dbg.beacons = 0; dbg.roofReds = 0; bridges(); roadLights(); landmarks();
        if (feats) feats.list.filter(function (b) { return b.t.h >= 60 && !b.t.lm; }).slice(0, 30).forEach(function (b) { var sp = new T.Sprite(mBeacon); sp.position.set(b.m[0], (b.top || b.t.h) + 1.5, b.m[1]); sp.scale.setScalar(.022); grp.add(sp); dbg.roofReds = (dbg.roofReds || 0) + 1; });
        applyWide();
        R.shadowMap.needsUpdate = true; info(); draw();
      }

      function info() {
        var a = [ownMark ? '오렌지 건물 = 내 건물 — ' + ownMark.L.n + ' ' + (+ownMark.L.h).toFixed(ownMark.L.h % 1 ? 1 : 0) + 'm' : feats && feats.own ? '오렌지 건물 = 내 건물' + (dbg.mine.kind === 'real' ? '(' + dbg.mine.h.toFixed(1) + 'm)' : '(높이 추정)') : mine.length ? '오렌지 선 = 내 땅' : '오렌지 핀 = 내 주소'];
        if (feats) a.push(dbg.nBldg ? (dbg.total > dbg.nBldg ? '건물 ' + dbg.total + '동 중 ' + (WIDE ? dbg.nBldg + '동(가까운 순+고층)' : '가까운 ' + dbg.nBldg + '동') : '건물 ' + dbg.nBldg + '동') + (dbg.guess ? ' · 높이 추정 ' + dbg.guess + '동(층수×3.3m)' : '') + (dbg.none ? ' · 층수 자료 없음 ' + dbg.none + '동은 6m로 표시' : '') : '주변 건물 자료가 없습니다');
        else if (why.bldg) a.push('주변 건물 자료를 불러오지 못했습니다');
        marks.forEach(function (m) {
          var L = m.L, f = m.found, H = (+L.h).toFixed(L.h % 1 ? 1 : 0) + 'm';
          if (L.osm) a.push(L.n + ' ' + H + ' — 오픈스트리트맵 높이로 세움');
          else if (L.shape && f) a.push(L.n + ' — 건물 자료 ' + f.n + '층(' + (f.k === 'real' ? f.h + 'm' : f.k === 'guess' ? '층수로 ' + f.h + 'm 추정' : '층수 없음') + ') → 공식 높이 ' + H + ', 실제 모양으로 세움');
          else if (L.type === 'bldg' && f) a.push(L.n + ' — 건물 자료 ' + f.n + '층(' + (f.k === 'real' ? f.h + 'm' : f.k === 'guess' ? '층수로 ' + f.h + 'm 추정' : '층수 없음') + ') → 공식 높이 ' + H + '로 보정');
          else if (f) a.push(L.n + ' ' + H + ' — 건물 자료엔 ' + f.n + '층 건물로만 있어 탑은 공식 높이로 따로 세움');
          else a.push(L.n + ' ' + H + ' — ' + (feats ? '건물 자료에 없어 ' : '') + '공식 위치·높이로 세움');
        });
        if (WIDE) a.push('넓게 보기 — 가장 높은 구조물 ' + Math.round(dbg.maxH || GMAX || 0) + 'm · 꼭대기와 그림자 끝이 한 화면에 들어오게 반경 ' + HALF + 'm로 맞췄습니다');
        if (brs && brs.length) a.push('다리 ' + (dbg.bridgeDrawn || brs.length) + '곳 — 오픈스트리트맵 교량 자료 · 높이 자료가 없어 양끝 땅높이를 잇고 아래에서 6m 이상 띄운 추정');
        else if (why.osm) a.push('다리 자료(오픈스트리트맵)를 받지 못했습니다');
        if (dbg.roads > 0) a.push('큰길 ' + dbg.roads + '구간 — 흐르는 전구 불빛'); else if (why.rd) a.push('큰길(올림픽대로 등) 자료를 받지 못했습니다');
        a.push(dbg.demOk ? '고도 과장 ×1.5 · 그림자 배수는 평지 기준' : '지형 높낮이 없음(평평한 바닥)');
        hud.innerHTML = a.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + (feats ? '<span class="k3lg" aria-label="건물 색 안내"><i style="background:#f2e6c9"></i>주거<i style="background:#7fc4d5"></i>상업·근린<i style="background:#7d93b5"></i>업무·공공<i style="background:#ff6b00"></i>내 건물</span>' : ''); return a;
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
      var SKYE = skyPrep([[-24, '#181828', '#1e2438', '#2c3648'], [-9, '#1c1f36', '#28304a', '#383848'], [-3, '#182a5a', '#4b3f7e', '#a85a72'], [1, '#3a4f8e', '#94548c', '#ff8f55'], [6, '#5478b6', '#a08ab0', '#ffb377'], [14, '#4c85cd', '#8fb8e4', '#cfe6f8'], [28, '#4a86cf', '#8bb8e4', '#d6ebfb']]);
      var SKYM = skyPrep([[-24, '#181828', '#1e2438', '#2c3648'], [-9, '#1c1f36', '#28304a', '#383848'], [-3, '#1a2c5c', '#50447f', '#b56c7c'], [1, '#3d5492', '#a06490', '#ffa66a'], [6, '#577db9', '#a894b0', '#ffc48f'], [14, '#4c85cd', '#8fb8e4', '#cfe6f8'], [28, '#4a86cf', '#8bb8e4', '#d6ebfb']]);
      function skyAt(a, am) {
        var A = am ? SKYM : SKYE, i, k;
        if (a <= A[0][0]) return [rgb2hex(A[0][1]), rgb2hex(A[0][2]), rgb2hex(A[0][3])];
        if (a >= A[A.length - 1][0]) { k = A[A.length - 1]; return [rgb2hex(k[1]), rgb2hex(k[2]), rgb2hex(k[3])]; }
        for (i = 0; i < A.length - 1; i++) if (a <= A[i + 1][0]) { k = smooth(A[i][0], A[i + 1][0], a); return [rgb2hex(lerpRgb(A[i][1], A[i + 1][1], k)), rgb2hex(lerpRgb(A[i][2], A[i + 1][2], k)), rgb2hex(lerpRgb(A[i][3], A[i + 1][3], k))]; }
        return ['#4a86cf', '#8bb8e4', '#d6ebfb'];
      }
      /* ---------- 576 — 넓게보기: 건물 꼭대기와 그림자 끝이 한 화면에 들어오는 가장 가까운 거리까지만 물러난다 ---------- */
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
        if (PRIDE && !(brs && brs.length)) rds.forEach(function (r) { if (r.dim !== 0) return; [.3, .5, .7].forEach(function (k) { var q = r[Math.floor((r.length - 1) * k)]; pts.push([q[0], hAt(q[0], q[1]) + 10, q[1]]); }); });   /* v3af — 남산: 감싸는 길(소월로)까지 처음부터 한 화면에 */
        if (PRIDE && brs && brs.length) brs.map(function (b) { var q = b.pts[Math.floor(b.pts.length / 2)]; return [q[0], q[1], Math.hypot(q[0], q[1])]; }).filter(function (q) { return q[2] < 1700; }).sort(function (u, v) { return u[2] - v[2]; }).slice(0, 4).forEach(function (q) { pts.push([q[0], hAt(q[0], q[1]) + 10, q[1]]); });   /* v3(d) — 남산·롯데: 가까운 다리까지 한 화면에 */
        var mnx = 1e9, mny = 1e9, mnz = 1e9, mxx = -1e9, mxy = -1e9, mxz = -1e9;
        pts.forEach(function (p) { mnx = Math.min(mnx, p[0]); mxx = Math.max(mxx, p[0]); mny = Math.min(mny, p[1]); mxy = Math.max(mxy, p[1]); mnz = Math.min(mnz, p[2]); mxz = Math.max(mxz, p[2]); });
        var cx = (mnx + mxx) / 2, cz = (mnz + mxz) / 2, midY = (mny + mxy) / 2, r = 40;
        pts.forEach(function (p) { r = Math.max(r, Math.hypot(p[0] - cx, p[1] - midY, p[2] - cz)); });
        /* 실제 화면(가로세로 비율 · 보는 각도)에 점들을 투영해 보고 — 꼭대기와 그림자 끝이 여백 안에 다 들어오는 가장 가까운 거리와 보는 높낮이를 찾는다 */
        var w = stage.clientWidth || 390, h = stage.clientHeight || 600;
        cam.aspect = w / h; cam.near = 1; cam.far = 60000; cam.updateProjectionMatrix();
        var e2 = V.el * RAD, a2 = V.az * RAD, vv = new T.Vector3(), cy = midY;
        function placeAt(d, ty) { cam.position.set(cx + d * Math.cos(e2) * Math.sin(a2), ty + d * Math.sin(e2), cz - d * Math.cos(e2) * Math.cos(a2)); cam.lookAt(cx, ty, cz); cam.updateMatrixWorld(); }
        var AZS = PRIDE ? [0, 60, 120, 180, 240, 300].map(function (k) { return (V.az + k) * RAD; }) : [a2];   /* v3(g) — 남산·롯데: 돌려 봐도 타워·다리가 화면 안에 */
        function fitsAt(d, ty) { if (AZS.length > 1) { var keep = a2, ok = true; for (var zi = 0; zi < AZS.length && ok; zi++) { a2 = AZS[zi]; ok = fitsAt1(d, ty); } a2 = keep; placeAt(d, ty); return ok; } return fitsAt1(d, ty); }
        function fitsAt1(d, ty) { placeAt(d, ty); for (var i = 0; i < pts.length; i++) { vv.set(pts[i][0], pts[i][1], pts[i][2]).project(cam); if (Math.abs(vv.x) > .92 || Math.abs(vv.y) > .92 || vv.z > 1) return false; } return true; }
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
      function doSun() {
        var a = sun.alt, A = Math.max(a, .5) * RAD, Z = sun.az * RAD, k = clamp(a / 28, 0, 1), dayF = smooth(-4, 10, a), nightF = 1 - smooth(-6, 2.5, a), low = smooth(-1.5, 3, a), warm = smooth(-3, 2, a) * (1 - smooth(7, 18, a));
        light.position.set(LSC * Math.cos(A) * Math.sin(Z), LSC * Math.sin(A), -LSC * Math.cos(A) * Math.cos(Z));
        light.intensity = low * (.95 + 2.25 * k); light.color.copy(C.sunLow).lerp(C.sunHigh, smooth(2, 22, a));
        hemi.intensity = mixv(.2, .86 + .46 * k, dayF); hemi.color.copy(C.hemiNight).lerp(C.hemiDay, dayF).lerp(C.hemiWarm, warm * .45); hemi.groundColor.copy(C.gndNight).lerp(C.gndDay, dayF);
        moon.intensity = nightF * .5;
        for (var i = 0; i < glow.length; i++) { var o = glow[i]; o.m.emissiveIntensity = (o.base || 0) + nightF * o.k; }
        nightNow = nightF;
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
      function paint() { raf = 0; if (dead) return; aim(); anim(performance.now()); R.render(sc, cam); dbg.renders++; if (!dbg.first) dbg.first = performance.now(); dbg.cam = [Math.round(cam.position.x), Math.round(cam.position.y), Math.round(cam.position.z)]; dbg.look = WIDE ? [Math.round(CTR.x), Math.round(CTR.y), Math.round(CTR.z)] : [0, Math.min(top / 3, 15) | 0, 0]; }
      function draw() { if (!raf && !dead) raf = requestAnimationFrame(paint); }
      function resize() { var w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (WIDE) autoFit(); draw(); }

      /* 한 손가락 = 돌리기 · 두 손가락 = 확대 */
      var P = {}, gap = 0;
      function spread() { var k = Object.keys(P); return k.length > 1 ? Math.hypot(P[k[0]][0] - P[k[1]][0], P[k[0]][1] - P[k[1]][1]) : 0; }
      var tap = null;
      el.addEventListener('pointerdown', function (e) { tap = Object.keys(P).length ? null : { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId }; P[e.pointerId] = [e.clientX, e.clientY]; gap = spread(); try { el.setPointerCapture(e.pointerId); } catch (x) { } });
      el.addEventListener('pointermove', function (e) {
        var p = P[e.pointerId]; if (!p) return; if (Object.keys(P).length > 1) tap = null; var dx = e.clientX - p[0], dy = e.clientY - p[1]; P[e.pointerId] = [e.clientX, e.clientY];
        if (Object.keys(P).length > 1) { var s = spread(); if (gap && s) { V.dist = clamp(V.dist * gap / s, 60, MAXD); AUTO.on = false; } gap = s; } else { V.az = (V.az + dx * .4 + 360) % 360; V.el = clamp(V.el + dy * .3, 5, 85); }
        draw();
      });
      ['pointerup', 'pointercancel'].forEach(function (n) {
        el.addEventListener(n, function (e) {
          if (!P[e.pointerId]) return; delete P[e.pointerId]; gap = spread(); write();
          if (n === 'pointerup' && tap && tap.id === e.pointerId && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 8 && performance.now() - tap.t < 450) flash(4000);    /* 톡 누르면 설명이 잠깐 */
          if (Object.keys(P).length) tap = null;
        });
      });
      el.addEventListener('wheel', function (e) { e.preventDefault(); V.dist = clamp(V.dist * Math.exp(e.deltaY * .001), 60, MAXD); AUTO.on = false; draw(); later(); }, { passive: false });
      el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      el.addEventListener('keydown', function (e) {
        if (e.key === 'i' || e.key === 'I') { flash(5000); return; }
        var k = { ArrowLeft: ['az', -6], ArrowRight: ['az', 6], ArrowUp: ['el', 4], ArrowDown: ['el', -4], '+': ['dist', -30], '-': ['dist', 30] }[e.key]; if (!k) return; e.preventDefault();
        V[k[0]] += k[1]; V.az = (V.az + 360) % 360; V.el = clamp(V.el, 5, 85); if (k[0] === 'dist') AUTO.on = false; V.dist = clamp(V.dist, 60, MAXD); draw(); later();
      });
      function lost(e) { e.preventDefault(); broke(); } el.addEventListener('webglcontextlost', lost);

      /* ---------- 위성 · 지형 · 건물 ---------- */
      function bldBox() { var bh = Math.min(HALF, PRIDE ? 1400 : 650), dA = bh / 111132, dO = bh / mx; return [lon - dO, lat - dA, lon + dO, lat + dA]; }   /* 576 — 넓게보기에서도 건물 자료는 줄기 핵심 반경(최대 650m)까지만 */
      function sat(src) {
        var key = (g.KTS_GOV && g.KTS_GOV.vwKey) || '', z = HALF > 1200 ? 15 : HALF > 400 ? 16 : 17;   /* v3 — 1.8km면 z15 · 576 — 넓게보기(반경 400m 초과)에서는 위성 타일을 한 단계 넓게(z16) */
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
        if (!feats) { tick(1, 0); J.push(buildings(bldBox()).then(function (f) { if (dead) return; feats = take(f); build(); }).catch(function () { why.bldg = 1; bad.push('건물'); }).then(function () { tick(0, 1); })); }
        if (PRIDE && !rds.length) roadsOsm([box[1], box[0], box[3], box[2]].map(function (v) { return v.toFixed(6); }).join(','));   /* v3(l) */
        if (PRIDE && !brs) { brs = builtinBridges([]); brs.tmp = brs.length || olympic().length ? 0 : 1; dbg.bridgesBuiltin = brs.length; if (brs.length) { dbg.bridges = brs.length; build(); } }   /* v3ae — 롯데 둘레는 내장 두 다리만 켠다(외부 자료의 고가·램프·석촌호수 둘레 불빛이 섞이고 겹쳐 하얗게 타던 것) */   /* v3(n) — 남산·롯데: 지도 자료를 기다리지 않고 내장 다리를 먼저 세운다(지난판은 서버 3곳×30초를 기다린 뒤에야 세워 다리가 안 보였음) */
        if (!brs || brs.tmp) overpass().catch(function () { if (dead) return; why.osm = 1; dbg.bridges = -1; info(); });   /* v3(j) — 자료가 안 와도 잠실대교·잠실철교는 켠다 */
        Promise.all(J).then(function () {
          if (dead) return; build(); dbg.ready = performance.now(); stat.textContent = ''; if (!flash.once) { flash.once = 1; flash(4500); } q('[data-k=reload]').hidden = !bad.length; if (!bad.length) return;
          toast(bad.length > 1 ? bad.join('·') + ' 자료를 불러오지 못했습니다 — 받은 것만 보여 드립니다. 잠시 뒤 다시 불러오기' : bad[0] === '위성' ? '위성 자료를 불러오지 못해 그림자 지형만 보여 드립니다 — 잠시 뒤 다시 보기' : bad[0] === '지형' ? '지형 고도를 불러오지 못해 평평한 화면으로 보여 드립니다' : '주변 건물 자료를 불러오지 못했습니다 — 잠시 뒤 다시 불러오기');
        }).catch(broke);
      }
      resize(); build(); idle();
      return {
        size: resize, sun: doSun, fetch: fetchAll, info: info, sky: function () { return skyC; },
        canvas: function () { if (raf) cancelAnimationFrame(raf); paint(); return el; },
        free: function () {
          cancelAnimationFrame(raf); clearTimeout(idleT); el.removeEventListener('webglcontextlost', lost); wipe(); G.dispose(); [ground.material].concat(mats).forEach(function (m) { m.dispose(); }); texs.forEach(function (t) { t.dispose(); });
          light.shadow.dispose(); R.dispose(); R.forceContextLoss(); el.remove(); dbg.disposed = true;
        }
      };
    }
  }

  var KTS = g.KTSDiag3D = { open: open, close: function () { if (cur) cur.api.close(); }, version: VER, solar: solar, say: say, _dbg: dbg };
})(window);
