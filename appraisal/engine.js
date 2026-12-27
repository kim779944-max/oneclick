/* 559 — 탁상감정 계산 엔진. 화면·통신을 만지지 않는 순수 함수만 둔다.
   토지 선례·보정률은 /shared/use-classify.js 의 KTS_DEAL 한 벌을 그대로 쓴다(1초 진단과 숫자가 갈리지 않게). */
(function (w) {
  'use strict';
  function n(v) { v = +String(v == null ? '' : v).replace(/[,\s㎡원]/g, ''); return isFinite(v) ? v : 0; }
  function mul(area, price) { return Math.round(Math.round(n(area) * 1e4) * Math.round(n(price)) / 1e4); }
  function clamp(r) { return Math.max(0.5, Math.min(1.5, r)); }
  function quart(a, q) { a = a.slice().sort(function (x, y) { return x - y; }); if (!a.length) return 0; var i = (a.length - 1) * q, l = Math.floor(i); return a[l] + (a[Math.min(l + 1, a.length - 1)] - a[l]) * (i - l); }

  /* ---------- 토지 표 ---------- */
  /* how: 'price'(사정면적×단가) | 'poor'(담보가치 희박 ₩0) | 'merged'(대표 필지에 합산 ₩0) | 'condo'(집합건물 ₩0) */
  function landRow(r) {
    var pub = n(r.pub), act = n(r.act), price = Math.round(n(r.price)), memo = [], amount = null;
    if (r.memo) memo.push(String(r.memo).trim());
    if (pub > 0 && act > 0 && pub !== act) memo.push('면적 불일치 — 사정면적 기준');
    if (r.how === 'poor') { amount = 0; memo.push('담보가치 희박 — ' + (String(r.why || '').trim() || '사유를 적어 주세요')); }
    else if (r.how === 'merged') { amount = 0; memo.push('대표 필지에 합산'); }
    else if (r.how === 'condo') { amount = 0; memo.push('집합건물 — 전유면적 금액에 포함'); }
    else if (act > 0 && price > 0) amount = mul(act, price);
    return { amount: amount, zero: r.how && r.how !== 'price', price: price, act: act, pub: pub, memo: memo.join(' · '), need: amount == null };
  }
  /* ---------- 건물 표 : 단가 = 재조달가격 × (잔존 ÷ 경제적 내용연수) ---------- */
  function depr(re, left, life) { re = n(re); left = n(left); life = n(life); return re > 0 && life > 0 ? Math.round(re * Math.max(0, Math.min(left, life)) / life) : 0; }
  function bldRow(r) {
    var area = n(r.area), price = r.direct ? Math.round(n(r.price)) : depr(r.re, r.left, r.life), amount = null;
    if (r.merged) amount = 0; else if (area > 0 && price > 0) amount = mul(area, price);
    var over = !r.direct && n(r.life) > 0 && String(r.left == null ? '' : r.left).trim() !== '' && n(r.left) <= 0;
    return { area: area, price: price, amount: amount == null && over && area > 0 ? 0 : amount, memo: [r.memo, over ? '내용연수가 다 지남 — 잔존가치 없음' : ''].filter(Boolean).join(' · '), need: amount == null && !over };
  }
  function floorNo(f) { var m = /(지하|지|B)?\s*(\d+)/i.exec(String(f || '')); return m ? (m[1] ? -1 : 1) * +m[2] : null; }
  function mergeFloors(rows) {   /* 같은 동·구조·재조달가격·내용연수인 층을 주층 한 줄에 모은다. 나머지 층은 ₩0 */
    var groups = {}, out = rows.map(function (r) { var c = {}; for (var k in r) c[k] = r[k]; return c; });
    out.forEach(function (r, i) {
      if (r.direct || r.merged || r.own != null || !n(r.area) || !n(r.re) || !n(r.life)) return;
      var k = [r.dong, r.struct, r.use, n(r.re), n(r.life), n(r.left)].join('|'); (groups[k] = groups[k] || []).push(i);
    });
    Object.keys(groups).forEach(function (k) {
      var g = groups[k]; if (g.length < 2) return;
      var fl = g.map(function (i) { return floorNo(out[i].floor); }), ok = fl.every(function (x) { return x != null; });
      if (ok) g = g.slice().sort(function (a, b) { return floorNo(out[a].floor) - floorNo(out[b].floor); });
      var lo = out[g[0]].floor, hi = out[g[g.length - 1]].floor, name = ok ? String(lo).replace(/층$/, '') + '~' + hi : g.length + '개 층', sum = 0;
      if (!/층$/.test(name)) name += '층';
      g.forEach(function (i) { sum += Math.round(n(out[i].area) * 1e4); });
      g.forEach(function (i, j) { out[i].memo0 = out[i].memo || ''; out[i].memo = [out[i].memo, name + ' 합산'].filter(Boolean).join(' · '); if (j) out[i].merged = 1; else { out[i].own = out[i].area; out[i].area = sum / 1e4; } });
    });
    return out;
  }
  function splitFloors(rows) { return rows.map(function (r) { var c = {}; for (var k in r) c[k] = r[k]; if (c.own != null) { c.area = c.own; delete c.own; } if (c.memo0 != null) { c.memo = c.memo0; delete c.memo0; } delete c.merged; return c; }); }
  function totals(land, bld) {
    var L = land.map(landRow), B = bld.map(bldRow);
    function sum(a) { return a.reduce(function (t, x) { return t + (x.amount || 0); }, 0); }
    return { L: L, B: B, land: sum(L), bld: sum(B), all: sum(L) + sum(B), need: L.concat(B).filter(function (x) { return x.need; }).length };
  }

  /* ---------- 담보가치 희박(추정 생략) ---------- */
  var BLOCK = /^(농림|자연환경보전)지역$|(^|[^준])보전산지|임업용산지|공익용산지|개발제한구역/;
  function poor(t) {
    var a = [], m = w.KTS_DEAL.mok(t.mok), nm = { '도': '도로(도)', '구': '구거(구)', '천': '하천(천)' };
    if (nm[m]) a.push(nm[m]);
    if (m === '임' && t.road === 'suspect') a.push('맹지 임야');
    (t.uses || []).forEach(function (x) { x = String(x).trim(); if (BLOCK.test(x) && a.indexOf(x) < 0) a.push(x); });
    return a;
  }

  /* ---------- 법원 경매 감정 선례 ---------- */
  function ym(d) { var m = /(\d{4})-(\d{2})/.exec(String(d || '')); return m ? +m[1] * 12 + +m[2] : 0; }
  function court(db, t, today) {
    var D = w.KTS_DEAL, rows = (db && db.rows) || [], use = [], out = [], zs = D.zonesOf(t.uses || []), rd = t.road === 'suspect' ? '맹지' : t.road === 'unknown' || !t.road ? '' : '있음';
    rows.forEach(function (r) {
      var why = [], ar = n(r.areaActual) || n(r.areaPublic), jt = n(r.jigaPerM2) * (n(r.areaPublic) || ar), ratio = n(r.ratio) || (jt > 0 ? n(r.appraisedLand) / jt : 0);
      if (r.excluded) why.push(r.excludeWhy || '수집 때 제외');
      if (D.mok(r.jibok) !== D.mok(t.mok)) why.push('지목 불일치');
      if (zs.indexOf(D.zonesOf([r.zone])[0]) < 0) why.push('용도지역 불일치');
      if (rd && r.road && (/맹지/.test(r.road) ? '맹지' : '있음') !== rd) why.push('도로조건 불일치');
      if (!(ar > 0) || !(n(t.area) > 0)) why.push('면적 자료 없음'); else if (ar > t.area * 3 || ar < t.area / 3) why.push('면적 3배 초과');
      if (!ym(r.priceDate)) why.push('가격시점 자료 없음'); else if (ym(today) - ym(r.priceDate) > 12) why.push('가격시점 12개월 초과');
      if (!(ratio > 0)) why.push('감정가 또는 공시지가 자료 없음'); else if (ratio > 3) why.push('공시지가 3배 초과');
      var o = { no: [r.court, r.caseNo].filter(Boolean).join(' '), ratio: ratio, why: why };
      (why.length ? out : use).push(o);
    });
    return { total: rows.length, use: use, out: out, short: rows.length < 30 };
  }

  /* ---------- 실거래 가운데 쓰지 않은 것 — 사유별 건수 ---------- */
  function audit(deals, t, v) {
    var D = w.KTS_DEAL, c = {}, me = D.mok(t.mok), zs = D.zonesOf(t.uses || []);
    function add(k) { c[k] = (c[k] || 0) + 1; }
    (deals || []).forEach(function (x) {
      var ar = n(x.dealArea), town = String(x.umdNm || '').trim();
      if (String(x.cdealType || '').trim() === 'O') return add('해제된 거래');
      if (String(x.shareDealingType || '').trim()) return add('지분 거래');
      if (!(ar > 0) || !(n(x.dealAmount) > 0) || Math.abs(ar - t.area) > t.area * 0.25) return add('면적 ±25% 밖');
      if (me && D.mok(x.jimok) !== me) return add('지목 불일치');
      if (v && v.ok && v.sameZone && zs.indexOf(D.zonesOf([x.landUse])[0]) < 0) return add('용도지역 불일치');
      add('남음');
    });
    var left = c['남음'] || 0, used = v && v.ok ? v.n : 0; delete c['남음'];
    if (left > used) c[v && v.ok ? (v.sameZone ? '더 가까운 선례를 먼저 씀' : '용도지역이 비슷하지 않음') : v && v.dropped ? '거래 단가가 공시지가의 0.3~3배 밖' : '같은 조건 3건 미만'] = left - used;
    return { total: (deals || []).length, used: used, why: Object.keys(c).map(function (k) { return [k, c[k]]; }).sort(function (a, b) { return b[1] - a[1]; }) };
  }

  /* ---------- 기준 단가 → 요인 보정 → 하한~상한 ---------- */
  /* t: {town, mok, uses[], area, jiga, jigaYear, road:'yes'|'short'|'suspect'|'unknown', side, slope(null 가능), shape:''|'bad'|'corner'} */
  function estimate(t, deals, db, today) {
    var D = w.KTS_DEAL, zs = D.zonesOf(t.uses || []), P = poor(t), C = court(db, t, today), o = { poor: P, court: C, jiga: n(t.jiga), area: n(t.area), jigaTotal: mul(t.area, t.jiga), year: t.jigaYear || '' };
    var kt = { town: t.town, mok: t.mok, zones: zs, uses: t.uses || [], area: o.area, jiga: o.jiga, road: t.road, side: t.side, slope: t.slope };
    var v = !P.length && deals && o.area > 0 ? D.landValue(deals, kt) : null, F, same = false, scope = '', vals = [], base = 0, src = '';
    if (!P.length && C.use.length >= 3 && o.jiga > 0) { src = 'court'; vals = C.use.map(function (x) { return x.ratio * o.jiga; }); base = Math.round(quart(vals, 0.5)); same = true; }
    else if (v && v.ok) { src = 'deal'; vals = v.vals; base = v.base; same = v.sameZone; }
    o.v = v; o.src = src; o.audit = audit(deals, t, v);
    if (v && v.hold) o.poor = P = v.limits.length ? v.limits.slice() : ['주변 거래 단가가 공시지가의 0.3~3배 밖'];
    F = D.factors(kt, same, scope);
    function clean(x) { return String(x).replace(/미확인/g, '확인 필요'); }
    var fr = F.list[0], fs = F.list[1], fz = F.list[3], sp = t.shape === 'bad' ? -5 : t.shape === 'corner' ? 3 : 0, rows = [], hard = P.length > 0;
    var road = src === 'court' ? 0 : fr[1];
    rows.push(['도로조건', clean(fr[2]), road, src === 'court' ? '같은 도로조건의 선례를 써서 따로 보정하지 않음' : { suspect: '지적도상 접한 도로 없음(맹지)', short: '도로와 접한 길이 2m 미만', yes: (t.side ? '공부상 ' + t.side : '도로 접면 있음') }[t.road] || '도로 접면 자료가 없어 보정하지 않음']);
    rows.push(['경사·지세', clean(fs[2]), fs[1], t.slope == null ? '경사 자료가 없어 보정하지 않음' : '평균 경사 ' + (+t.slope).toFixed(1) + '° — ' + (t.slope >= 25 ? '25° 이상' : t.slope >= 15 ? '15° 이상' : '15° 미만')]);
    rows.push(['형상', { bad: '세장·부정형', corner: '각지' }[t.shape] || '판정하지 않음', sp, sp ? '직접 고른 값' : '땅 모양은 자료로 판정하지 않아 보정하지 않음']);
    rows.push(['용도지역', zs.length ? zs.map(function (z) { return z + '지역'; }).join('·') : '확인 필요', fz[1], !zs.length ? '용도지역 자료가 없어 보정하지 않음' : hard && fz[1] ? '개발 제한이 있어 일반 토지 선례와 견주지 않음' : fz[1] ? '개발 제한이 있고 같은 용도지역 선례가 부족함' : src && same ? '같은 용도지역 선례에 반영됨' : src ? '비슷한 용도지역 선례 — 따로 보정하지 않음' : '선례가 없어 보정하지 않음']);
    rows.push(['접근성', '보정하지 않음', 0, '선례와의 거리 차이는 자료가 없어 보정하지 않음']);
    rows.push(['추천 용도', hard ? '성립 안 함' : zs.length ? '성립' : '확인 필요', 0, hard ? P.join('·') + ' — 추정 생략' : zs.length ? '큰 개발 제한을 찾지 못함' : '용도지역 자료가 없어 판정하지 않음']);
    var rate = clamp([road, fs[1], sp, fz[1]].reduce(function (p, x) { return p * (1 + x / 100); }, 1));
    if (src && !hard) {
      o.ok = true; o.base = base; o.rate = rate; o.n = vals.length;
      o.perM = src === 'deal' && !sp ? v.perM : Math.round(base * rate); o.lo = Math.round(quart(vals, 0.25) * rate); o.hi = Math.round(quart(vals, 0.75) * rate);
      o.lo = Math.min(o.lo, o.perM); o.hi = Math.max(o.hi, o.perM);
      o.where = src === 'court' ? '법원 경매 감정 선례' : v.where; o.zoneOff = src === 'deal' && v.zoneOff; o.same = same;
    }
    rows.push(['공시지가 대조', o.ok && o.jiga ? '공시지가의 ' + (o.perM / o.jiga).toFixed(1) + '배' : o.jiga ? '㎡당 ' + o.jiga.toLocaleString('en-US') + '원' : '확인 필요', 0, src === 'deal' ? '거래 중간값이 0.3~3배 밖이면 추정하지 않음' : '참고로만 봄']);
    var cm = C.use.length ? quart(C.use.map(function (x) { return x.ratio; }), 0.5) * o.jiga : 0, df = cm && o.ok ? Math.round((o.perM / cm - 1) * 100) : 0;
    rows.push(['법원 경매 선례 대비', cm && o.ok ? '선례 중간값 대비 ' + (df > 0 ? '+' : df < 0 ? '−' : '') + Math.abs(df) + '%' : '선례 ' + C.use.length + '건', null, C.use.length ? '유사 선례 ' + C.use.length + '건(' + C.use.slice(0, 4).map(function (x) { return x.no; }).join(', ') + ')' + (C.short ? ' · 표본 부족(참고용)' : '') : '법원 경매 선례 0건 — 공시지가 기준 참고']);
    if (!o.ok) rows.slice(0, 5).forEach(function (r) { r[2] = null; });   /* 추정하지 않으면 보정도 하지 않은 것 — 숫자를 보이지 않는다 */
    o.rows = rows;
    return o;
  }
  /* 토지 표에서 추정 단가를 그대로 쓴 줄만 하한~상한으로 벌린다. 직접 넣은 단가는 한 값 */
  function range(land, bld, est) {
    var T = totals(land, bld), lo = T.bld, hi = T.bld, spread = false;
    land.forEach(function (r, i) {
      var a = T.L[i].amount || 0;
      if (est && est.ok && !T.L[i].zero && r.auto && T.L[i].price === est.perM && est.hi > est.lo) { lo += mul(r.act, est.lo); hi += mul(r.act, est.hi); spread = true; } else { lo += a; hi += a; }
    });
    return { lo: lo, hi: hi, mid: T.all, spread: spread, T: T };
  }

  /* ---------- 감정평가 수수료 — 「감정평가법인등의 보수에 관한 기준」 별표(국토교통부공고 제2026-145호) ---------- */
  var E8 = 1e8, FEE = [   /* [이 금액 초과, 기본액, 초과액 × r/10,000] */
    [0, 250000, 0], [0.5 * E8, 250000, 11], [5 * E8, 745000, 9], [10 * E8, 1195000, 8], [50 * E8, 4395000, 7], [100 * E8, 7895000, 6],
    [500 * E8, 31895000, 5], [1000 * E8, 56895000, 4], [3000 * E8, 136895000, 3], [6000 * E8, 226895000, 2], [10000 * E8, 306895000, 1]];
  function fee(v) {
    v = Math.round(n(v)); if (!(v > 0)) return null;
    var b = FEE.filter(function (x) { return v > x[0]; }).pop(), base = b[1] + (v - b[0]) * b[2] / 1e4;
    function cut(x) { return Math.floor(x / 1000 + 1e-7) * 1000; }
    return { value: v, base: cut(base), low: cut((250000 + base * 4) / 5), high: cut((base * 6 - 250000) / 5), bracket: FEE.indexOf(b) };
  }

  function check() {   /* 지시서 091 고정값 자가검산 */
    var r = [];
    function eq(name, a, b) { r.push({ name: name, got: a, want: b, ok: a === b }); }
    var L = [{ pub: 7051, act: 7051, price: 270000 }, { pub: 484, act: 484, price: 230000 }], T = totals(L, []);
    eq('초락도리 임야', T.L[0].amount, 1903770000); eq('초락도리 접도구역', T.L[1].amount, 111320000); eq('초락도리 합계', T.land, 2015090000);
    eq('감가 40/50', depr(1500000, 40, 50), 1200000); eq('감가 21/50', depr(1500000, 21, 50), 630000);
    T = totals([{ how: 'condo' }], [{ direct: 1, area: 66.76, price: 3200000 }]); eq('집합 토지', T.land, 0); eq('집합 합계', T.all, 213632000);
    var f = fee(24 * E8); eq('24억 기준', f.base, 2315000); eq('24억 하한', f.low, 1902000); eq('24억 상한', f.high, 2728000);
    f = fee(0.5 * E8); eq('5천만 기준', f.base, 250000); eq('5천만 하한', f.low, 250000); eq('5천만 상한', f.high, 250000);
    FEE.slice(1).forEach(function (b, i) { var a = FEE[i]; eq('구간 ' + (i + 2) + ' 이음', a[1] + (b[0] - a[0]) * a[2] / 1e4, b[1]); });
    eq('요율표 구간 수', FEE.length, 11); eq('보정 하한', clamp(0.2), 0.5); eq('보정 상한', clamp(3), 1.5);
    var m = mergeFloors([2, 3, 4, 5].map(function (x) { return { floor: x + '층', area: 100, re: 1500000, life: 50, left: 40 }; })); T = totals([], m);
    eq('층 합산', T.bld, 480000000); eq('합산 메모', m[3].memo, '2~5층 합산'); eq('합산 나머지', T.B[3].amount, 0);
    var db = w.KTS_APR_PRECEDENTS || { meta: { count: 0 }, rows: [] }; eq('선례 건수', db.meta.count, db.rows.length);
    return { ok: r.every(function (x) { return x.ok; }), n: r.length, list: r };
  }
  w.KTS_APR = { n: n, mul: mul, landRow: landRow, bldRow: bldRow, depr: depr, mergeFloors: mergeFloors, splitFloors: splitFloors, totals: totals, poor: poor, court: court, estimate: estimate, range: range, fee: fee, FEE: FEE, check: check };
  w.__APR_CHECK = check;
})(typeof window !== 'undefined' ? window : globalThis);
