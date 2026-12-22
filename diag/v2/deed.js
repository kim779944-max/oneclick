/* =============================================================================
   diag/v2 — 등기부 글자 → 권리 요약 (기기 안 분석)
   · /diag/index.html 의 최신 KTS_DEED 규칙(순위번호 '번?'·근저당변경·임차권·요약본)을
     diag/v2 전용 파일로 옮겨 왔다. 다른 경로(/rights/, /diag/)는 건드리지 않는다.
   · PDF 글자는 이 기기 안에서만 읽는다(/rights/vendor/pdf.min.js, pdfjsLib).
     PDF.js 공식 문서(DocumentInitParameters): getDocument({data, isEvalSupported,
     cMapUrl(끝에 /), cMapPacked}) + GlobalWorkerOptions.workerSrc.
   · 파일·글자는 서버로 보내지 않고 분석 직후 화면에서 지운다.
   ============================================================================= */
(function (g) {
  'use strict';
  function nw(s) { return +String(s).replace(/[^\d]/g, '') || 0; }
  function fmt(n) { if (!n) return '미확인'; var e = Math.floor(n / 1e8), m = Math.round(n % 1e8 / 1e4); return (e ? e.toLocaleString() + '억' : '') + (m ? (e ? ' ' : '') + m.toLocaleString() + '만' : '') + '원'; }
  function mask(n) { n = String(n || '').trim(); if (/주식회사|유한|은행|조합|공사|공단|법인|재단|종중|교회|금고|캐피탈|대부|\(주\)|㈜/.test(n)) return n; return n.length < 2 ? n : n.charAt(0) + n.slice(1).replace(/./g, '○'); }
  function uniq(a) { return a.filter(function (x, i) { return x && a.indexOf(x) === i; }); }
  function count(a) { return uniq(a).map(function (k) { return k + ' ' + a.filter(function (x) { return x === k; }).length + '건'; }).join(' · '); }
  var RISK = ['가압류', '압류', '가처분', '가등기', '예고등기', '신탁', '지상권', '지역권', '전세권', '임차권'];

  function datesOf(s) { var a = [], m, rx = /(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/g; while ((m = rx.exec(s))) a.push(+m[1] * 10000 + +m[2] * 100 + +m[3]); return a; }
  function entries(t) {
    var rx = /(?:^|\s)(\d{1,3}(?:-\d{1,3})?)번?\s+((?:[가-힣()]|\d{1,3}(?:-\d{1,3})?번)[가-힣()0-9번,\-·\s]{0,40}?(?:주택임차권|상가건물임차권|임차권|전세권|지상권|이전|보존|설정|말소|변경|경정|압류|가처분|가등기|개시결정|신탁|회복)(?:\s*등기)?(?:\s*(?:말소|회복|변경|경정|이전))?)/g, m, o = [];
    while ((m = rx.exec(t))) { if (o.length) o[o.length - 1].end = m.index; o.push({ no: m[1], what: m[2].replace(/\s+/g, ''), at: m.index, end: t.length }); }
    o.forEach(function (x) { x.txt = t.slice(x.at, x.end); x.ds = datesOf(x.txt); });
    var dead = {};
    o.forEach(function (x) { if (/말소/.test(x.what)) (x.what.match(/\d{1,3}(?:-\d{1,3})?(?=번)|\d{1,3}(?=,)/g) || []).forEach(function (n) { dead[n] = 1; }); });
    return o.filter(function (x) { return !/말소/.test(x.what) && !dead[x.no] && !dead[x.no.split('-')[0]]; });
  }
  function parse(raw) {
    var t = String(raw || '').replace(/[ \t\u00a0\r\n]+/g, ' ').trim();
    var R = { ok: false, owner: '', cause: '', ownDate: 0, causeDate: 0, value: 0, mort: [], mortSum: 0, mortNa: false, lease: [], seize: [], auction: '', other: [], live: '', trust: 0, tax: 0, none: false };
    if (t.length < 30 || !/갑\s*구|을\s*구|소유권|등기/.test(t)) return R;
    R.ok = true;
    var sum = t.search(/주요\s*등기\s*사항\s*요약/), S = sum >= 0 ? t.slice(sum) : '', body = sum >= 0 ? t.slice(0, sum) : t;
    var eul = body.search(/【?\s*을\s*구\s*】?/), gap = eul >= 0 ? body.slice(0, eul) : body, ul = eul >= 0 ? body.slice(eul) : '';
    var A = entries(gap), B = entries(ul), both = A.concat(B);
    var own = A.filter(function (x) { return /소유권(이전|보존)/.test(x.what) && !/청구권|가등기/.test(x.what); }).pop();
    if (own) {
      var m = own.txt.match(/(?:소유자|공유자)\s+([가-힣A-Za-z()㈜]{2,20})/); if (m) R.owner = m[1];
      R.ownDate = own.ds[0] || 0;
      var c = own.txt.match(/(매매|증여|상속|협의분할에\s*의한\s*상속|신탁재산의처분|임의경매로\s*인한\s*매각|강제경매로\s*인한\s*매각|공매|교환|판결|분할|현물출자|합병)/);
      if (c) { R.cause = c[1].replace(/\s+/g, ' '); R.causeDate = own.ds[1] || own.ds[0] || 0; }
      else if (/보존/.test(own.what)) R.cause = '소유권보존';
      var v = own.txt.match(/거래가액\s*금?\s*([\d,]+)/); if (v) R.value = nw(v[1]);
    }
    function pullMort(s, ds) {
      var rx = /채권최고액\s*금?\s*([\d,]+)\s*원?/g, m;
      while ((m = rx.exec(s))) {
        var aft = s.slice(m.index, m.index + 160), who = aft.match(/근?저당권자\s+([가-힣A-Za-z()㈜]{2,24})/);
        R.mort.push({ won: nw(m[1]), who: who ? who[1] : '', date: ds[0] || 0 });
      }
    }
    function mortOf(list) {
      var by = {}, out = [];
      list.forEach(function (x) {
        var w = x.txt.match(/채권최고액\s*금?\s*([\d,]+)/), won = w ? nw(w[1]) : 0;
        if (/근?저당권설정/.test(x.what)) {
          var who = x.txt.match(/근?저당권자\s+([가-힣A-Za-z()㈜○]{2,24})/);
          var it = { won: won, who: who ? who[1] : '', date: x.ds[0] || 0, hist: won ? [won] : [] };
          by[x.no.split('-')[0]] = it; out.push(it);
        } else if (/근?저당권변경/.test(x.what) && won) {
          var tg = (x.what.match(/^(\d{1,3})번/) || [])[1] || x.no.split('-')[0], b = by[tg] || out[out.length - 1];
          if (b) { b.won = won; b.hist.push(won); }
        }
      });
      return out;
    }
    function leaseOf(list) {
      return list.filter(function (x) { return /임차권/.test(x.what); }).map(function (x) {
        var w = x.txt.match(/(?:임차보증금|보증금|전세금|채권최고액)\s*금?\s*([\d,]+)/);
        return { kind: /주택/.test(x.what) ? '주택임차권등기' : /상가/.test(x.what) ? '상가건물임차권등기' : '임차권등기', won: w ? nw(w[1]) : 0, date: x.ds[0] || 0 };
      });
    }
    function pullRisk(s) {
      var c = s.replace(/소유지분을\s*제외한\s*소유권에\s*관한\s*사항|\(근\)저당권\s*및\s*전세권\s*등/g, '');
      RISK.forEach(function (k) { var n = (c.match(new RegExp(k === '압류' ? '(^|[^가])압류' : k, 'g')) || []).length; while (n-- > 0) (/압류|가처분/.test(k) ? R.seize : R.other).push(k); });
    }
    if (S) {
      var o = S.match(/([가-힣A-Za-z()㈜]{2,20})\s*\((?:소유자|공유자)\)/); if (o) R.owner = o[1];
      var i2 = S.search(/\d\.\s*소유지분을\s*제외/), i3 = S.search(/\d\.\s*\(?근\)?저당권/), s2 = i2 >= 0 ? S.slice(i2, i3 > i2 ? i3 : undefined) : '', s3 = i3 >= 0 ? S.slice(i3) : '';
      R.live = '요약본';
      var E3 = entries(s3), M3 = mortOf(E3);
      if (M3.length) R.mort = M3; else pullMort(s3, []);
      pullRisk(s2 + ' ' + s3);
      R.lease = leaseOf(E3.length ? E3 : B);
      if (!/임차권/.test(s3)) R.lease.forEach(function () { R.other.push('임차권'); });
      if (/경매개시결정/.test(s2)) R.auction = (/강제/.test(s2) ? '강제' : '임의') + '경매개시결정';
    } else {
      R.live = '본문(말소된 순위 제외)';
      R.mort = mortOf(B); R.lease = leaseOf(B);
      R.mortNa = !R.none && (!R.mort.length || R.mort.some(function (x) { return !x.won; }));
      both.forEach(function (x) {
        RISK.forEach(function (k) { if (x.what.indexOf(k) >= 0 && !(k === '압류' && /가압류/.test(x.what))) (/압류|가처분/.test(k) ? R.seize : R.other).push(k); });
        if (/경매개시결정/.test(x.what)) R.auction = (/강제/.test(x.what) ? '강제' : '임의') + '경매개시결정';
      });
    }
    R.mortSum = R.mort.reduce(function (a, x) { return a + x.won; }, 0);
    R.none = /기록사항\s*없음/.test(t);
    R.trust = R.other.filter(function (x) { return x === '신탁'; }).length;
    R.tax = (ul.match(/국세|지방세|세무서|한국자산관리공사/g) || []).length;
    /* 목적이 두 글자인 항목(「3번 압류」)은 entries 앞글자 규칙에 빠질 수 있어 한 번 더 확인한다 */
    (function () {
      var rx = /(?:^|\s)\d{1,3}(?:-\d{1,3})?번?\s*(가압류|압류|가처분|가등기|예고등기|신탁|경매개시결정)(?=[\s,.]|$)/g, mm;
      while ((mm = rx.exec(t))) {
        var k = mm[1];
        if (k === '압류' || k === '가압류' || k === '가처분') { if (R.seize.indexOf(k) < 0) R.seize.push(k); }
        else if (k === '경매개시결정') { if (!R.auction) R.auction = (/강제/.test(t) ? '강제' : '임의') + '경매개시결정'; }
        else if (R.other.indexOf(k) < 0) R.other.push(k);
      }
    })();
    return R;
  }
  function lines(R) {
    return [
      ['소유자', R.owner ? mask(R.owner) : '미확인'],
      ['등기 원인', R.cause || '미확인'],
      ['근저당', R.mort.length ? R.mort.length + '건' + (R.mortSum ? ' · 채권최고액 합계 ' + fmt(R.mortSum) : ' · 채권최고액 미확인') : '읽은 범위에 없음'],
      ['채권최고액', R.mort.length ? (R.mortSum ? fmt(R.mortSum) : '미확인') : '—'],
      ['압류·처분제한', R.seize.length ? count(R.seize) : '읽은 범위에 없음'],
      ['경매·그 밖', [R.auction, count(R.other)].filter(Boolean).join(' · ') || '읽은 범위에 없음']
    ];
  }
  /* PDF 글자 읽기 — 이 기기 안(pdfjsLib). 파일은 서버로 보내지 않는다 */
  var pj = null;
  function lib() {
    if (pj) return pj;
    return pj = new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = '/rights/vendor/pdf.min.js';
      s.onload = function () { try { g.pdfjsLib.GlobalWorkerOptions.workerSrc = '/rights/vendor/pdf.worker.min.js'; res(g.pdfjsLib); } catch (e) { rej(e); } };
      s.onerror = function () { pj = null; rej(new Error('lib')); };
      document.head.appendChild(s);
    });
  }
  function pdfText(file) {
    return Promise.all([lib(), file.arrayBuffer()]).then(function (r) {
      return r[0].getDocument({ data: new Uint8Array(r[1]), isEvalSupported: false, cMapUrl: '/rights/vendor/cmaps/', cMapPacked: true }).promise;
    }).then(function (d) {
      var out = [], p = Promise.resolve(), n = Math.min(d.numPages, 40);
      for (var i = 1; i <= n; i++) (function (i) {
        p = p.then(function () { return d.getPage(i); }).then(function (pg) { return pg.getTextContent(); }).then(function (c) { out.push(c.items.map(function (x) { return x.str; }).join(' ')); });
      })(i);
      return p.then(function () { var t = out.join('\n'); try { d.destroy(); } catch (e) { } return t; });
    });
  }
  g.KTS_DEED = { parse: parse, lines: lines, pdfText: pdfText, fmt: fmt, mask: mask };
})(window);
