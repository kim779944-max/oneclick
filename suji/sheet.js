/* 수지분석표 그리기 + 엑셀/CSV (021) — 화면과 A4가 같은 표를 쓴다. 숫자는 calc.js 결과만 옮긴다 */
(function (g) {
  'use strict';
  var C = g.KTS_SUJI, F = C.F;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] }) }
  function pc(v, t) { return t ? (Math.round(v / t * 1000) / 10).toFixed(1) + '%' : '—' }
  function tr(cls, c) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><th>' + c[0] + '</th>' + c.slice(1).map(function (x, i) { return '<td class="' + x[1] + '">' + x[0] + '</td>' }).join('') + '</tr>' }
  function overview(B) {
    var a = B.a, z = [['대지위치', a.site || '미입력'], ['매입면적', F(C.N(a.land), 1) + '㎡ (' + F(B.landPy, 1) + '평)'], ['지역지구', a.zone || '미입력'], ['건축규모', '건폐율 ' + a.bcr + '% · 용적률 ' + a.far + '% · 연면적 ' + F(B.gfa, 1) + '㎡' + (a.floors ? ' · ' + a.floors + '층' : '') + ' · ' + F(B.units) + '세대'], ['사업기간', a.months + '개월'], ['PF', C.N(a.pf) ? F(C.N(a.pf)) + '천원 · 연 ' + a.rate + '%' : '미입력'], ['도급금액', F(B.G[1].v) + '천원'], [B.rent ? '임대금액' : '분양금액', F(B.revSub) + '천원']];
    var o = ''; for (var i = 0; i < z.length; i += 2) o += '<tr><th>' + z[i][0] + '</th><td>' + esc(z[i][1]) + '</td><th>' + z[i + 1][0] + '</th><td>' + esc(z[i + 1][1]) + '</td></tr>';
    return '<table class="ov"><colgroup><col class="o1"><col><col class="o1"><col></colgroup><tbody>' + o + '</tbody></table>';
  }
  function tables(B) {
    var rt = B.revTot, ct = B.cost, u = B.units || 1;
    function one(v) { return v ? F(Math.round(v / u)) : '—' }
    var r = '<table class="sj rv"><colgroup><col class="c1"><col class="c2"><col class="c3"><col class="ct"><col class="c4"><col class="c5"></colgroup><thead><tr><th>수입</th><th>금액</th><th>비율</th><th>Type</th><th>산출근거</th><th>1세대</th></tr></thead><tbody>' +
      B.rev.map(function (l) { return tr('', [l.name, [F(l.v), 'n'], [pc(l.v, rt), 'n'], [esc(l.type), ''], [esc(l.why), 'w'], [F(l.one), 'n']]) }).join('') +
      tr('st', ['소계', [F(B.revSub), 'n'], [pc(B.revSub, rt), 'n'], ['', ''], ['', 'w'], [one(B.revSub), 'n']]) + tr('', ['부가세 ' + B.a.vat + '%', [F(B.revVat), 'n'], [pc(B.revVat, rt), 'n'], ['', ''], ['소계 × ' + B.a.vat + '%', 'w'], [one(B.revVat), 'n']]) + tr('tt', ['수입 총계', [F(rt), 'n'], ['100.0%', 'n'], ['', ''], ['', 'w'], [one(rt), 'n']]) + '</tbody></table>';
    function ln(l) { return tr(l.v ? '' : 'zr', [esc(l.name), [l.v ? F(l.v) : '—', 'n'], [l.v ? pc(l.v, ct) : '—', 'n'], [esc(l.why), 'w'], [one(l.v), 'n']]) }
    var e = '<table class="sj ex"><colgroup><col class="c1"><col class="c2"><col class="c3"><col class="c4"><col class="c5"></colgroup><thead><tr><th>지출</th><th>금액</th><th>비율</th><th>산출근거</th><th>1세대</th></tr></thead><tbody>' +
      B.G.map(function (x) { return tr('gp', [x.name, [F(x.v), 'n'], [pc(x.v, ct), 'n'], ['', 'w'], [one(x.v), 'n']]) + x.L.map(ln).join('') }).join('') +
      tr('st', ['소계', [F(B.expSub), 'n'], [pc(B.expSub, ct), 'n'], ['', 'w'], [one(B.expSub), 'n']]) + tr('', ['부가세 ' + B.a.vat + '%', [F(B.expVat), 'n'], [pc(B.expVat, ct), 'n'], ['소계 × ' + B.a.vat + '%', 'w'], [one(B.expVat), 'n']]) +
      tr('gp', ['금융비용', [F(B.finTot), 'n'], [pc(B.finTot, ct), 'n'], ['이자·수수료는 부가세 없음', 'w'], [one(B.finTot), 'n']]) + B.fin.map(ln).join('') +
      tr('tt', ['지출 총계', [F(ct), 'n'], ['100.0%', 'n'], ['', 'w'], [one(ct), 'n']]) + tr('pf ' + B.tone, ['사업손익', [F(B.profit), 'n'], [B.margin.toFixed(1) + '%', 'n'], ['수입 총계 − 지출 총계 · 비율은 매출액 대비 손익률', 'w'], [one(B.profit), 'n']]) + '</tbody></table>';
    return { rev: r, exp: e };
  }
  function sens(B) {
    var h = B.rent ? '임대료' : '분양가', t = ['−5%', '그대로', '+5%'];
    return '<table class="sn"><thead><tr><th>공사비 ＼ ' + h + '</th>' + t.map(function (x) { return '<th>' + x + '</th>' }).join('') + '</tr></thead><tbody>' + B.sens.map(function (r, i) { return '<tr><th>' + t[i] + '</th>' + r.map(function (c, j) { return '<td class="' + c.tone + (i === 1 && j === 1 ? ' bs' : '') + '"><b>' + F(c.profit) + '</b><span>' + c.margin.toFixed(1) + '%</span></td>' }).join('') + '</tr>' }).join('') + '</tbody></table><p class="be">손익분기 ' + h + ' = ' + (B.be ? F(B.be) + '천원/평' + (B.rent ? '·월' : '') : '계산 범위를 벗어남') + '</p>';
  }

  /* ---------- 엑셀: 「입력」 시트를 고치면 「수지분석표」가 다시 계산된다 ---------- */
  function rows(B) {
    var a = B.a, I = [['항목', '값', '단위']], at = {};
    function inp(k, n, v, u) { I.push([n, v, u || '']); at[k] = "'입력'!$B$" + I.length }
    inp('site', '대지위치', a.site || ''); inp('zone', '지역지구', a.zone || '');
    inp('land', '대지면적', C.N(a.land), '㎡'); inp('landP', '토지 평단가', C.N(a.landP), '천원/평'); inp('bcr', '건폐율', +a.bcr, '%'); inp('far', '용적률', +a.far, '%'); inp('build', '공사비 평단가', +a.build, '천원/평'); inp('ind', '간접비율', +a.ind, '%'); inp('sell', '분양비율', +a.sell, '%'); inp('acq', '취득세 등', +a.acq, '%'); inp('reg', '등기비용', +a.reg, '%'); inp('vat', '부가세', +a.vat, '%'); inp('pf', 'PF 금액', C.N(a.pf), '천원'); inp('rate', 'PF 금리', +a.rate, '%'); inp('months', '사업기간', +a.months, '개월'); if (B.rent) inp('rentM', '임대 계산 기간', +a.rentM, '개월');
    B.rev.forEach(function (l, i) { var t = l.t; if (!t.auto) inp('m' + i, t.name + ' 면적', t.m2, '㎡'); inp('n' + i, t.name + ' 세대수', t.n, '세대'); inp('p' + i, t.name + (B.rent ? ' 임대료' : ' 분양가'), t.p, '천원/평') });
    C.ITEMS.forEach(function (x) { inp(x[0], x[1], C.N(a.items[x[0]]), '천원') });
    var S = [['수지분석표', '', '', '', '', '(단위: 천원, VAT 별도)'], ['구분', '금액', '비율', 'Type', '산출근거', '1세대 금액']], pos = {}, rent = B.rent ? '*' + at.rentM : '';
    function ref(k) { return 'B' + pos[k] }
    var pend = [];
    function add(k, n, v, f, type, why, base, one) { var r = S.length + 1; pos[k] = r; S.push([n, { v: v, f: f }, { v: 0, base: base }, type || '', why || '', one || { v: B.units ? Math.round(v / B.units) : 0, u: 1 }]); return r }
    var UN = B.rev.map(function (l, i) { return at['n' + i] }).join('+');
    B.rev.forEach(function (l, i) { add(l.k, l.name, l.v, 'ROUND(' + (l.t.auto ? at.land + '*' + at.far + '/100/3.3058*' + at['p' + i] + rent : at['m' + i] + '/3.3058*' + at['p' + i] + rent + '*' + at['n' + i]) + ',0)', l.type, l.why, 'rt', { v: l.one, u: 1, n: at['n' + i] }) });
    var r0 = pos.r0, r1 = S.length; add('rs', '수입 소계', B.revSub, 'SUM(B' + r0 + ':B' + r1 + ')', '', '', 'rt'); add('rv', '부가세', B.revVat, 'ROUND(' + ref('rs') + '*' + at.vat + '/100,0)', '', '소계 × ' + a.vat + '%', 'rt'); add('rt', '수입 총계', B.revTot, ref('rs') + '+' + ref('rv'), '', '', 'rt');
    var FX = {
      buy: function () { return 'ROUND(' + at.land + '/3.3058*' + at.landP + ',0)' }, acq: function () { return 'ROUND(' + ref('buy') + '*' + at.acq + '/100,0)' }, reg: function () { return 'ROUND(' + ref('buy') + '*' + at.reg + '/100,0)' },
      dir: function () { return 'ROUND(' + at.land + '*' + at.far + '/100/3.3058*' + at.build + ',0)' },
      indR: function () { return 'MAX(0,ROUND(' + ref('dir') + '*' + at.ind + '/100,0)-SUM(' + span('ind') + '))' }, selR: function () { return 'MAX(0,ROUND(' + ref('rs') + '*' + at.sell + '/100,0)-SUM(' + span('sale') + '))' },
      int: function () { return 'ROUND(' + at.pf + '*' + at.rate + '/100*' + at.months + '/12,0)' }
    };
    function span(gk) { var k = C.ITEMS.filter(function (x) { return x[2] === gk }); return at[k[0][0]] + ':' + at[k[k.length - 1][0]].split('!')[1] }
    function block(k, name, L, v) { var r = add(k, name, v, '', '', '', 'ct'); L.forEach(function (l) { add(l.k, '  ' + l.name, l.v, FX[l.k] ? FX[l.k]() : 'ROUND(' + at[l.k] + ',0)', '', l.why, 'ct') }); S[r - 1][1].f = 'SUM(B' + (r + 1) + ':B' + S.length + ')' }
    B.G.forEach(function (x) { block('g_' + x.k, x.name, x.L, x.v) });
    add('es', '지출 소계', B.expSub, B.G.map(function (x) { return ref('g_' + x.k) }).join('+'), '', '', 'ct'); add('ev', '부가세', B.expVat, 'ROUND(' + ref('es') + '*' + at.vat + '/100,0)', '', '소계 × ' + a.vat + '%', 'ct');
    block('fin', '금융비용', B.fin, B.finTot);
    add('ct', '지출 총계', B.cost, ref('es') + '+' + ref('ev') + '+' + ref('fin'), '', '', 'ct'); add('pf', '사업손익', B.profit, ref('rt') + '-' + ref('ct'), '', '수입 총계 − 지출 총계', 'rt');
    S.forEach(function (r, i) { if (i < 2 || !r[1] || !r[1].f) return; var b = r[2].base, tv = b === 'rt' ? B.revTot : B.cost; r[2] = { v: tv ? r[1].v / tv : 0, f: 'IF(B' + pos[b] + '=0,0,B' + (i + 1) + '/B' + pos[b] + ')', z: '0.0%' }; var o = r[5]; r[5] = { v: o.v, f: 'IF((' + (o.n || UN) + ')=0,0,ROUND(B' + (i + 1) + '/(' + (o.n || UN) + '),0))' } });
    var t = ['−5%', '0%', '+5%'], Z = [['민감도 (사업손익 · 천원) — 앱이 계산한 값'], ['공사비＼' + (B.rent ? '임대료' : '분양가')].concat(t)]; B.sens.forEach(function (r, i) { Z.push([t[i]].concat(r.map(function (c) { return c.profit }))) }); Z.push([]); Z.push(['손익률']); B.sens.forEach(function (r, i) { Z.push([t[i]].concat(r.map(function (c) { return Math.round(c.margin * 10) / 10 + '%' }))) }); Z.push([]); Z.push(['손익분기', B.be || '', '천원/평']);
    return { I: I, S: S, Z: Z };
  }
  function cell(c) { if (c && typeof c === 'object') { var o = { t: 'n', v: c.v, z: c.z || '#,##0' }; if (c.f) o.f = c.f; return o } return c }
  function xlsxBlob(B) {
    var X = g.XLSX, q = rows(B), wb = X.utils.book_new();
    function sh(a, w) { var s = X.utils.aoa_to_sheet(a.map(function (r) { return r.map(cell) })); s['!cols'] = w.map(function (n) { return { wch: n } }); return s }
    X.utils.book_append_sheet(wb, sh(q.S, [24, 14, 9, 10, 46, 13]), '수지분석표'); X.utils.book_append_sheet(wb, sh(q.I, [26, 22, 10]), '입력'); X.utils.book_append_sheet(wb, sh(q.Z, [18, 14, 14, 14]), '민감도');
    return new Blob([X.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function csvBlob(B) { var q = rows(B); return new Blob(['﻿' + q.S.concat([[]], q.Z).map(function (r) { return r.map(function (c) { c = c && typeof c === 'object' ? (c.z ? (c.v * 100).toFixed(1) + '%' : c.v) : c; return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"' }).join(',') }).join('\r\n')], { type: 'text/csv;charset=utf-8' }) }
  /* 엑셀 실패하면 CSV 로 자동 대체 → {blob, ext} */
  function excel(B) {
    return (g.XLSX ? Promise.resolve() : new Promise(function (r, j) { var s = document.createElement('script'); s.src = '/suji/xlsx.full.min.js'; s.onload = r; s.onerror = j; document.head.appendChild(s) })).then(function () { return { blob: xlsxBlob(B), ext: 'xlsx' } }).catch(function () { return { blob: csvBlob(B), ext: 'csv' } });
  }
  function fileName(B) { var d = new Date(); return '수지분석_' + (String(B.a.site || '직접입력').replace(/\s+/g, '_').replace(/[\\/:*?"<>|]/g, '')) + '_' + d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2) }
  g.KTS_SUJI_VIEW = { esc: esc, overview: overview, tables: tables, sens: sens, excel: excel, xlsxBlob: xlsxBlob, csvBlob: csvBlob, rows: rows, fileName: fileName };
})(typeof window !== 'undefined' ? window : globalThis);
