/* 심화편 매물장 — 계산(CALC)과 문장. 화면·저장소를 모르는 순수 함수만 둔다 (027 §5)
   금액은 전부 만원. 없는 값은 null 로 두고 0 으로 채우지 않는다. 반올림은 표시할 때만. */
(function (g) {
  'use strict';
  var PY = 3.305785;
  function num(v) { if (v === null || v === undefined || v === '') return null; var n = +String(v).replace(/,/g, ''); return isFinite(n) ? n : null; }
  function sum(a, k) { var s = 0, n = 0; a.forEach(function (r) { var v = num(r[k]); if (v !== null) { s += v; n++; } }); return n ? s : null; }
  function all() { for (var i = 0; i < arguments.length; i++) if (arguments[i] === null || arguments[i] === undefined) return false; return true; }
  function r1(v) { return Math.round(v * 10) / 10; }
  function median(a) { a = a.slice().sort(function (x, y) { return x - y; }); var m = a.length >> 1; return a.length ? (a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2) : null; }

  /* ── 표기 ── */
  function com(v, d) { return v === null || v === undefined ? '—' : v.toLocaleString('ko-KR', { maximumFractionDigits: d || 0 }); }
  function eok(v, d) {                       /* 1295160 → 129.5억 · 8000 → 8,000만 */
    if (v === null || v === undefined) return '—';
    if (Math.abs(v) < 10000) return com(v) + '만';
    return (v / 10000).toLocaleString('ko-KR', { minimumFractionDigits: d === undefined ? 1 : 0, maximumFractionDigits: d === undefined ? 1 : d }) + '억';
  }
  function sEok(v) { return v === null ? '—' : (v < 0 ? '−' : '+') + eok(Math.abs(v)); }
  function sPct(v, d) { return v === null ? '—' : (v < 0 ? '−' : '+') + Math.abs(v).toFixed(d === undefined ? 1 : d) + '%'; }
  function py(m2) { return m2 === null ? null : m2 / PY; }

  /* ── 실거래 한 줄: 거래면적 평당 + (통건물이면) 대지 평당 ── */
  function pyPrice(t) { return all(num(t.amt), num(t.area)) && t.area > 0 ? t.amt / (t.area / PY) : null; }
  function lotPrice(t) { return t.whole && all(num(t.amt), num(t.lot)) && t.lot > 0 ? t.amt / (t.lot / PY) : null; }
  function top(a, f) { var b = null, v = -1; a.forEach(function (t) { var x = f(t); if (x !== null && x > v) { v = x; b = t; } }); return b && { t: b, v: v }; }

  function calc(c, zones) {
    var R = {}, D = c.debts || [], L = c.leases || [], T = c.tx || [], M = (c.rentMarket || []).filter(function (m) { return m.src; }), k = c.risks || {};
    var fin = c.finance || {}, nb = c.newBuild || {}, rn = c.renew || {};
    R.sitePy = num(c.sitePyeong) || (num(c.site) !== null ? r1(py(num(c.site))) : null);
    R.groundPy = py(num(c.grossGround)); R.totalPy = py(num(c.grossTotal));

    /* ① 채무 — 질권(liens)은 절대 더하지 않는다 */
    var krw = D.filter(function (d) { return num(d.maxUsd) === null; }), usd = D.filter(function (d) { return num(d.maxUsd) !== null; });
    R.fx = num(c.fx); R.usd = sum(usd, 'maxUsd');
    R.maxKrw = sum(krw, 'max'); R.maxFx = all(R.usd, R.fx) ? R.usd * R.fx / 10000 : null;
    R.max = R.usd !== null && R.maxFx === null ? null : (R.maxKrw === null && R.maxFx === null ? null : (R.maxKrw || 0) + (R.maxFx || 0));
    R.prinKrw = sum(krw, 'principal'); R.prinUsd = sum(usd, 'principal'); R.prin = sum(D, 'principal');
    R.prinMiss = D.filter(function (d) { return num(d.principal) === null; }).length;
    R.unlisted = D.filter(function (d) { return d.unlisted; });
    R.prinListed = R.unlisted.length && R.prin !== null ? R.prin - (sum(R.unlisted, 'principal') || 0) : null;

    /* ② 위험 등급 */
    var miss = Math.max(num(k['말소미확인']) || 0, R.unlisted.length), joint = num(k['공동담보']) || 0, pledge = (c.liens || []).length;
    var bad = ['가압류', '압류', '가처분', '경매개시결정'].filter(function (n) { return num(k[n]) > 0; }); if (k['신탁']) bad.push('신탁');
    var mid = []; if (joint) mid.push('공동담보'); if (miss) mid.push('말소 미확인'); if (pledge) mid.push('질권');
    ['지상권', '전세권', '임차권'].forEach(function (n) { if (num(k[n]) > 0) mid.push(n); });
    R.joint = joint; R.miss = miss; R.bad = bad; R.mid = mid; R.checked = D.length > 0 || Object.keys(k).length > 0;
    R.grade = !R.checked ? '미확인' : bad.length ? '위험' : mid.length ? '주의' : '없음';

    /* ③ 임대 — 공실은 따로 */
    function grp(a) { var o = { n: a.length, py: sum(a, 'pyeong'), dep: sum(a, 'deposit'), rent: sum(a, 'rent'), mgmt: sum(a, 'mgmt') }; o.tot = o.rent === null && o.mgmt === null ? null : (o.rent || 0) + (o.mgmt || 0); return o; }
    R.inn = grp(L.filter(function (r) { return !r.vacant; })); R.vac = grp(L.filter(function (r) { return r.vacant; })); R.all = grp(L);
    R.vacPct = R.all.py ? (R.vac.py || 0) / R.all.py * 100 : null;
    R.rentPy = all(R.inn.rent, R.inn.py) && R.inn.py ? R.inn.rent / R.inn.py : null;
    R.totPy = all(R.inn.tot, R.inn.py) && R.inn.py ? R.inn.tot / R.inn.py : null;
    R.year = R.inn.rent === null ? null : R.inn.rent * 12; R.yearTot = R.inn.tot === null ? null : R.inn.tot * 12;
    R.kin = L.filter(function (r) { return !r.vacant && /관계사/.test(r.note || ''); });

    /* ④ 실거래·신고가 — 호가가 대지 평당이므로 통건물의 대지 평당끼리 견준다 */
    var pp = T.map(pyPrice).filter(function (v) { return v !== null; });
    R.tx = { n: T.length, avg: pp.length ? pp.reduce(function (a, b) { return a + b; }, 0) / pp.length : null, max: pp.length ? Math.max.apply(null, pp) : null, min: pp.length ? Math.min.apply(null, pp) : null };
    R.hiLot = top(T, lotPrice); R.hiPy = top(T, pyPrice); R.hiAmt = top(T, function (t) { return num(t.amt); });
    R.askPy = all(num(c.ask), R.sitePy) && R.sitePy ? c.ask / R.sitePy : null;
    R.askVs = R.askPy !== null && R.hiLot ? (R.askPy / R.hiLot.v - 1) * 100 : null;

    R.midLot = median(T.map(lotPrice).filter(function (v) { return v !== null; }));
    R.askMid = all(R.askPy, R.midLot) ? (R.askPy / R.midLot - 1) * 100 : null;

    /* 주변 임대시세 */
    var offers = M.filter(function (m) { return num(m.low) !== null || num(m.high) !== null; });
    var mids = offers.map(function (m) { var a = num(m.low), b = num(m.high); return a === null ? b : b === null ? a : (a + b) / 2; });
    R.mkt = { n: offers.length, med: median(mids), low: offers.length ? Math.min.apply(null, offers.map(function (m) { return num(m.low) === null ? num(m.high) : num(m.low); })) : null, high: offers.length ? Math.max.apply(null, offers.map(function (m) { return num(m.high) === null ? num(m.low) : num(m.high); })) : null };
    function gap(v) { return all(v, R.rentPy) && R.rentPy ? (v / R.rentPy - 1) * 100 : null; }
    R.gap = gap(R.mkt.med); R.gapLow = gap(R.mkt.low); R.gapHigh = gap(R.mkt.high);
    R.upRent = all(R.mkt.high, R.rentPy, R.inn.py) ? (R.mkt.high - R.rentPy) * R.inn.py : null;

    /* ⑤ 신축 vs 리모델링 — 조례 상한은 주소로 지자체를 찾아 내장 표에서 꺼낸다 (data/ordinance.js)
       지자체를 못 찾으면 법정 상한으로 계산하되 「법정 상한 기준」이라고 밝힌다. 조례값을 법정값으로 바꿔 말하지 않는다. */
    var z = (zones || {})[c.zone] || null, O = g.KTS_ORD || null;
    var oc = O ? ((c.ordCity && !/^자동/.test(String(c.ordCity))) ? O.byName(c.ordCity) : O.city(String(c.addrFull || c.jibun || '') + ' ' + String(c.road || ''))) : null;
    R.zone = z; R.city = oc ? oc.short : ''; R.cityFull = oc ? oc.name : ''; R.ordSrc = oc ? oc.src : '';
    R.lawFar = z && z.farMax !== undefined ? z.farMax : (O && O.law.far[c.zone] !== undefined ? O.law.far[c.zone] : null);
    R.lawBcr = z && z.bcr !== undefined ? z.bcr : (O && O.law.bcr[c.zone] !== undefined ? O.law.bcr[c.zone] : null);
    var ordFar = oc && c.zone ? oc.far[c.zone] : undefined, ordBcr = oc && c.zone ? oc.bcr[c.zone] : undefined;
    ordFar = ordFar === undefined ? null : ordFar; ordBcr = ordBcr === undefined ? null : ordBcr;
    R.ordBasis = num(c.ordFar) !== null ? '입력' : ordFar !== null ? '조례' : R.lawFar !== null ? '법정' : '';
    R.ord = num(c.ordFar) !== null ? num(c.ordFar) : ordFar !== null ? ordFar : R.lawFar;
    R.ordBcr = num(c.ordBcr) !== null ? num(c.ordBcr) : ordBcr !== null ? ordBcr : R.lawBcr;
    R.far = num(c.far) || (all(num(c.grossGround), num(c.site)) ? c.grossGround / c.site * 100 : null);
    R.newPy = all(R.ord, num(c.site)) ? c.site * R.ord / 100 / PY : null;
    R.diffPy = all(R.newPy, R.groundPy) ? r1(r1(R.newPy) - r1(R.groundPy)) : null;        /* 표기값(소수 1자리)끼리 뺀다 */
    R.renewCost = num(rn.cost) || (all(num(rn.costPerPyeong), R.totalPy) ? rn.costPerPyeong * R.totalPy : null);
    R.newGross = num(nb.grossPyeong); R.newWork = all(num(nb.buildPerPyeong), R.newGross) ? nb.buildPerPyeong * R.newGross + (num(nb.demo) || 0) : null;
    R.costGap = all(R.newWork, R.renewCost) ? R.newWork - R.renewCost : null;

    /* ⑥ 수지 — 매입가가 정해졌으면 그 값, 아니면 호가 */
    var buy = num(c.buy) || num(c.ask), acq = num(nb.acqPct), ex = num(c.exitYieldPct), fc = num(fin.cost) || 0;
    R.buy = buy; R.acq = all(buy, acq) ? buy * acq / 100 : null; R.ex = ex;
    function plan(cost, rent, year) {
      var o = { cost: cost, rent: rent, year: year !== undefined ? year : rent === null ? null : rent * 12 };
      o.inv = all(R.acq, cost) ? buy + R.acq + cost + fc : null;
      o.yld = all(o.inv, o.year) && o.inv ? o.year / o.inv * 100 : null; o.exit = all(o.year, ex) && ex ? o.year / ex * 100 : null;
      o.pnl = all(o.exit, o.inv) ? o.exit - o.inv : null; return o;
    }
    R.now = plan(0, R.inn.rent);
    R.full = plan(0, R.all.rent);
    R.ren = plan(R.renewCost, R.upRent === null ? null : R.inn.rent + R.upRent);
    var nCost = all(R.newWork, num(nb.designFin)) ? R.newWork + nb.designFin : null; R.newCost = nCost;
    var nInv = all(nCost, R.acq) ? buy + R.acq + nCost + fc : null;
    R.neu = plan(nCost, null, all(nInv, num(nb.returnYieldPct)) ? nInv * nb.returnYieldPct / 100 : null); if (R.neu.year !== null) R.neu.rent = R.neu.year / 12;
    R.best = R.ren.pnl !== null ? ['리모델링 후', R.ren] : ['현상유지', R.now];
    var prem = 1 + (num(c.roadPremiumPct) || 0) / 100, ext = 1 + ((acq || 0) + (num(c.riskPct) || 0)) / 100;
    R.fair = [['현상유지 임대', R.now, 0], ['만실 임대', R.full, 0], ['리모델링 후', R.ren, R.renewCost]].map(function (f) {
      var s = f[1].exit === null ? null : f[1].exit * prem; return { n: f[0], value: s, cost: f[2], buy: all(s, f[2]) ? (s - f[2]) / ext : null };
    });
    var fb = R.fair.map(function (f) { return f.buy; }).filter(function (v) { return v !== null; });
    R.fairLow = fb.length ? Math.min.apply(null, fb) : null; R.fairHigh = fb.length ? Math.max.apply(null, fb) : null;
    R.interest = all(num(fin.loan), num(fin.ratePct)) ? fin.loan * fin.ratePct / 100 : null;
    R.cash = all(buy, num(fin.loan), num(fin.depositTakeover)) ? buy - fin.loan - fin.depositTakeover : null;
    R.need1 = D.length >= 6 || L.length >= 6 || M.length >= 4 || bad.length + mid.length > 0;
    R.need2 = T.length >= 6 || R.newWork !== null || R.renewCost !== null;
    return R;
  }

  /* ── 문장 ── 1장과 부속이 같은 말을 쓰도록 한 곳에서 만든다. 추정은 문장 안에 (추정) */
  function say(c, R) {
    var S = {}, E = '(추정)', win = '최근 ' + (c.txWindowMonths || 24) + '개월';
    var sameLand = c.txKind === '토지';
    S.obj = [c.jibun ? c.jibun.replace(/^.*?(\S+[동리가읍면]\s+산?\s?[\d-]+)$/, '$1') + (c.road ? ' (' + c.road + ')' : '') : null, R.sitePy !== null ? '대지 ' + com(R.sitePy, 1) + '평' : null, c.zone ? c.zone.replace(/지역$/, '') : null, c.built ? String(c.built).slice(0, 4) + '년' : null, c.floors || null, R.totalPy !== null ? '연면적 ' + com(R.totalPy, 1) + '평' : null];
    /* 044 — 채워진 값만. 공부를 통째로 못 받았으면 그렇게 한 줄로 */
    S.obj = c.gbFail && !S.obj.slice(1).some(Boolean) ? (S.obj[0] ? S.obj[0] + ' · ' : '') + '공부 자료를 불러오지 못했습니다 — [입력]에서 직접 적어 주세요' : S.obj.filter(Boolean).join(' · ') || null;
    S.debt = !(c.debts || []).length ? null : '채권최고액 ' + (R.max === null ? '환율 미입력' : eok(R.max)) + (R.usd !== null ? '(원화 ' + eok(R.maxKrw).replace('억', '') + ' + 외화 $' + com(R.usd / 10000) + '만 ' + (R.maxFx === null ? '미환산' : eok(R.maxFx).replace('억', '') + ', 환율 ' + com(R.fx) + '원') + ')' : '') + ' · 실제 원금 ' + (R.prin === null ? '미확인' : eok(R.prin)) + (R.prinMiss && R.prin !== null ? ' (원금 미확인 ' + R.prinMiss + '건 빼고)' : '') + (R.unlisted.length ? ' · 요약표 미기재 ' + R.unlisted.length + '건 포함' : '');
    var who = (c.cancel || {}).pledgeeConsent || ((c.liens || [])[0] || {}).holder || '';
    S.pledge = (c.liens || []).length ? '질권자 ' + (who || '(이름 미확인)') + '의 해지 동의(직접 변제·정산) 없이는 근저당만으로 말소되지 않습니다.' : null;
    S.cancel = !(c.debts || []).length ? null : (((c.cancel || {}).mode === '인수후말소') ? '채권 인수 후 전 채권 말소' : '잔금과 함께 전 채권 상환 말소') + ((c.liens || []).length ? ' + 질권자 해지 동의 필요 (' + (who || '이름 미확인') + ')' : '');
    function cnt(n) { var v = num((c.risks || {})[n]); return n + ' ' + (v === null ? '미확인' : v); }
    S.risk = !R.checked ? null : ['선순위 ' + (c.debts || []).length + '건', '공동담보 ' + R.joint + '건', cnt('가압류'), cnt('경매개시결정'), (c.risks || {})['신탁'] ? '신탁등기 있음' : null, '근저당 말소 미확인 ' + R.miss].filter(Boolean).join(' · ');
    S.lease = !(c.leases || []).length ? null : '입주 ' + R.inn.n + '호실 ' + com(R.inn.py, 1) + '평 · 월 ' + com(R.inn.tot) + '만 (임대 ' + com(R.inn.rent) + ' + 관리 ' + com(R.inn.mgmt) + ') · 공실 ' + (R.vac.n ? R.vac.n + '곳 ' + com(R.vac.py, 1) + '평 = ' + (R.vacPct === null ? '계산 불가(평수 없음)' : R.vacPct.toFixed(1) + '%') : '없음') + ' · 연 ' + eok(R.yearTot) + (R.kin.length ? ' ※ ' + R.kin[0].room + ' 관계사 ' + R.kin.length + '호실 포함' : '');
    var unit = sameLand ? '평당 ' : '대지 평당 ';
    S.hi = R.hiLot ? '인근 신고가가 ' + unit + com(R.hiLot.v) + '만 원입니다.' : null;
    S.hiWhere = R.hiLot ? R.hiLot.t.ym + ' · ' + R.hiLot.t.jibun + ' · 대지 ' + com(py(R.hiLot.t.lot), 1) + '평 · ' + eok(R.hiLot.t.amt) : null;
    S.vs = R.askVs === null ? null : '현재 호가 ' + unit + com(R.askPy) + '만 = 신고가 대비 ' + sPct(R.askVs) + (R.askVs >= 0 ? ' 높음' : ' 낮음');
    S.fair = R.fairLow === null ? null : '급매 적정가 ' + (R.fairHigh - R.fairLow < 500 ? eok(R.fairLow) : eok(R.fairLow).replace('억', '') + '~' + eok(R.fairHigh)) + E;
    S.price = R.askPy === null && !R.hiLot ? null : [S.hi ? S.hi.replace(/\.$/, '') + ' (' + win + ' 내 최고, ' + R.hiLot.t.ym + ')' : '신고가 자료 없음', S.vs || (R.askPy !== null ? '호가 ' + unit + com(R.askPy) + '만' : '호가 미입력'), S.fair].filter(Boolean).join(' · ');
    S.up = R.gap === null ? null : '이 빌딩은 주변 시세보다 ' + Math.abs(R.gap).toFixed(0) + '% ' + (R.gap >= 0 ? '낮습니다' : '높습니다') + '.' + (R.upRent > 0 ? ' 리모델링 후 평당 ' + com(R.mkt.high, 1) + '만까지 올리면 월 ' + com(R.upRent) + '만 원이 늘어납니다.' : '') + ' ' + E + (R.mkt.n < 3 ? ' · 표본 부족 — 비교 참고만' : '');
    S.rentLine = R.rentPy === null && !R.mkt.n ? null : (R.rentPy === null ? '이 건물 평당 미확인' : '이 건물 평당 ' + com(R.rentPy, 1) + '만') + (R.mkt.n ? ' vs 주변 호가 ' + com(R.mkt.low, 1) + (R.mkt.high !== R.mkt.low ? '~' + com(R.mkt.high, 1) : '') + '만' + (R.gap !== null ? ' → 상승 여력 ' + sPct(R.gapLow, 0) + (R.gapHigh !== R.gapLow ? '~' + sPct(R.gapHigh, 0) : '') + ' ' + E : ' → 비교 불가') : ' · 주변 임대시세 자료 없음 → 비교 불가');
    if (R.far === null && R.ord === null) S.build = null;
    else if (R.far === null) S.build = '비교 불가 — 기존 용적률 미확인';
    else if (R.ord === null) S.build = '비교 보류 (조례 확인 전) — 기존 용적률 ' + R.far.toFixed(1) + '%, 이 지자체 조례 상한 확인 필요';
    else {
      var d = R.far - R.ord, cost = R.costGap === null ? '' : ', 공사비 ' + sEok(R.costGap) + E;
      var what = R.ordBasis === '입력' ? '입력한 조례 상한 ' : R.ordBasis === '조례' ? '조례 ' : '법정 상한 ';
      var who = R.ordBasis === '조례' && R.city ? R.city + ' ' : '';
      var tail = R.ordBasis === '법정' ? (R.cityFull ? ' (' + R.cityFull + ' 조례표에 이 용도지역이 없어 법정 상한으로 계산 — 조례 확인 필요)' : ' (조례 표에 없는 지자체 — 법정 상한 기준, 조례는 더 낮을 수 있음)') : '';
      var dd = R.diffPy === null ? '면적 미확인' : (R.diffPy < 0 ? '−' : '+') + Math.abs(R.diffPy).toFixed(1) + '평';
      if (d > 0.5) S.build = '결론: 기존 건물이 조례 초과 — 리모델링 유지 유리 (기존 ' + R.far.toFixed(1) + '% > ' + who + what + R.ord + '%, 신축 시 지상 ' + dd + cost + ')' + tail;
      else if (d > -1) S.build = '결론: 조례 상한에 붙어 있음 — 신축 여력 없음, 리모델링 유지 유리 (기존 ' + R.far.toFixed(1) + '% = ' + who + what + R.ord + '%' + cost + ')' + tail;
      else if (R.ord - R.far < 20) S.build = '결론: 신축 여력 거의 없음 — 리모델링 우선 (기존 ' + R.far.toFixed(1) + '% < ' + who + what + R.ord + '%, 신축 시 지상 ' + dd + cost + ')' + tail;
      else S.build = '결론: 신축 여력 있음 (기존 ' + R.far.toFixed(1) + '% < ' + who + what + R.ord + '% = +' + (R.ord - R.far).toFixed(1) + '%p, 신축 시 지상 ' + dd + cost + ')' + tail;
    }
    var b = R.best[1];
    S.suji = b.inv === null ? null : R.best[0] + ': 총투자비 ' + eok(b.inv) + ' · 연 수익률 ' + (b.yld === null ? '계산 불가' : b.yld.toFixed(2) + '%') + ' · 엑시트 ' + (b.exit === null ? '계산 불가' : eok(b.exit) + ' (목표 수익률 ' + R.ex + '%, 손익 ' + sEok(b.pnl) + ', 추정)') + (R.ren.pnl === null && R.renewCost !== null ? ' · 리모델링 후는 주변 임대시세가 없어 계산 불가' : '');
    S.seller = [
      S.cancel ? '근저당 원금 ' + (R.prin === null ? '미확인' : eok(R.prin)) + '을 정리해야 하고' + ((c.liens || []).length ? ', 질권 ' + c.liens.length + '건은 ' + who + ' 동의 없이 말소되지 않습니다.' : ' 말소가 잔금 조건입니다.') : null,
      R.askVs !== null ? '호가 ' + unit + com(R.askPy) + '만은 ' + (R.askVs < 0 && R.askMid > 0 ? '인근 통건물 거래 중앙값 ' + com(R.midLot) + '만보다 ' + R.askMid.toFixed(1) : '인근 신고가 ' + com(R.hiLot.v) + '만보다 ' + Math.abs(R.askVs).toFixed(1)) + '% ' + (R.askVs < 0 && !(R.askMid > 0) ? '낮습니다.' : '높습니다.') : R.askPy !== null ? '호가는 ' + unit + com(R.askPy) + '만 원입니다(인근 신고가 자료 없음).' : null,
      R.vacPct !== null ? '공실률 ' + R.vacPct.toFixed(1) + '%(' + com(R.vac.py || 0, 1) + '평), 임대료는 평당 ' + com(R.rentPy, 1) + '만 원' + (R.gap !== null && R.gap > 0 ? '으로 주변보다 ' + R.gap.toFixed(0) + '% 낮습니다.' : '입니다.') : null
    ];
    var be = R.fair[R.best[0] === '리모델링 후' ? 2 : 0].buy;
    S.buyer = [
      R.cash !== null ? '실투자금은 ' + eok(R.cash) + '입니다(매입 ' + eok(R.buy) + ' − 대출 승계 ' + eok(num(c.finance.loan)) + ' − 보증금 ' + eok(num(c.finance.depositTakeover)) + ', 세금·부대비 별도).' : null,
      b.yld !== null ? R.best[0] + ' 기준 연 수익률은 ' + b.yld.toFixed(2) + '%입니다' + E + '.' : null,
      b.pnl === null ? null : b.pnl >= 0 ? '밸류업 차익은 ' + eok(b.pnl) + '입니다(엑시트 ' + eok(b.exit) + ' − 총투자 ' + eok(b.inv) + ', 추정).' : be !== null ? '매입가를 ' + eok(be) + '까지 낮춰야 손익이 맞습니다(' + R.best[0] + ' 기준, 추정).' : null
    ];
    return S;
  }
  var api = { calc: calc, say: say, num: num, com: com, eok: eok, sEok: sEok, sPct: sPct, py: py, pyPrice: pyPrice, lotPrice: lotPrice };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else g.CALC = api;
})(typeof window !== 'undefined' ? window : globalThis);
