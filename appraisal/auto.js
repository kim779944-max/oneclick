/* =============================================================================
   689 — 원문 문자 → 시세·감정가 자동 산출 (순수 계산만 · 화면·통신 없음)
   · parseHints(text) : 매물 원문에서 용도지역·지목·전체 면적(평/㎡)을 읽는다.
   · analyze(P, deals, db, today, hints, opt) : 필지 하나의 공부 값(P)과 실거래(deals)로
       면적·지목/용도지역·공시지가·실거래가·AI 추정 시세 범위·호가 보강·예상 감정가·타당성 논리를 만든다.
   · 근거가 부족해 KTS_APR.estimate 가 추정을 생략하더라도 0원/공란으로 빼지 않는다:
       입력 보강 실거래 → 같은 시군 실거래(느슨한 선례) → 공시지가 × 배율 → 개발 전제 기준표 순으로
       반드시 [추정] 배지와 산정 이유 한 줄을 붙인다. 거짓 실거래를 지어내지 않는다.
   · 보정률·공시지가 배율·개발 전제 기준표는 당사가 정한 '참고 기준'이다(정식 감정 아님).
   ============================================================================= */
(function (w) {
  'use strict';
  var PY = 3.305785;
  var RAD = Math.PI / 180;
  function A() { return w.KTS_APR; }
  function D() { return w.KTS_DEAL; }
  function n(v) { return A().n(v); }
  function num(v, d) { return (+v || 0).toLocaleString('en-US', { maximumFractionDigits: d == null ? 2 : d }); }
  function fmt(won) { var a = Math.abs(won), e = Math.floor(a / 1e8), m = Math.round(a % 1e8 / 1e4); if (m === 1e4) { e++; m = 0; } return ([e ? num(e) + '억' : '', m ? num(m) + '만' : ''].filter(Boolean).join(' ') || num(a, 0)) + '원'; }
  function pyeongWon(manwon) { return (manwon >= 100 ? num(Math.round(manwon), 0) : num(Math.round(manwon * 10) / 10, 1)) + '만원'; }
  function manwonPerPyeong(perM) { return perM * PY / 1e4; }   /* 원/㎡ → 만원/평 */
  function pyeongToM2(manwon) { return manwon * 1e4 / PY; }     /* 만원/평 → 원/㎡ */

  /* ---------- 원문 힌트 ---------- */
  var MOKW = [['임야', '임'], ['잡종지', '잡'], ['창고용지', '창'], ['공장용지', '장'], ['과수원', '과'], ['목장용지', '목'], ['주차장', '차'], ['종교용지', '종'], ['유원지', '원'], ['대지', '대'], ['공원', '공'], ['전', '전'], ['답', '답'], ['대', '대'], ['잡', '잡'], ['창', '창'], ['장', '장'], ['과', '과'], ['목', '목'], ['차', '차'], ['묘', '묘'], ['종', '종'], ['공', '공'], ['원', '원']];
  var MOKD = {}; MOKW.forEach(function (x) { if (!MOKD[x[0]]) MOKD[x[0]] = x[1]; });
  function mokAlt() { return MOKW.map(function (x) { return x[0]; }).sort(function (a, b) { return b.length - a.length; }).join('|'); }
  function mokOf(word) { return MOKD[word] || ''; }
  var ZONERE = /(제1종전용주거|제2종전용주거|제1종일반주거|제2종일반주거|제3종일반주거|준주거|중심상업|일반상업|근린상업|유통상업|전용공업|일반공업|준공업|보전녹지|생산녹지|자연녹지|보전관리|생산관리|계획관리|농림|자연환경보전)(?:지역)?/g;
  function parseHints(text) {
    var s = String(text || '').replace(/\r/g, '\n'), h = { zones: [], mok: '', totalPyeong: 0, totalM2: 0 }, m;
    var zr = new RegExp(ZONERE.source, 'g'), zs = [];
    while ((m = zr.exec(s))) { var z = m[1] + '지역'; if (zs.indexOf(z) < 0) zs.push(z); }
    h.zones = zs;
    var flat = s.replace(/[\/·,;|]+/g, ' ').replace(/\s+/g, ' '), M = mokAlt();
    if (zs.length) {
      var zAlt = zs.map(function (x) { return x.replace(/지역$/, ''); }).join('|');
      var rx1 = new RegExp('(?:' + zAlt + ')(?:지역)?\\s+(' + M + ')(?![가-힣])');
      if ((m = flat.match(rx1))) h.mok = mokOf(m[1]);
      if (!h.mok) { var rx1b = new RegExp('(' + M + ')\\s+(?:' + zAlt + ')(?:지역)?'); if ((m = flat.match(rx1b))) h.mok = mokOf(m[1]); }
    }
    if (!h.mok) { var rx2 = new RegExp('지목\\s*[:：]?\\s*(' + M + ')(?![가-힣])'); if ((m = flat.match(rx2))) h.mok = mokOf(m[1]); }
    if (!h.mok) {
      var lines = s.split('\n'), rx3 = new RegExp('^(' + M + ')\\s*(?:\\d[\\d,.]*\\s*(?:평|㎡|m2))?$');
      for (var i = 0; i < lines.length; i++) { var mm = lines[i].trim().match(rx3); if (mm && !(mm[1] === '공' && /평/.test(lines[i]))) { h.mok = mokOf(mm[1]); break; } }
    }
    var pm = s.match(/(\d[\d,]*(?:\.\d+)?)\s*평/); if (pm) h.totalPyeong = +pm[1].replace(/,/g, '');
    var mm2 = s.match(/(\d[\d,]*(?:\.\d+)?)\s*(?:㎡|m²|m2|제곱미터)/); if (mm2) h.totalM2 = +mm2[1].replace(/,/g, '');
    if (!h.totalM2 && h.totalPyeong > 0) h.totalM2 = Math.round(h.totalPyeong * PY * 100) / 100;
    if (!h.totalPyeong && h.totalM2 > 0) h.totalPyeong = Math.round(h.totalM2 / PY * 10) / 10;
    return h;
  }

  /* ---------- 지적도 경계 면적 (공부면적을 못 받았을 때) ---------- */
  function ringArea(rings) {
    var R = 6378137, tot = 0;
    (rings || []).forEach(function (r) { if (!r || r.length < 3) return; var a = 0; for (var i = 0; i + 1 < r.length; i++) { var p = r[i], q = r[i + 1]; if (!p || !q) continue; a += (q[0] - p[0]) * RAD * (Math.sin(p[1] * RAD) + Math.sin(q[1] * RAD)); } tot += Math.abs(a) * R * R / 2; });
    return tot;
  }

  /* ---------- 통계·문자열 ---------- */
  function median(a) { a = a.slice().sort(function (x, y) { return x - y; }); if (!a.length) return 0; var m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }
  function quart(a, q) { a = a.slice().sort(function (x, y) { return x - y; }); if (!a.length) return 0; var i = (a.length - 1) * q, l = Math.floor(i); return a[l] + (a[Math.min(l + 1, a.length - 1)] - a[l]) * (i - l); }
  function townOf(addr) { var m = String(addr || '').match(/(?:(\S+[읍면])\s+)?(\S+[동가리로])\s+(?:산\s*)?\d/) || []; return ((m[1] ? m[1] + ' ' : '') + (m[2] || '')).trim(); }
  function whereTxt(e) { return e.src === 'court' ? '법원 경매 감정 선례' : ((e.where || '') + (e.zoneOff ? '' : e.same ? '·같은 용도지역' : '·비슷한 용도지역') + ' 실거래'); }
  function pctTxt(v) { return v == null ? '—' : v ? (v > 0 ? '+' : '−') + Math.abs(v) + '%' : '0%'; }
  function factorTxt(list) { return (list || []).map(function (x) { return x[0] + ' ' + pctTxt(x[1]); }).join(' · '); }

  /* 엔진(KTS_APR)의 요인별 보정 근거표 → [{이름, %}]. 0/null 은 뺀다 */
  function engineFactors(e) {
    var NM = { '도로조건': '도로', '경사·지세': '경사', '형상': '형상', '용도지역': '용도지역' };
    return (e.rows || []).filter(function (r) { return typeof r[2] === 'number' && r[2] !== 0 && NM[r[0]]; }).map(function (r) { return [NM[r[0]], r[2]]; });
  }

  /* ---------- 공시지가 배율 표 (당사 참고 기준 · 정식 감정 기준 아님) ---------- */
  var JM = {
    '계획관리': { '대': 2.2, '전': 2.8, '답': 2.2, '임': 2.4, '잡': 2.5, '창': 2.5, '장': 2.5, '과': 2.4, '목': 2.2, '차': 2.2, '묘': 2.0, '종': 2.0, '공': 2.0, '원': 2.2, '_': 2.4 },
    '생산관리': { '대': 2.0, '전': 2.2, '답': 1.8, '임': 2.0, '잡': 2.0, '창': 2.0, '장': 2.0, '_': 1.9 },
    '보전관리': { '대': 1.9, '전': 1.9, '답': 1.7, '임': 1.8, '_': 1.8 },
    '농림': { '대': 1.8, '전': 1.6, '답': 1.6, '임': 1.8, '_': 1.6 },
    '자연녹지': { '대': 2.5, '전': 2.8, '답': 2.2, '임': 2.5, '_': 2.3 },
    '생산녹지': { '_': 2.0 }, '보전녹지': { '_': 1.8 },
    '일반공업': { '_': 2.2 }, '준공업': { '_': 2.2 }, '전용공업': { '_': 2.2 },
    '중심상업': { '_': 2.0 }, '일반상업': { '_': 2.0 }, '근린상업': { '_': 2.0 }, '유통상업': { '_': 2.0 },
    '준주거': { '_': 2.0 }, '제1종일반주거': { '_': 2.0 }, '제2종일반주거': { '_': 2.0 }, '제3종일반주거': { '_': 2.0 }, '제1종전용주거': { '_': 2.0 }, '제2종전용주거': { '_': 2.0 },
    '자연환경보전': { '_': 1.6 }
  };
  function jigaMult(zone, mok) { var t = JM[zone] || {}; return t[mok] || t._ || 2.2; }

  /* ---------- 개발 전제 기준표 (마지막 수단 · 평당 만원 · 당사 참고 기준) ---------- */
  var BP = {
    '계획관리': { '전': 70, '답': 55, '임': 50, '대': 95, '잡': 65, '창': 65, '장': 80, '과': 60, '목': 45, '_': 60 },
    '생산관리': { '전': 50, '답': 45, '임': 45, '대': 70, '_': 50 },
    '보전관리': { '_': 40 },
    '농림': { '전': 35, '답': 30, '임': 25, '대': 50, '_': 30 },
    '자연녹지': { '전': 80, '답': 65, '임': 60, '대': 100, '_': 75 },
    '생산녹지': { '_': 55 }, '보전녹지': { '_': 45 },
    '일반공업': { '_': 90 }, '준공업': { '_': 90 }, '전용공업': { '_': 90 },
    '중심상업': { '_': 120 }, '일반상업': { '_': 120 }, '근린상업': { '_': 120 }, '유통상업': { '_': 120 },
    '제1종일반주거': { '_': 110 }, '제2종일반주거': { '_': 110 }, '제3종일반주거': { '_': 110 }, '제1종전용주거': { '_': 110 }, '제2종전용주거': { '_': 110 }, '준주거': { '_': 120 },
    '자연환경보전': { '_': 25 }
  };
  function basePyeong(zone, mok) { var t = BP[zone] || {}; return t[mok] || t._ || 50; }

  /* ---------- 개발 여건 보정 (폴백용 · KTS_DEAL.factors 와 같은 방향) ---------- */
  function fallbackFactors(t, restricted) {
    var f = [];
    if (t.road === 'suspect') f.push(['도로 미접면', -15, '맹지']);
    else if (t.road === 'short') f.push(['접도 좁음', -7, '2m 미만']);
    else if (t.road === 'yes' && /광대/.test(t.side || '')) f.push(['광대한면', 5, t.side]);
    else if (t.road === 'yes' && /세로/.test(t.side || '')) f.push(['세로한면', -5, t.side]);
    if (t.slope != null) { if (t.slope >= 25) f.push(['경사 25° 이상', -20, t.slope.toFixed(1) + '°']); else if (t.slope >= 15) f.push(['경사 15° 이상', -10, t.slope.toFixed(1) + '°']); }
    if (restricted && restricted.length) f.push(['개발 제한', -20, restricted.join('·')]);
    var rate = f.reduce(function (p, x) { return p * (1 + x[1] / 100); }, 1);
    return { list: f, rate: Math.max(0.4, Math.min(1.5, rate)) };
  }

  /* ---------- 느슨한 선례 (3건 미만·면적 밖이어도 기준 거래로 쓴다 · [추정]) ---------- */
  function looseComps(deals, t) {
    var D0 = D(), me = D0.mok(t.mok || ''), zs = D0.zonesOf(t.uses || []), town = String(t.town || '').trim();
    var eup = town.indexOf(' ') > 0 ? town.split(/\s+/)[0] : '';
    var L = (deals || []).filter(function (x) { return String(x.cdealType || '').trim() !== 'O' && !String(x.shareDealingType || '').trim(); }).map(function (x) {
      var ar = n(x.dealArea), amt = n(x.dealAmount) * 1e4; if (!(ar > 0 && amt > 0)) return null;
      return { v: amt / ar, ar: ar, umd: String(x.umdNm || '').trim(), mok: D0.mok(x.jimok || ''), zone: D0.zonesOf([x.landUse])[0] || '' };
    }).filter(Boolean);
    if (!L.length) return { ok: false };
    var area = n(t.area);
    function areaOk(x) { return !(area > 0) || (x.ar >= area * 0.35 && x.ar <= area * 2.5); }
    function townOk(x) { return D0.sameTown(x.umd, town); }
    function eupOk(x) { return !!eup && x.umd.split(/\s+/)[0] === eup; }
    function zOk(x) { return zs.indexOf(x.zone) >= 0; }
    var zt = zs.length ? zs.map(function (z) { return z + '지역'; }).join('·') : '용도지역 미상', mn = A().moknm(me || '') || '지목 미상';
    var pools = [
      { f: function (x) { return !!me && zOk(x) && townOk(x); }, label: '같은 리 ' + zt + ' ' + mn, sameZone: true },
      { f: function (x) { return !!me && zOk(x) && eupOk(x); }, label: '같은 읍·면 ' + zt + ' ' + mn, sameZone: true },
      { f: function (x) { return !!me && zOk(x); }, label: '같은 시·군 ' + zt + ' ' + mn, sameZone: true },
      { f: function (x) { return !!me && townOk(x); }, label: '같은 리 ' + mn + '(용도지역 무관)', sameZone: false },
      { f: function (x) { return !!me && eupOk(x); }, label: '같은 읍·면 ' + mn + '(용도지역 무관)', sameZone: false },
      { f: function (x) { return !!me; }, label: '같은 시·군 ' + mn + '(용도지역 무관)', sameZone: false },
      { f: function (x) { return zs.length > 0 && zOk(x) && townOk(x); }, label: '같은 리 ' + zt + ' 전체 지목', sameZone: true, mixMok: true },
      { f: function (x) { return zs.length > 0 && zOk(x) && eupOk(x); }, label: '같은 읍·면 ' + zt + ' 전체 지목', sameZone: true, mixMok: true },
      { f: function (x) { return zs.length > 0 && zOk(x); }, label: '같은 시·군 ' + zt + ' 전체 지목', sameZone: true, mixMok: true },
      { f: function () { return true; }, label: '같은 시·군 전체 토지 거래', sameZone: false, mixMok: true }
    ];
    for (var i = 0; i < pools.length; i++) {
      var p = pools[i], arr = L.filter(p.f); if (!arr.length) continue;
      var aa = arr.filter(areaOk), use = aa.length ? aa : arr, vals = use.map(function (x) { return x.v; });
      return { ok: true, n: use.length, median: Math.round(median(vals)), vals: vals, q1: quart(vals, 0.25), q3: quart(vals, 0.75), label: p.label, sameZone: !!p.sameZone, mixMok: !!p.mixMok, areaMatched: !!aa.length, tier: i + 1 };
    }
    return { ok: false };
  }

  /* ---------- 필지 하나 분석 ---------- */
  function analyze(P, deals, db, today, hints, opt) {
    opt = opt || {}; hints = hints || {}; P = P || {};
    var A0 = A(), D0 = D();
    var mokChar = D0.mok(P.mok || hints.mok || '');
    var uses = String(P.uses || '').split(/[,·\n]+/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (!uses.length && hints.zones && hints.zones.length) uses = hints.zones.slice();
    var zNames = D0.zonesOf(uses);
    var zoneTxt = zNames.length ? zNames.map(function (z) { return z + '지역'; }).join('·') : (uses.length ? uses.join('·') : '용도지역 미조회');
    var area = n(P.area != null ? P.area : (P.act || P.pub)), areaSrc = '공부면적';
    if (!(area > 0) && P.rings && P.rings.length) { var ga = ringArea(P.rings); if (ga > 0) { area = Math.round(ga * 100) / 100; areaSrc = '지적도 경계 계산'; } }
    if (!(area > 0) && hints.allocM2 > 0) { area = Math.round(hints.allocM2 * 100) / 100; areaSrc = '원문 면적 배분(추정)'; }
    var areaEst = areaSrc !== '공부면적';
    var jiga = n(P.jiga), jigaYear = P.year || '';
    var slope = (P.slope === '' || P.slope == null) ? null : n(P.slope);
    var road = P.road || 'unknown';
    var t = { town: townOf(P.addr || hints.region || ''), mok: mokChar, uses: uses, area: area, jiga: jiga, jigaYear: jigaYear, road: road, side: P.side || '', slope: slope, shape: '' };
    var e = null; try { e = A0.estimate(t, deals || [], db || { rows: [] }, today); } catch (err) { e = null; }
    var manual = n(opt.dealM2), ho = n(opt.ho);   /* manual: 원/㎡ · ho: 만원/평 */
    var out = { mok: mokChar, mokName: A0.moknm(mokChar || ''), uses: uses, zones: zNames, zoneTxt: zoneTxt, areaM2: area, pyeong: area / PY, areaSrc: areaSrc, areaEst: areaEst, jiga: jiga, jigaYear: jigaYear, slope: slope, road: road, manualDeal: manual, ho: ho };

    var okE = !!(e && e.ok && !(e.poor && e.poor.length));
    var poorAll = (e && e.poor) ? e.poor.slice() : [];
    var restricted = poorAll.filter(function (x) { return /(지역$|보전산지|임업용산지|공익용산지|개발제한구역|맹지 임야|^도로\(도\)|^구거\(구\)|^하천\(천\))/.test(String(x).trim()); });
    var holdOther = poorAll.filter(function (x) { return restricted.indexOf(x) < 0; });
    var ff = fallbackFactors(t, restricted);
    if (okE) out.dealAuto = { n: e.n, base: e.base, where: whereTxt(e), sameZone: e.sameZone, areaMatched: true, loose: false };
    if (manual > 0) {   /* 대표님이 보강 실거래를 넣으면 엔진 결과보다 그 단가를 우선 기준으로 다시 계산 */
      var mf = okE ? engineFactors(e) : ff.list;
      var mrate = okE ? mf.reduce(function (p, x) { return p * (1 + x[1] / 100); }, 1) : ff.rate;
      mrate = Math.max(0.4, Math.min(1.5, mrate));
      out.basis = 'manual'; out.est = false; out.tag = '입력 보강'; out.base = manual; out.factors = mf;
      out.perM = Math.round(manual * mrate); out.lo = Math.round(out.perM * 0.92); out.hi = Math.round(out.perM * 1.08);
      out.reason = '입력 보강 실거래 ' + num(manual, 0) + '원/㎡' + (mf.length ? ' × ' + factorTxt(mf) : '') + ' → ' + num(out.perM, 0) + '원/㎡';
    } else if (okE) {
      out.basis = 'deal'; out.est = false; out.tag = e.src === 'court' ? '법원 선례 기준' : '실거래 기준';
      out.perM = e.perM; out.lo = e.lo; out.hi = e.hi; out.base = e.base; out.rate = e.rate; out.n = e.n; out.where = whereTxt(e); out.src = e.src;
      out.factors = engineFactors(e);
      out.reason = out.where + ' ' + e.n + '건 중간 ' + num(e.base, 0) + '원/㎡' + (out.factors.length ? ' · ' + factorTxt(out.factors) : '') + ' → ' + num(e.perM, 0) + '원/㎡';
    } else {
      out.factors = ff.list; out.est = true;
      var comp = looseComps(deals, t);
      out.dealAuto = (comp && comp.ok) ? { n: comp.n, base: comp.median, where: comp.label, sameZone: comp.sameZone, areaMatched: comp.areaMatched, loose: true } : null;
      if (comp && comp.ok) {
        out.basis = 'loose'; out.tag = '추정'; out.base = comp.median;
        out.perM = Math.round(comp.median * ff.rate);
        if (comp.n >= 2) { out.lo = Math.min(out.perM, Math.max(0, Math.round(comp.q1 * ff.rate))); out.hi = Math.max(out.perM, Math.round(comp.q3 * ff.rate)); }
        else { out.lo = Math.round(out.perM * 0.9); out.hi = Math.round(out.perM * 1.1); }
        out.reason = '[추정] ' + comp.label + ' ' + comp.n + '건 중간 ' + num(comp.median, 0) + '원/㎡' + (ff.list.length ? ' · ' + factorTxt(ff.list) : '') + ' → ' + num(out.perM, 0) + '원/㎡' + (comp.n < 3 ? ' (3건 미만 — 개발 전제 추정)' : '');
      } else if (jiga > 0) {
        var mult = jigaMult(zNames[0] || '', mokChar);
        out.basis = 'jiga'; out.tag = '추정'; out.base = Math.round(jiga * mult);
        out.perM = Math.round(out.base * ff.rate); out.lo = Math.round(out.perM * 0.85); out.hi = Math.round(out.perM * 1.15);
        out.reason = '[추정] 실거래 선례 없음 → 공시지가 ' + num(jiga, 0) + '원/㎡ × ' + zoneTxt + ' ' + (out.mokName || '지목 미상') + ' 배율 ' + mult + ' = ' + num(out.base, 0) + '원/㎡' + (ff.list.length ? ' · ' + factorTxt(ff.list) : '') + ' → ' + num(out.perM, 0) + '원/㎡';
      } else {
        var bp = basePyeong(zNames[0] || '', mokChar), bpm = Math.round(pyeongToM2(bp));
        out.basis = 'table'; out.tag = '추정'; out.base = bpm;
        out.perM = Math.round(bpm * ff.rate); out.lo = Math.round(out.perM * 0.85); out.hi = Math.round(out.perM * 1.15);
        out.reason = '[추정] 실거래·공시지가 미조회 → 개발 전제 기준표(' + (zoneTxt === '용도지역 미조회' ? '용도 미상' : zoneTxt) + ' ' + (out.mokName || '지목 미상') + ' 평당 ' + bp + '만원 = ' + num(bpm, 0) + '원/㎡)' + (ff.list.length ? ' · ' + factorTxt(ff.list) : '') + ' → ' + num(out.perM, 0) + '원/㎡';
      }
      if (jiga > 0 && out.base > 0 && (out.basis === 'loose' || out.basis === 'manual' || out.basis === 'table')) {
        var jr = out.perM / jiga;
        if (jr > 3 || jr < 0.3) out.reason += ' · 공시지가 ' + num(jiga, 0) + '원/㎡의 ' + (Math.round(jr * 10) / 10) + '배' + (holdOther.length ? ' — 편차가 커(0.3~3배 밖) 개발 전제로 추정' : '');
      }
    }
    if (!(out.perM > 0)) { out.perM = 1; out.lo = 1; out.hi = 1; }

    if (ho > 0) {
      out.hoM2 = Math.round(pyeongToM2(ho));
      out.reason += ' · 호가 평당 ' + num(ho, 1) + '만원의 ' + Math.round(out.perM / out.hoM2 * 100) + '% 수준';
    }
    out.perPyeong = manwonPerPyeong(out.perM); out.loPyeong = manwonPerPyeong(out.lo); out.hiPyeong = manwonPerPyeong(out.hi);
    out.amt = area > 0 ? { lo: A0.mul(area, out.lo), mid: A0.mul(area, out.perM), hi: A0.mul(area, out.hi) } : null;
    if (!jiga && out.base > 0) {
      var jm2 = jigaMult(zNames[0] || '', mokChar);
      out.jigaGuess = Math.round(out.base / jm2 / 100) * 100;
    }
    return out;
  }

  w.KTS_APR_RAW = { PY: PY, parseHints: parseHints, analyze: analyze, looseComps: looseComps, ringArea: ringArea, jigaMult: jigaMult, basePyeong: basePyeong, pyeongWon: pyeongWon, manwonPerPyeong: manwonPerPyeong, pyeongToM2: pyeongToM2, fmt: fmt, num: num, factorTxt: factorTxt, townOf: townOf };
})(typeof window !== 'undefined' ? window : globalThis);
