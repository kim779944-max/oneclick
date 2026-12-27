/* 559 — 탁상감정 계산 엔진. 화면·통신을 만지지 않는 순수 함수만 둔다.
   토지 선례·보정률은 /shared/use-classify.js 의 KTS_DEAL 한 벌을 그대로 쓴다(1초 진단과 숫자가 갈리지 않게).
   인허가·토목공사 반영(선택 입력): t.permit · t.access · t.civilDone · t.civilCost · t.targetMok — 모두 꺼져 있으면 예전과 똑같이 돈다.
   도로지분(선택 입력, 671): t.roadPct(%) 또는 t.roadArea(㎡) · t.roadMode('100'|'50'|'33'|'direct') · t.roadPrice(원/㎡)
     — 단가 기준: 토목완료로 대(대지) 선례가 선택되면 그 대지 단가, 아니면 본 필지 대표 단가. 모두 비어 있으면 예전과 똑같이 돈다. */
(function (w) {
  'use strict';
  function n(v) { v = +String(v == null ? '' : v).replace(/[,\s㎡원%]/g, ''); return isFinite(v) ? v : 0; }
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
  var MOKNM = { '대': '대지', '잡': '잡종지', '창': '창고용지', '장': '공장용지', '원': '유원지', '전': '전', '답': '답', '과': '과수원', '목': '목장용지', '차': '주차장', '묘': '묘지', '종': '종교용지', '공': '공원', '임': '임야', '도': '도로', '구': '구거', '천': '하천' };
  function moknm(v) { var m = w.KTS_DEAL.mok(v); return MOKNM[m] || String(v == null ? '' : v).trim() || m; }
  /* 인허가(permit)·진입로(access)가 켜지면 그에 해당하는 제한만 풀고, 푼 내역을 released 에 담아 돌려준다 */
  function poorDetail(t) {
    var blocked = [], released = [], m = w.KTS_DEAL.mok(t.mok), nm = { '도': '도로(도)', '구': '구거(구)', '천': '하천(천)' };
    if (nm[m]) blocked.push(nm[m]);
    if (m === '임' && t.road === 'suspect') {
      if (t.access || t.permit) released.push({ what: '맹지 임야', how: t.permit ? '개발행위허가' : '진입로·사도 확보', kind: t.permit ? 'permit' : 'access' });
      else blocked.push('맹지 임야');
    }
    (t.uses || []).forEach(function (x) {
      x = String(x).trim();
      if (!BLOCK.test(x) || blocked.indexOf(x) >= 0 || released.some(function (r) { return r.what === x; })) return;
      if (t.permit) released.push({ what: x, how: '개발행위허가', kind: 'permit' });
      else blocked.push(x);
    });
    return { blocked: blocked, released: released };
  }
  function poor(t) { return poorDetail(t).blocked; }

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

  /* ---------- 지목 하나에 대한 추정 (원지 / 변경 예정 지목 공용) ---------- */
  /* h: {permit, access, road:'suspect'면 accRoad로 풀림, uses:[해제분 뺀 용도], accRoad:bool} */
  function estCore(t, deals, db, today, mokUse, opts) {
    var D = w.KTS_DEAL, area = n(t.area), jiga = n(t.jiga), h = opts.relaxed, P = opts.P.slice(), hard = P.length > 0, isT = !!opts.isTarget;
    var zsAll = D.zonesOf(t.uses || []), zs = D.zonesOf(h.uses);
    /* 변경 예정 지목은 공부 공시지가(원 지목 기준)와 견주지 않는다 — jiga 0 이면 0.3~3배 필터를 걸지 않는다 */
    var kt = { town: t.town, mok: mokUse, zones: zs, uses: h.uses, area: area, jiga: isT ? 0 : jiga, road: h.road, side: t.side, slope: t.slope };
    var tt = { town: t.town, mok: mokUse, uses: h.uses, area: area, jiga: jiga, road: h.road, side: t.side, slope: t.slope, shape: t.shape };
    var C = isT ? { total: 0, use: [], out: [], short: true } : court(db, tt, today);
    var v = !hard && deals && area > 0 ? D.landValue(deals, kt) : null, holdLimits = null;
    if (v && v.hold) { holdLimits = v.limits.length ? v.limits.slice() : ['주변 거래 단가가 공시지가의 0.3~3배 밖']; if (!isT) { P = holdLimits.slice(); hard = true; } }
    var F, same = false, vals = [], base = 0, src = '';
    if (!hard && C.use.length >= 3 && jiga > 0) { src = 'court'; vals = C.use.map(function (x) { return x.ratio * jiga; }); base = Math.round(quart(vals, 0.5)); same = true; }
    else if (v && v.ok) { src = 'deal'; vals = v.vals; base = v.base; same = v.sameZone; }
    F = D.factors(kt, same, '');
    function clean(x) { return String(x).replace(/미확인/g, '확인 필요'); }
    var fr = F.list[0], fs = F.list[1], fz = F.list[3], sp = t.shape === 'bad' ? -5 : t.shape === 'corner' ? 3 : 0, rows = [];
    var acc = !!h.accRoad, pRoad = !!h.permitRoad, road = src === 'court' || acc ? 0 : pRoad ? -15 : fr[1];
    if (isT) rows.push(['변경 예정 지목', clean(moknm(opts.origMok)) + ' → ' + moknm(mokUse), null, '변경 예정 지목(' + moknm(mokUse) + ') 실거래 선례로 추정' + (opts.autoTarget ? ' — 개발행위허가·토목공사 완료 반영' : '')]);
    (opts.released || []).forEach(function (x) {
      rows.push(['공부상 제한', '공부상 ' + x.what + ' — ' + x.how + ' 반영으로 추정 해제', null, x.kind === 'permit' ? '공부상 제한은 남아 있으나 개발행위허가를 받아 사업 추진이 가능한 것으로 보아 추정에서 제외' : '공부상 맹지 임야이나 진입로·사도 확보를 반영해 추정에서 제외']);
    });
    rows.push(['도로조건', acc ? '진입로·사도 확보 반영' : pRoad ? '지적도상 접한 도로 없음(맹지)' : clean(fr[2]), road, src === 'court' ? '같은 도로조건의 선례를 써서 따로 보정하지 않음' : acc ? '공부상 도로 없음(맹지)이지만 진입로·사도 확보를 반영해 맹지 감가를 하지 않음' : pRoad ? '공부상 맹지이나 개발행위허가 반영으로 맹지 임야 차단을 해제 — 도로 보정 −15%는 유지' : { suspect: '지적도상 접한 도로 없음(맹지)', short: '도로와 접한 길이 2m 미만', yes: (t.side ? '공부상 ' + t.side : '도로 접면 있음') }[t.road] || '도로 접면 자료가 없어 보정하지 않음']);
    rows.push(['경사·지세', clean(fs[2]), fs[1], t.slope == null ? '경사 자료가 없어 보정하지 않음' : '평균 경사 ' + (+t.slope).toFixed(1) + '° — ' + (t.slope >= 25 ? '25° 이상' : t.slope >= 15 ? '15° 이상' : '15° 미만')]);
    rows.push(['형상', { bad: '세장·부정형', corner: '각지' }[t.shape] || '판정하지 않음', sp, sp ? '직접 고른 값' : '땅 모양은 자료로 판정하지 않아 보정하지 않음']);
    rows.push(['용도지역', zsAll.length ? zsAll.map(function (z) { return z + '지역'; }).join('·') : '확인 필요', fz[1], !zsAll.length ? '용도지역 자료가 없어 보정하지 않음' : hard && fz[1] ? '개발 제한이 있어 일반 토지 선례와 견주지 않음' : fz[1] ? '개발 제한이 있고 같은 용도지역 선례가 부족함' : src && same ? '같은 용도지역 선례에 반영됨' : (opts.released || []).length && !zs.length ? '허가 반영으로 공부상 제한을 빼고 같은 지목 선례로 추정' : src ? '비슷한 용도지역 선례 — 따로 보정하지 않음' : '선례가 없어 보정하지 않음']);
    rows.push(['접근성', '보정하지 않음', 0, '선례와의 거리 차이는 자료가 없어 보정하지 않음']);
    rows.push(['추천 용도', hard ? '성립 안 함' : zsAll.length ? '성립' : '확인 필요', 0, hard ? P.join('·') + ' — 추정 생략' : zsAll.length ? '큰 개발 제한을 찾지 못함' : '용도지역 자료가 없어 판정하지 않음']);
    var rate = clamp([road, fs[1], sp, fz[1]].reduce(function (p, x) { return p * (1 + x / 100); }, 1));
    var ok = !!(src && !hard), perM = 0, lo = 0, hi = 0;
    if (ok) {
      perM = src === 'deal' && !sp && !acc && !pRoad ? v.perM : Math.round(base * rate);
      lo = Math.min(Math.round(quart(vals, 0.25) * rate), perM); hi = Math.max(Math.round(quart(vals, 0.75) * rate), perM);
    }
    if (isT) rows.push(['공시지가 대조', jiga ? '공부 지목(' + moknm(opts.origMok) + ') 기준 ㎡당 ' + jiga.toLocaleString('en-US') + '원' : '확인 필요', null, jiga ? '공시지가는 원래 공부 지목 기준 — 변경 예정 지목 추정에는 참고로만 봄' : '공시지가 자료가 없어 대조하지 않음']);
    else rows.push(['공시지가 대조', ok && jiga ? '공시지가의 ' + (perM / jiga).toFixed(1) + '배' : jiga ? '㎡당 ' + jiga.toLocaleString('en-US') + '원' : '확인 필요', 0, src === 'deal' ? '거래 중간값이 0.3~3배 밖이면 추정하지 않음' : '참고로만 봄']);
    var cm = C.use.length ? quart(C.use.map(function (x) { return x.ratio; }), 0.5) * jiga : 0, df = cm && ok ? Math.round((perM / cm - 1) * 100) : 0;
    rows.push(['법원 경매 선례 대비', cm && ok ? '선례 중간값 대비 ' + (df > 0 ? '+' : df < 0 ? '−' : '') + Math.abs(df) + '%' : '선례 ' + C.use.length + '건', null, C.use.length ? '유사 선례 ' + C.use.length + '건(' + C.use.slice(0, 4).map(function (x) { return x.no; }).join(', ') + ')' + (C.short ? ' · 표본 부족(참고용)' : '') : isT ? '변경 예정 지목은 실거래 선례로만 추정' : '법원 경매 선례 0건 — 공시지가 기준 참고']);
    if (!ok) rows.slice(0, 5).forEach(function (r) { r[2] = null; });   /* 추정하지 않으면 보정도 하지 않은 것 — 숫자를 보이지 않는다 */
    var o = { mokUsed: mokUse, isTarget: isT, court: C, v: v, src: src, audit: audit(deals, tt, v), rows: rows, holdLimits: holdLimits, poor: P, hard: hard };
    if (ok) { o.ok = true; o.base = base; o.rate = rate; o.n = vals.length; o.perM = perM; o.lo = lo; o.hi = hi; o.where = src === 'court' ? '법원 경매 감정 선례' : v.where; o.zoneOff = src === 'deal' && v.zoneOff; o.same = same; }
    return o;
  }

  /* ---------- 기준 단가 → 요인 보정 → 하한~상한 (인허가·토목 반영 포함) ---------- */
  /* t: {town, mok, uses[], area, jiga, jigaYear, road:'yes'|'short'|'suspect'|'unknown', side, slope(null 가능), shape:''|'bad'|'corner',
         permit?, access?, civilDone?, civilCost?, targetMok?} */
  function estimate(t, deals, db, today) {
    var D = w.KTS_DEAL, area = n(t.area), jiga = n(t.jiga), origMok = String(t.mok == null ? '' : t.mok).trim();
    var PD = poorDetail(t), P0 = PD.blocked.slice();
    var permit = !!t.permit, access = !!t.access, civilDone = !!t.civilDone, civilCost = Math.max(0, Math.round(n(t.civilCost)));
    var tm = String(t.targetMok == null ? '' : t.targetMok).trim(), autoTarget = false;
    /* 개발행위허가 + 토목공사 완료면 변경 예정 지목을 '대'로 자동 제안 — 사실적 대지값(대지 선례)으로 먼저 본다 */
    if (!tm && permit && civilDone && !t.noTarget && D.mok(origMok) !== '대') { tm = '대'; autoTarget = true; }
    var hasTarget = !!tm && D.mok(tm) !== D.mok(origMok), accRoad = !!access && t.road === 'suspect', permitRoad = permit && t.road === 'suspect' && !accRoad;
    var relaxed = { permit: permit, access: access, road: accRoad ? 'yes' : permitRoad ? 'short' : t.road, accRoad: accRoad, permitRoad: permitRoad, uses: permit ? (t.uses || []).filter(function (x) { return !BLOCK.test(String(x).trim()); }) : (t.uses || []) };
    var O = estCore(t, deals, db, today, origMok, { P: P0, relaxed: relaxed, origMok: origMok, released: PD.released, isTarget: false, autoTarget: false });
    /* 원지 추정이 (공시지가 대비 이상 단가 등으로) 생략돼도, 공부상 차단이 풀린 상태라면 변경 예정 지목 선례는 따로 본다 */
    var Tg = hasTarget && !P0.length ? estCore(t, deals, db, today, tm, { P: [], relaxed: relaxed, origMok: origMok, released: PD.released, isTarget: true, autoTarget: autoTarget }) : null;
    function amt(E) { return E && E.ok ? { lo: mul(area, E.lo), mid: mul(area, E.perM), hi: mul(area, E.hi) } : null; }
    function pack(E) {
      if (!E) return null;
      return { mok: E.mokUsed, mokName: moknm(E.mokUsed), isTarget: E.isTarget, ok: !!E.ok, perM: E.perM || 0, lo: E.lo || 0, hi: E.hi || 0, n: E.n || 0, where: E.where || '', src: E.src || '', base: E.base || 0, rate: E.rate || 0, zoneOff: E.zoneOff, same: E.same, amount: amt(E), rows: E.rows, poor: E.poor, holdLimits: E.holdLimits };
    }
    var o = {
      poorReleased: PD.released, permit: permit, access: access, civilDone: civilDone, civilCost: civilCost, civil: civilCost,
      targetMok: tm, autoTarget: autoTarget, hasTarget: hasTarget, origMok: origMok, mokUsed: origMok, jiga: jiga, area: area, jigaTotal: mul(t.area, t.jiga), year: t.jigaYear || '',
      orig: pack(O), target: pack(Tg)
    };
    var O_ok = !!O.ok, T_ok = !!(Tg && Tg.ok), P = P0.slice();
    if (P.length) o.mode = 'poor';
    else if (hasTarget && T_ok && (civilDone || !O_ok)) o.mode = 'target';
    else if (O_ok) o.mode = civilCost > 0 ? 'origPlusCost' : 'orig';
    else if (hasTarget && T_ok) o.mode = 'target';
    else { o.mode = O.poor.length ? 'poor' : 'none'; if (O.poor.length) P = O.poor.slice(); }
    o.poor = P;
    var prim = o.mode === 'target' ? Tg : O;
    ['ok', 'base', 'rate', 'n', 'perM', 'lo', 'hi', 'where', 'zoneOff', 'same', 'src', 'v', 'audit', 'rows', 'court', 'mokUsed', 'isTarget', 'holdLimits'].forEach(function (k) { o[k] = prim[k]; });
    o.origAmt = o.orig && o.orig.ok ? o.orig.amount : null;
    o.targetAmt = o.target && o.target.ok ? o.target.amount : null;
    o.origPlus = o.origAmt ? { lo: o.origAmt.lo + civilCost, mid: o.origAmt.mid + civilCost, hi: o.origAmt.hi + civilCost, civil: civilCost } : null;
    o.civilAdded = o.mode === 'target' ? 0 : civilCost;   /* 대지 선례값에는 토목 가치가 녹아 있어 중복 가산하지 않는다 */

    /* ---------- 도로지분(선택) ---------- */
    /* 면적: 직접 입력(㎡)이 있으면 그것, 없으면 본 필지 면적 × 비율(%). 비어 있으면 미반영(0) */
    var rsAreaIn = Math.max(0, n(t.roadArea)), rsPct = Math.max(0, n(t.roadPct)), rsMode = String(t.roadMode == null ? '' : t.roadMode).trim() || '100';
    if (['100', '50', '33', 'direct'].indexOf(rsMode) < 0) rsMode = '100';
    var rsArea = rsAreaIn > 0 ? rsAreaIn : (rsPct > 0 && area > 0 ? Math.round(area * rsPct * 100) / 10000 : 0);
    var rsRatio = rsMode === '50' ? 0.5 : rsMode === '33' ? 1 / 3 : 1;
    /* 기준 단가: 토목완료로 대(대지) 선례가 대표면 그 대지 단가, 아니면 본 필지 대표 단가 */
    var rsBase = o.ok ? o.perM : 0, rsBaseKind = o.mode === 'target' && D.mok(o.mokUsed) === '대' ? '대지 단가' : '본 필지 단가';
    var rsUnit = 0, rsLoUnit = 0, rsHiUnit = 0;
    if (rsMode === 'direct') { rsUnit = Math.round(Math.max(0, n(t.roadPrice))); rsLoUnit = rsHiUnit = rsUnit; }
    else if (rsBase > 0) { rsUnit = Math.round(rsBase * rsRatio); rsLoUnit = Math.round(o.lo * rsRatio); rsHiUnit = Math.round(o.hi * rsRatio); }
    var rsOn = rsArea > 0 && rsUnit > 0, rsAmt = rsOn ? { lo: mul(rsArea, rsLoUnit), mid: mul(rsArea, rsUnit), hi: mul(rsArea, rsHiUnit) } : null;
    o.roadShare = {
      on: rsOn, area: rsArea, pct: rsPct, fromArea: rsAreaIn > 0, mode: rsMode, ratio: rsRatio,
      baseKind: rsBaseKind, baseUnit: rsBase, unit: rsUnit, loUnit: rsLoUnit, hiUnit: rsHiUnit,
      ratioText: rsMode === 'direct' ? '직접 단가' : rsMode === '33' ? '1/3 (33%)' : rsMode + '%',
      amount: rsAmt, spread: !!(rsOn && rsHiUnit > rsLoUnit), fixed: rsMode === 'direct' || rsHiUnit <= rsLoUnit
    };

    var notes = [];
    PD.released.forEach(function (x) { notes.push('공부상 ' + x.what + ' — ' + x.how + ' 반영으로 추정 해제'); });
    if (accRoad) notes.push('진입로·사도 확보 반영 — 도로(맹지) 보정 0%');
    else if (permitRoad) notes.push('개발행위허가 반영 — 맹지 임야 차단만 해제(도로 보정 −15% 유지)');
    if (hasTarget) notes.push('변경 예정 지목: ' + moknm(origMok) + ' → ' + moknm(tm) + (autoTarget ? ' (개발행위허가·토목공사 완료로 자동 적용)' : ''));
    if (hasTarget && !T_ok) notes.push('인근 ' + moknm(tm) + ' 선례 부족 — 원지(' + moknm(origMok) + ') + 투입 비용으로 대체');
    if (hasTarget && T_ok && !O_ok && O.poor.length) notes.push('원지(' + moknm(origMok) + ') 추정 생략 — ' + O.poor.join(' · '));
    if (civilDone) notes.push('토목공사 완료 반영');
    if (civilCost > 0) notes.push(o.mode === 'target' ? '토목·인허가 비용 ' + civilCost.toLocaleString('en-US') + '원 — 변경 예정 지목 선례에 포함되어 중복 가산하지 않음' : '토목·인허가 가산액: ' + civilCost.toLocaleString('en-US') + '원');
    if (civilCost === 0 && o.mode !== 'target' && (permit || access || civilDone || hasTarget)) notes.push('토목·인허가 비용 미입력 · 원지 기준');
    if (o.mode === 'target' && civilDone) notes.push((moknm(tm) === '대지' ? '조성 완료 대지 선례 기준' : moknm(tm) + ' 선례 기준') + ' · 토목비 별도 중복 가산 없음');
    function fa(x) { return String(Math.round(x * 10000) / 10000); }
    if (rsOn) {
      notes.push('도로지분 ' + fa(rsArea) + '㎡' + (rsPct > 0 && !rsAreaIn ? ' (본 필지 ' + fa(area) + '㎡의 ' + fa(rsPct) + '%)' : '') + ' × '
        + rsUnit.toLocaleString('en-US') + '원/㎡ (' + (rsMode === 'direct' ? '직접 단가' : rsBaseKind + ' ' + (rsMode === '33' ? '1/3 (33%)' : rsMode + '%')) + ') = '
        + rsAmt.mid.toLocaleString('en-US') + '원 — 본 필지와 합산');
    } else if (rsArea > 0 && !rsUnit) {
      notes.push('도로지분 ' + fa(rsArea) + '㎡ — 기준 단가가 없어 계산하지 않았습니다. 직접 단가를 넣어 주세요');
    }
    o.notes = notes;
    return o;
  }
  /* 토지 표에서 추정 단가를 그대로 쓴 줄만 하한~상한으로 벌린다. 직접 넣은 단가는 한 값.
     토목·인허가 가산액은 원지 추정가와 따로 더한다(대지 기준으로 뽑았으면 이미 포함이라 더하지 않음). */
  function range(land, bld, est) {
    var T = totals(land, bld), lo = T.bld, hi = T.bld, spread = false;
    land.forEach(function (r, i) {
      var a = T.L[i].amount || 0;
      if (est && est.ok && !T.L[i].zero && r.auto && T.L[i].price === est.perM && est.hi > est.lo) { lo += mul(r.act, est.lo); hi += mul(r.act, est.hi); spread = true; } else { lo += a; hi += a; }
    });
    var civil = est && est.ok && est.mode !== 'target' ? Math.max(0, Math.round(n(est.civilCost))) : 0;
    var mid = T.all + civil; lo += civil; hi += civil;
    /* 본 필지(토지+건물+토목 가산)와 도로지분을 따로 들고, 총액·하한·상한에는 둘을 합쳐 반영한다 */
    var parcel = { lo: lo, mid: mid, hi: hi, all: T.all, civil: civil, land: T.land, bld: T.bld };
    var rs = est && est.roadShare && est.roadShare.on ? est.roadShare : null, road = rs ? rs.amount : null;
    if (rs) { lo += road.lo; hi += road.hi; mid += road.mid; if (rs.spread) spread = true; }
    return { lo: lo, hi: hi, mid: mid, spread: spread, T: T, civil: civil, landOnly: T.land, bldOnly: T.bld, total: mid,
      parcel: parcel, road: rs ? { lo: road.lo, mid: road.mid, hi: road.hi, area: rs.area, pct: rs.pct, unit: rs.unit, loUnit: rs.loUnit, hiUnit: rs.hiUnit } : null };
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

    /* ---- 인허가·토목공사 반영 검증 (기본 꺼짐은 예전 그대로) ---- */
    function dl(jimok, use, amt, ar) { return { umdNm: '신하리', jimok: jimok, landUse: use, dealArea: ar, dealAmount: amt, cdealType: '', shareDealingType: '' }; }
    var DL = [
      dl('임야', '농림지역', 2000, 1000), dl('임야', '농림지역', 2100, 1000), dl('임야', '농림지역', 2200, 1000),
      dl('대지', '계획관리지역', 28000, 1000), dl('대지', '계획관리지역', 30000, 1000), dl('대지', '계획관리지역', 32000, 1000)
    ];
    var pt = { town: '조종면 신하리', mok: '임야', uses: ['보전산지', '농림지역'], area: 1000, jiga: 10000, jigaYear: '2026', road: 'suspect', side: '', slope: 5, shape: '' };
    eq('인허가 OFF 맹지임야 차단', poor(pt).join(','), '맹지 임야,보전산지,농림지역');
    var pAcc = poorDetail({ town: pt.town, mok: pt.mok, uses: pt.uses, road: pt.road, access: true });
    eq('진입로만 — 맹지임야 해제', pAcc.blocked.join(','), '보전산지,농림지역'); eq('진입로 해제 내역', pAcc.released[0].what + '/' + pAcc.released[0].how, '맹지 임야/진입로·사도 확보');
    var pPerm = poorDetail({ town: pt.town, mok: pt.mok, uses: pt.uses, road: pt.road, permit: true });
    eq('개발행위허가 — 차단 해제', pPerm.blocked.length, 0); eq('허가 해제 내역', pPerm.released.map(function (x) { return x.what + ':' + x.how; }).join(','), '맹지 임야:개발행위허가,보전산지:개발행위허가,농림지역:개발행위허가');
    var e0 = estimate(pt, DL, db, '2026-12-27'); eq('인허가 OFF — 추정 생략', !e0.ok && e0.poor.length > 0 && e0.mode === 'poor', true);
    var e1 = estimate(Object.assign({}, pt, { permit: true, access: true, civilDone: true, civilCost: 100000000 }), DL, db, '2026-12-27');
    eq('허가·토목 — 자동 예정 지목', e1.targetMok + '/' + e1.autoTarget, '대/true'); eq('허가·토목 — 대지 기준 모드', e1.mode, 'target');
    eq('사실적 대지값(원/㎡)', e1.perM, 300000); eq('대지 기준 비교값', e1.targetAmt.mid, 300000000); eq('원지 추정가', e1.origAmt.mid, 21000000); eq('원지+투입비', e1.origPlus.mid, 121000000);
    var R1 = range([{ pub: 1000, act: 1000, price: e1.perM, auto: 1, how: 'price' }], [], e1);
    eq('대지 선례 — 토목비 중복 가산 없음', R1.civil, 0); eq('대지 기준 합계', R1.mid, 300000000); eq('대지 기준 하한', R1.lo, 290000000); eq('대지 기준 상한', R1.hi, 310000000);
    var e2 = estimate(Object.assign({}, pt, { permit: true, access: true, targetMok: '대', civilCost: 100000000 }), DL, db, '2026-12-27');
    eq('허가만 — 원지+가산 모드', e2.mode, 'origPlusCost'); eq('허가만 — 원지 단가', e2.perM, 21000);
    var R2 = range([{ pub: 1000, act: 1000, price: e2.perM, auto: 1, how: 'price' }], [], e2);
    eq('가산 분리', R2.civil, 100000000); eq('원지+가산 합계', R2.mid, 121000000); eq('대지 비교값 함께 산출', e2.targetAmt.mid, 300000000);
    eq('진입로 보정 0%', e1.rows.filter(function (x) { return x[0] === '도로조건'; })[0][2], 0);
    var e4 = estimate(Object.assign({}, pt, { permit: true }), DL, db, '2026-12-27');
    eq('허가만 — 맹지임야 차단 해제', !e4.ok ? 'no' : (e4.poor.length ? 'poor' : 'ok'), 'ok'); eq('허가만 — 맹지 감가 유지', e4.rows.filter(function (x) { return x[0] === '도로조건'; })[0][2], -15); eq('허가만 — 단가', e4.perM, 17850);
    eq('해제 근거 표기', e1.rows.filter(function (x) { return x[0] === '공부상 제한'; }).map(function (x) { return x[1]; }).join(' / '), '공부상 맹지 임야 — 개발행위허가 반영으로 추정 해제 / 공부상 보전산지 — 개발행위허가 반영으로 추정 해제 / 공부상 농림지역 — 개발행위허가 반영으로 추정 해제');

    /* ---- 도로지분(선택) 검증 (671) ---- */
    eq('도로지분 OFF — 미반영', e1.roadShare.on, false);
    eq('도로지분 OFF — 합계 그대로', R1.mid, 300000000);
    eq('도로지분 OFF — 도로지분 없음', R1.road, null);
    function rd(o, x) { return Object.assign({}, o, x); }
    var er100 = estimate(rd(pt, { permit: true, access: true, civilDone: true, civilCost: 100000000, roadPct: 20, roadMode: '100' }), DL, db, '2026-12-27');
    eq('도로지분 20% — 면적', er100.roadShare.area, 200); eq('도로지분 100% — 단가', er100.roadShare.unit, 300000);
    eq('도로지분 100% — 금액', er100.roadShare.amount.mid, 60000000); eq('도로지분 100% — 기준', er100.roadShare.baseKind, '대지 단가');
    var Rr100 = range([{ pub: 1000, act: 1000, price: er100.perM, auto: 1, how: 'price' }], [], er100);
    eq('도로지분 100% — 본 필지', Rr100.parcel.mid, 300000000); eq('도로지분 100% — 도로지분 분리', Rr100.road.mid, 60000000);
    eq('도로지분 100% — 하한', Rr100.lo, 348000000); eq('도로지분 100% — 합계', Rr100.mid, 360000000); eq('도로지분 100% — 상한', Rr100.hi, 372000000);
    eq('도로지분 100% — 수수료 평가액', fee(Rr100.mid).value, 360000000); eq('도로지분 100% — 수수료 기준요율', fee(Rr100.mid).base, 591000);
    var er50 = estimate(rd(pt, { permit: true, access: true, civilDone: true, civilCost: 100000000, roadPct: 20, roadMode: '50' }), DL, db, '2026-12-27');
    eq('도로지분 50% — 단가', er50.roadShare.unit, 150000); eq('도로지분 50% — 금액', er50.roadShare.amount.mid, 30000000);
    var er33 = estimate(rd(pt, { permit: true, access: true, civilDone: true, civilCost: 100000000, roadPct: 20, roadMode: '33' }), DL, db, '2026-12-27');
    eq('도로지분 1/3 — 단가', er33.roadShare.unit, 100000); eq('도로지분 1/3 — 금액', er33.roadShare.amount.mid, 20000000);
    var erDir = estimate(rd(pt, { permit: true, access: true, civilDone: true, civilCost: 100000000, roadArea: 50, roadMode: 'direct', roadPrice: 120000 }), DL, db, '2026-12-27');
    eq('도로지분 직접 단가 — 단가', erDir.roadShare.unit, 120000); eq('도로지분 직접 단가 — 금액', erDir.roadShare.amount.mid, 6000000);
    eq('도로지분 직접 단가 — 하한 고정', erDir.roadShare.amount.lo, 6000000); eq('도로지분 직접 단가 — 상한 고정', erDir.roadShare.amount.hi, 6000000);
    var RrDir = range([{ pub: 1000, act: 1000, price: erDir.perM, auto: 1, how: 'price' }], [], erDir);
    eq('도로지분 직접 단가 — 합계', RrDir.mid, 306000000); eq('도로지분 직접 단가 — 하한', RrDir.lo, 296000000); eq('도로지분 직접 단가 — 상한', RrDir.hi, 316000000);
    var erArea = estimate(rd(pt, { area: 467, roadPct: 20, roadMode: 'direct', roadPrice: 100000 }), DL, db, '2026-12-27');
    eq('도로지분 467㎡ 20% — 자동 면적', erArea.roadShare.area, 93.4); eq('도로지분 467㎡ 20% — 금액', erArea.roadShare.amount.mid, 9340000);
    var erOrig = estimate(rd(pt, { permit: true, roadPct: 10, roadMode: '100' }), DL, db, '2026-12-27');
    eq('도로지분 원지 기준 — 단가', erOrig.roadShare.unit, 17850); eq('도로지분 원지 기준 — 기준 종류', erOrig.roadShare.baseKind, '본 필지 단가');
    eq('도로지분 원지 기준 — 금액', erOrig.roadShare.amount.mid, 1785000);
    var RrOrig = range([{ pub: 1000, act: 1000, price: erOrig.perM, auto: 1, how: 'price' }], [], erOrig);
    eq('도로지분 원지 기준 — 합계', RrOrig.mid, 19635000);
    eq('도로지분 — 반영 내역 표기', er100.notes.filter(function (x) { return /^도로지분/.test(x); }).length, 1);
    return { ok: r.every(function (x) { return x.ok; }), n: r.length, list: r };
  }
  w.KTS_APR = { n: n, mul: mul, landRow: landRow, bldRow: bldRow, depr: depr, mergeFloors: mergeFloors, splitFloors: splitFloors, totals: totals, poor: poor, poorDetail: poorDetail, moknm: moknm, court: court, estimate: estimate, range: range, fee: fee, FEE: FEE, check: check };
  w.__APR_CHECK = check;
})(typeof window !== 'undefined' ? window : globalThis);
