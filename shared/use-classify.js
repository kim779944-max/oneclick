/* =============================================================================
   KTS 원클릭 — 실거래 대조 · 토지 선례 · 건물 용도 판정 (041 · 558 · 569 · 2026-12-20)
   /kakao/ · /diag/ 가 함께 쓰는 계산만 모은 파일. 화면·통신 코드는 없다(같은 입력 → 같은 값).
   · matchMaskedDeals : 국토부 상업·업무용 실거래의 가린 지번(3**)을 건축물대장 속성과 대조
   · landValue        : 토지 — 유사 선례 → 개별요인 보정 → 공시지가 교차 확인
   · classifyUse      : 주거용 / 근생 / 오피스텔 판정(확인용 참고)
   ============================================================================= */
(function (w) {
  'use strict';
  function n(v) { return +String(v == null ? '' : v).replace(/[,\s]/g, '') || 0; }
  function s(v) { return String(v == null ? '' : v).trim(); }
  function med(a) { a = a.slice().sort(function (x, y) { return x - y; }); var m = a.length >> 1; return !a.length ? 0 : a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }

  /* ---------- 1. 가린 지번 대조 ---------- */
  var CONF = {
    exact_jibun: [1.00, '확정'], exact_jibun_attached: [0.99, '확정'],
    stage1: [0.97, '정확매칭'], stage2: [0.90, '정확매칭'],
    stage3: [0.60, '추정매칭'], land_area: [0.55, '추정매칭'], neighbor_exact: [0.50, '인접후보']
  };
  var USE_MIN = 0.90;   /* 이 값 아래는 시세 숫자에 넣지 않는다 */
  function norm(b) {   /* '321-090'→'321-90' · '321-0'→'321' · '산 302-30'→'산302-30' · '310-4 외 2필지'→'310-4' */
    var m = s(b).replace(/\s*외\s*\d+\s*필지.*$/, '').match(/(산)?\s*(\d+)(?:-(\d+))?$/); if (!m) return '';
    return (m[1] || '') + (+m[2]) + (+m[3] ? '-' + (+m[3]) : '');
  }
  function maskedOk(masked, bunji) {   /* 본번 첫 자리만 남기고 나머지 자릿수만큼 '*' · 부번은 생략 → 자릿수까지 본다 */
    var m = s(masked).split(/\s+/).pop(), b = norm(bunji); if (!m || !b) return false;
    if ((m.charAt(0) === '산') !== (b.charAt(0) === '산')) return false;
    m = m.replace(/^산/, ''); var bon = b.replace(/^산/, '').split('-')[0];
    if (/^\d+\*+$/.test(m)) return m.length === bon.length && bon.indexOf(m.replace(/\*+$/, '')) === 0;
    var head = (m.match(/^\d+/) || [''])[0];
    return m.indexOf('*') >= 0 ? !!head && bon.indexOf(head) === 0 : norm(m) === b.replace(/^산/, '');
  }
  function maskedOkAny(masked, set) { return set.some(function (x) { return maskedOk(masked, x); }); }
  function near(a, b, tol) { return a > 0 && b > 0 && Math.abs(a - b) <= b * tol; }
  function sameTown(deal, town) {   /* '가평읍 개곡리' ↔ '개곡리' · 읍·면이 둘 다 있으면 그것까지 같아야 한다 */
    deal = s(deal); town = s(town); if (!deal || !town) return false;
    return deal === town || (deal.split(/\s+/).pop() === town.split(/\s+/).pop() && (town.indexOf(' ') < 0 || deal.indexOf(' ') < 0));
  }
  /* t: {town, jibun, year, tot, plat, attached:[지번], attachedComplete, multiLot, hasBldg} */
  function gradeDeal(d, t) {
    if (!sameTown(d.umdNm, t.town)) return null;
    var jb = s(d.jibun), me = norm(t.jibun), att = (t.attached || []).map(norm), all = [me].concat(att);
    var yr = n(d.buildYear), tot = n(d.buildingAr), plat = n(d.plottageAr);
    if (jb.indexOf('*') < 0) {
      var q = norm(jb); if (!q) return null;
      if (q === me) return { g: 'exact_jibun', why: ['지번 일치'] };
      if (att.indexOf(q) >= 0) return { g: 'exact_jibun_attached', why: ['부속지번 일치'] };
      if (!t.hasBldg && q.split('-')[0] === me.split('-')[0]) return { g: 'neighbor_exact', why: ['같은 본번의 옆 지번'] };
      return null;
    }
    if (!maskedOkAny(jb, all)) return null;
    var y = yr > 0 && yr === t.year, yBad = yr > 0 && t.year > 0 && Math.abs(yr - t.year) > 1;
    var a5 = near(tot, t.tot, 0.05), p5 = near(plat, t.plat, 0.05);
    if (y && a5) {
      if (p5 || (t.multiLot && plat > 0)) return { g: 'stage1', why: ['건축년도', '연면적', p5 ? '대지면적' : '여러 필지라 대지면적은 완화'] };
      return { g: 'stage2', why: ['건축년도', '연면적'].concat(plat && t.plat ? ['대지면적은 다름'] : []) };
    }
    if (!yBad && near(tot, t.tot, 0.15)) return { g: 'stage3', why: ['연면적 비슷'] };
    if (!yBad && !yr && p5) return { g: 'land_area', why: ['대지면적만 비슷'] };
    return null;
  }
  function matchMaskedDeals(deals, t) {
    var o = { sure: [], guess: [], out: 0, complete: t.attachedComplete === true };
    (deals || []).forEach(function (d) {
      var r = gradeDeal(d, t); if (!r) { o.out++; return; }
      var c = CONF[r.g], x = { deal: d, grade: r.g, conf: c[0], label: c[1], why: r.why };
      (c[0] >= USE_MIN ? o.sure : o.guess).push(x);
    });
    return o;
  }
  /* 건축HUB getBrAtchJibunInfo 목록 → 대상 건물의 지번 묶음. 다 받지 못했으면 complete=false('단일 필지'라 단정하지 않는다) */
  function attachedOf(items, total, jibun) {
    function mk(g, b, j) { return (s(g) === '1' ? '산' : '') + (+b || 0) + (+j ? '-' + (+j) : ''); }
    var me = norm(jibun), rows = (items || []).map(function (x) { return { main: mk(x.platGbCd, x.bun, x.ji), sub: mk(x.atchPlatGbCd, x.atchBun, x.atchJi) }; });
    var hit = rows.filter(function (r) { return r.sub === me; })[0], main = hit ? hit.main : me, set = {};
    rows.forEach(function (r) { if (r.main === main) { set[r.main] = 1; set[r.sub] = 1; } });
    delete set[me];
    return { main: main, list: Object.keys(set), complete: (items || []).length >= (+total || 0) };
  }

  /* ---------- 2. 토지 — 유사 선례 + 개별요인 보정 ---------- */
  var MOK = { '공장용지': '장', '주차장': '차', '하천': '천', '유원지': '원' };
  function mok(v) { v = s(v).replace(/\s/g, ''); return MOK[v] || v.charAt(0); }
  function zone(v) { return s(v).replace(/\s/g, '').replace(/지역$/, ''); }
  function zonesOf(names) {
    var z = {}; (names || []).forEach(function (x) { x = s(x); if (/(전용주거|일반주거|준주거|상업|공업|녹지|보전관리|생산관리|계획관리|농림|자연환경보전)(지역)?$/.test(x)) z[zone(x)] = 1; });
    return Object.keys(z);
  }
  var NEIGH = [['보전관리', '생산관리'], ['농림', '자연환경보전'], ['보전녹지', '생산녹지', '자연녹지'], ['제1종일반주거', '제2종일반주거'], ['제2종일반주거', '제3종일반주거']];
  function nearZone(a, b) { return NEIGH.some(function (g) { return g.indexOf(a) >= 0 && g.indexOf(b) >= 0; }); }
  var HARD = /(^|[^준])보전산지|임업용산지|공익용산지|개발제한구역|개발행위허가제한지역|자연보전권역/;
  var WIDE = /자연보전권역/;   /* 시·군 전체에 걸리는 권역 — 이것만으로는 같은 지목 선례를 버리지 않는다 */
  var NOUSE = { '도': '도로(도)', '구': '구거(구)', '천': '하천(천)' };   /* 091 — 지목만으로 추천 용도가 성립하지 않는 땅 */
  function limits(t) {   /* 개발 제한 사유 — 하나라도 있으면 일반 토지 거래와 섞지 않는다 */
    var a = [], z = t.zones || [];
    if (t.road === 'suspect') a.push('맹지 의심');
    if (t.slope >= 25) a.push('평균 경사 ' + t.slope.toFixed(1) + '°');
    z.forEach(function (x) { if (x === '농림' || x === '자연환경보전') a.push(x + '지역'); });
    var hs = (t.uses || []).filter(function (x) { return HARD.test(x); }), h = hs.filter(function (x) { return !WIDE.test(x); })[0] || hs[0]; if (h) a.push(h);   /* 필지 제한을 권역보다 먼저 적는다 */
    return a;
  }
  function factors(t, sameZone, scope) {   /* 보정률은 상·하한을 정해 둔 당사 기준 — 확인 안 된 항목은 0% */
    var f = [], side = s(t.side), hard = limits(t).some(function (x) { return /지역$|산지|구역/.test(x); });
    f.push(t.road === 'suspect' ? ['도로', -15, '맹지 의심'] : t.road === 'short' ? ['도로', -7, '접한 길이 부족'] : t.road !== 'yes' ? ['도로', 0, '미확인'] : /광대/.test(side) ? ['도로', 5, side] : /세로/.test(side) ? ['도로', -5, side] : ['도로', 0, side || '접면 있음']);
    f.push(t.slope == null ? ['경사', 0, '미확인'] : [ '경사', t.slope >= 25 ? -20 : t.slope >= 15 ? -10 : 0, t.slope.toFixed(1) + '°']);
    f.push(['접근성', 0, scope === 'town' ? '같은 동네 선례' : '거리 자료 없음']);
    f.push(!hard ? ['추천 용도', 0, '큰 제한 없음'] : sameZone ? ['추천 용도', 0, '같은 용도지역 선례에 반영'] : ['추천 용도', -10, '개발 제한']);
    var r = f.reduce(function (p, x) { return p * (1 + x[1] / 100); }, 1);
    return { list: f, rate: Math.max(0.5, Math.min(1.5, r)) };
  }
  /* t: {town, mok, zones[], uses[], area, jiga, road, side, slope} → {ok, perM, …} | {hold:true, reason, …} | {none:true}
     091 — 지목을 알면 같은 지목 선례만 쓴다(다른 지목이 섞이면 임야가 대지값으로 튄다). zoneOff: 용도지역을 맞추지 못한 선례 */
  function landValue(deals, t) {
    var L = (deals || []).filter(function (x) { return s(x.cdealType) !== 'O' && !s(x.shareDealingType); }).map(function (x) {
      var ar = n(x.dealArea), amt = n(x.dealAmount) * 1e4;
      return { v: amt / ar, ar: ar, umd: s(x.umdNm), mok: mok(x.jimok), zone: zone(x.landUse) };
    }).filter(function (x) { return x.ar > 0 && x.v > 0 && Math.abs(x.ar - t.area) <= t.area * 0.25; });
    var lim = limits(t), zs = t.zones || [], me = mok(t.mok), eup = s(t.town).indexOf(' ') > 0 ? s(t.town).split(/\s+/)[0] : '';
    function town(x) { return sameTown(x.umd, t.town); }
    function eupOk(x) { return !!eup && x.umd.split(/\s+/)[0] === eup; }
    function zSame(x) { return zs.indexOf(x.zone) >= 0; }
    function zNear(x) { return zSame(x) || zs.some(function (z) { return nearZone(z, x.zone); }); }
    function far(v) { return t.jiga > 0 && (v > t.jiga * 3 || v < t.jiga * 0.3); }
    if (NOUSE[me]) return { hold: true, limits: [NOUSE[me]], dropped: 0, found: L.length, reason: '담보가치 희박' };
    var sim = me ? L.filter(function (x) { return x.mok === me; }) : [], dropped = 0, pick = null;
    function take(a, scope, where, sameZone, similar, zoneOff) {
      if (a.length < 3) return false;
      var m = med(a.map(function (x) { return x.v; })); if (far(m)) { dropped = Math.max(dropped, a.length); return false; }
      pick = { a: a, base: m, scope: scope, where: where, sameZone: sameZone, similar: similar, zoneOff: !!zoneOff }; return true;
    }
    take(sim.filter(function (x) { return town(x) && zSame(x); }), 'town', s(t.town), true, true) ||
      take(sim.filter(function (x) { return eupOk(x) && zSame(x); }), 'eup', eup, true, true) ||
      take(sim.filter(zSame), 'sgg', '같은 시·군·구', true, true) ||
      take(sim.filter(zNear), 'sgg', '같은 시·군·구', false, true) ||
      (!(zs.length && lim.some(function (x) { return !WIDE.test(x); })) && take(sim, 'sgg', '같은 시·군·구', false, true, true)) ||   /* 제한된 땅에 다른 용도지역 거래를 붙이지 않는다 */
      lim.length > 0 ||
      (!me && (take(L.filter(town), 'town', s(t.town), false, false) || take(L, 'sgg', '같은 시·군·구', false, false)));
    if (!pick) return (lim.length || dropped) && t.jiga > 0 ? { hold: true, limits: lim, dropped: dropped, found: sim.length, reason: '담보가치 희박' } : { none: true, limits: lim, found: L.length };
    var f = factors(t, pick.sameZone, pick.scope);
    return { ok: true, perM: Math.round(pick.base * f.rate), base: Math.round(pick.base), n: pick.a.length, where: pick.where, similar: pick.similar, sameZone: pick.sameZone, zoneOff: pick.zoneOff, zoneKnown: zs.length > 0, vals: pick.a.map(function (x) { return x.v; }), factors: f.list, rate: f.rate, limits: lim, dropped: dropped };
  }

  /* ---------- 3. 건물 용도 — 전세·대출 전 확인 ---------- */
  var ANNEX = /보일러실|기계실|창고|주차장|차고|관리사무소|경비실|전기실|화장실|물탱크/;
  function oneUse(p) {
    p = s(p); if (!p) return '';
    var home = /주택|아파트|연립|다세대|다가구|기숙사/.test(p), shop = /근린생활/.test(p);
    if (/오피스텔/.test(p)) return '오피스텔';
    if (home && shop) return '혼합';
    return shop ? '근생' : home ? '주거용' : '그 밖';
  }
  /* dongs: [{name, purps, annex}] — 같은 필지에 여러 동이면 넘긴다. dong 을 정하면 그 동만 본다 */
  function classifyUse(purps, opts) {
    opts = opts || {};
    function nm(d, i) { return s(d.name) || (i + 1) + '번째 동'; }
    var ds = (opts.dongs || []).filter(function (d) { return !d.annex && !(ANNEX.test(s(d.purps)) && oneUse(d.purps) === '그 밖'); });
    if (opts.dong) { ds = ds.filter(function (d) { return s(d.name) === s(opts.dong); }); purps = ds.length ? ds[0].purps : ''; }
    else if (ds.length) {
      var kinds = ds.map(function (d) { return oneUse(d.purps); }).filter(Boolean), uniq = kinds.filter(function (k, i) { return kinds.indexOf(k) === i; });
      if (uniq.length > 1) return { code: 'ask', label: '동을 먼저 정해 주세요', dongs: ds.map(nm), text: '한 필지에 용도가 다른 동이 함께 있습니다 — 볼 동을 정해 확인: ' + ds.slice(0, 5).map(nm).join(', ') + (ds.length > 5 ? ' 외 ' + (ds.length - 5) + '동' : '') };
      purps = ds[0].purps;
    } else if ((opts.dongs || []).length) return { code: 'annex', label: '판정 제외', text: '부속 건축물이라 판정하지 않습니다' };
    var k = oneUse(purps);
    if (!k) return { code: 'none', label: '판정 불가', text: '대장에 용도가 비어 있어 판정하지 않습니다' };
    if (k === '그 밖' && ANNEX.test(purps)) return { code: 'annex', label: '판정 제외', text: '부속 건축물이라 판정하지 않습니다' };
    var T = {
      '주거용': '주거용 — 대장상 주택',
      '근생': '근린생활시설 — 전세보증·주택자금 대출 대상이 아닐 수 있음(확인 필요)',
      '혼합': '주택과 근린생활시설이 섞인 건물 — 계약할 호실의 전유부 용도를 확인',
      '오피스텔': '오피스텔 — 주거용으로 쓰는지에 따라 전세보증·대출이 달라짐',
      '그 밖': '주택이 아닌 건물 — 전세보증·주택자금 대출 대상이 아닐 수 있음(확인 필요)'
    };
    return { code: k, label: k === '근생' ? '근린생활시설' : k, text: T[k] };
  }

  w.KTS_DEAL = { CONF: CONF, USE_MIN: USE_MIN, norm: norm, maskedOk: maskedOk, maskedOkAny: maskedOkAny, gradeDeal: gradeDeal, matchMaskedDeals: matchMaskedDeals, attachedOf: attachedOf, sameTown: sameTown, mok: mok, zonesOf: zonesOf, limits: limits, factors: factors, landValue: landValue, classifyUse: classifyUse };
})(typeof window !== 'undefined' ? window : globalThis);
