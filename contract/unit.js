/* 773 (시야 · 2027-01-01) — 집합건물 매매계약서 + 확인·설명서[Ⅰ]
   주소·동·호수 → contract/prop.js lookup(전유부·공시가격·용도지역) → 종이 6쪽. 받은 값만 적고 모르는 칸은 비운다.
   손님 이름·전화는 저장하지 않는다. 중개사무소 정보만 이 기기에 기억한다. */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); }, BK = 'kts_unit_broker_v1';
  var V = {}, OV = {}, M = {}, OM = {}, G = null, zoom = 0, cur = null, KIND = 'house', OT = 'live', TY = 'sale', UF = window.KTS_UF, WHO = '', BR = null, GEN = false, PL = [], PRE = null;   /* WHO: pro 개설 공인중개사 · none 직거래   GEN: 호가 없는 땅·일반건물   PL: 필지 목록 */   /* KIND: house 주택 · ot 오피스텔 · shop 상가·업무·공장   OT: 오피스텔을 live 주거용 / work 업무용으로 */
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var cm = function (n) { return Number(n).toLocaleString('ko-KR'); }, cut = function (n) { return Math.floor(n * 100 + 1e-6) / 100; };
  var py = function (m) { return (Math.round(m / 3.305785 * 10) / 10).toFixed(1) + '평'; };
  /* ---------- 돈 · 날짜 ---------- */
  function won(t) {
    t = String(t || '').replace(/[,\s원]/g, ''); if (!t) return 0;
    if (/^\d+(\.\d+)?$/.test(t)) { var n = +t; return n < 1000 ? Math.round(n * 1e8) : n < 1e6 ? Math.round(n * 1e4) : Math.round(n); }
    var s = 0, m = t.match(/^(\d+(?:\.\d+)?)억/); if (m) { s += Math.round(+m[1] * 1e8); t = t.slice(m[0].length); }
    if (!t) return s;
    m = t.match(/^(?:(\d+(?:\.\d+)?)천)?(?:(\d+(?:\.\d+)?)백)?(\d+)?만?$/); if (!m) return 0;
    return s + Math.round(((+m[1] || 0) * 1000 + (+m[2] || 0) * 100 + (+m[3] || 0)) * 1e4);
  }
  function han(n) {
    var d = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'], u = ['', '십', '백', '천'], b = ['', '만', '억', '조'], o = '', i = 0;
    for (; n > 0; n = Math.floor(n / 1e4), i++) { var q = n % 1e4, s = ''; for (var k = 0; q > 0; q = Math.floor(q / 10), k++) if (q % 10) s = d[q % 10] + u[k] + s; if (s) o = s + b[i] + o; }
    return o;
  }
  var wonT = function (n) { return n ? cm(n) + '원' : ''; }, hanT = function (n) { return n ? '금 ' + han(n) + '원정' : ''; };
  function dT(v) { var m = String(v || '').match(/^(\d{4})-(\d\d)-(\d\d)$/); return m ? m[1] + '년 ' + (+m[2]) + '월 ' + (+m[3]) + '일' : ''; }
  /* 주택 매매 중개보수 상한(공인중개사법 시행규칙 별표 1). 실제 요율은 시·도 조례 한도에서 협의 */
  function fee(p) { var r = p < 5e7 ? [.6, 25e4] : p < 2e8 ? [.5, 8e5] : p < 9e8 ? [.4] : p < 12e8 ? [.5] : p < 15e8 ? [.6] : [.7]; var w = Math.round(p * r[0] / 100); return { r: r[0], w: r[1] ? Math.min(w, r[1]) : w, cap: r[1] && w > r[1] }; }
  /* 오피스텔: 전용 85㎡ 이하이고 부엌·화장실·욕실을 갖추면 0.5%, 그 밖은 0.9% 이내. 상가·업무는 0.9% 이내 협의 (시행규칙 제20조 제4항) */
  function feeN(p, ar) { var r = KIND === 'ot' && ar && ar <= 85 ? .5 : .9; return { r: r, w: Math.round(p * r / 100) }; }
  /* 주택 임대차 중개보수 상한. 거래금액 = 보증금 + 월세×100 (5천만 미만이면 ×70) */
  function feeL(dep, rent, ar) { var b = dep + rent * 100; if (b < 5e7) b = dep + rent * 70; if (KIND !== 'house') { var q = KIND === 'ot' && ar && ar <= 85 ? .4 : .9; return { b: b, r: q, w: Math.round(b * q / 100) }; } var r = b < 5e7 ? [.5, 2e5] : b < 1e8 ? [.4, 3e5] : b < 6e8 ? [.3] : b < 12e8 ? [.4] : b < 15e8 ? [.5] : [.6], w = Math.round(b * r[0] / 100); return { b: b, r: r[0], w: r[1] ? Math.min(w, r[1]) : w, cap: r[1] && w > r[1] }; }
  var sg = function (n) { return (n < 0 ? '-' : '') + cm(Math.abs(n)) + '원'; }, isX = function () { return TY === 'exA' || TY === 'exB'; };
  function acq(p) { return p <= 6e8 ? 1 : p > 9e8 ? 3 : Math.round((p / 1e8 * 2 / 3 - 3) * 100) / 100; }

  /* ---------- 값 채우기 ---------- */
  var FARM = /^(전|답|과|과수원)$/;
  function build() {
    var I = function (i) { return $(i).value.trim(); }, u = (G && G.unit) || {}, b = (G && G.bld && G.bld.st === 'OK' && G.bld.items && G.bld.items[0]) || {}, tj = (G && G.toji) || {}, ch = (G && G.char) || {}, pr = (G && G.price) || {};
    var A = window.KTS_ADDR.parse(I('addr')), p = won(I('price')), W = { p: p, loan: won(I('loan')), ten: won(I('ten')), op: won(I('oprice')), ol: won(I('oloan')), ot: won(I('oten')), rent: won(I('rent')) }, dep = 0, mid = 0, bal = 0, loan = won(I('loan')), live = $('live').value;
    V = {}; M = {};
    var s = function (k, v) { if (v != null && String(v).trim() !== '') V[k] = String(v); }, c = function () { [].forEach.call(arguments, function (k) { M[k] = 1; }); };
    UF.fill(TY, s, I, W, { dT: dT, wonT: wonT, hanT: hanT, sg: sg });
    var tot = isX() ? W.diff || 0 : p; if (TY !== 'mort') { dep = won(I('dep')) || (tot ? Math.round(tot / 10) : 0); mid = TY === 'sale' || TY === 'lease' ? won(I('mid')) : 0; bal = tot ? tot - dep - mid : 0; }
    var base = (G && G.addr) || A.baseJibun || I('addr'), nm = String(A.base || '').slice(String(A.baseJibun || '').length).trim() || String(b.bldNm || '').trim();
    var flr = String(u.flr || '').replace(/[^0-9지하B]/g, '') || A.floor || '', land = +(tj.lndpclAr || ch.lndpclAr || 0), jm = ch.lndcgrCodeNm || tj.lndcgrCodeNm || '';
    var nd = u.st !== 'OK' && u.dongs ? '(확인 필요)' : '';   /* 794 — 그 동이 이 지번에 없으면 종이의 동 옆에도 적는다 */
    var unit = [nm, A.dong ? '제' + A.dong + '동' + nd : '', flr ? '제' + flr + '층' : '', A.ho ? '제' + (A.hoRaw || A.ho + '호') : ''].filter(Boolean).join(' ');
    var st = u.struct || b.strctCdNm || '', use = u.purps || b.mainPurpsCdNm || '', zs = ((G && G.use) || []).filter(function (x) { return /포함/.test(x.cnflc || ''); }).map(function (x) { return x.nm; }).filter(Boolean);
    if (GEN) {
      land = PL.reduce(function (a, x) { return a + (+x.area || 0); }, 0) || land; land = Math.round(land * 100) / 100; var more = PL.length > 1 ? ' 외 ' + (PL.length - 1) + '필지' : '', mk = PL.map(function (x) { return x.mok; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }); if (mk.length) jm = mk.join(', ');
      base = base + more; nm = ''; unit = ''; PL.forEach(function (x, i) { s('g' + i + '.a', x.addr); s('g' + i + '.m', x.mok); s('g' + i + '.r', x.area ? cm(x.area) + '㎡' : ''); s('g' + i + '.z', x.zone); });
      s('gsum', land ? cm(land) + '㎡ (' + py(land) + ')' : ''); if (use) { s('gb', [st, use, b.grndFlrCnt ? '지상 ' + b.grndFlrCnt + '층' : '', +b.totArea ? '연면적 ' + cm(cut(+b.totArea)) + '㎡' : ''].filter(Boolean).join(' · ')); if (+b.totArea) s('bldgArea', cm(cut(+b.totArea))); }
    }
    s('base', base); s('unit', unit); s('b1', [b.strctCdNm, b.grndFlrCnt ? b.grndFlrCnt + '층' : '', b.mainPurpsCdNm].filter(Boolean).join(' '));
    var ap = String(b.useAprDay || '').trim(); if (/^\d{8}$/.test(ap)) s('apr', +ap.slice(0, 4) + '년 ' + (+ap.slice(4, 6)) + '월 ' + (+ap.slice(6)) + '일'); s('builtYear', /^\d{4}/.test(ap) ? ap.slice(0, 4) + '년' : '');
    s('exno', [flr ? '제' + flr + '층' : '', A.ho ? '제' + (A.hoRaw || A.ho + '호') : ''].filter(Boolean).join(' ')); s('exuse', [st, use].filter(Boolean).join(' · '));
    if (u.st === 'OK') { s('exar', cut(u.area) + '㎡ (' + py(u.area) + ')'); s('bldgArea', cut(u.area)); if (u.pubArea) s('pub', cut(u.pubArea) + '㎡'); }
    s('dland', [base.split(' ').slice(-2).join(' '), jm, land ? cm(land) + '㎡' : ''].filter(Boolean).join(' · '));
    s('addr', [base, nm, GEN ? '' : window.KTS_ADDR.unitLabel(A).replace(A.dong + '동', function (x) { return x + nd; })].filter(Boolean).join(' ')); if (land) s('land', cm(land)); s('jimokBook', jm); s('useBook', use); s('struct', st);
    /* 용도지역은 그 땅의 값만 — 토지특성(prposArea1Nm) 먼저, 없으면 이용계획 '포함'. '접함'은 옆 땅 것이라 쓰지 않는다 */
    var ZN = /(주거|상업|공업|녹지|관리|농림|자연환경보전)지역$/, z = [ch.prposArea1Nm, ch.prposArea2Nm].filter(function (x) { return ZN.test(x || ''); }); if (!z.length) z = zs.filter(function (x) { return ZN.test(x); }); if (GEN && PL.length > 1) z = PL.map(function (x) { return x.zone; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }); s('zone', z.join(', '));
    s('zone2', zs.filter(function (x) { return /(경관|고도|방화|방재|보호|취락|개발진흥|특정용도제한|복합용도)지구$/.test(x); }).join(', ')); s('zone3', zs.filter(function (x) { return /^(개발제한구역|도시자연공원구역|시가화조정구역|수산자원보호구역|도시혁신구역|복합용도구역|도시·군계획시설입체복합구역)$/.test(x); }).join(', ')); if (zs.indexOf('지구단위계획구역') >= 0) s('plan2', '지구단위계획구역');
    if (zs.some(function (x) { return /토지거래.*허가구역/.test(x); })) c('permit');
    if (String(b.rserthqkDsgnApplyYn) === '1') s('quake', '적용'); else if (String(b.rserthqkDsgnApplyYn) === '0') s('quake', '미적용'); s('quakeAbl', String(b.rserthqkAblty || '').trim());
    if (+b.rideUseElvtCnt > 0) c('fac.elev.yes'); if (+b.indrAutoUtcnt + +b.oudrAutoUtcnt + +b.indrMechUtcnt + +b.oudrMechUtcnt > 0) c('loc.park.shared');
    var jg = +(pr.pblntfPclnd || ch.pblntfPclnd || 0); s('jiga', GEN && PL.length > 1 ? jigaT() || (jg ? wonT(jg) + ' (첫 필지)' : '') : wonT(jg)); s('unitPrice', wonT(u.price));
    var qt = G && G.quota; if (qt && qt.st === 'ok') { s('drate', cm(qt.den) + '분의 ' + cm(qt.n)); if (qt.m2) { s('dshare', cm(qt.n) + '㎡ (' + py(qt.n) + ')'); s('landShare', cm(qt.n)); } }   /* 776 — 공개 자료의 대지권 비율 */
    /* 돈 */
    s('p.h', hanT(p)); s('p.w', wonT(p)); s('d.h', hanT(dep)); s('d.w', wonT(dep)); s('m.h', mid ? hanT(mid) : '해당 없음'); s('m.w', mid ? wonT(mid) : '0원'); s('b.h', hanT(bal)); s('b.w', wonT(bal));
    s('m.d', mid ? (dT($('midD').value) ? dT($('midD').value) + '에 지급한다.' : '') : '—'); s('b.d', dT($('balD').value) ? dT($('balD').value) + '에 지급한다.' : ''); s('give', dT($('balD').value)); s('sign', dT($('signD').value));
    s('dealPrice', !p ? '' : TY === 'lease' ? '보증금 ' + cm(p) + '원' + (W.rent ? ' / 월 차임 ' + cm(W.rent) + '원' : ' (전세)') : '금 ' + cm(p) + '원 (' + han(p) + '원정)');
    s('l.h', loan ? '근저당권 채권최고액' : ''); s('l.w', loan ? wonT(loan) : ''); s('l.d', loan ? '승계하지 않고 잔금일에 갚아 말소한다.' : '');
    s('t.h', live === 'own' || live === 'empty' ? '해당 없음' : ''); s('t.w', live === 'own' || live === 'empty' ? '0원' : ''); s('t.d', live === 'own' ? '매도인 거주 중 (임차인 없음)' : live === 'empty' ? '비어 있음 (임차인 없음)' : live === 'rent' ? '임차인 있음' : '');
    s('right.rel', live === 'own' ? '· 매도인이 거주 중이며 임차인은 없음.' : live === 'empty' ? '· 비어 있으며 임차인은 없음.' : live === 'rent' ? '· 임차인이 거주 중임.' : '');
    if (live === 'own' || live === 'empty') c('renew.na');
    KIND = GEN && !use ? 'land' : /오피스텔/.test(use) ? 'ot' : /주택|아파트|연립|다세대/.test(use) || !use ? 'house' : 'shop'; var house = KIND === 'house';
    if (p && (use || KIND === 'land') && UF.T[TY].conf) { var big = isX() ? Math.max(p, W.op) : p, f = TY === 'lease' ? feeL(p, W.rent, u.area) : house ? fee(big) : feeN(big, u.area); s('fee.rate', f.r + '%'); s('fee.amt', cm(f.w) + '원'); s('fee.won', cm(f.w) + '원 (부가세 별도)'); s('fee.sum', cm(f.w) + '원 (부가세 별도)'); s('fee.cost', '해당 없음'); s('fee.calc', cm(TY === 'lease' ? f.b : big) + '원 × ' + f.r + '%' + (f.cap ? ' (한도액)' : '')); s('fee.calc2', '해당 없음');
      if (TY === 'lease') { }
      else if (!house) { var fm = PL.filter(function (x) { return FARM.test(x.mok); }).length; if (KIND !== 'land' || !fm) { s('tax.acq', 4); s('tax.rural', 0.2); s('tax.edu', 0.4); } else if (fm === PL.length) { s('tax.acq', 3); s('tax.rural', 0.2); s('tax.edu', 0.2); } }
      else if ($('one').checked && !PL.some(function (x) { return FARM.test(x.mok); })) { var r = acq(p); s('tax.acq', r); s('tax.edu', Math.round(r * 10) / 100); s('tax.rural', u.st === 'OK' ? (u.area > 85 ? '0.2' : '0') : ''); } }
    s('fee.when', dT($('balD').value) ? dT($('balD').value) + ' (잔금일)' : '');
    if (house) c('chk.house2'); if (KIND === 'ot') c('chk.house3', 'use.biz'); if (KIND === 'shop') c(/공장|창고|지식산업/.test(use) ? 'use.ind' : /업무|사무/.test(use) ? 'use.biz' : 'use.com'); c(TY === 'lease' ? 'chk.lease' : 'chk.deal');
    var d = $('signD').value.split('-'); if (d.length === 3) { s('date.y', d[0]); s('date.m', +d[1]); s('date.d', +d[2]); }
    [['a.name', 'an'], ['a.tel', 'at'], ['a.addr', 'aa'], ['b.name', 'bn'], ['b.tel', 'bt'], ['b.addr', 'ba'], ['c.office', 'co'], ['c.name', 'cn'], ['c.reg', 'cr'], ['c.tel', 'ct'], ['c.addr', 'ca']].forEach(function (x) { s(x[0], I(x[1])); });
    farmT(UF.terms(TY, { land: GEN && KIND === 'land', farm: PL.some(function (x) { return FARM.test(x.mok); }), loan: loan ? cm(loan) + '원' : '', live: house || (KIND === 'ot' && OT === 'live'), house: house, permit: M.permit, biz: !house && KIND !== 'land' }) || ['현 시설 상태의 매매로, 매수인은 현장과 공부(등기사항증명서, 건축물대장, 토지대장)를 확인하고 계약한다.',
      loan ? '매도인은 잔금일에 근저당권(채권최고액 ' + cm(loan) + '원)을 갚고 말소하며, 잔금일까지 새로운 권리를 설정하지 않는다.' : '매도인은 잔금일까지 근저당권 등 새로운 권리를 설정하지 않는다.',
      '관리비와 공과금은 잔금일을 기준으로 정산하고, 관리비예치금(선수관리비)은 잔금일에 매수인이 매도인에게 지급한다.',
      '인도 후 드러난 누수 등 숨은 하자에 대한 책임은 「민법」에 따른다.',
      '매도인은 매수인의 담보대출 절차에 협조하며, 대출금은 잔금 지급에 우선 사용한다.',
      '부동산 거래신고는 계약일부터 30일 이내에 하며, 매수인은 신고에 필요한 자료를 제때 제출한다.'].concat(KIND === 'shop' || (KIND === 'ot' && OT === 'work') ? ['매도인이 부가가치세를 내야 하는 사업자이면 건물분 부가가치세는 매매대금과 별도로 하며, 사업 포괄양수도로 하는 때에는 따로 정한다.'] : [], M.permit ? [house ? '이 부동산은 토지거래허가구역 안에 있으므로, 계약의 효력은 관할 관청의 허가를 받은 때에 생긴다.' : '이 부동산은 토지거래허가구역 안에 있으므로 허가 대상인지를 관할 관청에 확인하고, 허가 대상이면 계약의 효력은 허가를 받은 때에 생긴다.'] : [], ['그 밖의 사항은 「민법」, 「집합건물의 소유 및 관리에 관한 법률」과 부동산 거래 관례에 따른다.'])).forEach(function (t, i) { V['sp' + (i + 1)] = t; });
    partyV(s, I, W, { dep: dep, bal: bal, mid: mid });
    if (WHO !== 'pro') ['c.office', 'c.name', 'c.reg', 'c.tel', 'c.addr'].forEach(function (k) { delete V[k]; });
    if (GEN) Object.keys(V).forEach(function (k) { if (/^sp\d/.test(k)) V[k] = V[k].replace('「민법」, 「집합건물의 소유 및 관리에 관한 법률」과', '「민법」과').replace('「민법」과 「집합건물의 소유 및 관리에 관한 법률」에', '「민법」에').replace('관리비와 공과금은 잔금일을 기준으로 정산하고, 관리비예치금(선수관리비)은 잔금일에 매수인이 매도인에게 지급한다.', '공과금은 잔금일을 기준으로 정산한다.'); });
    return { p: p, bal: bal, house: house, use: use, W: W };
  }
  /* 787 — 여러 필지의 공시지가: 두 필지는 지번마다, 그보다 많으면 가장 낮은 값~높은 값. 못 받은 필지는 못 받았다고 적는다 */
  function jigaT() {
    var J = PL.map(function (x) { return +x.jiga || 0; }), ok = J.filter(Boolean), no = J.length - ok.length; if (!ok.length) return '';
    if (PL.length === 2) return PL.map(function (x, i) { return ((String(x.addr).match(/(산\s*)?\d+(-\d+)?$/) || [''])[0] || (i + 1) + '번 필지') + ': ' + (J[i] ? wonT(J[i]) : '확인 필요'); }).join('\n');
    var a = Math.min.apply(null, ok), b = Math.max.apply(null, ok); return (a === b ? wonT(a) : cm(a) + '~' + wonT(b)) + '\n(' + ok.length + '필지' + (no ? ', ' + no + '필지 확인 필요' : '') + ')';
  }
  var get = function (k) { return k in OV ? OV[k] : (V[k] || ''); }, mk = function (k) { return k in OM ? OM[k] : !!M[k]; };

  /* ---------- 종이 ---------- */
  var LB = { base: '소재지', unit: '건물 이름 · 동 · 층 · 호', b1: '1동 건물 구조·용도', apr: '사용승인', exno: '건물 번호', exar: '전용면적', exuse: '전유부분 구조·용도', pub: '공용면적', dland: '대지권 목적인 토지', dkind: '대지권 종류 (등기부)', drate: '대지권 비율 (등기부)', dshare: '대지지분 (등기부)', 'p.h': '매매대금(한글)', 'p.w': '매매대금', 'd.h': '계약금(한글)', 'd.w': '계약금', 'm.h': '중도금(한글)', 'm.w': '중도금', 'm.d': '중도금 지급일', 'b.h': '잔금(한글)', 'b.w': '잔금', 'b.d': '잔금 지급일', 'l.h': '융자금', 'l.w': '융자 금액', 'l.d': '융자 처리', 't.h': '임대보증금', 't.w': '보증금 금액', 't.d': '임대차 내용', give: '인도일', 'fee.rate': '중개보수 요율', 'fee.amt': '중개보수 금액', sign: '계약 날짜', 'a.name': '매도인 성명', 'a.addr': '매도인 주소', 'a.id': '매도인 주민등록번호', 'a.tel': '매도인 전화', 'b.name': '매수인 성명', 'b.addr': '매수인 주소', 'b.id': '매수인 주민등록번호', 'b.tel': '매수인 전화', 'a.birth': '매도인 생년월일', 'b.birth': '매수인 생년월일', 'c.addr': '사무소 소재지', 'c.office': '사무소 명칭', 'c.name': '대표', 'c.reg': '등록번호', 'c.tel': '사무소 전화', 'c.sub': '소속공인중개사', addr: '토지 소재지', land: '토지 면적', jimokBook: '공부상 지목', useActual: '실제 이용 상태', bldgArea: '전용면적', landShare: '대지지분', builtYear: '준공년도', useBook: '건축물대장상 용도', useNow: '실제 용도', struct: '구조', zone: '용도지역', zone2: '용도지구', zone3: '용도구역', req: '자료요구 사항', dir: '방향', dirBase: '방향 기준', quake: '내진설계', quakeAbl: '내진능력', 'viol.what': '위반내용', 'own.land': '소유권 (토지)', 'own.bldg': '소유권 (건축물)', 'oth.land': '소유권 외 권리 (토지)', 'oth.bldg': '소유권 외 권리 (건축물)', bcr: '건폐율 상한', far: '용적률 상한', cityFac: '도시·군계획시설', plan2: '지구단위계획 등', 'limit.etc': '그 밖의 이용제한', 'road.w': '도로 폭', 'road.l': '도로 폭', 'loc.bus': '버스 정류장', 'loc.sub': '지하철역', 'edu.e': '초등학교', 'edu.m': '중학교', 'edu.h': '고등학교', mgmt: '관리비', 'mgmt.common': '공동관리비', dealPrice: '거래예정금액', jiga: '개별공시지가', unitPrice: '주택 공시가격', 'tax.acq': '취득세율', 'tax.rural': '농어촌특별세율', 'tax.edu': '지방교육세율', 'right.rel': '실제 권리관계', etc: '그 밖의 권리 사항', 'fac.etc': '그 밖의 시설물', 'fac.hyd.where': '소화전 위치', 'fac.bell.where': '비상벨 위치', 'fac.gas.where': '가스 공급방식', 'heat.year': '보일러 사용연한', 'fee.won': '중개보수', 'fee.cost': '실비', 'fee.sum': '계', 'fee.when': '지급시기', 'fee.calc': '중개보수 산출', 'fee.calc2': '실비 산출', 'date.y': '작성 연도', 'date.m': '작성 월', 'date.d': '작성 일', 'd.reg': '공동중개 등록번호', 'd.office': '공동중개 사무소', 'd.name': '공동중개 대표' };
  /* 비어 있어도 되는 칸 — 빈칸 셈에서 뺀다 */
  var OPT = /^(r\.|f\.m|s\.m|s\.r[ymd]|[ab]2\.|s\.bk|nimby|.*\.where$|env\.sun\.why|floor\.where|d\.(reg|office|name)|etc|zone2|quakeAbl|viol\.what|heat\.year|limit\.etc|plan2|c\.sub|fac\.etc|sp\d)/;
  Object.keys(UF.LB).forEach(function (k) { LB[k] = UF.LB[k]; });
  var role = function (t) { var F = UF.T[TY]; return TY === 'sale' ? t : t.replace('매도인', F.a).replace('매수인', F.b); };
  var label = function (k) { return role(LB[k] || '') || (/^sp/.test(k) ? '특약 ' + k.slice(2) : /\.min$/.test(k) ? (LB[k.slice(0, -4)] || '') + ' 걸리는 시간(분)' : '내용'); };
  function c(k) { var v = get(k); return '<span class="c' + (v ? '' : ' e') + '" data-k="' + k + '" role="button" tabindex="0" aria-label="' + esc(label(k)) + ' 고치기">' + esc(v).replace(/\n/g, '<br>') + '</span>'; }
  function deed() {
    if (tpl()) return partyPage();
    var th = function (t) { return '<th class="s">' + t + '</th>'; }, pay = function (n, k, x, cl) { return '<tr' + (cl || '') + '><th>' + n + '</th><td>' + c(k + '.h') + '</td><td class="r">' + c(k + '.w') + '</td><td>' + x + '</td></tr>'; };
    var jo = function (n, t, x) { return '<p class="jo"><b>제' + n + '조 (' + t + ')</b> ' + x + '</p>'; }, man = function (r, k) { return '<tr><th rowspan="2">' + r + '</th>' + th('주소') + '<td>' + c(k + '.addr') + '</td>' + th('성명') + '<td class="nm">' + c(k + '.name') + '<em>(인)</em></td></tr><tr>' + th('주민등록번호') + '<td>' + c(k + '.id') + '</td>' + th('전화') + '<td>' + c(k + '.tel') + '</td></tr>'; };
    var sp = '', n = 1; while (V['sp' + (n + 1)]) n++; for (var i = 1; i <= n; i++) sp += '<div><i>' + i + '.</i>' + c('sp' + i) + '</div>';
    var brk = WHO === 'pro' || !OFF.f20;
    function prop(short) { if (GEN) return propG(); var h = '<table class="t"><colgroup><col style="width:94px"><col style="width:94px"><col><col style="width:88px"><col style="width:156px"></colgroup><tr><th>소재지</th><td colspan="4" class="big">' + c('base') + '<br>' + c('unit') + '</td></tr>'
      + '<tr><th>1동의 건물</th>' + th('구조 · 용도') + '<td>' + c('b1') + '</td>' + th('사용승인') + '<td>' + c('apr') + '</td></tr><tr><th rowspan="2">전유부분</th>' + th('건물 번호') + '<td>' + c('exno') + '</td>' + th('전용면적') + '<td><b>' + c('exar') + '</b></td></tr><tr>' + th('구조 · 용도') + '<td>' + c('exuse') + '</td>' + th('공용면적') + '<td>' + c('pub') + '</td></tr>'
      + '<tr><th rowspan="2">대지권</th>' + th('목적인 토지') + '<td>' + c('dland') + '</td>' + th('대지권 종류') + '<td>' + c('dkind') + '</td></tr><tr>' + th('대지권 비율') + '<td>' + c('drate') + '</td>' + th('대지지분') + '<td>' + c('dshare') + '</td></tr></table>'; return short ? h.replace(/<tr><th>1동의 건물[\s\S]*?<\/tr>/, '') : h; }
    function propG() {
      var many = PL.length > 6, L = many ? PL.slice(0, 1) : PL;
      return '<table class="t"><colgroup><col style="width:64px"><col><col style="width:70px"><col style="width:116px"><col style="width:150px"></colgroup><tr><th>토지</th><th class="s">소재지</th><th class="s">지목</th><th class="s">면적</th><th class="s">용도지역</th></tr>'
        + L.map(function (x, i) { return '<tr><th class="s">' + (i + 1) + '</th><td><b>' + c('g' + i + '.a') + '</b>' + (many ? '<br>외 ' + (PL.length - 1) + '필지 (별지 토지 목록과 같음)' : '') + '</td><td>' + c('g' + i + '.m') + '</td><td class="r">' + c('g' + i + '.r') + '</td><td>' + c('g' + i + '.z') + '</td></tr>'; }).join('')
        + '<tr class="sm"><th>합계</th><td>' + PL.length + '필지</td><td></td><td class="r" colspan="2">' + c('gsum') + '</td></tr>' + (V.gb ? '<tr><th>건물</th><td colspan="4">' + c('gb') + '</td></tr>' : '') + '</table>';
    }
    function tail(R, brk) { return '<h4>특약사항</h4><div class="sp">' + sp + '</div><p class="ld2" style="margin-top:12px">이 계약을 증명하기 위하여 계약당사자가 이의 없음을 확인하고 각각 서명 또는 날인한 뒤, ' + (TY === 'sale' ? '매도인, 매수인' : '당사자') + (brk ? ', 개업공인중개사가' : TY === 'sale' ? '이' : '가') + ' 각 1통씩 보관한다. (장마다 간인)</p><p class="dt">' + c('sign') + '</p>'
      + '<table class="t"><colgroup><col style="width:64px"><col style="width:94px"><col><col style="width:76px"><col style="width:170px"></colgroup>' + R.map(function (x) { return man(x[0], x[1]); }).join('') + (brk ? (WHO === 'pro' ? '<tr><th>개업<br>공인<br>중개사</th><td colspan="4" class="np"><div class="npb"><div class="l">' + c('c.addr') + '<b>' + c('c.office') + '</b>등록번호 ' + c('c.reg') + ' · 전화 ' + c('c.tel') + (BR && BR.ge ? '<br>공제(보증) 기간 ' + esc(BR.gb) + ' ~ ' + esc(BR.ge) : '') + '</div><div class="s"><span style="text-align:left">대표</span><b>' + c('c.name') + '</b><span>(서명 및 날인)</span></div></div></td></tr><tr><th class="s">소속</th><td colspan="4" class="nm">' + c('c.sub') + '<em>(서명 및 날인)</em></td></tr>' : '<tr><th rowspan="3">개업<br>공인<br>중개사</th>' + th('사무소 소재지') + '<td>' + c('c.addr') + '</td>' + th('등록번호') + '<td>' + c('c.reg') + '</td></tr><tr>' + th('사무소 명칭') + '<td>' + c('c.office') + '</td>' + th('전화') + '<td>' + c('c.tel') + '</td></tr><tr>' + th('대표') + '<td class="nm">' + c('c.name') + '<em>(서명 및 날인)</em></td>' + th('소속<br>공인중개사') + '<td class="nm">' + c('c.sub') + '</td></tr>') : '') + '</table>'; }
    if (TY !== 'sale') return UF.deed(TY, { c: c, th: th, jo: jo, man: man, prop: prop, tail: tail, live: KIND === 'house' || (KIND === 'ot' && OT === 'live'), kind: (KIND === 'land' ? '토지' : GEN ? '토지와 건물' : '집합건물 (' + (KIND === 'house' ? '아파트 · 연립 · 다세대' : KIND === 'ot' ? '오피스텔' : '상가 · 업무시설') + ')'), brk: brk, gen: GEN });
    return '<section class="pg ct"><header><h3>부동산매매계약서</h3><p>' + (KIND === 'land' ? '토지' : GEN ? '토지와 건물' : '집합건물 (' + (KIND === 'house' ? '아파트 · 연립 · 다세대' : KIND === 'ot' ? '오피스텔' : '상가 · 업무시설') + ')') + '</p></header><p class="ld2">매도인과 매수인은 아래 표시 부동산에 관하여 다음 내용과 같이 매매계약을 체결한다.</p><h4>1. 부동산의 표시</h4>'
      + prop()
      + '<h4>2. 계약 내용</h4>' + jo(1, '목적', '위 부동산의 매매에 관하여 매도인과 매수인은 합의에 따라 매매대금을 아래와 같이 지급하기로 한다.')
      + '<table class="t"><colgroup><col style="width:94px"><col style="width:190px"><col style="width:134px"><col></colgroup>' + pay('매매대금', 'p', '', ' class="sm"') + pay('계약금', 'd', '계약 시에 지급하고 영수함.<br>영수자 <b>' + c('a.name') + '</b> (인)') + pay('중도금', 'm', c('m.d')) + pay('잔금', 'b', c('b.d')) + pay('융자금', 'l', c('l.d')) + pay('임대보증금', 't', c('t.d')) + '</table><div class="jos">'
      + jo(2, '소유권 이전 등', '매도인은 매매대금의 잔금을 받음과 동시에 매수인에게 소유권이전등기에 필요한 모든 서류를 교부하고 등기절차에 협력하며, 위 부동산을 <u>' + c('give') + '</u>에 인도한다.')
      + (GEN ? jo(3, '매매의 범위', '이 매매는 위 토지와 그 지상의 건물, 정착물을 현 상태대로 모두 포함한다. 제외하는 것이 있으면 특약으로 정한다.') : jo(3, '대지권과 공용부분', '이 매매는 전유부분과 그에 딸린 대지권, 공용부분의 지분을 모두 포함하며, 이를 따로 떼어 처분하지 아니한다.'))
      + jo(4, '제한물권 등의 소멸', '매도인은 위 부동산에 설정된 저당권, 지상권, 임차권 등 소유권의 행사를 제한하는 사유가 있거나 제세공과금 및 그 밖의 부담금을 내지 않은 것이 있을 때에는 잔금일까지 그 권리의 하자와 부담을 없애고 완전한 소유권을 매수인에게 이전한다. 다만, 승계하기로 합의한 권리와 금액은 그러하지 아니하다.')
      + jo(5, '수익과 부담의 귀속', '위 부동산에서 생긴 수익과 관리비, 제세공과금 등의 부담은 인도일을 기준으로 하여 그 전날까지는 매도인, 인도일부터는 매수인에게 귀속한다. 다만, 지방세의 납부의무와 납부책임은 「지방세법」에 따른다.') + '</div><div class="no">1 / 2</div></section>'
      + '<section class="pg ct"><div>' + jo(6, '계약의 해제', '매수인이 매도인에게 중도금(중도금이 없으면 잔금)을 지급하기 전까지 매도인은 계약금의 배액을 상환하고, 매수인은 계약금을 포기하고 이 계약을 해제할 수 있다.')
      + jo(7, '채무불이행과 손해배상', '매도인 또는 매수인이 이 계약의 내용을 이행하지 않을 때에는 그 상대방은 불이행한 자에게 서면으로 이행을 최고하고 계약을 해제할 수 있다. 이 경우 계약당사자는 계약해제에 따른 손해배상을 각각 상대방에게 청구할 수 있으며, 별도의 약정이 없으면 계약금을 손해배상의 기준으로 본다.')
      + (!brk ? '' : jo(8, '중개보수', '개업공인중개사는 매도인 또는 매수인의 계약 불이행에 대하여 책임을 지지 않는다. 중개보수는 시·도 조례로 정한 한도에서 거래금액의 <u>' + c('fee.rate') + '</u> (금 <u>' + c('fee.amt') + '</u>, 부가가치세 별도)로 하고, 계약당사자가 각각 잔금일에 지급한다. 개업공인중개사의 고의나 과실 없이 이 계약이 무효·취소 또는 해제되어도 중개보수는 지급한다.')
      + jo(9, '확인·설명서 교부 등', '개업공인중개사는 중개대상물 확인·설명서를 작성하고 업무보증관계증서(공제증서 등) 사본을 첨부하여 <u>' + c('sign') + '</u>에 거래당사자 쌍방에게 교부한다.'))
      + '</div>' + tail([['매도인', 'a'], ['매수인', 'b']], brk) + '<div class="no">2 / 2</div></section>';
  }
  var isII = function () { return KIND === 'shop' || (KIND === 'ot' && OT === 'work'); };
  function f20() {
    return (KIND === 'land' ? window.KTS_F203 : isII() ? window.KTS_F202 : window.KTS_F20).map(function (p) {
      return '<section class="pg lg"><img alt="" src="legal/' + p.img + '">' + p.f.map(function (f) { var k = TY === 'exB' ? f[0].replace(/^([ab])\./, function (m, x) { return (x === 'a' ? 'b' : 'a') + '.'; }) : f[0], v = get(k), h = f[4] * 11.23; return '<div class="v c' + (f[5] ? ' rr' : '') + (v || OPT.test(k) ? '' : ' e') + '" data-k="' + k + '" data-fs="' + Math.min(13.6, h * .74).toFixed(1) + '" role="button" tabindex="0" aria-label="' + esc(label(k)) + ' 고치기" style="left:' + f[1] + '%;top:' + f[2] + '%;width:' + f[3] + '%;height:' + f[4] + '%">' + esc(v) + '</div>'; }).join('')
        + p.m.map(function (m) { return '<button type="button" class="m' + (mk(m[0]) ? ' y' : '') + '" data-m="' + m[0] + '" aria-pressed="' + mk(m[0]) + '" aria-label="표시" style="left:' + m[1] + '%;top:' + m[2] + '%"></button>'; }).join('') + '</section>';
    }).join('');
  }
  /* 788 — 교환계약서 양식: 당사자용(대표님이 쓰시던 원본 1장) · 중개사용(2장) */
  /* 789 — 매매·임대도 고른다. 처음 값: 교환은 당사자용, 매매·임대는 쓰던 2장 양식 그대로 */
  var FSEL = { ex: 'party', sale: 'two', lease: 'two' }, FKEY = { ex: 'kts_exform', sale: 'kts_form_sale', lease: 'kts_form_lease' };
  Object.keys(FKEY).forEach(function (k) { try { var v = localStorage.getItem(FKEY[k]); if (v === 'two' || v === 'party') FSEL[k] = v; } catch (e) { } });
  function fk() { return isX() ? 'ex' : TY; }
  function party() { return isX() && FSEL.ex === 'party'; }
  function tpl() { return FSEL[fk()] !== 'party' ? null : isX() ? window.KTS_PARTY : window.KTS_TPL[TY] || null; }
  Object.keys(window.KTS_TPL.lb).forEach(function (k) { LB[k] = window.KTS_TPL.lb[k]; });
  Object.keys(window.KTS_PARTY.lb).forEach(function (k) { LB[k] = window.KTS_PARTY.lb[k]; });
  function where() {
    var o = '';
    if (GEN) { o = PL.length <= 3 ? (PL[0] ? PL[0].addr : '') + (PL.length > 1 || PL[0] && PL[0].area ? PL.map(function (x, i) { var d = [x.mok, x.area ? cm(x.area) + '㎡' : ''].filter(Boolean).join(' '); return (i ? ', ' + jb(x, i) : '') + (d ? '(' + d + ')' : ''); }).join('') : '') : get('base') + ' (별지 토지 목록과 같음)'; if (PL.length > 1 && get('gsum')) o += ' 합계 ' + get('gsum');   /* 795 — 토지 자료를 못 받으면 빈 괄호·빈 합계를 찍지 않는다 */
      if (V.gb) o += ', 건물: ' + V.gb; }
    else o = [get('base'), get('unit'), V.exar ? '전용 ' + V.exar : ''].filter(Boolean).join(' ');
    return o;
  }
  var ymd = function (s, v, a) { var m = String(v || '').match(/^(\d{4})-(\d\d)-(\d\d)$/); if (m) { s(a[0], m[1]); s(a[1], +m[2]); s(a[2], +m[3]); } };
  function tplV(s, I, W, b) {
    var h = function (n) { return n ? han(n) : ''; }, p = W.p, two = function (n) { return n ? han(n) + ' (' + cm(n) + ')' : ''; };
    s('s.loc', where()); s('s.bk', [V.struct, V.useBook].filter(Boolean).join(' · ')); ymd(s, $('balD').value, ['f.by', 'f.bm', 'f.bd']); if (b.mid) ymd(s, $('midD').value, ['s.my', 's.mm', 's.md']);
    if (TY === 'sale') {
      s('s.ph', h(p)); s('s.pn', p ? cm(p) : ''); s('s.dh', h(b.dep)); s('s.bh', h(b.bal)); if (p) s('s.mh', h(b.mid) || '영'); s('s.lh', '영');   /* 융자는 갚고 말소하는 것이 기본(특약) — 승계하면 눌러서 고친다 */
      if ($('live').value === 'own' || $('live').value === 'empty') s('s.th', '영'); return;
    }
    s('s.pw', two(p)); s('s.dw', two(b.dep)); s('s.bn', b.bal ? cm(b.bal) : ''); if (p) { s('s.mn', b.mid ? cm(b.mid) : '없음'); s('s.rn', W.rent ? cm(W.rent) : '없음'); M[W.rent ? 'lt.w' : 'lt.j'] = 1; }
    if (W.rent) ymd(s, $('balD').value, ['s.ry', 's.rm', 's.rd']); ymd(s, $('endD').value, ['s.ey', 's.em', 's.ed']);
    s('s.part', GEN ? '전부' : [V.exno, '전부'].filter(Boolean).join(' ')); s('s.parea', V.bldgArea || V.land || '');
  }
  function partyV(s, I, W, b) {
    if (TY === 'sale' || TY === 'lease') return tplV(s, I, W, b); if (!isX()) return; var me = TY === 'exA' ? 'a' : 'b', yo = me === 'a' ? 'b' : 'a', o = '';
    o = where(); s('f.o' + me, o); s('f.o' + yo, I('oaddr'));
    ['a', 'b'].forEach(function (k) { var l = V['x.l' + k], t = V['x.t' + k], z = [l && l !== '0원' ? '융자 ' + l : '', t && t !== '0원' ? '보증금 ' + t : ''].filter(Boolean).join(', '); s('f.l' + k, z || (l ? '없음' : '')); });
    var hm = function (n) { return n ? han(n) + ' (' + cm(n) + ')' : ''; }, D = function (v, k) { var m = String(v || '').match(/^(\d{4})-(\d\d)-(\d\d)$/); if (m) { s(k + 'y', m[1]); s(k + 'm', +m[2]); s(k + 'd', +m[3]); } };
    if (W.p && W.op) { s('f.diff', hm(W.diff) || '영'); if (W.diff) { s('f.dep', hm(b.dep)); s('f.bal', hm(b.bal)); } else { s('f.dep', '영'); s('f.bal', '영'); } s('f.mid', '영'); }
    D($('balD').value, 'f.b');
  }
  /* 789 — 농지취득자격증명. 농지법 제8조(등기 때 붙임), 국토계획법 제83조(도시지역은 적용 제외, 다만 녹지지역은 필요).
     지목이 전·답·과수원이고 주거·상업·공업지역이 아니면 넣는다. 용도지역을 못 받았으면 넣고 확인하라고 알린다 */
  function taxT() {
    if (TY === 'lease' || !UF.T[TY].conf) return ''; var n = farms().all.length;
    if (n && n === PL.length && KIND === 'land') return '<p>모두 농지라 취득세 3% · 농어촌특별세 0.2% · 지방교육세 0.2%로 넣었습니다. 실제로 농지로 쓰고 있을 때의 세율이며, 직접 농사짓는 분의 감면은 따로 확인해 주세요.</p>';
    if (n) return '<p>농지와 그 밖의 땅·건물이 섞여 취득세율이 서로 다릅니다(농지 3%, 농지 아닌 땅 4%, 주택은 따로). 그래서 확인설명서 세율 칸은 비워 뒀습니다.</p>';
    return KIND !== 'house' ? '<p>취득세는 일반 세율(4% · 0.2% · 0.4%)입니다. 중과 여부는 확인해 주세요.</p>' : '';
  }
  /* 793 — 법령 원문 확인(2027-01-02): 농지법 제6·7·8조, 시행령 제7조제2항제5호(1,000㎡), 시행규칙 제7조제3항(농지위원회 심의 대상), 부동산거래신고법 제20조(허가 의제) */
  function farmH(N) {
    var S = Math.round(N.reduce(function (a, x) { return a + (+x.area || 0); }, 0) * 100) / 100, all = N.every(function (x) { return +x.area; });
    return (!all || !S ? '' : S < 1000 ? '<p><b>농지가 ' + cm(S) + '㎡로 1,000㎡가 안 됩니다.</b> 농사를 짓지 않던 분은 가져가는 농지가 모두 1,000㎡ 이상이어야 농업경영 목적으로 받을 수 있습니다(온실·축사 같은 시설은 330㎡). 모자라면 농업진흥지역 밖의 농지를 주말·체험영농 목적으로 받는 길이 있고, 세대가 가진 농지를 모두 더해 1,000㎡ 미만이어야 합니다.</p>' : '<p>농지가 ' + cm(S) + '㎡로 1,000㎡ 이상이라 주말·체험영농 목적으로는 받을 수 없고, 농업경영 목적으로 받아야 합니다.</p>')
      + '<p>발급은 보통 7일, 농지위원회 심의 대상이면 14일까지 걸립니다. 이 시·군이나 바로 옆 시·군에 살지 않으면서 이곳 농지를 처음 취득하는 분, 한 필지를 3명 이상이 함께 취득하는 경우, 농업법인, 토지거래허가구역이 심의 대상입니다.</p><p>농업법인이 아닌 회사는 농지전용허가나 신고 같은 예외가 없으면 농지를 취득할 수 없습니다.' + (M.permit ? ' 토지거래허가구역에서는 허가를 받으면 이 증명을 받은 것으로 봅니다.' : '') + '</p>';
  }
  function farmN() {
    var F = farms(), N = F.need, z = function (L) { return esc(L.slice(0, 6).map(function (x) { return jb(x, PL.indexOf(x)); }).join(', ')) + (L.length > 6 ? ' 등 ' + L.length + '필지' : ''); }; if (!GEN || !F.all.length || TY === 'mort') return '';
    if (TY === 'lease') return '<p>' + z(F.all) + ' 토지는 농지입니다. 농지는 법에서 정한 경우에만 빌려줄 수 있으니 관할 관청에 확인해 주세요.</p>';
    var X = F.all.filter(function (x) { return N.indexOf(x) < 0; }), U = N.filter(function (x) { return !x.zone; });
    return (N.length ? '<p><b>' + z(N) + ' 토지는 농지라 농지취득자격증명이 필요합니다.</b> 특약에 넣었습니다. 땅에 건물이나 포장이 있으면 발급이 안 될 수 있으니 계약 전에 읍·면사무소(동 지역은 시·구청)에 확인해 주세요.</p>' + farmH(N) : '') + (U.length ? '<p>' + z(U) + ' 토지는 용도지역을 받지 못했습니다. 증명이 필요한지 확인해 주세요.</p>' : '') + (X.length ? '<p>' + z(X) + ' 토지는 지목이 농지지만 주거·상업·공업지역이라 증명 특약을 넣지 않았습니다. 관할 관청에 한 번 확인해 주세요.</p>' : '');
  }
  function farms() { var F = PL.filter(function (x) { return FARM.test(x.mok); }); return { all: F, need: F.filter(function (x) { return !/(주거|상업|공업)지역$/.test(x.zone || ''); }) }; }
  function farmT(L) {
    L = L.filter(function (t) { return !/농지취득자격증명을 발급받아야 한다/.test(t); }); var N = farms().need; if (!GEN || !N.length || TY === 'mort' || TY === 'lease') return L;
    var w = N.length <= 4 ? N.map(function (x) { return jb(x, PL.indexOf(x)); }).join(', ') : '농지 ' + N.length + '필지', R = TY === 'exA' ? ['을', '갑'] : TY === 'exB' ? ['갑', '을'] : TY === 'gade' ? ['예약권리자', '예약의무자'] : ['매수인', '매도인'], j = function (s) { return s + ((s.charCodeAt(s.length - 1) - 44032) % 28 ? '은' : '는'); };
    var A = [w + (N.length <= 4 ? ' 토지는' : '는') + ' 농지이므로 ' + j(R[0]) + (TY === 'gade' ? ' 본등기를 신청하기' : ' 계약 후 바로 신청하여 잔금일') + ' 전까지 「농지법」 제8조의 농지취득자격증명을 발급받고, ' + j(R[1]) + ' 이에 협조한다.' + (M.permit ? ' 토지거래허가를 받으면 이 증명을 받은 것으로 본다.' : ''),
      R[0] + '의 잘못 없이 발급받지 못하면 이 계약은 해제되고 서로 받은 것을 그대로 돌려준다. 불법 전용 등 농지의 현재 상태 때문이면 ' + R[1] + '이 잔금일 전까지 원상복구하거나 필요한 허가를 받는다.'.replace('이 잔금일', (R[1].charCodeAt(R[1].length - 1) - 44032) % 28 ? '이 잔금일' : '가 잔금일')];
    return L.slice(0, -1).concat(A, L.slice(-1));
  }
  function jb(x, i) { return (String(x.addr).match(/(산\s*)?\d+(-\d+)?$/) || [(i + 1) + '번 필지'])[0]; }
  function partyPage() {
    var P = tpl(), at = function (x, y, w, h) { return 'left:' + x + '%;top:' + y + '%;width:' + w + '%;height:' + h + '%'; }, n = 1, sp = ''; while (V['sp' + (n + 1)]) n++;
    for (var i = 1; i <= n; i++) sp += '<div><i>' + i + '.</i>' + c('sp' + i) + '</div>';
    /* 원본에 '갑의 소유자는 을의 소유자에게'로 박혀 있다 — 을이 내는 계약이면 두 글자를 바꿔 준다 */
    var sw = get('x.who') === '을' ? '<div class="sw1" style="' + at(37.2, 27.05, 3.4, 1.5) + '">을</div><div class="sw1" style="' + at(52.6, 27.05, 3.4, 1.5) + '">갑</div>' : '';
    if (TY === 'sale' && get('fee.rate')) sw = '<div class="sw1 c" data-k="fee.rate" role="button" tabindex="0" aria-label="중개보수 요율 고치기" style="' + at.apply(null, P.fee) + ';font-size:12px">' + esc(get('fee.rate')) + '</div>';
    return '<section class="pg pf' + (isX() ? '' : ' sans') + '"><img alt="" src="' + P.img + '">' + sw + (P.m || []).map(function (m) { return '<button type="button" class="m' + (mk(m[0]) ? ' y' : '') + '" data-m="' + m[0] + '" aria-pressed="' + mk(m[0]) + '" aria-label="표시" style="left:' + m[1] + '%;top:' + m[2] + '%"></button>'; }).join('') + P.f.concat(WHO === 'pro' && P.pro || []).map(function (f) { var v = get(f[0]); return '<div class="v c' + (f[5] ? ' rr' : '') + (v || OPT.test(f[0]) ? '' : ' e') + '" data-k="' + f[0] + '" data-fs="14" role="button" tabindex="0" aria-label="' + esc(label(f[0])) + ' 고치기" style="' + at(f[1], f[2], f[3], f[4]) + '">' + esc(v) + '</div>'; }).join('') + '<div class="sp2" style="' + at.apply(null, P.sp) + '">' + sp + '</div></section>';
  }
  /* 필지가 6개를 넘으면(당사자용은 3개) 별지 토지 목록 */
  function annex() {
    if (!GEN || PL.length <= (tpl() ? 3 : 6)) return ''; var o = '', per = 34;
    for (var i = 0; i < PL.length; i += per) o += '<section class="pg ct"><header><h3>별지 토지 목록</h3><p>' + PL.length + '필지 · 합계 ' + esc(get('gsum')) + '</p></header><table class="t"><colgroup><col style="width:44px"><col><col style="width:70px"><col style="width:110px"><col style="width:160px"></colgroup><tr><th>번호</th><th>소재지</th><th>지목</th><th>면적</th><th>용도지역</th></tr>' + PL.slice(i, i + per).map(function (x, j) { var k = 'g' + (i + j); return '<tr><td style="text-align:center;padding:3px">' + (i + j + 1) + '</td><td style="padding:3px 8px">' + c(k + '.a') + '</td><td style="padding:3px 8px">' + c(k + '.m') + '</td><td class="r" style="padding:3px 8px">' + c(k + '.r') + '</td><td style="padding:3px 8px">' + c(k + '.z') + '</td></tr>'; }).join('') + '</table><div class="no">별지 ' + (i / per + 1) + '</div></section>';
    return o;
  }
  function wrap2(s) { var i, m = Math.floor(s.length / 2), a = s.lastIndexOf(' ', m), b = s.indexOf(' ', m); i = a < 0 ? b : b < 0 ? a : (m - a < b - m ? a : b); return i < 0 ? s : s.slice(0, i) + '\n' + s.slice(i + 1); }
  function fit(e) {   /* 칸보다 길면 두 줄, 그래도 길면 글씨를 줄인다 */
    var fs = +e.dataset.fs, t = get(e.dataset.k), min = 8; e.textContent = t; e.style.fontSize = fs + 'px';
    /* 790 — 오른쪽 맞춤 칸은 왼쪽으로 넘쳐 잘려도 scrollWidth 가 모른다 → 글자 폭을 직접 잰다 */
    var rr = e.classList.contains('rr') && e.closest('.pf'), rg = document.createRange();
    var over = function () { if (rr) { rg.selectNodeContents(e); if (rg.getBoundingClientRect().width / (e.getBoundingClientRect().width / e.offsetWidth || 1) > e.clientWidth - 1) return true; } return e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1; };
    if (over() && t.indexOf('\n') < 0 && e.clientHeight > 24 && t.indexOf(' ') > 0) { e.textContent = wrap2(t); }
    while (over() && fs > min) { fs -= .4; e.style.fontSize = fs + 'px'; }
  }
  function draw() {
    $('paper').innerHTML = (OFF.deedc ? '' : deed() + annex()) + (OFF.f20 || !UF.T[TY].conf ? '' : f20()) + ATT.map(function (a, i) { return OFF[a.k] ? '' : '<section class="pg ap" data-at="' + i + '"><img alt="' + esc(a.name) + '" src="' + a.url + '"></section>'; }).join('');
    document.querySelectorAll('#paper .v').forEach(fit);
    document.querySelectorAll('#paper .sp2').forEach(function (e) { for (var z = 14; z > 11 && e.scrollHeight > e.clientHeight + 1; z -= .3) e.style.fontSize = z + 'px';
      if (e.scrollHeight <= e.clientHeight + 1) return; /* 789 — 11px 아래로 줄이지 않고 별지로 넘긴다 */
      var n = e.children.length, x = document.createElement('section'); x.className = 'pg ct spx'; x.innerHTML = '<header><h3>별지 특약사항</h3><p>' + UF.T[TY].t + ' · ' + esc(get('sign')) + '</p></header><div class="sp">' + e.innerHTML + '</div><p class="ld2" style="margin-top:14px">위 특약사항은 계약서와 한 몸이며, 당사자가 확인하고 장마다 간인한다.</p><div class="no">별지 특약</div>'; e.innerHTML = '<div>별지 특약사항과 같다. (모두 ' + n + '개 항)</div>'; e.style.fontSize = '14px'; e.parentNode.parentNode.insertBefore(x, e.parentNode.nextSibling); });
    document.querySelectorAll('#paper .ct').forEach(function (s) { var k = s.querySelector('.no'), l = k.previousElementSibling; s.style.zoom = ''; s.dataset.over = l.offsetTop + l.offsetHeight > k.offsetTop - 4 ? 1 : ''; if (s.dataset.over) s.style.fontSize = '12.6px'; });
    count(); scale();
  }
  function blanks() { var seen = {}; return [].filter.call(document.querySelectorAll('#paper .c.e'), function (e) { var k = e.dataset.k; return !OPT.test(k) && !(TY === 'lease' && /^tax\./.test(k)) && !seen[k] && (seen[k] = 1); }); }
  function count() { $('cnt').textContent = document.querySelectorAll('#paper .pg').length + '장 · 빈칸 ' + blanks().length + '개'; }
  function scale() { var w = $('view').clientWidth - 20, z = zoom || Math.min(1, w / 794), p = $('paper'); p.style.transform = 'scale(' + z + ')'; p.style.marginRight = (794 * (z - 1)) + 'px'; p.style.marginBottom = (p.offsetHeight * (z - 1)) + 'px'; scale.z = z; }

  /* ---------- 칸 고치기 ---------- */
  function edit(e) {
    if (cur) cur.classList.remove('on'); cur = e; e.classList.add('on'); $('el').textContent = label(e.dataset.k); $('et').value = get(e.dataset.k); $('ed').hidden = false; $('et').focus();
  }
  function shut() { $('ed').hidden = true; if (cur) { cur.classList.remove('on'); cur.focus({ preventScroll: true }); } }
  function keep() {
    var k = cur.dataset.k, v = $('et').value.trim(); OV[k] = v;
    if ((k === 'dshare' || k === 'landShare') && /^[\d.,]+(㎡)?$/.test(v)) { var ar = +v.replace(/[^\d.]/g, ''); if (ar) { OV.landShare = v.replace('㎡', ''); OV.dshare = v.replace('㎡', '') + '㎡ (' + py(ar) + ')'; } }
    else if (k === 'dshare' && v) OV.landShare = v.replace(/㎡.*$/, '').trim();
    if (k === 'a.id' || k === 'b.id') { var m = v.match(/^(\d\d)(\d\d)(\d\d)-?([1-4])/); if (m) OV[k[0] + '.birth'] = (m[4] < 3 ? 19 : 20) + m[1] + '년 ' + (+m[2]) + '월 ' + (+m[3]) + '일'; }
    var y = $('view').scrollTop, x = $('view').scrollLeft; draw(); $('view').scrollTop = y; $('view').scrollLeft = x; cur = document.querySelector('#paper [data-k="' + k + '"]');
  }
  function next() {
    keep(); var a = [].slice.call(document.querySelectorAll('#paper .c')), b = blanks(), i = a.indexOf(cur), n = b.filter(function (e) { return a.indexOf(e) > i; })[0] || b[0];
    if (!n) { shut(); return; } n.scrollIntoView({ block: 'center', inline: 'center' }); edit(n);
  }

  /* ---------- 776 · 계약서 뒤에 붙는 공부 서류 ----------
     /kakao/ 를 뒤에서 같은 주소로 열어(KTSK.pack) 나온 쪽을 그림으로 받는다. 무료 회원은 열람만 — 저장·인쇄에는 계약서와 확인설명서만 나간다 */
  var ATT = [], AT = {}, aseq = 0, OFF = {}, TOP = [['deedc', '계약서'], ['f20', '확인설명서']], KEYS = [['deed', '등기부'], ['land', '토지대장'], ['bldg', '건축물대장'], ['useplan', '토지이용계획'], ['jijeok', '지적도'], ['air', '항공지도'], ['cert', '공제증서']];
  function paid() { try { return !!window.KtsShell.lock.isPaid(); } catch (e) { return false; } }
  function attList() { $('attL').innerHTML = TOP.filter(function (k) { return k[0] !== 'f20' || UF.T[TY].conf; }).concat(KEYS.filter(function (k) { return k[0] === 'cert' ? WHO === 'pro' && UF.T[TY].conf : !OFF.pack; })).map(function (k) { var top = k[0] === 'deedc' || k[0] === 'f20', n = top ? document.querySelectorAll(k[0] === 'f20' ? '#paper .lg' : '#paper .ct, #paper .pf').length || (k[0] === 'f20' ? (KIND === 'land' ? 2 : isII() ? 3 : 4) : 2) : ATT.filter(function (a) { return a.k === k[0]; }).length, on = !OFF[k[0]], t = n ? n + '장' : AT[k[0]] || (k[0] === 'deed' ? '떼면 붙음' : k[0] === 'cert' ? '안 넣음' : '대기'); return '<li' + (n && on ? ' class="ok"' : '') + '><label><input type="checkbox" data-pick="' + k[0] + '"' + (on ? ' checked' : '') + (k[0] === 'f20' && WHO === 'pro' && !party() ? ' disabled' : '') + '><span>' + k[1] + '</span><i>' + t + '</i></label></li>'; }).join(''); tabs(); }
  /* 784 — 종이 위에 나온 서류와 장수, 누르면 그 장으로 (대표님: '전에는 나오는것이 표시가 됗는데') */
  function kindOf(e) { return e.dataset.at ? (ATT[+e.dataset.at] || {}).k : e.classList.contains('lg') ? 'f20' : 'deedc'; }
  function tabs() {
    var P = [].map.call(document.querySelectorAll('#paper .pg'), kindOf), h = TOP.concat(KEYS).map(function (k) { var n = P.filter(function (x) { return x === k[0]; }).length, w = !OFF[k[0]] && !OFF.pack && /중$/.test(AT[k[0]] || '') ? AT[k[0]] : ''; return n ? '<button type="button" data-go="' + k[0] + '">' + k[1] + ' <i>' + n + '장</i></button>' : w ? '<span>' + k[1] + ' <i>' + w + '</i></span>' : ''; }).join('');
    if ($('tabs').innerHTML !== h) { var x = $('tabs').scrollLeft; $('tabs').innerHTML = h; $('tabs').scrollLeft = x; } tabOn();
  }
  function tabOn() { var v = $('view').getBoundingClientRect(), now = '', B; [].some.call(document.querySelectorAll('#paper .pg'), function (e) { var r = e.getBoundingClientRect(); if (r.bottom > Math.max(v.top, 0) + 80) { now = kindOf(e); return true; } }); [].forEach.call($('tabs').querySelectorAll('button'), function (b) { var o = b.dataset.go === now; b.classList.toggle('on', o); if (o) B = b; }); if (B && B.dataset.go !== tabOn.k) { tabOn.k = B.dataset.go; $('tabs').scrollLeft = B.offsetLeft - 40; } }
  $('view').addEventListener('scroll', tabOn, { passive: true }); window.addEventListener('scroll', tabOn, { passive: true });
  $('tabs').addEventListener('click', function (e) { var b = e.target.closest('[data-go]'), t; if (!b) return; [].some.call(document.querySelectorAll('#paper .pg'), function (x) { if (kindOf(x) === b.dataset.go) { t = x; return true; } }); if (!t) return; var v = $('view'); if (v.scrollHeight > v.clientHeight + 4) v.scrollTop += t.getBoundingClientRect().top - v.getBoundingClientRect().top - 8; else window.scrollBy(0, t.getBoundingClientRect().top - $('tabs').getBoundingClientRect().bottom - 8); tabOn(); });
  function attDrop(f) { ATT = ATT.filter(function (a) { if (f(a)) { URL.revokeObjectURL(a.url); return false; } return true; }); }
  function attAdd(k, P, my) {
    var out = [];
    return P.reduce(function (p, x) { return p.then(function () { if (my !== aseq) throw 0; return x.draw(); }).then(function (c) { return new Promise(function (ok) { c.toBlob(function (b) { out.push({ k: k, name: x.name, w: c.width, h: c.height, url: URL.createObjectURL(b) }); c.width = c.height = 0; ok(); }, 'image/png'); }); }); }, Promise.resolve()).then(function () {
      if (my !== aseq) return; ATT = ATT.concat(out); var o = KEYS.map(function (z) { return z[0]; }); ATT.sort(function (a, b) { return o.indexOf(a.k) - o.indexOf(b.k); }); attList(); redraw();
    });
  }
  function redraw() { var v = $('view'), y = v.scrollTop, x = v.scrollLeft; draw(); setTimeout(tabs); v.scrollTop = y; v.scrollLeft = x; if (cur && !$('ed').hidden) { cur = document.querySelector('#paper [data-k="' + cur.dataset.k + '"]'); if (cur) cur.classList.add('on'); } }
  function packOf(a, my) {
    var w = $('work'), t0 = Date.now(); if (w.dataset.q !== a) { w.dataset.q = a; try { w.contentWindow.KTSK.pack = null; } catch (e) { }   /* 앞 주소 화면의 서류가 딸려 오지 않게 */
      w.src = '/kakao/?q=' + encodeURIComponent(a); }
    return new Promise(function (ok, no) { (function tick() { if (my !== aseq) return no(0); var K = null, l = 'wait'; try { K = w.contentWindow.KTSK; l = K && K.pack ? K.pack.left() : 'wait'; } catch (e) { } if (l === '') return ok(K.pack); if (l === 'err' || Date.now() - t0 > 60000) { w.dataset.q = ''; return no(1); } setTimeout(tick, 300); })(); });
  }
  function attach(a) {
    var my = ++aseq; if (OFF.pack) { attDrop(function (x) { return x.k !== 'cert' && (x.k !== 'deed' || x.q !== a); }); AT = {}; attList(); $('attM').textContent = ''; return; }
    attDrop(function (x) { return x.k !== 'cert' && (x.k !== 'deed' || x.q !== a); }); AT = { land: '찾는 중', bldg: '찾는 중', useplan: '찾는 중', jijeok: '찾는 중', air: '찾는 중' }; attList(); $('attM').textContent = '공부 서류를 만들고 있습니다. 그동안 계약서를 먼저 고치셔도 됩니다.';
    if (GEN && PL.length > 1) { manyPack(a, my); return; }
    packOf(a, my).then(function (P) {
      try { var q = P.quota(); if (q && q.st === 'ok') { G.quota = q; summary(build()); } } catch (e) { }
      return KEYS.slice(1, 6).reduce(function (p, k) { return p.then(function () { AT[k[0]] = '만드는 중'; attList(); return P.pages([k[0]]).then(function (L) { if (!L.length) { AT[k[0]] = '없음'; attList(); return; } return attAdd(k[0], L, my); }).catch(function (e) { if (my === aseq) { AT[k[0]] = e && e.message === 'ho' ? '호 확인 필요' : '받지 못함'; attList(); } }); }); }, Promise.resolve());
    }).then(function () { if (my === aseq) attSay(); }, function (e) { if (my !== aseq || !e) return; KEYS.slice(1, 6).forEach(function (k) { AT[k[0]] = '받지 못함'; }); attList(); $('attM').textContent = '공부 서류를 받지 못했습니다. [계약서 만들기]를 다시 눌러 주세요.'; });
  }
  function manyPack(a, my) {   /* 여러 필지: 원클릭 발급 묶음으로 한 번에 */
    var w = $('work'), t0 = Date.now(); w.dataset.q = ''; try { w.contentWindow.KTSK.pack = null; } catch (e) { } w.src = '/kakao/?hanbang=1';
    (function tick() { if (my !== aseq) return; var P = null; try { P = w.contentWindow.KTSK.pack; } catch (e) { } if (!P || !P.many) { if (Date.now() - t0 > 40000) fail(); else setTimeout(tick, 300); return; }
      P.many(PL.map(function (x) { return x.addr; }), function (i, n) { if (my === aseq) $('attM').textContent = '공부 서류를 만들고 있습니다. 필지 담는 중 ' + i + '/' + n; }).then(function (L) {
        var by = { '토지·임야대장': 'land', '건축물대장': 'bldg', '토지이용계획확인서': 'useplan', '지적도·임야도': 'jijeok', '항공지도': 'air' };
        return KEYS.slice(1, 6).reduce(function (p, k) { return p.then(function () { var A = L.filter(function (x) { return by[x.name] === k[0]; }); AT[k[0]] = A.length ? '만드는 중' : '없음'; attList(); return A.length ? attAdd(k[0], A, my) : 0; }); }, Promise.resolve()); }).then(function () { if (my === aseq) attSay(); }, function () { if (my === aseq) fail(); });
    })();
    function fail() { KEYS.slice(1, 6).forEach(function (k) { if (!ATT.some(function (a) { return a.k === k[0]; })) AT[k[0]] = '받지 못함'; }); attList(); $('attM').textContent = '공부 서류를 받지 못했습니다. [만들기]를 다시 눌러 주세요.'; }
  }
  function attSay() { $('attM').textContent = !ATT.length ? '공부 서류를 받지 못했습니다.' : paid() ? '계약서와 함께 저장·인쇄됩니다.' : '공부 서류는 열람만 됩니다. 등기부를 저장해야 함께 저장됩니다.'; }
  $('attL').addEventListener('change', function (e) {   /* 776 — 대표님 '선택적으로': 묶음에 넣을 서류를 고른다 */
    var k = e.target.dataset.pick; if (!k) return; if (e.target.checked) delete OFF[k]; else OFF[k] = 1; var o0 = document.querySelector('[data-out="' + k + '"]'); if (o0) o0.checked = e.target.checked; if (k === 'f20') { tyView(); summary(build()); } redraw(); attList(); if (ATT.length) attSay(); else if (/골라 주세요/.test($('attM').textContent)) $('attM').textContent = ''; var b = $('attL').querySelector('[data-pick="' + k + '"]'); if (b) b.focus({ preventScroll: true });
  });
  $('deedF').addEventListener('change', function () {
    var f = this.files[0], my = aseq, a = G && G.q; this.value = ''; if (!f || !a) return; AT.deed = '붙이는 중'; attDrop(function (x) { return x.k === 'deed'; }); attList();
    Promise.all([f.arrayBuffer(), packOf(a, my)]).then(function (r) { return r[1].deed(r[0]); }).then(function (D) { if (!D) throw 0; var L = []; for (var i = 0; i < D.n; i++) (function (i) { L.push({ name: '등기부', draw: function () { return D.draw(i); } }); })(i); return attAdd('deed', L, my); }).then(function () { ATT.forEach(function (x) { if (x.k === 'deed') x.q = a; }); }).catch(function () { AT.deed = '열지 못함'; attList(); });
  });

  /* ---------- 저장 ---------- */
  function pages() {
    var ok = paid(); return [].filter.call(document.querySelectorAll('#paper .pg'), function (s) { var a = s.dataset.at && ATT[+s.dataset.at]; return !a || ok || a.k === 'deed' || a.k === 'cert'; }).map(function (s) {
      var a = s.dataset.at && ATT[+s.dataset.at]; if (a) return { name: a.name, w: a.w, h: a.h, draw: function () { return new Promise(function (y, n) { var im = new Image(); im.onload = function () { var c = document.createElement('canvas'); c.width = a.w; c.height = a.h; c.getContext('2d').drawImage(im, 0, 0); y(c); }; im.onerror = n; im.src = a.url; }); } };
      return { name: '', w: 1588, h: 2246, draw: function () {
        var b = document.createElement('div'); b.className = 'shoot'; b.appendChild(s.cloneNode(true)); document.body.appendChild(b);
        return Promise.all([document.fonts && document.fonts.ready].concat([].map.call(b.querySelectorAll('img'), function (i) { return i.decode ? i.decode() : 0; }))).then(lib).then(function (f) { return f(b.firstChild, { scale: 2, backgroundColor: '#ffffff', logging: false, width: 794, height: 1123, windowWidth: 900, windowHeight: 1200, ignoreElements: function (e) { return e.parentNode === document.body && e !== b && !/^(STYLE|LINK)$/.test(e.tagName); } }); })
          .then(function (c) { b.remove(); return c; }, function (e) { b.remove(); throw e; });
      } };
    });
  }
  var LP = null; function lib() { return window.html2canvas ? window.html2canvas : LP || (LP = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = '/v/lib/html2canvas.min.js'; s.onload = function () { ok(window.html2canvas); }; s.onerror = function () { LP = null; no(new Error('lib')); }; document.head.appendChild(s); })); }
  /* 783 — 공부 서류가 빠지면 저장하기 전에 먼저 알린다 (대표님: '피디에프저장에 교환계약서와 확인설명만들어감') */
  var ASK = '';
  function save(how) {
    var cut = document.querySelectorAll('#paper .pg').length - pages().length; if (!cut) return saveGo(how);
    ASK = how; $('askT').textContent = '공부 서류 ' + cut + '장은 빠지고 저장됩니다'; $('askF').hidden = true; $('askM').textContent = ''; $('ask').hidden = false; $('ask').querySelector('[data-k="only"]').hidden = !pages().length; $('ask').querySelector('[data-k="x"]').focus();
  }
  $('ask').addEventListener('click', function (e) { var k = e.target.dataset.k; if (e.target === this || k === 'x') this.hidden = true; else if (k === 'only') { this.hidden = true; saveGo(ASK); } else if (k === 'adm') { $('askF').hidden = false; $('askP').focus(); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') $('ask').hidden = true; });
  $('askF').addEventListener('submit', function (e) {
    e.preventDefault(); var v = $('askP').value; $('askP').value = ''; if (!v) return; $('askM').textContent = '확인 중…';
    window.KTS.verifyMaster(v).then(function (r) { if (r && r.ok) { $('ask').hidden = true; attSay(); saveGo(ASK); } else $('askM').textContent = r && r.code === 'locked' ? '여러 번 틀려 잠겼습니다. 10분 뒤에 다시 해 주세요.' : '번호가 맞지 않습니다.'; }, function () { $('askM').textContent = '확인하지 못했습니다. 인터넷을 확인해 주세요.'; });
  });
  function saveGo(how) { if (!pages().length) { $('attM').textContent = document.querySelector('#paper .pg') ? '공부 서류는 열람만 됩니다. 등기부를 저장해야 함께 저장됩니다.' : '넣을 서류를 하나 이상 골라 주세요.'; $('attBox').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; } var d = new Date(), n = (OFF.deedc ? '확인설명서' : UF.T[TY].t.replace('부동산', '')) + '_' + ((get('unit') || get('base')).replace('(확인 필요)', '').replace(/[^0-9A-Za-z가-힣]+/g, '') || '초안') + '_' + d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2), b = $(how === 'savePdf' ? 'pdf' : how === 'savePng' ? 'png' : 'prn'), t = b.textContent; b.textContent = '만드는 중…'; b.disabled = true; return window.KTS_PRINT[how](pages(), n).then(function () { b.textContent = t; b.disabled = false; }); }

  /* ---------- 시작 ---------- */
  function say(t) { $('msg').textContent = t || ''; }
  /* 786 — 그 동이 이 지번에 아예 없을 때: 있는 동을 알려 준다(201, 202 … 265 → 201~265동) */
  function runs(D) { var o = []; D.map(Number).forEach(function (n) { var l = o[o.length - 1]; if (l && n === l[1] + 1) l[1] = n; else o.push([n, n]); }); return o.slice(0, 8).map(function (x) { return x[0] === x[1] ? x[0] : x[0] + '~' + x[1]; }).join(', ') + '동' + (o.length > 8 ? ' 등' : ''); }
  function noDong(u) { return '<p><b>이 지번에는 ' + esc(u.dong) + '동이 없습니다.</b> 건축물대장에 있는 동은 ' + runs(u.dongs) + '입니다. 지번이나 동을 확인해 주세요. 전용면적은 비워 뒀습니다.</p>'; }
  function summary(r) {
    var u = G && G.unit, rows = [], no = [];
    rows.push(['물건', get('addr')]); if (V.exar) rows.push(['전용면적', V.exar + (V.pub ? ' · 공용 ' + V.pub : '')]); else if (!GEN) no.push('전용면적'); else rows.push(['토지', PL.length + '필지' + (V.gsum ? ' · ' + V.gsum : '')]);
    if (V.exuse) rows.push(['구조·용도', V.exuse]); if (V.unitPrice) rows.push(['공시가격', V.unitPrice + (u && u.priceYr ? ' (' + u.priceYr + '년)' : '')]); if (V.zone) rows.push(['용도지역', V.zone]);
    if (r.p) rows.push([UF.T[TY].price, wonT(r.p) + (TY === 'sale' ? ' · 잔금 ' + wonT(r.bal) : TY === 'lease' && r.W.rent ? ' · 월 ' + wonT(r.W.rent) : '')]);
    if (isX() && V['x.diff']) rows.push(['보충금', r.W.diff ? V['x.who'] + '이 ' + V['x.to'] + '에게 ' + V['x.diff'] : '없음 (같은 값)']); if (WHO !== 'none' && V['fee.amt']) rows.push(['중개보수', V['fee.rate'] + ' · ' + V['fee.amt'] + ' (상한 기준)']);
    var f2 = !OFF.f20 && UF.T[TY].conf;   /* 794 — 확인설명서가 빠진 상태면 계약서에만 넣었다고 적는다 */
    $('sum').innerHTML = '<h2>공개 자료로 채웠습니다</h2><dl>' + rows.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd>'; }).join('') + '</dl>'
      + farmN() + (GEN && PL.length > 1 && BN.length ? '<p>' + esc(BN.map(function (i) { return jb(PL[i], i); }).join(', ')) + '에 건물이 있습니다.' + (BN.length > 1 ? ' <b>' + (f2 ? '계약서와 확인설명서' : '계약서') + '에는 ' + esc(jb(PL[BN[0]], BN[0])) + ' 건물만 들어갔으니 나머지는 특약에 적어 주세요.</b>' : (f2 ? ' 계약서와 확인설명서에 넣었습니다.' : ' 계약서에만 넣었습니다.')) + '</p>' : '') + (BX.length && GEN ? '<p>' + esc(BX.map(jb).join(', ')) + '은 건물이 있는지 받지 못했습니다. 건축물대장을 확인해 주세요.</p>' : '')
      + (no.length && u && u.dongs ? noDong(u) : no.length ? '<p>' + no.join(', ') + '을 찾지 못해 비워 뒀습니다. 동·호수를 확인해 주세요.</p>' : '') + (M.permit ? '<p>토지거래허가구역입니다. ' + (f2 ? '확인설명서에 표시하고 ' : '') + '특약에 허가 조건을 넣었습니다.</p>' : '')
      + (OFF.f20 && UF.T[TY].conf ? '<p>직거래 계약서입니다. 확인설명서는 넣지 않았습니다.</p>' : !UF.T[TY].conf ? '<p>' + UF.T[TY].n + ' 계약에는 확인설명서가 붙지 않습니다.</p>' : '<p>확인설명서: <b>' + (KIND === 'land' ? '토지 [Ⅲ]' : isII() ? '비주거용 [Ⅱ]' : '주거용 [Ⅰ]') + '</b> · 법정 서식에서 쓰는 쪽만 넣고, 뒤쪽 작성방법 안내는 뺐습니다.</p>' + (KIND === 'ot' ? '<div class="sw" role="group" aria-label="오피스텔 쓰임"><button type="button" data-ot="live"' + (OT === 'live' ? ' class="on"' : '') + '>주거용으로 쓴다</button><button type="button" data-ot="work"' + (OT === 'work' ? ' class="on"' : '') + '>업무용으로 쓴다</button></div>' : '') + (KIND === 'ot' && V['fee.rate'] === '0.5%' ? '<p>중개보수 0.5%는 부엌·화장실·욕실을 갖춘 전용 85㎡ 이하 오피스텔 기준입니다. 갖추지 않았으면 0.9% 이내입니다.</p>' : KIND !== 'house' ? '<p>중개보수는 0.9% 이내에서 협의합니다. 지금은 상한으로 넣었습니다.</p>' : '') + taxT() + '<p>' + (V.drate ? '대지권 비율은 공개 자료로 넣었습니다. 소유자·근저당은' : GEN ? '소유자·근저당은' : '대지권·소유자·근저당은') + ' 등기부를 떼야 알 수 있어 비워 뒀습니다.</p>');
    [].forEach.call($('sum').querySelectorAll('[data-ot]'), function (b) { b.onclick = function () { OT = b.dataset.ot; summary(build()); draw(); }; });
  }
  $('fm').addEventListener('submit', function (e) {
    e.preventDefault(); var a = $('addr').value.trim(), A = window.KTS_ADDR.parse(a), p = won($('price').value), mid = won($('mid').value), dep = won($('dep').value) || Math.round(p / 10);
    if (OFF.deedc && OFF.pack && (OFF.f20 || !UF.T[TY].conf)) { say('꺼낼 서류를 하나 이상 골라 주세요.'); return; }
    if (!a) { say('주소와 동·호수를 넣어 주세요.'); $('addr').focus(); return; } if (!WHO) { say('먼저 공인중개사이신지 골라 주세요.'); $('whos').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; } if (WHO === 'pro' && !(BR && BR.ok)) { say('개설등록 번호를 넣고 [찾기]를 눌러 주세요.'); $('cr').focus(); return; }
    if ($('price').value && !p) { say('금액을 읽지 못했습니다. 예) 8억5천'); $('price').focus(); return; } var bad = ['dep', 'mid', 'loan', 'rent', 'oprice', 'oloan', 'oten', 'ten'].filter(function (i) { return $(i).value.trim() && !won($(i).value) && $(i).value.trim() !== '0'; })[0]; if (bad) { say('금액을 읽지 못했습니다. 8500만, 3억처럼 적어 주세요.'); $(bad).closest('details') && ($(bad).closest('details').open = true); $(bad).focus(); return; }
    if (p && (TY === 'sale' || TY === 'lease') && dep + mid > p) { say('계약금과 중도금을 더한 값이 전체 금액보다 큽니다.'); $('dep').focus(); return; }
    if (G && G.q !== a) { OV = {}; OM = {}; }
    if (G && G.q !== a) { ++aseq; attDrop(function (x) { return x.k !== 'cert'; }); AT = {}; $('attM').textContent = ''; $('out').hidden = true; $('act').hidden = true; }   /* 새 주소: 앞 물건 서류를 먼저 치운다 */
    $('go').disabled = true; say('토지대장·건축물대장·공시가격을 찾고 있습니다…');
    TYPED = null; var toks = A.ho || (PRE && PRE.length > 1) ? [] : tokens(a);
    var P = G && G.q === a && toks.length < 2 ? Promise.resolve(G) : toks.length > 1 ? typed(toks) : window.KTS_GB.lookup(a);
    P.then(function (r) {
      if (!r || r.st !== 'OK') { G = null; say(r && r.st === 'BAD' ? '찾지 못한 지번이 있습니다: ' + r.bad.join(', ') : r && r.st === 'NOT_FOUND' ? '주소를 찾지 못했습니다. 시·군·구부터 적어 주세요.' : '공공 자료 서버가 답하지 않습니다. 잠시 뒤 다시 눌러 주세요.'); return; }
      r.q = a; G = r; GEN = !A.ho; PL = [];
      var b0 = r.bld && r.bld.items && r.bld.items[0]; if (GEN && b0 && (b0.regstrGbCdNm === '집합' || String(b0.regstrGbCd) === '2')) { G = null; say('여기는 호마다 주인이 다른 건물입니다. 동·호수까지 넣어 주세요. 예) 131동 302호'); return; }
      return (GEN ? parcels(r) : Promise.resolve()).then(function () { var s = build(); $('out').hidden = false; $('act').hidden = false; say(''); summary(s); draw(); attach(a); $('out').scrollIntoView({ behavior: 'smooth' }); });
    }).catch(function () { say('만들지 못했습니다. 다시 눌러 주세요.'); }).then(function () { $('go').disabled = false; });
  });
  /* 781 — '신하리 162, -15' · '162, 163' 처럼 한 줄에 여러 필지 */
  var TYPED = null;
  function tokens(a) { var pre = '', o = []; window.KTS_JIBUN.sub(a).split(/[,，、;]+/).forEach(function (t) { t = t.trim(); if (!t) return; var m = t.match(/^(.*?)\s*(산\s*)?(\d+(?:-\d+)?)(?:\s*번지)?$/); if (!m) { o.push(t); return; } if (m[1].trim()) pre = m[1].trim(); o.push((pre ? pre + ' ' : '') + (m[2] ? '산 ' : '') + m[3]); }); return o.filter(function (x, i, z) { return z.indexOf(x) === i; }); }
  function typed(T) {
    var L = [], bad = []; return T.reduce(function (p, t, i) { return p.then(function () { say('필지 찾는 중 ' + (i + 1) + '/' + T.length); return window.KTS_GB.geo(t).then(function (r) { if (r && r.st === 'OK' && r.pnu) L.push({ addr: r.addr, pnu: r.pnu }); else bad.push(t); }); }); }, Promise.resolve()).then(function () {
      if (bad.length) return { st: 'BAD', bad: bad }; TYPED = L; return window.KTS_GB.lookup(L[0].addr); });
  }
  /* 필지 목록: 5대 공부에서 담아 온 것이면 그대로, 아니면 이 주소 한 필지. 용도지역은 필지마다 토지특성으로 다시 묻는다 */
  var BN = [], BX = [];   /* BN 건물이 있는 필지 번호 · BX 건물 여부를 못 받은 필지 */
  function parcels(r) {
    BN = []; BX = [];
    var t = r.toji || {}, h = r.char || {};
    var PR = TYPED || PRE; if (!PR || PR.length < 2) { PL = [{ addr: r.addr, mok: h.lndcgrCodeNm || t.lndcgrCodeNm || '', area: +(t.lndpclAr || h.lndpclAr || 0), zone: h.prposArea1Nm && /지역$/.test(h.prposArea1Nm) ? h.prposArea1Nm : '' }]; return Promise.resolve(); }
    PL = PR.map(function (x) { return { addr: x.addr, mok: x.mok || '', area: +x.area || 0, zone: '', pnu: x.pnu }; }); var q = PL.slice(), n = 0;
    function one() { var x = q.shift(); if (!x) return null; if (!x.pnu) return one(); return window.KTS_GB.char(x.pnu).then(function (c) { n++; say('필지 확인 중 ' + n + '/' + PL.length); if (c) { if (/지역$/.test(c.prposArea1Nm || '')) x.zone = c.prposArea1Nm; if (c.lndcgrCodeNm) x.mok = c.lndcgrCodeNm; if (!x.area) x.area = +c.lndpclAr || 0; x.jiga = +c.pblntfPclnd || 0; } }, function () { }).then(one); }
    /* 788 — 건물이 첫 필지가 아닌 곳에 있을 때(신하리 162-10 단독주택): 필지마다 표제부를 본다 */
    var has = function (b) { return b && b.st === 'OK' && b.items && b.items.length; }, B = PL.slice(1), F = []; BN = has(r.bld) ? [0] : []; BX = has(r.bld) || r.bld && r.bld.st === 'EMPTY' ? [] : [PL[0]];
    function two() { var x = B.shift(); if (!x) return null; if (!x.pnu) return two(); return window.KTS_GB.bld(x.pnu).then(function (b) { if (has(b)) F.push({ i: PL.indexOf(x), b: b }); else if (!b || b.st !== 'OK' && b.st !== 'NONE' && b.st !== 'EMPTY') BX.push(x); }, function () { BX.push(x); }).then(two); }
    return Promise.all([one(), one(), one(), two(), two()]).then(function () { F.sort(function (a, b) { return a.i - b.i; }); if (!has(r.bld) && F.length) r.bld = F[0].b; BN = BN.concat(F.map(function (f) { return f.i; })); });
  }

  /* ---------- 780 · 중개사 (이 기기에 한 번만) ---------- */
  function bSave() { try { localStorage.setItem('kts_broker_v1', JSON.stringify({ who: WHO, br: BR })); } catch (e) { } }
  function bShow() {
    $('proBox').hidden = WHO !== 'pro'; var ok = BR && BR.ok; $('proF').hidden = $('certL').hidden = !ok; if (!ok) return;
    $('cr').value = BR.reg; $('co').value = BR.office; $('cn').value = BR.rep; $('ca').value = BR.addr; $('ct').value = BR.tel || ''; $('cg').value = BR.ge ? BR.gb + ' ~ ' + BR.ge : '자료 없음';
    var end = BR.ge && BR.ge < new Date().toISOString().slice(0, 10); $('crM').className = 'nt' + (!BR.open || end ? ' bad' : ''); $('crM').textContent = !BR.open ? '나라 자료에 영업 중이 아닌 곳으로 나옵니다 (' + BR.state + ').' : end ? '공제(보증) 기간이 지난 것으로 나옵니다. 갱신했는지 확인해 주세요.' : '영업 중인 중개사무소로 확인됐습니다. 다음부터는 묻지 않습니다.';
  }
  function who() {
    var conf = UF.T[TY].conf, f = document.querySelector('[data-out="f20"]'), n = '';
    if (WHO === 'pro' && party()) { f.disabled = false; n = '당사자용이라 확인설명서를 뺄 수 있습니다. 중개한 거래이면 꼭 함께 넣어 주세요.'; }
    else if (WHO === 'pro' && conf) { delete OFF.f20; f.checked = true; f.disabled = true; n = '개설 공인중개사는 매매·교환·임대에 확인설명서가 꼭 들어갑니다.'; } else { f.disabled = false; if (WHO === 'none' && conf) n = '직거래라 확인설명서는 빼 두었습니다. 필요하면 [확인설명서]를 누르세요. 공인중개사의 서명과 날인이 있어야 효력이 있습니다.'; }
    $('outN').textContent = n; $('outN').hidden = !n;
  }
  $('whos').addEventListener('change', function (e) { WHO = e.target.value; if (WHO === 'none') { OFF.f20 = 1; document.querySelector('[data-out="f20"]').checked = false; } bSave(); bShow(); tyView(); who(); certs(); again(); });
  function again() { if (G && !$('out').hidden) { summary(build()); redraw(); attList(); } }
  $('crGo').addEventListener('click', function () {
    var v = $('cr').value.replace(/\s/g, ''), m = $('crM'); if (!v) { $('cr').focus(); return; } m.className = 'nt'; m.textContent = '나라 자료에서 찾고 있습니다…'; this.disabled = true; var b = this;
    window.KTS_GB.office(v).then(function (r) { b.disabled = false; if (r.st !== 'OK') { BR = null; bSave(); bShow(); m.className = 'nt bad'; m.textContent = r.st === 'NONE' ? '이 번호로 등록된 중개사무소가 없습니다. 등록증의 번호를 그대로 넣어 주세요.' : '자료 서버가 답하지 않습니다. 잠시 뒤 다시 눌러 주세요.'; return; } var tel = BR && BR.reg === r.reg ? BR.tel : ''; BR = r; BR.ok = 1; BR.tel = tel || ''; bSave(); bShow(); certs(); again(); });
  });
  $('ct').addEventListener('change', function () { if (BR) { BR.tel = this.value.trim(); bSave(); again(); } });
  /* 공제증서: 그림으로 바꿔 이 기기(IndexedDB)에만 둔다 */
  var CERT = [];
  function idb(mode, f) { return new Promise(function (ok, no) { var q = indexedDB.open('kts_broker', 1); q.onupgradeneeded = function () { q.result.createObjectStore('cert'); }; q.onerror = no; q.onsuccess = function () { var t = q.result.transaction('cert', mode), r = f(t.objectStore('cert')); t.oncomplete = function () { q.result.close(); ok(r.result); }; t.onerror = no; }; }); }
  function certs() {
    return (WHO === 'pro' && BR && BR.ok ? idb('readonly', function (s) { return s.get(BR.reg); }).catch(function () { return null; }) : Promise.resolve(null)).then(function (L) { CERT = L || []; $('certT').textContent = CERT.length ? '공제증서 바꾸기' : '공제증서 사진·PDF 넣기 (한 번만)'; $('certM').textContent = CERT.length ? '공제증서 ' + CERT.length + '장이 들어 있습니다. 계약서 맨 뒤에 저절로 붙습니다.' : ''; certPut(); });
  }
  function certPut() { attDrop(function (a) { return a.k === 'cert'; }); if (WHO === 'pro' && UF.T[TY].conf) CERT.forEach(function (x) { ATT.push({ k: 'cert', name: '공제증서', w: x.w, h: x.h, url: URL.createObjectURL(x.b) }); }); if (G && !$('out').hidden) { attList(); redraw(); } }
  function a4(im, w, h) { var P = h >= w, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = P ? 1587 : 2245; c.height = P ? 2245 : 1587; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); var k = Math.min(c.width * .94 / w, c.height * .94 / h); x.drawImage(im, (c.width - w * k) / 2, (c.height - h * k) / 2, w * k, h * k); return new Promise(function (ok) { c.toBlob(function (b) { ok({ b: b, w: c.width, h: c.height }); }, 'image/jpeg', .9); }); }
  $('certF').addEventListener('change', function () {
    var F = [].slice.call(this.files), out = []; this.value = ''; if (!F.length || !BR) return; $('certM').textContent = '넣는 중…';
    F.reduce(function (p, f) { return p.then(function () {
      if (/pdf/i.test(f.type) || /\.pdf$/i.test(f.name)) return new Promise(function (ok, no) { if (window.pdfjsLib) return ok(); var z = document.createElement('script'); z.src = '/rights/vendor/pdf.min.js'; z.onload = ok; z.onerror = no; document.head.appendChild(z); }).then(function () { var L = window.pdfjsLib; L.GlobalWorkerOptions.workerSrc = '/rights/vendor/pdf.worker.min.js'; return f.arrayBuffer().then(function (b) { return L.getDocument({ data: b, isEvalSupported: false, cMapUrl: '/rights/vendor/cmaps/', cMapPacked: true }).promise; }); }).then(function (D) { var q = Promise.resolve(); for (var i = 1; i <= Math.min(D.numPages, 5); i++) (function (i) { q = q.then(function () { return D.getPage(i); }).then(function (g) { var v = g.getViewport({ scale: 2 }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; return g.render({ canvasContext: c.getContext('2d'), viewport: v }).promise.then(function () { return a4(c, c.width, c.height); }); }).then(function (z) { out.push(z); }); })(i); return q; });
      return createImageBitmap(f).then(function (im) { return a4(im, im.width, im.height); }).then(function (z) { out.push(z); });
    }); }, Promise.resolve()).then(function () { return idb('readwrite', function (s) { return s.put(out.slice(0, 5), BR.reg); }); }).then(certs, function () { $('certM').textContent = '열지 못했습니다. 사진이나 PDF로 다시 넣어 주세요.'; });
  });
  $('paper').addEventListener('click', function (e) { var m = e.target.closest('.m'), t = e.target.closest('.c'); if (m) { var k = m.dataset.m; OM[k] = !mk(k); m.classList.toggle('y', OM[k]); m.setAttribute('aria-pressed', OM[k]); } else if (t) edit(t); });
  $('paper').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.classList.contains('c')) { e.preventDefault(); edit(e.target); } });
  $('eo').onclick = function () { keep(); shut(); }; $('en').onclick = next; $('ex').onclick = shut; $('ed').addEventListener('click', function (e) { if (e.target === this) shut(); }); document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('ed').hidden) shut(); });
  $('bk').onclick = function () { window.scrollTo({ top: 0, behavior: 'smooth' }); }; $('pdf').onclick = function () { save('savePdf'); }; $('png').onclick = function () { save('savePng'); }; $('prn').onclick = function () { save('print'); };
  $('zi').onclick = function () { zoom = Math.min(2, scale.z * 1.25); scale(); }; $('zo').onclick = function () { zoom = Math.max(.3, scale.z / 1.25); scale(); }; $('zf').onclick = function () { zoom = 0; scale(); };
  /* 777 — 먼저 무엇을 꺼낼지, 그다음 계약 종류 */
  $('outs').addEventListener('change', function (e) { var k = e.target.dataset.out; if (e.target.checked) delete OFF[k]; else OFF[k] = 1; tyView(); if (G && !$('out').hidden) { if (k === 'f20') summary(build()); if (k === 'pack') attach(G.q); attList(); redraw(); attList(); } });
  $('types').addEventListener('change', function (e) { TY = e.target.value; OV = {}; OM = {}; tyView(); who(); certPut(); if (G && !$('out').hidden) { summary(build()); redraw(); attList(); } });
  $('exF').addEventListener('change', function (e) { FSEL[fk()] = e.target.value; try { localStorage.setItem(FKEY[fk()], e.target.value); } catch (x) { } who(); again(); });
  function tyView() {
    var no = WHO === 'none' && OFF.f20;   /* 794 — 직거래이고 확인설명서를 뺐을 때: 양식 설명에서 '중개사 칸 있음'을 뺀다 */
    var X = isX(), has = X || !!window.KTS_TPL[TY] && TY !== 'lb'; $('exQ').hidden = !has; if (has) { document.querySelector('[name=exf][value=' + FSEL[fk()] + ']').checked = true; $('exT').textContent = (X ? '교환' : TY === 'sale' ? '매매' : '임대차') + '계약서 양식'; $('exP').textContent = X ? '당사자용' : '원본 양식'; $('exPs').textContent = X ? '쓰시던 양식 · 1장' : no ? '중개사 칸은 비워 둠 · 1장' : '중개사 칸 있음 · 1장'; $('exW').textContent = X ? '중개사용' : '새 양식'; $('exWs').textContent = no && !X ? '중개사 칸 없음 · 2장' : '중개사 칸 · 2장'; }
    var F = UF.T[TY]; [].forEach.call(document.querySelectorAll('#fm [data-t]'), function (x) { x.hidden = x.dataset.t.split(' ').indexOf(TY) < 0; });
    $('lPrice').textContent = F.price; $('lDep').textContent = F.dep; $('lBal').textContent = F.bal; $('lSign').textContent = F.sign; $('lLoan').textContent = isX() ? '이 물건 융자 (승계할 금액)' : '융자 (채권최고액)'; $('lWho').textContent = F.a + ' · ' + F.b + (TY === 'sale' || isX() ? ' · 융자' : '');
    [].forEach.call(document.querySelectorAll('.rA'), function (x) { x.textContent = F.a; }); [].forEach.call(document.querySelectorAll('.rB'), function (x) { x.textContent = F.b; });
    var n = !F.conf && !OFF.f20 ? F.n + ' 계약에는 확인설명서가 붙지 않아 계약서만 나옵니다.' : isX() ? '주소에는 ' + (TY === 'exA' ? '갑' : '을') + '인 내 쪽 물건을 넣으세요. 확인설명서는 그 물건 것이 나옵니다.' : ''; $('tyN').textContent = n; $('tyN').hidden = !n;
  }
  tyView();
  window.addEventListener('resize', function () { if (!$('out').hidden) scale(); });
  (function () { var d = new Date(), p = function (x) { return ('0' + x).slice(-2); }; $('signD').value = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); try { var b = JSON.parse(localStorage.getItem('kts_broker_v1') || 'null'); if (b && b.who) { WHO = b.who; BR = b.br; var ra = document.querySelector('[name=who][value=' + WHO + ']'); if (ra) ra.checked = true; if (WHO === 'none') { OFF.f20 = 1; document.querySelector('[data-out="f20"]').checked = false; } bShow(); tyView(); certs(); } } catch (e) { } who();
    var Q = new URLSearchParams(location.search), ty = Q.get('type'); if (UF.T[ty]) { TY = ty; document.querySelector('[name=ty][value=' + ty + ']').checked = true; tyView(); who(); }
    if (Q.get('from') === 'hb') try { PRE = JSON.parse(sessionStorage.getItem('kts_contract_prefill') || 'null'); if (PRE && PRE.length) { $('addr').value = PRE[0].addr; if (PRE.length > 1) { $('plN').hidden = false; $('plN').textContent = '5대 공부에서 담은 ' + PRE.length + '필지가 모두 들어갑니다.'; $('addr').readOnly = true; } } } catch (e) { }
    var q = new URLSearchParams(location.search).get('q'); if (q) $('addr').value = q; })();
  window.__unit = { won: won, han: han, fee: fee, kind: function () { return KIND; }, feeL: feeL, acq: acq, pages: pages };
})();
