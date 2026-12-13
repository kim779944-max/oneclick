/* ==========================================================================
   수지분석 계산 엔진 (021 · 2026-12-13) — 화면·A4·엑셀이 모두 이 하나만 쓴다
   · 단위: 천원. 줄마다 천원으로 맞춘 값을 원장에 담고, 합계는 그 원장을 더한다 → 눈에 보이는 합이 항상 맞는다.
   · 모든 줄은 금액(v)과 산출근거(why)를 함께 갖는다. f 는 엑셀 수식(입력 시트 참조).
   · 부가세: 표준 양식 기본 6%(바꿀 수 있음). 지출은 (3)항 소계에만 붙이고 이자에는 붙이지 않는다.
   ========================================================================== */
(function (g) {
  'use strict';
  var PY = 3.3058;
  /* 국토계획법 시행령 제84·85조 상한 — [건폐율, 용적률]. 실제는 시·군 조례가 더 낮을 수 있다 */
  var ZONE = { '제1종전용주거': [50, 100], '제2종전용주거': [50, 150], '제1종일반주거': [60, 200], '제2종일반주거': [60, 250], '제3종일반주거': [50, 300], '준주거': [70, 500], '중심상업': [90, 1500], '일반상업': [80, 1300], '근린상업': [70, 900], '유통상업': [80, 1100], '전용공업': [70, 300], '일반공업': [70, 350], '준공업': [70, 400], '보전녹지': [20, 80], '생산녹지': [20, 100], '자연녹지': [20, 100], '보전관리': [20, 80], '생산관리': [20, 80], '계획관리': [40, 100], '농림': [20, 80], '자연환경보전': [20, 80] };
  /* 세부 항목 — [키, 이름, 묶음]. 값을 넣지 않으면 0(또는 일괄 줄에 포함) */
  var ITEMS = [
    ['l1', '사업양도양수비', 'land'], ['l2', '지주작업비', 'land'],
    ['i1', '설계·감리', 'ind'], ['i2', '지구단위·교통영향', 'ind'], ['i3', '건축허가', 'ind'], ['i4', '시설분담금', 'ind'], ['i5', '상하수도분담금', 'ind'], ['i6', '미술장식품', 'ind'],
    ['s1', 'M/H 부지임차료', 'sale'], ['s2', '분양대행 수수료', 'sale'], ['s3', '분양보증 수수료', 'sale'], ['s4', '광고선전비', 'sale'], ['s5', '견본주택 운영비', 'sale'],
    ['t1', '보증금 이자', 'tax'], ['t2', '학교용지 분담금', 'tax'], ['t3', '광역교통시설 분담금', 'tax'], ['t4', '심사·기부채납', 'tax'], ['t5', '기반시설', 'tax'],
    ['e1', '신탁 수수료', 'etc'], ['e2', '사업단 금융비용', 'etc'], ['e3', '법무법인', 'etc'], ['e4', '총사업비 검증', 'etc'], ['e5', 'PM 용역', 'etc'], ['e6', '세무·회계', 'etc'], ['e7', '민원처리', 'etc'], ['e8', '입주관리', 'etc'],
    ['f1', '수수료(인지대·자문료)', 'fin'], ['f2', '중도금 무이자', 'fin'], ['f3', '미달액', 'fin'], ['f4', '금융주선수수료', 'fin']
  ];
  var DEF = { site: '', zone: '', kind: 'sale', land: '', landP: '', units: '', price: '', far: 200, bcr: 60, build: 3800, ind: 8, sell: 4, pf: 0, rate: 7, months: 12, rentM: 60, acq: 4.6, reg: 0.2, vat: 6, floors: '', types: [], items: {} };
  function N(v) { v = typeof v === 'string' ? v.replace(/,/g, '') : v; return isFinite(+v) ? +v : 0 }
  function R(v) { return Math.round(v + 1e-9) }
  function F(v, d) { return Number(v).toLocaleString('ko-KR', { maximumFractionDigits: d == null ? 0 : d }) }
  function zoneOf(s) { var k = Object.keys(ZONE).filter(function (z) { return String(s || '').replace(/\s/g, '').indexOf(z) >= 0 }); return k.length ? { name: k[0] + '지역', bcr: ZONE[k[0]][0], far: ZONE[k[0]][1] } : null }
  function norm(a) { var o = {}; for (var k in DEF) o[k] = a && a[k] != null && a[k] !== '' ? a[k] : DEF[k]; o.items = (a && a.items) || {}; o.types = ((a && a.types) || []).filter(function (t) { return N(t.m2) > 0 && N(t.n) > 0 }); return o }
  function miss(a) { var m = []; if (!(N(a.land) > 0)) m.push('대지면적'); if (!(N(a.landP) > 0)) m.push('토지 평단가'); if (!norm(a).types.length && !(N(a.units) > 0)) m.push('세대수'); if (!(N(a.price) > 0) && !(a.types || []).some(function (t) { return N(t.p) > 0 })) m.push(a.kind === 'rent' ? '임대료' : '분양가'); return m }

  /* mp 분양가 배수, mc 공사비 배수 — 민감도와 손익분기가 같은 식을 쓴다 */
  function calc(a0, mp, mc) {
    var a = norm(a0); mp = mp || 1; mc = mc || 1;
    var rent = a.kind === 'rent', landPy = N(a.land) / PY, gfa = N(a.land) * N(a.far) / 100, gfaPy = gfa / PY;
    var T = a.types.length ? a.types.map(function (t, i) { return { name: t.name || (i + 1) + '타입', m2: N(t.m2), n: N(t.n), p: N(t.p) || N(a.price) } }) : [{ name: '전체', m2: gfa / (N(a.units) || 1), n: N(a.units), p: N(a.price), auto: true }];
    var units = T.reduce(function (s, t) { return s + t.n }, 0), it = a.items;
    function L(k, name, v, why, f) { return { k: k, name: name, v: R(v), why: why, f: f } }
    /* 수입 */
    var rev = T.map(function (t, i) {
      var p = t.p * mp, one = t.m2 / PY * p * (rent ? N(a.rentM) : 1), v = t.auto ? gfaPy * p * (rent ? N(a.rentM) : 1) : one * t.n;
      var l = L('r' + i, rent ? '임대수입' : '분양수입', v, F(t.m2, 1) + '㎡ ÷ 3.3058 × ' + F(p, 1) + '천원/평' + (rent ? ' × ' + a.rentM + '개월' : '') + ' × ' + F(t.n) + '세대');
      l.type = t.name; l.one = R(one); l.t = t; return l;
    });
    function sum(x) { return x.reduce(function (s, l) { return s + l.v }, 0) }
    var revSub = sum(rev), vat = N(a.vat) / 100, revVat = R(revSub * vat), revTot = revSub + revVat;
    /* 지출 */
    var gr = {}; ITEMS.forEach(function (x) { (gr[x[2]] = gr[x[2]] || []).push(x) });
    function items(gk, bulk) { return gr[gk].map(function (x) { var v = N(it[x[0]]); return L(x[0], x[1], v, v ? '직접 입력' : bulk ? '일괄에 포함' : '미입력 — 해당하면 입력') }) }
    function rest(gk, total) { return Math.max(0, R(total) - gr[gk].reduce(function (s, x) { return s + R(N(it[x[0]])) }, 0)) }
    var buy = L('buy', '토지매입', landPy * N(a.landP), F(landPy, 1) + '평 × ' + F(N(a.landP)) + '천원/평');
    var land = [buy, L('acq', '제세공과금(취득세 등)', buy.v * N(a.acq) / 100, '토지매입 × ' + a.acq + '%'), L('reg', '등기비용', buy.v * N(a.reg) / 100, '토지매입 × ' + a.reg + '%')].concat(items('land'));
    var dir = [L('dir', '도급공사비', gfaPy * N(a.build) * mc, '연면적 ' + F(gfaPy, 1) + '평 × ' + F(N(a.build) * mc) + '천원/평')];
    var ind = [L('indR', '간접공사비 일괄', rest('ind', dir[0].v * N(a.ind) / 100), '직접공사비 × ' + a.ind + '% − 아래 직접 입력분')].concat(items('ind', 1));
    var sell = [L('selR', '분양비 일괄', rest('sale', revSub * N(a.sell) / 100), '매출 × ' + a.sell + '% − 아래 직접 입력분')].concat(items('sale', 1));
    var G = [{ k: 'land', name: '토지비', L: land }, { k: 'dir', name: '직접공사비', L: dir }, { k: 'ind', name: '간접공사비', L: ind }, { k: 'sale', name: '분양비', L: sell }, { k: 'tax', name: '공과·분담금', L: items('tax') }, { k: 'etc', name: '기타 사업추진비', L: items('etc') }];
    G.forEach(function (x) { x.v = sum(x.L) });
    var expSub = G.reduce(function (s, x) { return s + x.v }, 0), expVat = R(expSub * vat), expTot3 = expSub + expVat;
    var fi = items('fin'), fin = [fi[0], L('int', '이자', N(a.pf) * N(a.rate) / 100 * N(a.months) / 12, N(a.pf) ? 'PF ' + F(N(a.pf)) + '천원 × 연 ' + a.rate + '% × ' + a.months + '/12' : 'PF 금액 미입력')].concat(fi.slice(1));
    var finTot = sum(fin), cost = expTot3 + finTot, profit = revTot - cost;
    return { a: a, rent: rent, landPy: landPy, gfa: gfa, gfaPy: gfaPy, units: units, rev: rev, revSub: revSub, revVat: revVat, revTot: revTot, G: G, expSub: expSub, expVat: expVat, expTot3: expTot3, fin: fin, finTot: finTot, cost: cost, profit: profit, margin: revTot ? profit / revTot * 100 : 0,
      blank: ITEMS.filter(function (x) { return !N(it[x[0]]) && !/ind|sale/.test(x[2]) }).length };
  }
  function tone(m) { return Math.abs(m) <= .5 ? 'z' : m > 0 ? 'p' : 'm' }
  function full(a) {
    var B = calc(a), S = [.95, 1, 1.05].map(function (c) { return [.95, 1, 1.05].map(function (p) { var r = calc(a, p, c); return { p: p, c: c, profit: r.profit, margin: r.margin, tone: tone(r.margin) } }) });
    var lo = 0.001, hi = 50, be = null;
    if (calc(a, hi).profit > 0) { for (var i = 0; i < 60; i++) { var m = (lo + hi) / 2; if (calc(a, m).profit >= 0) hi = m; else lo = m } be = hi }
    B.sens = S; B.avgP = B.rev.reduce(function (s, l) { return s + l.t.p * l.t.m2 * l.t.n }, 0) / B.rev.reduce(function (s, l) { return s + l.t.m2 * l.t.n }, 0);
    B.be = be ? Math.ceil(be * B.avgP) : null; B.tone = tone(B.margin); return B;
  }
  g.KTS_SUJI = { calc: calc, full: full, miss: miss, norm: norm, zoneOf: zoneOf, ITEMS: ITEMS, DEF: DEF, F: F, N: N, PY: PY };
})(typeof window !== 'undefined' ? window : globalThis);
