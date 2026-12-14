/* 029 2호 — 등기부 글자 → 위험 신호 6개·보증금 안전율·낙찰가·유의사항. 등기부 내용은 이 기기 밖으로 나가지 않는다 */
(function (g) {
  'use strict';
  var K = g.KTSK, esc = K.esc, num = K.num, D = K.data, BASE = 'https://apis.data.go.kr/1613000/';
  var DEF = '0d89734b150bc7aa2fea54bfb25c64a1e5119fc2345dab1f047c39b84b810a3c';   /* bizcard/realtx.js 와 같은 내장 키 — 매매만 승인, 전월세는 미승인 */
  var T = { risk: '전세사기 위험 신호', safe: '보증금 안전율', sale: '경매 낙찰 안전선', tip: '핵심 유의사항' };
  function put(k, h) { K.set(k, '<h2>' + T[k] + '</h2>' + h); }
  function lib() { return g.KTS_DEED ? Promise.resolve() : new Promise(function (ok, no) { var s = document.createElement('script'); s.src = '/rights/deed-parse.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  function fmt(w) { var a = Math.abs(w), e = Math.floor(a / 1e8), m = Math.round(a % 1e8 / 1e4); if (m === 1e4) { e++; m = 0; } return (w < 0 ? '−' : '') + ([e ? num(e) + '억' : '', m ? num(m) + '만' : ''].filter(Boolean).join(' ') || '0') + '원'; }

  /* ---------- 시세 ---------- */
  function key() { var k = null; try { k = localStorage.getItem('kts_deep_txkey'); } catch (e) { } return k === null ? { k: DEF, own: false } : { k: k.trim().length < 30 ? '' : k.trim(), own: true }; }
  function month(op, k, lawd, ym) {
    return fetch(BASE + op + '/get' + op + '?serviceKey=' + (k.indexOf('%') >= 0 ? k : encodeURIComponent(k)) + '&LAWD_CD=' + lawd + '&DEAL_YMD=' + ym + '&numOfRows=1000&pageNo=1&_type=json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.response || !/^0+$/.test(j.response.header.resultCode)) throw new Error('key'); return [].concat(((j.response.body || {}).items || {}).item || []);
    });
  }
  function deals(op, k, lawd) {
    var yms = [], d = new Date(); for (var i = 0; i < 6; i++) { var m = new Date(d.getFullYear(), d.getMonth() - i, 1); yms.push('' + m.getFullYear() + ('0' + (m.getMonth() + 1)).slice(-2)); }
    var out = []; return yms.reduce(function (p, ym) { return p.then(function () { return month(op, k, lawd, ym); }).then(function (a) { out = out.concat(a); return K.wait(120); }); }, Promise.resolve()).then(function () { return out; });
  }
  function n(v) { return +String(v == null ? '' : v).replace(/[,\s]/g, '') || 0; }
  function span() { var d = new Date(), a = new Date(d.getFullYear(), d.getMonth() - 5, 1); function f(x) { return x.getFullYear() + '.' + ('0' + (x.getMonth() + 1)).slice(-2); } return f(a) + '~' + f(d); }
  /* 같은 동 + 면적 ±10% → 3건이 안 되면 같은 시·군·구로 넓히고, 넓혔다고 적는다 */
  function near(a, umd, area) {
    var s = a.filter(function (x) { return x.ar && Math.abs(x.ar - area) <= area * 0.1; }), t = s.filter(function (x) { return x.umd === umd; });
    return t.length >= 3 ? { a: t, where: umd } : s.length >= 3 ? { a: s, where: '같은 시·군·구' } : null;
  }
  function price(addr, kind, area) {
    var ky = key(), no = function (w) { return { why: w }; };
    if (!addr) return Promise.resolve(no('등기부만으로는 시세를 볼 수 없습니다 — 처음 화면에서 주소를 함께 넣어 주세요'));
    if (!ky.k) return Promise.resolve(no('실거래 열쇠가 없거나 한도를 넘었습니다'));
    if (kind === '연립·다세대') return Promise.resolve(no('연립·다세대 실거래는 아직 열쇠가 승인되지 않았습니다'));
    if (!area) return Promise.resolve(no('등기부에서 면적을 읽지 못했습니다'));
    return K.geo(addr).then(function (c) {
      var lawd = c.pnu.slice(0, 5), umd = (c.addr.match(/(\S+[동가리])\s+(?:산\s*)?\d/) || [])[1] || '', apt = kind === '아파트', sido = /^충청/.test(c.addr) ? '충' + c.addr.charAt(2) : c.addr.slice(0, 2), r = { sido: sido };
      if (!/^\d{5}$/.test(lawd)) return no('주소에서 법정동을 찾지 못했습니다');
      var rent = !ky.own ? Promise.resolve(null) : deals(apt ? 'RTMSDataSvcAptRent' : 'RTMSDataSvcSHRent', ky.k, lawd).then(function (a) {
        return near(a.filter(function (x) { return !n(x.monthlyRent) && n(x.deposit); }).map(function (x) { return { v: n(x.deposit) * 1e4, ar: n(apt ? x.excluUseAr : x.totalFloorAr), umd: String(x.umdNm || '').split(' ').pop() }; }), umd, area);
      }).catch(function () { return null; });
      return rent.then(function (h) {
        if (h) { r.rent = K.median(h.a.map(function (x) { return x.v; })); r.rn = h.a.length; r.rw = h.where; }
        return deals(apt ? 'RTMSDataSvcAptTrade' : 'RTMSDataSvcSHTrade', ky.k, lawd).then(function (a) {
          var s = near(a.filter(function (x) { return String(x.cdealType || '').trim() !== 'O'; }).map(function (x) { var ar = n(apt ? x.excluUseAr : x.totalFloorAr); return { v: n(x.dealAmount) * 1e4 / ar, ar: ar, umd: String(x.umdNm || '').split(' ').pop() }; }), umd, area);
          if (s) { r.sale = K.median(s.a.map(function (x) { return x.v; })) * area; r.sn = s.a.length; r.sw = s.where; }
        }).catch(function () { r.fail = true; });
      }).then(function () { return r.rent || r.sale ? r : Object.assign(r, no(r.fail ? '실거래 열쇠 또는 한도 문제로 받지 못했습니다' : '최근 6개월에 비슷한 면적의 거래가 3건이 안 됩니다')); });
    }).catch(function (e) { return no(e.message === 'addr' ? '주소를 찾지 못했습니다' : '지도·실거래 서버가 응답하지 않습니다'); });
  }

  /* ---------- 등기부 표제부에서 종류·면적(기기 안) ---------- */
  function facts(t) {
    t = t.replace(/\s+/g, ' '); var set = /집합건물|전유부분/.test(t), kind = set ? (/아파트/.test(t) ? '아파트' : '연립·다세대') : '단독·다가구', area = 0, m;
    if (set) { m = t.slice(Math.max(0, t.search(/전유부분/))).match(/([\d,]+(?:\.\d+)?)\s*(?:㎡|m²|제곱미터)/); area = m ? n(m[1]) : 0; }
    else { var h = t.split(/갑\s*구/)[0], rx = /층[^\d㎡]{0,14}([\d,]+(?:\.\d+)?)\s*㎡/g; while ((m = rx.exec(h))) area += n(m[1]); }
    return { kind: kind, area: area };
  }

  K.svc.deed = {
    frame: function () { return '<p class="q">등기부 1차 진단</p>' + Object.keys(T).map(function (k) { return '<div class="card" data-k="' + k + '"><h2>' + T[k] + '</h2><div class="big na">—</div>' + (k === 'risk' ? '<p class="s">이 기기 안에서 글자를 읽는 중…</p>' : '') + '</div>'; }).join(''); },
    run: function (i, live, spend) {
      var dep = i.dep, addr = i.addr;
      return lib().then(function () { return i.file ? g.KTS_DEED.pdfText(i.file).catch(function () { throw K.say('PDF를 열지 못했습니다 — 암호가 걸렸거나 손상된 파일일 수 있습니다. 글자를 복사해 붙여넣어 주세요'); }) : i.text; }).then(function (t) {
        var pdf = !!i.file; i.file = null; i.text = ''; if (!live()) return;
        if (pdf && t.replace(/\s/g, '').length < 30) throw K.say('글자를 읽지 못했습니다 — 등기부 원문에서 글자를 복사해 붙여넣어 주세요');
        var R = g.KTS_DEED.parse(t), F = facts(t); if (!R.ok || !/갑\s*구|을\s*구/.test(t)) throw K.say('등기부 글자로 보이지 않습니다 — 「갑구/을구」가 들어간 원문을 넣어 주세요');
        t = ''; spend();
        function has(k) { return R.other.filter(function (x) { return k.test(x); }).length; }
        var tr = has(/신탁/), ga = has(/가등기|예고등기/), etc = R.other.filter(function (x) { return !/신탁|가등기|예고등기/.test(x); });
        var sg = [
          ['선순위 근저당', R.mort.length, '근저당 ' + R.mort.length + '건 · 채권최고액 합계 ' + fmt(R.mortSum) + ' — 보증금보다 앞선 채권입니다'],
          ['가압류·압류', R.seize.length, '압류·가압류 ' + R.seize.length + '건 — 처분이 제한된 상태입니다'],
          ['신탁등기', tr, '신탁등기 — 집주인이 아니라 신탁회사와 계약해야 합니다'],
          ['경매개시결정', R.auction ? 1 : 0, esc(R.auction) + ' — 이미 경매 절차가 시작되었습니다'],
          ['가등기·예고등기', ga, '가등기·예고등기 — 소유권이 바뀔 수 있습니다'],
          ['위반건축물', null, '미확인 — 정부24 건축물대장 열람']
        ], cnt = sg.filter(function (x) { return x[1]; }).length;
        D.risks = cnt; K.state.risks = cnt;
        put('risk', '<div class="big ' + (cnt ? 'bad">위험' : 'na">주의') + ' <small>' + (cnt ? '신호 ' + cnt + '개' : '읽은 범위에 신호 없음 · 미확인 1개') + '</small></div><ul>' + sg.map(function (x) {
          return '<li><b class="' + (x[1] ? 'bad">있음' : x[1] === null ? 'na">미확인' : 'good">없음') + '</b><span>' + (x[1] || x[1] === null ? (x[1] === null ? x[0] + ' ' : '') + x[2] : x[0]) + '</span></li>';
        }).join('') + '</ul><p class="s">소유자 ' + (R.owner ? esc(g.KTS_DEED.mask(R.owner)) : '미확인') + ' · 읽은 기준: ' + esc(R.live) + (etc.length ? '<br>그 밖의 권리: ' + esc(etc.filter(function (x, i) { return etc.indexOf(x) === i; }).join('·')) : '') + '</p>');

        var tip = [];
        if (R.mort.length) tip.push('채권최고액은 실제 원금보다 큽니다(보통 110~120%) — 실제 원금은 은행에 확인해야 합니다.', '근저당 말소는 집주인이 상환해야 합니다 — 잔금일에 말소하는 조건을 계약서에 넣으세요.');
        if (tr) tip.push('신탁등기된 집은 집주인이 아니라 신탁회사와 계약해야 합니다. 신탁원부도 확인하세요.');
        if (R.seize.length || R.auction) tip.push('압류·경매가 걸린 집은 풀린 것을 등기부로 다시 확인하기 전에는 계약금을 보내지 마세요.');
        tip.push('전입신고·확정일자·점유를 갖추기 전에 설정된 권리는 내 보증금보다 앞섭니다.', '위반건축물 미확인 — 정부24 건축물대장을 확인하세요.', '등기부는 계약 직전과 잔금일에 다시 떼어 보세요.');
        put('tip', '<ol>' + tip.slice(0, 5).map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>');

        put('safe', '<div class="big na">—</div><p class="s">' + (addr ? '주변 실거래를 받는 중…' : '') + '</p>');
        return price(addr, F.kind, F.area).then(function (p) {
          if (!live()) return; var sf = 'unknown', h;
          if (p.rent) {
            var df = dep ? Math.round((dep / p.rent - 1) * 100) : 0; if (dep) sf = dep > p.rent ? 'high' : dep < p.rent ? 'low' : 'same';
            h = (dep ? '<div class="big ' + (df > 0 ? 'bad' : 'good') + '">주변보다 ' + (df === 0 ? '같은 수준' : Math.abs(df) + '% ' + (df > 0 ? '높음' : '낮음')) + '</div>' : '') + '<p>주변 전세 실거래 ' + p.rn + '건 · 중위 보증금 <b>' + fmt(p.rent) + '</b> (' + span() + ' · ' + esc(p.rw) + ')</p>' + (dep ? '<p>내 보증금 ' + fmt(dep) + '</p>' : '<p class="s">보증금을 넣으면 비교해 드립니다.</p>');
          } else if (p.sale) {
            var rt = dep ? dep / p.sale * 100 : 0; if (dep) sf = rt >= 80 ? 'high' : 'low';
            h = (dep ? '<div class="big ' + (rt >= 80 ? 'bad' : '') + '">전세가율 ' + rt.toFixed(0) + '% <small>' + (rt >= 80 ? '위험 신호' : '80% 미만') + '</small></div><p>내 보증금 ' + fmt(dep) + ' ÷ 추정 시세 ' + fmt(p.sale) + '</p>' : '<div class="big">추정 시세 ' + fmt(p.sale) + '</div><p class="s">보증금을 넣으면 전세가율을 계산해 드립니다.</p>') +
              '<p class="s">시세 = ' + F.kind + ' 매매 실거래 ' + p.sn + '건의 ㎡당 중위가 × ' + num(F.area, 2) + '㎡ (' + span() + ' · ' + esc(p.sw) + ' · 면적 ±10%). 전세 실거래는 받지 못해 매매 기준입니다.</p>' + (dep ? '<p class="s">80%는 일반적 참고 기준 · 법정 기준 아님</p>' : '');
          } else h = '<div class="big na">실거래 미확인</div><p class="s">' + p.why + '</p>';
          D.safety = K.state.safety = sf; put('safe', h);

          if (!p.sale) { put('sale', '<div class="big na">미확인</div><p class="s">시세를 확인하지 못해 계산하지 않았습니다.</p>'); return; }
          return fetch('/kakao/rates.json?v=20261214a').then(function (r) { return r.json(); }).catch(function () { return { rates: [] }; }).then(function (j) {
            if (!live()) return;
            var w = j.rates.filter(function (x) { return x.src && x.asof && x.area === p.sido && x.type === F.kind; })[0];
            if (!w) { put('sale', '<div class="big na">낙찰가율 미확인</div><p class="s">이 지역·유형의 평균 자료가 없습니다.</p>'); return; }
            var win = p.sale * w.rate / 100, left = win - R.mortSum - dep;
            put('sale', '<div class="big ' + (left < 0 ? 'bad' : 'good') + '">' + (dep ? (left < 0 ? fmt(left) + ' <small>부족(추정)</small>' : '+' + fmt(left) + ' <small>회수 여유(추정)</small>') : '예상 낙찰가 ' + fmt(win)) + '</div><p>예상 낙찰가 = 시세 ' + fmt(p.sale) + ' × ' + w.rate + '% = <b>' + fmt(win) + '</b></p><p>남는 돈 = 예상 낙찰가 − 선순위 채권최고액 ' + fmt(R.mortSum) + (dep ? ' − 내 보증금 ' + fmt(dep) : '') + ' = <b>' + fmt(left) + '</b></p>' +
              '<p class="s">' + esc(w.area) + ' ' + esc(w.type) + ' 낙찰가율 ' + w.rate + '% · ' + esc(w.asof) + ' · ' + esc(w.src) + '</p><p class="s">낙찰가율은 감정가 대비 과거 평균이고 경매 결과는 매번 다릅니다. 법원경매정보·감정평가서로 확인하세요.</p>');
          });
        });
      });
    }
  };
})(window);
