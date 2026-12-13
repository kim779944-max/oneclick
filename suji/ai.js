/* 수지분석 해설 3문장 — 표의 값만 인용한다. 표에 없는 숫자가 든 문장은 버린다 (021)
   문장 검사는 rights/ai.js 의 guard 를 같이 쓴다 */
(function (g) {
  'use strict';
  var API = /pages\.dev$/.test(location.hostname) ? '/api/rights' : 'https://oneclick-4ex.pages.dev/api/rights', F = g.KTS_SUJI.F;
  function payload(B, P) {
    var a = B.a, s = B.sens, S = P && P.slope;
    var h = B.rent ? '임대료' : '분양가', w = function (v) { return F(v) + '천원' }, dp = s[1][2].profit - B.profit, dc = s[0][1].profit - B.profit;
    return { type: B.rent ? '임대' : '분양', site: a.site || '미입력', zone: a.zone || '', units: B.units, revenue: w(B.revTot), cost: w(B.cost), profit: w(B.profit), margin: (Math.round(B.margin * 10) / 10) + '%',
      price: h + ' ' + F(B.avgP, 1) + '천원/평', breakeven: B.be ? '손익분기 ' + h + ' ' + F(B.be) + '천원/평' : '손익분기는 범위 밖',
      sensitivity: [h + ' 5% 내리면 손익 ' + w(s[1][0].profit), h + ' 5% 올리면 손익 ' + w(s[1][2].profit), '공사비 5% 내리면 손익 ' + w(s[0][1].profit), '공사비 5% 올리면 손익 ' + w(s[2][1].profit)],
      mostSensitive: Math.abs(dp) >= Math.abs(dc) ? h : '공사비', slopeOver15: S ? '경사 15° 이상 ' + S.over15 + '%' : '', flags: flags(B, P) };
  }
  function flags(B, P) {
    var f = [], S = P && P.slope; if (S && S.over15 >= 30) f.push('경사 15° 초과 구간이 넓어 토목비 별도'); if (P && /맹지/.test(P.roadSide || '')) f.push('맹지 — 진입도로 확보 비용'); if (!g.KTS_SUJI.N(B.a.pf)) f.push('PF 이자 미반영'); if (B.blank) f.push('분담금·신탁 등 미입력 항목 있음'); if (B.profit < 0) f.push('현재 조건은 손실'); f.push('분양·임대 미달 가능성'); return f;
  }
  function ask(B, P) {
    var d = payload(B, P), ac = new AbortController(), tm = setTimeout(function () { ac.abort() }, 8000);
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'suji', data: d }), signal: ac.signal }).then(function (r) { return r.json() }).then(function (j) {
      clearTimeout(tm); if (!j || !j.ok) throw new Error('fail');
      var o = {}, cut = 0; ['market', 'structure', 'risk'].forEach(function (k) { var r = g.KTS_RIGHTS_AI.guard(d, { why: j.doc[k] }); o[k] = /수익\s*보장|확정\s*수익|무조건/.test(r.why) ? '' : r.why; cut += r.cut });
      o.cut = cut; if (!o.market && !o.structure && !o.risk) throw new Error('guard'); return o;
    }).catch(function (e) { clearTimeout(tm); throw e });
  }
  g.KTS_SUJI_AI = { ask: ask, payload: payload, flags: flags };
})(window);
