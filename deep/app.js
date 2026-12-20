/* 심화편 매물장 — 화면 (027). 계산·문장은 calc.js, 자료 받기는 data.js
   내부 메모(c.internal)는 입력 칸에만 있다. 종이를 그리는 함수에는 view() 로 internal 을 뗀 사본만 들어간다. */
(function () {
  'use strict';
  var C = window.CALC, D = window.DEEP_DATA, KEY = 'kts_deep_v1', com = C.com, eok = C.eok, num = C.num;
  function $(s, r) { return (r || document).querySelector(s); }
  function each(s, f) { Array.prototype.forEach.call(document.querySelectorAll(s), f); }
  function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var DB = { v: 1, cases: {}, ui: { page: 1, audience: 'seller', allView: false } }, id = '', zones = {}, pages = 1, job = null, stage = null, cv = [], zoom = 0, lastP = null, lastShort = false, lastPaper = '';
  try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && o.cases) { DB = o; DB.ui = DB.ui || { page: 1, audience: 'seller' }; } } catch (e) { }
  function cur() { return DB.cases[id] || null; }
  function view(c) { c = Object.assign({}, c || {}); delete c.internal; return c; }
  function msg(t) { $('#msg').textContent = t || ''; }
  /* 044 — 못 받았을 때: 까닭 + 다시 받기 버튼 */
  var AGAIN = { gb: '4대 공부 다시 받기', tx: '실거래 받기' };
  function msgRe(t, acts) { $('#msg').innerHTML = '<span></span>' + acts.map(function (a) { return '<button type="button" class="b" data-a="' + a + '">' + AGAIN[a] + '</button>'; }).join(''); $('#msg span').textContent = t; }
  function save() {
    var c = cur(); if (c) c.updated = new Date(Date.now() + 324e5).toISOString().slice(0, 19) + '+09:00';
    try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { msg('이 기기에 저장하지 못했습니다. [저장하기]의 자료 내보내기로 보관해 주세요.'); }
  }

  /* ── 종이 ── */
  function tbl(head, rows, cls) { return '<div class="tw ' + (cls || '') + '"><table><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>'; }
  function tr(a, cls, nums) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '>' + a.map(function (v, i) { return '<td' + ((nums || []).indexOf(i) >= 0 ? ' class="n"' : /^\d{4}[-.]\d\d/.test(v) ? ' class="d"' : '') + '>' + (v === null || v === undefined || v === '' ? '—' : v) + '</td>'; }).join('') + '</tr>'; }
  function none(n, t) { return '<tr><td class="none" colspan="' + n + '">' + t + '</td></tr>'; }
  function pct(v, d) { return v === null ? '계산 불가' : v.toFixed(d === undefined ? 1 : d) + '%'; }
  function sumPage(c, R, S, short) {
    var aud = DB.ui.audience, name = { seller: '매도인', buyer: '매수인' }[aud], n2 = 1 + (R.need1 ? 1 : 0), txt = c.txt || {};
    function go(a) { var ok = a === 1 ? R.need1 : R.need2; return ok ? '<button type="button" class="go" data-go="' + (a === 1 ? 2 : n2 + 1) + '">부속 ' + a + ' →</button>' : ''; }
    function ed(k, t) { if (txt[k]) t = txt[k]; return t === null || t === undefined ? '<span class="none">미확인</span>' : '<span contenteditable="true" spellcheck="false" data-ed="' + k + '">' + esc(t) + '</span>' + (txt[k] ? '<span class="edt np">직접 고침</span>' : ''); }
    function ai(k) { return c.ai && c.ai[k] ? '<p><span contenteditable="true" spellcheck="false" data-ai="' + k + '">' + esc(c.ai[k]) + '</span> <span class="bdg y">AI 문장 · 확인 필요</span></p>' : ''; }
    function p(t, a) { return '<p>' + (t ? esc(t) : '<span class="none">미확인</span>') + (a ? go(a) : '') + '</p>'; }
    var g = { '위험': 'r', '주의': 'y', '없음': 'g' }[R.grade], talk = S[aud].map(function (t, i) { return ed(aud + i, t); });
    /* 523 — 값이 비어 있거나 '미확인'인 줄은 요약·인쇄·이미지에서 아예 빼고, 채워진 줄만 남긴다.
       입력 폼은 그대로라 칸은 다 있고, 값이 들어오면 그 줄이 다시 나타난다. */
    var talkOn = S[aud].some(function (t, i) { return txt[aud + i] || t; });
    /* 042 — 매물장과 같은 사람 말 요약. 숫자는 계산 결과(R)에서만 온다 */
    var m4 = function (v) { return v === null || v === undefined ? null : Math.round(v * 1e4); }, sale4 = R.buy !== null && R.buy !== undefined ? R.buy : num(c.ask);
    var st4 = window.KTS_REALTY && KTS_REALTY.story && sale4 ? KTS_REALTY.story({ region: c.jibun || '', building: c.title && String(c.title).length <= 14 ? c.title : '', kind: '건물', type: '매매', dealSide: '매도', sale: m4(sale4), loan: m4(num(c.finance && c.finance.loan)), deposit: m4(num(c.finance && c.finance.depositTakeover)), monthly: m4(R.inn.rent), invest: R.cash > 0 ? { equity: m4(R.cash) } : {} }) : '';
    var L = [
      ['한눈에', '<p>' + esc(st4) + '</p><p class="note np" data-jargon></p>', '', !!st4],
      ['물건', p(S.obj), '', !!S.obj],
      ['채무', p(S.debt, 1), '', !!S.debt],
      ['말소 조건', '<p>' + ed('cancel', S.cancel) + '</p>', '', !!(txt.cancel || S.cancel)],
      ['리스크', '<p>' + (g ? '<span class="bdg ' + g + '">' + R.grade + '</span>' : '') + (S.risk ? esc(S.risk) : '<span class="none">미확인</span>') + go(1) + '</p>' + ai('risk'), '', !!(S.risk || (c.ai && c.ai.risk))],
      ['임대', short ? '<p>임대 상세 → 부속 1</p>' : p(S.lease, 1), '', !!S.lease],
      ['시세', p(S.price, 2), '', !!S.price],
      ['임대시세', p(S.rentLine, 1), '', !!S.rentLine],
      ['판단', '<p>' + ed('build', S.build) + go(2) + '</p>', 'k', !!(txt.build || S.build) && !/^비교\s*불가/.test(txt.build || S.build || '')],
      ['수지', p(S.suji, 2) + ai('suji'), '', !!(S.suji || (c.ai && c.ai.suji))],
      ['협상', '<p>' + name + '에게</p><ol>' + talk.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ol>', '', talkOn]
    ].filter(function (l) { return l[3]; });
    if (!L.length) return '<div class="ln"><b>요약</b><div><p class="note">채워진 항목만 여기에 나옵니다. [입력]에서 값을 넣으면 바로 나타납니다.</p></div></div>';
    /* 031·538 — 번호는 라벨에 박지 않고, 빈 줄을 거른 뒤 보이는 줄만 ①부터 다시 매긴다 */
    var CIRC = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳';
    return L.map(function (l, i) {
      var no = CIRC.charAt(i) || ('(' + (i + 1) + ')');
      return '<div class="ln ' + (l[2] || '') + '" data-sum="' + (i + 1) + '"><b>' + no + ' ' + l[0] + '</b><div>' + l[1] + '</div></div>';
    }).join('');
  }
  /* 042 — 은어 풀이는 매물장과 같은 파일(listing/data/jargon-ko.json)을 읽는다 */
  var JG4 = null;
  function jargon4() {
    if (!$('#deepSheet [data-jargon]')) return;
    JG4 = JG4 || fetch('/listing/data/jargon-ko.json').then(function (r) { return r.ok ? r.json() : { terms: [] }; }).catch(function () { return { terms: [] }; });
    JG4.then(function (j) { var x = j.terms.filter(function (t) { return t.keys.indexOf('실투자금') >= 0; })[0]; each('#deepSheet [data-jargon]', function (e) { e.textContent = x ? x.formula : ''; }); });
  }
  var CHECKS = ['등기부 말소 확인', '질권자 해지 동의서', '공동담보 물건 목록', '임대차 계약서 원본 대조', '보증금 반환 채무 승계 범위', '건축물대장 위반건축물 여부', '국세·지방세 완납증명'];
  function page2(c, R, S) {
    var d = (c.debts || []).map(function (r) {
      var mx = num(r.maxUsd) !== null ? '$' + com(r.maxUsd / 10000) + '만' : eok(num(r.max), 2);
      return tr([esc(r.no), esc(r.date) || '미확인', esc(r.bank) || '미확인', esc(r.debtor) || '미확인', mx, num(r.principal) === null ? '미확인' : eok(r.principal, 2), esc(r.note) + (r.unlisted ? ' <b>※ 미기재</b>' : '')], '', [4, 5]);
    });
    if (!d.length) d.push(none(7, '자료 없음'));
    else {
      if (R.usd !== null) d.push(tr(['', '', '원화 대출 소계', '', eok(R.maxKrw, 2), eok(R.prinKrw, 2), ''], 's', [4, 5]), tr(['', '', '외화 신용장 소계', '', '$' + com(R.usd / 10000) + '만', eok(R.prinUsd, 2), R.maxFx === null ? '환율 미입력' : '1달러 ' + com(R.fx) + '원 → ' + eok(R.maxFx, 2)], 's', [4, 5]));
      d.push(tr(['', '', '합계', '', eok(R.max, 2), eok(R.prin, 2), R.prinListed !== null ? '미기재 ' + R.unlisted.map(function (u) { return u.no + '번'; }).join('·') + ' 제외 시 ' + eok(R.prinListed, 2) : ''], 's', [4, 5]));
    }
    (c.liens || []).forEach(function (l) { d.push(tr([esc(l.no), '', esc(l.holder), '', eok(num(l.amount), 2), '합계 제외', esc(l.kind)], 'v', [4, 5])); });
    var L = (c.leases || []).map(function (r) {
      return tr([esc(r.room), r.vacant ? '<span class="bdg">공실</span>' : esc(r.use), com(num(r.pyeong), 1), com(num(r.deposit)), com(num(r.rent), 1), com(num(r.mgmt), 1), esc(r.from) || (r.vacant ? '—' : '계약일 미상'), esc(r.to)], r.vacant ? 'v' : '', [2, 3, 4, 5]);
    });
    function tot(n, o) { return tr([n, o.n + '호실', com(o.py, 1), com(o.dep), com(o.rent, 1), com(o.mgmt, 1), '월 ' + com(o.tot, 1), ''], 's', [2, 3, 4, 5]); }
    if (L.length) L.push(tot('입주 합계', R.inn), tot('공실 합계', R.vac), tot('전체 합계', R.all)); else L.push(none(8, '자료 없음'));
    var M = (c.rentMarket || []).filter(function (m) { return m.src; }).map(function (m) { var a = num(m.low), b = num(m.high); return tr([esc(m.part), a === null && b === null ? '—' : com(a === null ? b : a, 1) + (b !== null && a !== null && b !== a ? '~' + com(b, 1) : '') + '만', esc(m.dep), esc(m.src), esc(m.date), '<span class="bdg">' + (m.real ? '실계약' : '호가 기준') + '</span>'], '', [1]); });
    if (!M.length) M.push(none(6, '자료 없음'));
    if (R.rentPy !== null) M.push(tr(['이 건물 실제', com(R.rentPy, 1) + '만', '관리비 포함 ' + com(R.totPy, 1) + '만', '임대현황 합계', '', '자동 계산'], 'me', [1]));
    var ck = c.checks || {};
    return '<h2>등기부 요약<small>채무 ' + (c.debts || []).length + '건</small></h2>' + tbl(['순위', '접수일', '금융기관·권리자', '채무자', '채권최고액', '실제 원금', '비고'], d) +
      ((c.liens || []).length ? '<p class="fn">※ ' + c.liens.map(function (l) { return esc(l.no); }).join('·') + ' 은 근저당권부 질권(부기등기)이라 채무가 아닙니다. 채권최고액 합계에 두 번 더하지 않았습니다.</p><p><b>' + esc(S.pledge) + '</b></p>' : '') +
      '<h2>권리분석<small>' + R.grade + (R.bad.concat(R.mid).length ? ' — ' + R.bad.concat(R.mid).join(' · ') : '') + '</small></h2>' + (R.joint ? '<p class="fn">공동담보 ' + R.joint + '건 — 다른 물건 말소까지 조건입니다.</p>' : '') + (R.bad.length ? '<p class="fn"><b>매수 전 법률 검토가 필요합니다.</b></p>' : '') +
      '<div class="ck">' + CHECKS.map(function (t, i) { return '<label><input type="checkbox" data-ck="' + i + '"' + (ck[i] ? ' checked' : '') + '>' + t + '</label>'; }).join('') + '</div>' +
      '<h2>임대현황<small>금액 만원 · 공실률 ' + (R.vacPct === null ? '계산 불가' : R.vacPct.toFixed(1) + '% (평수 기준)') + '</small></h2>' + tbl(['층·호수', '상호', '평수', '보증금', '월임대', '관리비', '계약일', '만기일'], L, 'trim') +
      '<h2>주변 임대시세<small>평당 월임대</small></h2>' + tbl(['구분', '평당 월임대', '보증금 조건', '출처', '확인일', '성격'], M, 'sm trim') + (S.up ? '<p><b>' + esc(S.up) + '</b></p>' : '<p class="fn">상승 여력은 비교할 시세가 없어 계산하지 않았습니다.</p>');
  }
  function page3(c, R, S) {
    var w = c.txWindowMonths || 24, i = c.txInfo || {}, hi = R.hiLot && R.hiLot.t, T = (c.tx || []).map(function (t) {
      return tr([esc(t.ym), esc(t.jibun) + (t.same ? ' <span class="bdg r">동일물건</span>' : ''), esc([t.name, t.use].filter(Boolean).join(' · ')) || '—', com(C.py(num(t.area)), 1) + '평', eok(num(t.amt), 2), com(C.pyPrice(t)) + '만', C.lotPrice(t) === null ? '—' : com(C.lotPrice(t)) + '만', esc(t.floor), [t.kind === '집합' ? '호실' : t.whole ? '통건물' : '', t.share ? '지분' : '', t === hi ? '<b>신고가</b>' : ''].filter(Boolean).join(' ')], t.same || t === hi ? 'me' : t.whole ? 'w' : '', [3, 4, 5, 6]);
    });
    if (!T.length) T.push(none(9, '자료 없음'));
    var z = R.zone, rec = c.record || {}, nb = c.newBuild || {}, buy = R.buy;
    function col(f) { return [R.now, R.ren, R.neu].map(f); }
    function row(n, f) { return tr([n].concat(col(f)), '', [1, 2, 3]); }
    var own = R.newCost;
    return '<h2>주변 실거래가<small>' + esc(i.scope || '') + ' 최근 ' + w + '개월</small></h2>' + tbl(['거래시기', '지번', '건물(용도)', '거래면적', '거래금액', '평당가', '대지 평당', '층', '비고'], T, 'trim tx') +
      (R.tx.n ? '<p><b>인근 ' + esc(i.scope || '') + ' ' + esc(c.txKind || '상업·업무') + ' 실거래 ' + R.tx.n + '건 · 평당 평균 ' + com(R.tx.avg) + '만 · 최고 ' + com(R.tx.max) + '만 · 최저 ' + com(R.tx.min) + '만 (최근 ' + w + '개월)</b></p>' : '') +
      (i.got ? '<p class="fn">출처 국토교통부 실거래가 · ' + i.got + '/' + i.want + '개월 수집 · ' + esc(i.at) + ' 확인 · 해제 거래 제외. 통건물 지번은 공개 자료에서 일부 가려집니다.</p>' : '') +
      '<h2>신고가<small>최근 ' + w + '개월 내 최고</small></h2><div class="big">' + (S.hi ? '<strong>' + esc(S.hi) + '</strong>' + esc(S.hiWhere) + '<br>' : '<strong class="none">통건물 신고가 자료 없음</strong>') +
      (R.hiAmt ? '총액 최고 ' + eok(num(R.hiAmt.t.amt)) + ' (' + esc(R.hiAmt.t.ym + ' · ' + R.hiAmt.t.jibun) + ')' + (R.hiPy ? ' · 거래면적 평당 최고 ' + com(R.hiPy.v) + '만' : '') + '<br>' : '') + '<b>' + (S.vs ? esc(S.vs) : R.askPy !== null ? '호가 대지 평당 ' + com(R.askPy) + '만 — 비교 불가' : '호가 미입력') + '</b>' +
      (rec.price ? '<br>기록 입력: 평당 ' + com(num(rec.price)) + '만 (' + esc(rec.date || '시기 미상') + ' · 출처: ' + esc(rec.src || '미기재') + ')' : '') + '</div>' +
      '<h2>급매 적정가<small>추정 · 시세 = 연 임대 ÷ 목표 수익률 ' + (R.ex === null ? '미입력' : R.ex + '%') + '</small></h2>' + tbl(['기준', '시세', '공사비', '적정 매수가'], R.fair.map(function (f) { return tr([f.n, f.value === null ? '계산 불가' : eok(f.value), f.cost === null ? '미확인' : f.cost ? eok(f.cost) : '없음', f.buy === null ? '계산 불가' : eok(f.buy)], '', [1, 2, 3]); }), 'sm') +
      '<p class="fn">적정 매수가 = (시세 − 공사비) ÷ (1 + 부대비 ' + com((num(nb.acqPct) || 0) + (num(c.riskPct) || 0), 1) + '%)' + (num(c.roadPremiumPct) ? ' · 대로변 프리미엄 ' + num(c.roadPremiumPct) + '% 반영' : '') + '</p>' +
      '<h2>신축 vs 리모델링</h2>' + tbl(['구분', '법정 상한', '조례 상한' + (R.city ? '(' + R.city + ')' : ''), '이 건물'], [
        tr(['용적률', R.lawFar === null ? '미확인' : R.lawFar + '%', R.ord === null ? '조례 확인 필요' : R.ord + '%' + (R.ordBasis === '법정' ? '*' : R.ordBasis === '입력' ? '†' : ''), R.far === null ? '미확인' : R.far.toFixed(1) + '%'], '', [1, 2, 3]),
        tr(['건폐율', R.lawBcr === null ? '미확인' : R.lawBcr + '%', R.ordBcr === null ? '조례 확인 필요' : R.ordBcr + '%' + (R.ordBasis === '법정' ? '*' : R.ordBasis === '입력' ? '†' : ''), num(c.bcr) === null ? '미확인' : num(c.bcr) + '%'], '', [1, 2, 3])], 'sm') +
      '<p class="fn">신축 지상 ' + (R.newPy === null ? '계산 불가' : com(c.site, 1) + '㎡ × ' + R.ord + '% = ' + com(R.newPy, 1) + '평') + ' · 기존 지상 ' + (R.groundPy === null ? '미확인' : com(R.groundPy, 1) + '평') + (R.diffPy === null ? '' : ' → ' + (R.diffPy < 0 ? '−' : '+') + Math.abs(R.diffPy).toFixed(1) + '평') +
        (num(c.bcr) === null || R.ordBcr === null ? '' : ' · 건폐율 ' + num(c.bcr) + '% ' + (num(c.bcr) > R.ordBcr ? '> 조례 ' + R.ordBcr + '% (이미 넘음 — 증축·별동 불가)' : '≤ 조례 ' + R.ordBcr + '%')) + '</p>' +
      (R.ordSrc || R.ordBasis === '법정' || R.ordBasis === '입력' ? '<p class="fn">' + [R.ordSrc ? '조례 기준: ' + esc(R.ordSrc) : '', R.ordBasis === '법정' ? (R.cityFull ? '* ' + esc(R.cityFull) + ' 조례표에 이 용도지역이 없어 법정 상한으로 계산했습니다' : '* 조례 표에 없는 지자체라 법정 상한으로 계산했습니다 — 조례는 이보다 낮은 것이 보통입니다') : '', R.ordBasis === '입력' ? '† 조례 용적률·건폐율은 입력한 값' : '', '지구단위계획·완화 특례는 따로 봅니다'].filter(Boolean).join(' · ') + '</p>' : '') +
      '<h2>수지 비교<small>추정 · 매입가 ' + eok(buy) + ' 기준 · 관리비 제외</small></h2>' + tbl(['항목', '현상유지', '리모델링', '신축'], [
        row('총투자비', function (p) { return p.inv === null ? '계산 불가' : eok(p.inv); }), row('월 임대', function (p) { return p.rent === null ? '계산 불가' : com(p.rent) + '만'; }), row('연 수익률', function (p) { return pct(p.yld, 2); }), row('엑시트가', function (p) { return p.exit === null ? '계산 불가' : eok(p.exit); }), row('손익', function (p) { return p.pnl === null ? '계산 불가' : C.sEok(p.pnl); })], 'sm') +
      (own !== null ? '<h2>신축 사업비</h2>' + tbl(['항목', '매입 인수', '기보유 인수', '산출 근거'], [
        tr(['토지(매입가)', eok(buy), '—', num(c.buy) ? '입력한 매입가' : '호가'], '', [1, 2]), tr(['취득 부대비', eok(R.acq), '—', num(nb.acqPct) === null ? '미입력' : nb.acqPct + '%'], '', [1, 2]),
        tr(['철거·신축', eok(R.newWork), eok(R.newWork), '평당 ' + com(num(nb.buildPerPyeong)) + '만 × ' + com(R.newGross, 1) + '평 + 철거 ' + eok(num(nb.demo))], '', [1, 2]), tr(['설계·감리·금융', eok(num(nb.designFin)), eok(num(nb.designFin)), '입력값'], '', [1, 2]), tr(['합계', eok(R.neu.inv), eok(own), '수익률 ' + (num(nb.returnYieldPct) === null ? '미입력' : nb.returnYieldPct + '% 가정')], 's', [1, 2])], 'sm') : '') +
      (R.interest !== null ? '<p class="fn">대출 ' + eok(num(c.finance.loan)) + ' × ' + c.finance.ratePct + '% = 연 이자 ' + eok(R.interest) + (R.year !== null ? ' · 현재 연 임대 ' + eok(R.year) : '') + ' (총투자비에는 넣지 않음)</p>' : '');
  }
  var A4 = 1040;                                      /* 277mm = 1,047px 에서 조금 여유 */
  function build(c) {
    var v = view(c), R = C.calc(v, zones), S = C.say(v, R), kinds = ['요약'].concat(R.need1 ? ['부속 1'] : [], R.need2 ? ['부속 2'] : []), N = kinds.length;
    function wrap(k, i, b) { return '<article class="pg p' + (i + 1) + '"><div class="ph"><small>KTS 심화편 매물장</small><small>' + (i + 1) + '/' + N + ' · ' + k + '</small><strong>' + esc([v.title || (v.jibun ? '' : '물건을 골라 주세요'), v.jibun ? v.jibun.replace(/^\S+\s+(?=\S+[구군시]\s)/, '') + (v.road ? ' (' + v.road + ')' : '') : ''].filter(Boolean).join(' · ')) + '' + (c && c.sample ? ' <small class="smp">(가상 예시)</small>' : '') + '</strong></div><div class="pgb">' + b + '</div></article>'; }
    function html(short) { return kinds.map(function (k, i) { return wrap(k, i, k === '요약' ? sumPage(v, R, S, short && R.need1) : k === '부속 1' ? page2(v, R, S) : page3(v, R, S)); }); }
    return { html: html, n: N, R: R, S: S };
  }
  /* 종이판(#paper)은 인쇄·이미지용으로만 쓴다. 화면에 두 번 나오지 않게 필요한 동안만 채우고 바로 비운다. */
  function paperPut(P, short) {
    var box = $('#paper'); if (!P) return;
    box.innerHTML = P.html(short).join('').replace(/ data-sum="\d+"/g, '').replace(/ contenteditable="true"/g, '');
  }
  function paperClear() { var b = $('#paper'); if (b) b.innerHTML = ''; }
  function paperRestore() { var b = $('#paper'); if (b && lastPaper) b.innerHTML = lastPaper; }   /* 접기까지 끝낸 종이판을 그대로 되살린다 */
  function fit(P) {                                   /* 종이판: 1장이 넘치면 임대를 부속으로, 표가 넘치면 아래 줄부터 접고 몇 건인지 적는다 */
    var box = $('#paper');
    paperPut(P, false); var short = box.firstChild ? box.firstChild.offsetHeight > A4 : false; if (short) paperPut(P, true);
    Array.prototype.forEach.call(box.children, function (pg) {
      ['.tx', '.trim'].forEach(function (q) {
        Array.prototype.forEach.call(pg.querySelectorAll(q), function (t) {
          var rows = Array.prototype.filter.call(t.querySelectorAll('tbody tr'), function (r) { return !r.className || r.className === 'v' || r.className === 'w'; }).sort(function (a, b) { return (b.className === 'w') - (a.className === 'w'); }), cut = 0, note = null;
          while (pg.offsetHeight > A4 && rows.length > 3) { if (!note) { note = document.createElement('p'); note.className = 'fn'; t.after(note); } rows.pop().classList.add('cut'); note.textContent = '외 ' + (++cut) + '건은 화면에서 볼 수 있습니다. 합계·평균에는 모두 들어 있습니다.'; }
        });
      });
    });
    lastPaper = box.innerHTML;                          /* 접기·생략 표시가 끝난 상태를 그대로 보관 — 인쇄·이미지가 이걸 쓴다 */
    paperClear();
    return short;
  }
  function draw() {
    var c = cur(), P = build(c); pages = P.n; document.body.classList.toggle('has', !!c);
    lastP = P; var short = lastShort = fit(P);
    $('#deepSheet').innerHTML = P.html(short).join('');
    jargon4();
    var sums = [].map.call(document.querySelectorAll('#deepSheet [data-sum]'), function (e) { return e.getAttribute('data-sum'); });   /* 031 검수용 */
    $('#deepSheet').dataset.sumN = String(sums.length); $('#deepSheet').dataset.sumNums = sums.join(',');
    turn(Math.min(DB.ui.page || 1, pages), true);
    each('[data-aud]', function (b) { b.setAttribute('aria-pressed', b.dataset.aud === DB.ui.audience); });
    return P;
  }
  function turn(n, keep) {
    n = Math.max(1, Math.min(pages, n)); DB.ui.page = n; var all = !!DB.ui.allView;
    $('#deepSheet').className = all ? 'allv' : '';
    each('#deepSheet .pg', function (p, i) { p.classList.toggle('on', i === n - 1); });
    $('#no').textContent = n + '/' + pages; $('[data-a=prev]').disabled = n <= 1; $('[data-a=next]').disabled = n >= pages; $('[data-a=all]').setAttribute('aria-pressed', all);
    if (!keep) { if (all) $('#deepSheet').children[n - 1].scrollIntoView(); else scrollTo(0, 0); }
  }

  /* ── 입력 ── 칸 순서 = 종이 순서. [이름, 라벨, 종류(없으면 숫자)] */
  var TX = 't', BOOL = 'b';
  var ORDC = ['자동(주소로)'].concat(window.KTS_ORD ? window.KTS_ORD.names() : []);   /* 조례 표에 든 지자체 */
  var SEC = [
    ['물건', [['title', '물건명', TX], ['jibun', '지번 주소', TX], ['road', '도로명', TX], ['site', '대지 ㎡'], ['zone', '용도지역', TX], ['ordCity', '지자체 조례', ORDC], ['built', '준공', TX], ['floors', '층수', TX], ['grossGround', '지상 연면적 ㎡'], ['grossTotal', '전체 연면적 ㎡'], ['far', '용적률 %'], ['bcr', '건폐율 %'], ['ask', '호가(만원)'], ['buy', '매입가(만원)']], null, '<div class="act"><button type="button" class="b" data-a="gb">4대 공부 다시 받기</button></div>'],
    ['① 등기부 요약', [['fx', '환율 원/$'], ['cancel.mode', '말소 방식', ['상환말소', '인수후말소']], ['cancel.pledgeeConsent', '동의할 질권자', TX]], [['debts', '채무', [['no', '순위', TX], ['date', '접수일', TX], ['bank', '권리자', TX], ['debtor', '채무자', TX], ['max', '채권최고액(만원)'], ['maxUsd', '외화 최고액($)'], ['principal', '실제 원금(만원)'], ['note', '비고', TX], ['unlisted', '요약표 미기재', BOOL]]], ['liens', '질권·부기등기(합계 제외)', [['no', '순위', TX], ['holder', '질권자', TX], ['kind', '종류', TX], ['amount', '금액(만원)']]]], '<div class="act"><label class="b">등기부 PDF 읽기<input type="file" accept="application/pdf" data-file="deed"></label></div><p class="hint">PDF는 이 기기 안에서만 읽고 표의 칸만 남깁니다.</p>'],
    ['② 권리분석', ['가압류', '압류', '가처분', '경매개시결정', '공동담보', '지상권', '전세권', '임차권', '말소미확인'].map(function (k) { return ['risks.' + k, k + ' 건수']; }).concat([['risks.신탁', '신탁등기', BOOL]])],
    ['③ 임대현황', [], [['leases', '호실', [['room', '층·호수', TX], ['use', '상호', TX], ['pyeong', '평수'], ['deposit', '보증금(만원)'], ['rent', '월임대(만원)'], ['mgmt', '관리비(만원)'], ['from', '계약일', TX], ['to', '만기일', TX], ['note', '비고', TX], ['vacant', '공실', BOOL]]]], '<div class="act"><label class="b">임대표 사진 읽기<input type="file" accept="image/*" data-file="rent"></label><button type="button" class="b" data-a="listing">매물장에서 가져오기</button></div><div id="stage"></div>'],
    ['④ 시세·실거래', [['txKind', '거래 종류', D.kinds], ['txWindowMonths', '기간(개월)', ['24', '36']], ['exitYieldPct', '목표 수익률 %'], ['roadPremiumPct', '대로변 프리미엄 %'], ['riskPct', '추가 여유 %'], ['record.price', '아는 신고가 평당(만원)'], ['record.date', '그 시기', TX], ['record.src', '그 출처', TX]], [['rentMarket', '주변 임대시세 (출처가 없으면 표에 나오지 않습니다)', [['part', '구분', TX], ['low', '평당 최저(만원)'], ['high', '평당 최고(만원)'], ['dep', '보증금 조건', TX], ['src', '출처(필수)', TX], ['date', '확인일', TX], ['real', '실계약', BOOL]]]], '<div class="act"><button type="button" class="b o" data-a="tx">실거래 받기</button></div>'],
    ['⑤ 신축 vs 리모델링', [['ordFar', '조례 용적률 %'], ['ordBcr', '조례 건폐율 %'], ['renew.costPerPyeong', '리모델링 평당(만원)'], ['renew.cost', '리모델링 총액(만원)'], ['newBuild.grossPyeong', '신축 연면적(평)'], ['newBuild.buildPerPyeong', '신축 평당(만원)'], ['newBuild.demo', '철거(만원)'], ['newBuild.designFin', '설계·감리·금융(만원)'], ['newBuild.returnYieldPct', '신축 후 수익률 %']]],
    ['⑥ 수지분석', [['newBuild.acqPct', '취득세·부대비 %'], ['finance.loan', '승계 대출(만원)'], ['finance.ratePct', '금리 %'], ['finance.depositTakeover', '승계 보증금(만원)'], ['finance.cost', '금융비(만원)']]],
    ['⑦ 협상 포인트', [], null, '<p class="hint">문장은 종이에서 바로 눌러 고칩니다. 다 지우면 자동 문장으로 돌아갑니다.</p><div class="act"><button type="button" class="b" data-a="ai">AI 보강</button></div>'],
    ['내부 메모 (종이·저장에 나오지 않음)', [['internal.targetExit', '목표 엑시트가(만원)'], ['internal.memo', '메모', 'm']], null, '<div class="act"><button type="button" class="b" data-a="backup">내부 포함 백업</button><button type="button" class="b" data-a="del">이 물건 지우기</button></div>']
  ];
  function get(o, p) { return p.split('.').reduce(function (a, k) { return a === null || a === undefined ? undefined : a[k]; }, o); }
  function set(o, p, v) { var k = p.split('.'), l = k.pop(); k.forEach(function (x) { o = o[x] = o[x] || {}; }); o[l] = v; }
  function field(f, path, val) {
    var t = f[2], a = ' data-p="' + path + '"' + (t ? '' : ' data-num');
    var h = t === BOOL ? '<input type="checkbox"' + a + (val ? ' checked' : '') + '>' : t === 'm' ? '<textarea rows="3"' + a + '></textarea>' : Array.isArray(t) ? '<select' + a + '>' + t.map(function (v) { return '<option' + (String(val) === v ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select>' : '<input' + a + (t ? '' : ' inputmode="decimal"') + ' value="' + esc(val) + '">';
    return '<label' + (/jibun|note|^internal.memo/.test(path) ? ' class="w"' : '') + '>' + f[1] + h + '</label>';
  }
  function form(open) {
    var c = cur(), el = $('#input'), was = [];
    each('#input details', function (d, i) { if (d.open) was.push(i); }); if (open !== undefined) was = [open];
    el.innerHTML = SEC.map(function (s, i) {
      var lists = (s[2] || []).map(function (l) {
        return '<p class="hint"><b>' + l[1] + '</b></p>' + ((c && c[l[0]]) || []).map(function (r, n) { return '<div class="rw"><div class="f">' + l[2].map(function (f) { return field(f, l[0] + '.' + n + '.' + f[0], r[f[0]]); }).join('') + '</div><button type="button" class="b x" data-rm="' + l[0] + '.' + n + '">이 줄 지우기</button></div>'; }).join('') + '<div class="act"><button type="button" class="b" data-add="' + l[0] + '">+ 줄 추가</button></div>';
      }).join('');
      return '<details' + (was.indexOf(i) >= 0 ? ' open' : '') + '><summary>' + s[0] + '</summary><div class="in">' + (c ? (s[3] || '') + '<div class="f">' + s[1].map(function (f) { return field(f, f[0], get(c, f[0])); }).join('') + '</div>' + lists : '<p class="hint">주소를 넣고 [만들기]를 누르거나 사례를 불러오세요.</p>') + '</div></details>';
    }).join('') + '<div class="act"><label class="b">자료 불러오기<input type="file" accept=".json,application/json" data-file="json"></label></div>';
    var m = $('[data-p="internal.memo"]'); if (m) m.value = get(c, 'internal.memo') || '';
    if (stage) showStage();
  }
  function picker() {
    var ks = Object.keys(DB.cases);
    $('#pick').innerHTML = '<option value="">새 물건</option>' + ks.map(function (k) { var c = DB.cases[k]; return '<option value="' + esc(k) + '"' + (k === id ? ' selected' : '') + ' title="' + esc([c.title, c.jibun || ''].filter(Boolean).join(' · ')) + '">' + esc(c.title || (c.jibun || '').split(' ').slice(-2).join(' ')) + '</option>'; }).join('') + (DB.cases['JN310-4'] ? '' : '<option value="@JN310-4">사례 불러오기</option>');
  }
  function open(k) { if (job) job.stop = 1; id = k; stage = null; DB.ui.page = 1; DB.ui.last = k; save(); msg(''); picker(); form(); draw(); try { history.replaceState(null, '', k ? '?c=' + encodeURIComponent(k) : location.pathname); } catch (e) { } }
  function sample(k) {
    if (!/^[\w-]+$/.test(k)) return Promise.resolve();
    return fetch('case/' + k + '.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { DB.cases[k] = j.cases[k]; open(k); }).catch(function () { msg('사례를 찾지 못했습니다. 주소로 새로 만들어 주세요.'); });
  }

  /* ── 자료 받기 ── */
  function gb(c, fill) {
    msg('4대 공부를 받는 중입니다…');
    return D.gongbu(c.jibun).then(function (r) {
      if (!r.ok) {
        c.gbFail = true; save(); if (cur() !== c) return false; draw();
        /* 서버가 멈춘 것과 주소가 틀린 것을 이 자리에서는 가를 수 없어 둘 다 말해 준다 */
        msgRe('공부 자료를 지금 불러오지 못했습니다 — 주소(동·리 + 번지)를 확인하시고, 잠시 뒤 [4대 공부 다시 받기]를 눌러 주세요. 아래 입력 칸에 직접 적어도 됩니다.', ['gb', 'tx']);
        return false;
      }
      delete c.gbFail; c.gbMiss = r.miss;
      Object.keys(r.v).forEach(function (k) { var v = r.v[k]; if (v !== null && v !== '' && (fill || k === 'pnu' || c[k] === undefined || c[k] === null || c[k] === '')) c[k] = v; });
      if (r.addrFull && (fill || !c.addrFull)) c.addrFull = r.addrFull;      /* 「장안동 310-4」만 적어도 조례를 찾을 수 있게 전체 주소를 남긴다 */
      c.gbAt = new Date().toISOString().slice(0, 10); save(); if (cur() === c) { form(); draw(); picker(); }
      msg('4대 공부를 채웠습니다(토지이음·건축HUB).' + (r.miss.length ? ' 못 받은 것: ' + r.miss.join(', ') : '') + (r.more ? ' 건물이 ' + r.more + '동이라 가장 큰 동을 넣었습니다.' : '')); return true;
    });
  }
  function getTx(c) {
    if (job) { job.stop = 1; return; }
    var j = job = {}, w = num(c.txWindowMonths) || 24;
    function prog(t) { var m = $('#msg'); if (cur() !== c) return; if (!m.querySelector('[data-stop]')) m.innerHTML = '<span></span><button type="button" class="b" data-a="tx" data-stop>멈춤</button>'; m.querySelector('span').textContent = t; }
    prog('실거래를 받는 중입니다…');
    (c.pnu ? Promise.resolve() : window.KTS_GB2.pnuOf(c.jibun).then(function (p) { c.pnu = p || ''; })).then(function () {
      return D.tx({ pnu: c.pnu, jibun: c.jibun, zone: c.zone, kind: c.txKind, months: w, fresh: !!(c.tx || []).length, stopped: function () { return j.stop; }, on: function (a, b) { prog('실거래 수집 ' + a + '/' + b + '개월'); } });
    }).then(function (r) {
      job = null;
      if (r.ok) { c.tx = r.rows; c.txInfo = { scope: r.scope, got: r.got, want: r.want, svc: r.svc, at: new Date().toISOString().slice(0, 10) }; save(); }
      if (cur() !== c) return; if (r.ok) draw();
      var miss = (c.gbMiss || []).length ? ' 공부 자료 중 ' + c.gbMiss.join(', ') + '은(는) 아직 못 받았습니다.' : '', acts = (miss ? ['gb'] : []).concat(!r.ok || r.failed ? ['tx'] : []);
      var t = !r.ok ? r.why + '. 실거래 칸은 직접 채울 수 있습니다.' : (r.rows.length ? r.scope + ' 실거래 ' + r.rows.length + '건을 받았습니다(' + r.got + '/' + r.want + '개월).' : '이 지역은 최근 거래가 없습니다.') + (r.failed ? ' ' + r.failed + '개월은 못 받았습니다(' + r.why + ').' : '');
      if (acts.length) msgRe(t + miss, acts); else msg(t);
    }).catch(function () { job = null; if (cur() === c) msgRe('실거래 서버가 응답하지 않습니다 — 잠시 뒤 다시 시도해 주세요.', ['tx']); });
  }
  function showStage() {
    var e = $('#stage'); if (!e || !stage) return;
    e.innerHTML = '<div class="stage"><b>' + stage.rows.length + '줄을 읽었습니다. 원본과 맞는지 확인해 주세요.</b>' + (stage.warn ? '<p>' + esc(stage.warn) + '</p>' : '') + '<ul>' + stage.rows.map(function (r) { return '<li>' + esc(r.room) + ' · ' + (r.vacant ? '공실' : esc(r.use)) + ' · ' + com(num(r.pyeong), 1) + '평 · ' + com(num(r.deposit)) + ' / ' + com(num(r.rent), 1) + ' / ' + com(num(r.mgmt), 1) + '</li>'; }).join('') + '</ul><div class="act"><button type="button" class="b o" data-a="stok">확인했습니다 · 넣기</button><button type="button" class="b" data-a="stno">버리기</button></div></div>';
  }
  function fromListing() {
    fetch('/listing/data/listings.json').then(function (r) { return r.json(); }).then(function (j) {
      var e = $('#stage'); if (e) e.innerHTML = '<div class="stage">' + j.listings.map(function (l, i) { return '<button type="button" class="b" data-li="' + i + '" style="margin:3px">' + esc(l.title) + '</button>'; }).join('') + '</div>'; fromListing.L = j.listings;
    }).catch(function () { msg('매물장 자료를 불러오지 못했습니다.'); });
  }
  function aiGo(c) {
    var R = C.calc(view(c), zones), b = R.best[1]; if (b.inv === null) return msg('AI 보강은 호가·임대·수익률이 있어야 쓸 수 있습니다.');
    msg('AI가 문장을 쓰는 중입니다…');
    D.ai({ price: eok(R.buy), revenue: '연 임대 ' + eok(b.year), margin: '손익 ' + C.sEok(b.pnl) + ', 연 수익률 ' + pct(b.yld, 2), mostSensitive: '공실률', sensitivity: '공실률 ' + (R.vacPct === null ? '미확인' : R.vacPct.toFixed(1) + '%') + ', 만실이면 월 임대 ' + com(R.all.rent) + '만', flags: R.bad.concat(R.mid).map(function (f) { return f + (f === '공동담보' ? ' ' + R.joint + '건' : ''); }).concat('채무 원금 ' + eok(R.prin)) }).then(function (r) {
      c.ai = r; save(); if (cur() === c) { draw(); msg('AI 문장을 넣었습니다. 확인하고 고쳐 주세요.'); }
    }).catch(function () { msg('AI 보강을 쓸 수 없습니다 — 나머지는 그대로 쓰실 수 있습니다.'); });
  }

  /* ── 저장 ── */
  function dl(b, n) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); }
  function fname() { var c = cur() || {}; return (c.title || (c.jibun || '').split(' ').slice(-2).join(' ') || '새 물건').replace(/[\\/:*?"<>|]/g, '_'); }
  function day() { return new Date(Date.now() + 324e5).toISOString().slice(0, 10).replace(/-/g, ''); }
  function lib() { return window.html2canvas ? Promise.resolve() : new Promise(function (ok, no) { var s = document.createElement('script'); s.src = '/v/lib/html2canvas.min.js'; s.onload = ok; s.onerror = function () { s.remove(); no(new Error('lib')); }; document.head.appendChild(s); }); }
  function shoot() {
    cv = []; $('#prev').innerHTML = '<p>미리보기를 만드는 중입니다…</p>'; zoom = 0;
    var box = $('#paper');
    return lib().then(function () { paperRestore(); box.classList.add('cap'); return Array.prototype.slice.call(box.children).reduce(function (p, el) { return p.then(function () { return window.html2canvas(el, { scale: 2, backgroundColor: '#ffffff', logging: false, windowWidth: 1280 }).then(function (c) { cv.push(c); }); }); }, Promise.resolve()); })
      .then(function () { box.classList.remove('cap'); paperClear(); $('#prev').innerHTML = ''; cv.forEach(function (c) { $('#prev').appendChild(c); }); size(0); },
        function () { box.classList.remove('cap'); paperClear(); cv = []; $('#prev').innerHTML = '<p>이미지를 만들지 못했습니다. [A4 인쇄·PDF]로 저장해 주세요.</p>'; });
  }
  function size(d) { zoom = d ? Math.max(-3, Math.min(6, zoom + d)) : 0; var w = Math.min(718, $('#prev').clientWidth - 16) * Math.pow(1.25, zoom); cv.forEach(function (c) { c.style.width = w + 'px'; c.style.height = 'auto'; c.style.maxWidth = 'none'; }); }
  function png() {
    if (!cv.length) return msg('이미지가 아직 없습니다.');
    cv.reduce(function (p, c, i) { return p.then(function () { return new Promise(function (ok) { c.toBlob(function (b) { dl(b, '심화편_' + fname() + '_' + (i + 1) + '면.png'); setTimeout(ok, 350); }); }); }); }, Promise.resolve());
  }
  function out(inner) { var c = cur(); if (!c) return; var o = { v: 1, cases: {} }; o.cases[id] = inner ? c : view(c); dl(new Blob([JSON.stringify(o, null, 2)], { type: 'application/json' }), '심화편_' + fname() + (inner ? '_내부' : '') + '_' + day() + '.json'); }

  /* ── 누르기 ── */
  var ACT = {
    prev: function () { turn(DB.ui.page - 1); }, next: function () { turn(DB.ui.page + 1); },
    all: function () { DB.ui.allView = !DB.ui.allView; turn(DB.ui.page); },
    back: function () { if (history.length > 1 && document.referrer.indexOf(location.origin) === 0) history.back(); else location.href = '/buyer-match/'; },
    sheet: function () { var on = document.body.classList.toggle('inp'); $('#inBtn').textContent = on ? '종이 보기' : '입력'; $('#inBtn').setAttribute('aria-expanded', on); scrollTo(0, 0); },
    save: function () { $('#dlg').showModal(); shoot(); }, close: function () { $('#dlg').close(); }, png: png,
    pdf: function () { $('#dlg').close(); paperRestore(); var t = document.title; document.title = '심화편_' + fname() + '_' + day(); print(); document.title = t; paperClear(); },
    json: function () { out(false); }, backup: function () { out(true); },
    gb: function () { gb(cur(), true); }, tx: function () { paperView(); getTx(cur()); }, ai: function () { paperView(); aiGo(cur()); }, listing: fromListing,
    stok: function () { cur().leases = stage.rows; stage = null; save(); form(); draw(); msg('임대현황을 넣었습니다.'); }, stno: function () { stage = null; $('#stage').innerHTML = ''; },
    del: function () { if (confirm('이 물건을 이 기기에서 지웁니다. 되돌릴 수 없습니다.')) { delete DB.cases[id]; open(''); } }
  };
  function paperView() { if (document.body.classList.contains('inp')) ACT.sheet(); }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var d = b.dataset, c = cur();
    if (d.a) ACT[d.a]();
    else if (d.go) turn(+d.go);
    else if (d.z) size(+d.z);
    else if (d.aud) { DB.ui.audience = d.aud; save(); draw(); }
    else if (d.add) { (c[d.add] = c[d.add] || []).push({}); save(); form(); }
    else if (d.rm) { var k = d.rm.split('.'); c[k[0]].splice(+k[1], 1); save(); form(); draw(); }
    else if (d.li) { var l = fromListing.L[+d.li]; stage = { rows: l.leases.map(function (r) { return { room: /^\d+$/.test(r.room) ? r.room + '호' : r.room, use: r.use, pyeong: num(r.pyeong), deposit: num(r.deposit), rent: num(r.rent), mgmt: num(r.mgmt), from: '', to: '', vacant: /공실/.test(r.use || '') }; }), warn: '평수가 없는 호실은 공실률·평당 계산에서 빠집니다.' }; showStage(); }
  });
  var tm = 0;
  $('#input').addEventListener('input', function (e) {
    var t = e.target, p = t.dataset.p; if (!p) return;
    var v = t.type === 'checkbox' ? t.checked : 'num' in t.dataset ? num(t.value) : p === 'txWindowMonths' ? +t.value : t.value;
    set(cur(), p, v); if (/^(jibun)$/.test(p)) cur().pnu = '';
    clearTimeout(tm); tm = setTimeout(function () { save(); draw(); picker(); }, 250);
  });
  document.addEventListener('change', function (e) {
    var t = e.target, f = t.files && t.files[0], c = cur();
    if (t.id === 'pick') { if (t.value.charAt(0) === '@') sample(t.value.slice(1)); else open(t.value); }
    else if (t.dataset.ck && c) { (c.checks = c.checks || {})[t.dataset.ck] = t.checked; save(); }
    else if (!f) return;
    else if (t.dataset.file === 'json') f.text().then(function (s) { var j = JSON.parse(s), k = Object.keys(j.cases)[0]; if (!k) throw 0; Object.keys(j.cases).forEach(function (n) { if (DB.cases[n] && DB.cases[n].internal && !j.cases[n].internal) j.cases[n].internal = DB.cases[n].internal; DB.cases[n] = j.cases[n]; }); open(k); }).catch(function () { msg('심화편 자료 파일이 아닙니다.'); });
    else if (t.dataset.file === 'deed') { msg('등기부를 읽는 중입니다…'); D.deed(f).then(function (r) { if (!r.ok) return msg(r.why); if ((c.debts || []).length && !confirm('지금 채무 ' + c.debts.length + '줄을 읽은 값으로 바꿀까요?')) return msg(''); c.debts = r.debts; c.risks = Object.assign({}, c.risks, r.risks); save(); form(); draw(); msg('채무 ' + r.debts.length + '건을 읽었습니다. 접수일·실제 원금·질권은 직접 확인해 주세요.'); }); }
    else if (t.dataset.file === 'rent') { $('#stage').innerHTML = '<p class="hint">표를 읽는 중입니다…</p>'; D.rentPhoto(f).then(function (r) { if (!r.ok) { $('#stage').innerHTML = '<p class="hint">' + esc(r.why) + '</p>'; return; } stage = { rows: r.rows, warn: [r.bad ? '표에 적힌 합계와 읽은 합계가 다릅니다.' : '', r.unread.length ? '못 읽은 곳: ' + r.unread.join(', ') : ''].filter(Boolean).join(' ') }; showStage(); }); }
    t.value = t.type === 'file' ? '' : t.value;
  });
  $('#deepSheet').addEventListener('focusout', function (e) {
    var t = e.target, c = cur(), k = t.dataset && (t.dataset.ed || t.dataset.ai); if (!k || !c) return; var v = t.textContent.trim();
    if (t.dataset.ai) { if (v === (c.ai || {})[k]) return; c.ai[k] = v; }
    else { var a = C.say(view(c), C.calc(view(c), zones)), auto = /^(seller|buyer)(\d)$/.exec(k), base = auto ? a[auto[1]][+auto[2]] : a[k]; c.txt = c.txt || {}; if (v === (c.txt[k] || base)) return; if (!v || v === base) delete c.txt[k]; else c.txt[k] = v; }
    save(); draw();
  });
  $('#make').addEventListener('submit', function (e) {
    e.preventDefault(); var a = this.addr.value.trim(); if (!a) return msg('주소를 적어 주세요.');
    var k = 'C' + Date.now().toString(36), c = DB.cases[k] = { id: k, title: '', jibun: a, debts: [], liens: [], risks: {}, leases: [], tx: [], txKind: '상업·업무', txWindowMonths: 24, rentMarket: [], renew: {}, newBuild: {}, finance: {}, internal: { targetExit: null, memo: '' } };
    this.addr.value = ''; this.addr.blur(); open(k); gb(c, false).then(function (ok) { if (ok && cur() === c) getTx(c); });
  });
  addEventListener('resize', function () { if ($('#dlg').open) size(0); });
  /* 화면에서 인쇄(Ctrl+P·공유)를 바로 눌러도 종이판이 있게. 인쇄 뒤엔 다시 비춰 화면에 겹치지 않게. */
  addEventListener('beforeprint', function () { var b = $('#paper'); if (!b.children.length) paperRestore(); });
  addEventListener('afterprint', function () { paperClear(); });

  /* 틀 먼저(빈 값 —), 자료는 그다음 */
  picker(); form(); draw(); window.__deepReady = performance.now();
  /* 048 — /deep/?addr=지번주소 → 주소칸을 채우고 [만들기]를 그대로 누른다 (?c= 가 있으면 그쪽 먼저) */
  var SP0 = new URLSearchParams(location.search), want = SP0.get('c'), wantAddr = String(SP0.get('addr') || '').trim().slice(0, 60);
  fetch('data/zones.json').then(function (r) { return r.json(); }).then(function (z) { zones = z; }).catch(function () { }).then(function () {
    if (want && DB.cases[want]) open(want); else if (want) sample(want);
    else if (wantAddr) { var mf = $('#make'); mf.addr.value = wantAddr; mf.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); }
    else if (DB.ui.last && DB.cases[DB.ui.last]) open(DB.ui.last);
  });
})();
