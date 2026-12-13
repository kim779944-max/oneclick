/* ==========================================================================
   등기부 글자 → 6줄 요약 (020 · 2026-12-13)
   · PDF 글자는 이 기기 안에서만 읽는다(vendor/pdf.min.js). 사진은 사용자가 고른 경우에만 서버로 보내 글자로 바꾼다.
   · 「주요 등기사항 요약」이 붙어 있으면 그 부분(살아 있는 권리만)을 먼저 쓴다.
     없으면 본문에서 「n번…말소」로 지워진 순위를 빼고 센다.
   · 못 읽은 칸은 비우지 않고 「미확인」으로 남긴다.
   ========================================================================== */
(function (g) {
  'use strict';
  function won(s) { return +String(s).replace(/[^\d]/g, '') || 0 }
  function fmt(n) { if (!n) return '미확인'; var e = Math.floor(n / 1e8), m = Math.round(n % 1e8 / 1e4); return (e ? e.toLocaleString() + '억' : '') + (m ? (e ? ' ' : '') + m.toLocaleString() + '만' : '') + '원' }
  function mask(n) { n = String(n || '').trim(); if (/주식회사|유한|은행|조합|공사|공단|법인|재단|종중|교회|금고|캐피탈|대부|\(주\)|㈜/.test(n)) return n; return n.length < 2 ? n : n.charAt(0) + n.slice(1).replace(/./g, '○') }
  function uniq(a) { return a.filter(function (x, i) { return x && a.indexOf(x) === i }) }
  var RISK = ['가압류', '압류', '가처분', '가등기', '예고등기', '신탁', '지상권', '지역권', '전세권', '임차권'];

  /* 본문을 순위번호 단위로 자른다 — 순위번호 뒤에 등기목적이 온다 */
  function entries(t) {
    var rx = /(?:^|\s)(\d{1,3}(?:-\d{1,3})?)\s+((?:[가-힣()]|\d{1,3}(?:-\d{1,3})?번)[가-힣()0-9번,\-·\s]{0,40}?(?:이전|보존|설정|말소|변경|경정|압류|가처분|가등기|개시결정|신탁|회복)(?:\s*등기)?(?:\s*(?:말소|회복|변경|경정|이전))?)/g, m, o = [];
    while ((m = rx.exec(t))) { if (o.length) o[o.length - 1].end = m.index; o.push({ no: m[1], what: m[2].replace(/\s+/g, ''), at: m.index, end: t.length }) }
    o.forEach(function (x) { x.txt = t.slice(x.at, x.end) });
    var dead = {};
    o.forEach(function (x) { if (/말소/.test(x.what)) (x.what.match(/\d{1,3}(?:-\d{1,3})?(?=번)|\d{1,3}(?=,)/g) || []).forEach(function (n) { dead[n] = 1 }) });
    return o.filter(function (x) { return !/말소/.test(x.what) && !dead[x.no] && !dead[x.no.split('-')[0]] });
  }
  function parse(raw) {
    var t = String(raw || '').replace(/[ \t \r\n]+/g, ' ').trim(), R = { ok: false, owner: '', cause: '', mort: [], mortSum: 0, seize: [], auction: '', other: [], live: '' };
    if (t.length < 30 || !/갑\s*구|을\s*구|소유권|등기/.test(t)) return R;
    R.ok = true;
    var sum = t.search(/주요\s*등기\s*사항\s*요약/), S = sum >= 0 ? t.slice(sum) : '', body = sum >= 0 ? t.slice(0, sum) : t;
    var eul = body.search(/【?\s*을\s*구\s*】?/), gap = eul >= 0 ? body.slice(0, eul) : body, ul = eul >= 0 ? body.slice(eul) : '';
    var A = entries(gap), B = entries(ul), both = A.concat(B);
    var own = A.filter(function (x) { return /소유권(이전|보존)/.test(x.what) && !/청구권|가등기/.test(x.what) }).pop();
    if (own) {
      var m = own.txt.match(/(?:소유자|공유자)\s+([가-힣A-Za-z()㈜]{2,20})/); if (m) R.owner = m[1];
      m = own.txt.match(/\d{4}년\s*\d{1,2}월\s*\d{1,2}일\s*(매매|증여|상속|협의분할에\s*의한\s*상속|신탁|임의경매로\s*인한\s*매각|강제경매로\s*인한\s*매각|공매|교환|판결|분할|현물출자|합병)/);
      R.cause = m ? m[1].replace(/\s+/g, ' ') : /보존/.test(own.what) ? '소유권보존' : '';
    }
    if (S) {
      var o = S.match(/([가-힣A-Za-z()㈜]{2,20})\s*\((?:소유자|공유자)\)/); if (o) R.owner = o[1];
      var i2 = S.search(/2\.\s*소유지분을\s*제외/), i3 = S.search(/3\.\s*\(?근\)?저당권/), s2 = i2 >= 0 ? S.slice(i2, i3 > i2 ? i3 : undefined) : '', s3 = i3 >= 0 ? S.slice(i3) : '';
      R.live = '요약본';
      pullMort(s3); pullRisk(s2 + ' ' + s3); if (/경매개시결정/.test(s2)) R.auction = (/강제/.test(s2) ? '강제' : '임의') + '경매개시결정';
    } else {
      R.live = '본문(말소된 순위 제외)';
      B.forEach(function (x) { if (/근?저당권설정/.test(x.what)) pullMort(x.txt) });
      both.forEach(function (x) { RISK.forEach(function (k) { if (x.what.indexOf(k) >= 0 && !(k === '압류' && /가압류/.test(x.what))) (/압류|가처분/.test(k) ? R.seize : R.other).push(k) }); if (/경매개시결정/.test(x.what)) R.auction = (/강제/.test(x.what) ? '강제' : '임의') + '경매개시결정' });
    }
    function pullMort(s) {
      var rx = /채권최고액\s*금?\s*([\d,]+)\s*원?/g, m; while ((m = rx.exec(s))) {
        var aft = s.slice(m.index, m.index + 160), who = aft.match(/근?저당권자\s+([가-힣A-Za-z()㈜]{2,24})/);
        R.mort.push({ won: won(m[1]), who: who ? who[1] : '' });
      }
    }
    function pullRisk(s) { var c = s.replace(/소유지분을\s*제외한\s*소유권에\s*관한\s*사항|\(근\)저당권\s*및\s*전세권\s*등/g, ''); RISK.forEach(function (k) { var n = (c.match(new RegExp(k === '압류' ? '(^|[^가])압류' : k, 'g')) || []).length; while (n-- > 0) (/압류|가처분/.test(k) ? R.seize : R.other).push(k) }) }
    R.mortSum = R.mort.reduce(function (a, x) { return a + x.won }, 0);
    return R;
  }
  function count(a) { return uniq(a).map(function (k) { return k + ' ' + a.filter(function (x) { return x === k }).length + '건' }).join(' · ') }
  function lines(R) {
    return [
      ['소유자', R.owner ? mask(R.owner) : '미확인'],
      ['등기 원인', R.cause || '미확인'],
      ['근저당', R.mort.length ? R.mort.length + '건 · ' + uniq(R.mort.map(function (x) { return mask(x.who) })).join(', ') : '읽은 범위에 없음'],
      ['채권최고액', R.mort.length ? '합계 ' + fmt(R.mortSum) : '—'],
      ['압류·처분제한', R.seize.length ? count(R.seize) : '읽은 범위에 없음'],
      ['경매·그 밖', [R.auction, count(R.other)].filter(Boolean).join(' · ') || '읽은 범위에 없음']
    ];
  }
  var pj = null;
  function lib() {
    if (pj) return pj;
    return pj = new Promise(function (res, rej) { var s = document.createElement('script'); s.src = '/rights/vendor/pdf.min.js'; s.onload = function () { g.pdfjsLib.GlobalWorkerOptions.workerSrc = '/rights/vendor/pdf.worker.min.js'; res(g.pdfjsLib) }; s.onerror = function () { pj = null; rej(new Error('lib')) }; document.head.appendChild(s) });
  }
  function pdfText(file) {
    return Promise.all([lib(), file.arrayBuffer()]).then(function (r) { return r[0].getDocument({ data: r[1], isEvalSupported: false, cMapUrl: '/rights/vendor/cmaps/', cMapPacked: true }).promise }).then(function (d) {
      var out = [], p = Promise.resolve();
      for (var i = 1; i <= Math.min(d.numPages, 40); i++) (function (i) { p = p.then(function () { return d.getPage(i) }).then(function (pg) { return pg.getTextContent() }).then(function (c) { out.push(c.items.map(function (x) { return x.str }).join(' ')) }) })(i);
      return p.then(function () { return out.join('\n') });
    });
  }
  g.KTS_DEED = { parse: parse, lines: lines, pdfText: pdfText, fmt: fmt, mask: mask };
})(typeof window !== 'undefined' ? window : globalThis);
