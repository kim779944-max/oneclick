/* 통화 녹취록 — 글 다루는 규칙(순수 함수). 114 · 2026-12-26 시야
   · 요약은 통화에 나온 문장만 골라 온다. 없는 말을 지어내지 않는다. */
(function (g) {
  'use strict';
  var digits = function (s) { return String(s || '').replace(/\D/g, ''); };
  var pad = function (n) { return ('0' + n).slice(-2); };
  function phoneFmt(s) { var d = digits(s).replace(/^82/, '0'); return d.length === 11 ? d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7) : d.length === 10 && d.slice(0, 2) === '02' ? '02-' + d.slice(2, 6) + '-' + d.slice(6) : d.length === 10 ? d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6) : d.length === 9 ? '02-' + d.slice(2, 5) + '-' + d.slice(5) : d; }

  /* 파일 이름 → 누구·언제. 예) 통화 녹음 김사장_261226_152256.m4a · 통화 녹음 01012345678_261226_152256.m4a */
  function parseName(name, mtime) {
    var s = String(name || '').normalize('NFC').replace(/\.[A-Za-z0-9]{2,4}$/, ''), at = 0;
    s = s.replace(/(?:^|[_\s-])(20)?(\d{2})(\d{2})(\d{2})[_\s-]?(\d{2})(\d{2})(\d{2})?(?!\d)/, function (m, c, y, mo, d, h, mi, se) {
      if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31 || +h > 23 || +mi > 59) return m;
      at = new Date(2000 + +y, +mo - 1, +d, +h, +mi, +(se || 0)).getTime(); return ' ';
    });
    var ph = '', m = s.match(/(?:\+?82[-\s]?|0)\d{1,2}[-\s.]?\d{3,4}[-\s.]?\d{4}(?!\d)/);
    if (m) { ph = phoneFmt(m[0]); s = s.replace(m[0], ' '); }
    var nm = s.replace(/통화\s*녹음|음성\s*녹음|call\s*record(?:ing)?|recording|^call\b/ig, ' ').replace(/[_()[\]]+/g, ' ').replace(/\s+/g, ' ').trim();
    return { name: /[가-힣A-Za-z]/.test(nm) ? nm.slice(0, 40) : '', phone: ph, at: at || +mtime || Date.now() };
  }
  /* 손님관리(kts_crm_v1) 손님 중 누구인지 — 번호가 같거나, 이름이 똑같은 사람이 한 명뿐일 때만 */
  function findCustomer(list, name, phone) {
    list = list || []; var p = digits(phone), a;
    if (p.length >= 8) { a = list.filter(function (c) { return digits(c.phone).slice(-8) === p.slice(-8); }); if (a.length) return a[0]; }
    var n = String(name || '').replace(/\s+/g, ''); if (n.length < 2) return null;
    a = list.filter(function (c) { return String(c.name || '').replace(/\s+/g, '') === n; });
    return a.length === 1 ? a[0] : null;
  }
  /* 소리 자르기 — 말이 있는 자리만 골라 28초 안쪽 토막으로 나눈다. 한 토막에 긴 침묵이 끼면 뒷말을 빠뜨리기 때문이다.
     0.8초 넘게 조용하면 끊고, 앞뒤로 0.3초씩 여유를 둔다. 애매하게 작은 소리는 말로 친다(놓치는 것보다 낫다). */
  function cuts(pcm, sr) {
    var w = Math.round(sr * 0.05), N = Math.ceil(pcm.length / w), e = new Float32Array(N), i, k;
    for (i = 0; i < N; i++) { var q = 0, a = i * w, b = Math.min(pcm.length, a + w); for (k = a; k < b; k += 2) q += pcm[k] * pcm[k]; e[i] = Math.sqrt(q / ((b - a) / 2 || 1)); }
    var o = Array.from(e).sort(function (x, y) { return x - y; }), noise = o[Math.floor(N * 0.1)] || 0, top = o[Math.floor(N * 0.95)] || 0, th = Math.max(0.0008, Math.min(noise * 2.2, top * 0.12));
    var R = [], s = -1, last = -1;
    for (i = 0; i < N; i++) if (e[i] > th) { if (s < 0) s = i; else if (i - last > 16) { R.push([s, last + 1]); s = i; } last = i; }
    if (s >= 0) R.push([s, last + 1]);
    var out = [], max = 560;
    R.forEach(function (r) {
      if (r[1] - r[0] < 3) return; var x = r[0];
      while (r[1] - x > max) { var best = x + max, low = Infinity; for (var j = x + 360; j <= x + max - 4; j++) { var v = e[j] + e[j + 1] + e[j + 2] + e[j + 3]; if (v <= low) { low = v; best = j + 2; } } out.push([x, best]); x = best; }
      out.push([x, r[1]]);
    });
    var pad = Math.round(sr * 0.3);
    return out.map(function (r, n) { var p = n ? out[n - 1][1] * w : 0, q = n + 1 < out.length ? out[n + 1][0] * w : pcm.length; return [Math.max(p, r[0] * w - pad, 0), Math.min(q, r[1] * w + pad, pcm.length)]; });
  }
  function loud(pcm, a, b) { var w = 1600, top = 0; for (var i = a; i < b; i += w) { var q = 0, c = 0; for (var k = i; k < Math.min(b, i + w); k += 2) { q += pcm[k] * pcm[k]; c++; } top = Math.max(top, Math.sqrt(q / (c || 1))); } return top; }
  /* 글은 빠짐없이 둔다. 기계가 한 낱말을 끝없이 되풀이한 것만 접는다 */
  function clean(segs) {
    var out = [];
    (segs || []).forEach(function (x) {
      var t = String(x.x || '').replace(/\s+/g, ' ').replace(/(.{1,14}?)(?:[ ,.]*\1){7,}/g, '$1 $1 $1').trim();
      if (!t) return;
      if (out.length > 2 && out.slice(-3).every(function (o) { return o.x === t; })) return;
      var o = { t: Math.max(0, +x.t || 0), x: t }; if (x.miss) { o.miss = 1; o.a = x.a; o.b = x.b; } out.push(o);
    });
    return out;
  }
  function sentences(segs) {
    var out = [];
    (segs || []).forEach(function (s) { if (s.miss) return; String(s.x).split(/(?<=[.?!])\s+|(?<=(?:니다|어요|아요|에요|예요|세요|데요|네요|거든요|잖아요|게요|죠|까요))\s+/).forEach(function (t) { t = t.trim(); if (t.length > 3) out.push({ t: s.t, x: t.length > 120 ? t.slice(0, 118) + '…' : t }); }); });
    return out;
  }
  var MONEY = /\d[\d,.]*\s*(?:억|천만|백만|만\s*원|만원|천\s*원|만(?![가-힣])|원(?![가-힣]))|(?:[일이삼사오육칠팔구십]+)\s*억|보증금|월세\s*\d|\d+\s*에\s*\d+/;
  var WANT = /찾(?:고|는|아|으)|구하|구해|사고\s*싶|살\s*(?:만한|수)|팔(?:고|려|아|았|\s*거)|내놓|교환|예산|평\s*(?:이상|이하|정도|짜리)|\d\s*평|원하|필요(?:해|하|한)|조건|대출|융자|급매|(?:토지|땅|임야|창고|공장|상가|주택|아파트|빌라|건물|오피스텔|펜션|농지|전원).{0,12}(?:있|없|좋|찾|보)/;
  var PLACE = /[가-힣]{1,6}(?:시|군|구|읍|면|동|리)\s*(?:산\s*)?\d+(?:-\d+)?|[가-힣]{2,5}(?:시|군)\s+[가-힣]{1,6}(?:읍|면|동|리)/;
  var WHEN = /오늘|내일|모레|이번\s*주|다음\s*주|주말|[월화수목금토일]요일|\d+\s*일(?!\S*\s*전)|\d+\s*시|오전|오후|저녁|아침|이따|나중에|까지/;
  var ACT = /(?:보내|연락|전화|문자|알아보|알아봐|확인|준비|정리|방문|찾아|가져|만나|뵙|뵐|입금|계약|약속|잡|갈|올|드리)[가-힣\s]{0,8}(?:게요|겠|께요|기로|주세요|주시|하죠|합시다|할게|드릴|을게|봐요|봬요|보시죠|해요)/;
  function pick(ss, re, n, not) { var seen = {}, out = []; ss.forEach(function (s) { if (out.length < n && re(s.x) && !seen[s.x] && !(not && not[s.x])) { seen[s.x] = 1; out.push(s); } }); return out; }
  function summarize(segs) {
    var ss = sentences(segs), used = {};
    var todo = pick(ss, function (x) { return ACT.test(x) || (WHEN.test(x) && /게요|겠|기로|하죠|봬요|주세요/.test(x)); }, 6); todo.forEach(function (s) { used[s.x] = 1; });
    var money = pick(ss, function (x) { return MONEY.test(x); }, 6, used); money.forEach(function (s) { used[s.x] = 1; });
    var want = pick(ss, function (x) { return WANT.test(x) || PLACE.test(x); }, 6, used);
    return { by: 'rule', want: want, money: money, todo: todo };
  }
  function mask(t) {
    return String(t || '').replace(/\d{6}\s*[-–]?\s*[1-8]\d{6}/g, '[가림]').replace(/(?:\+?82[-\s]?|0)1\d[-\s.]?\d{3,4}[-\s.]?\d{4}/g, '[전화]').replace(/\d(?:[-\s.]?\d){8,}/g, '[가림]');
  }
  /* AI 요약에서 통화에 없는 숫자가 든 줄은 버린다 */
  function grounded(ai, full) {
    var have = {}; (String(full).replace(/(\d),(?=\d{3})/g, '$1').match(/\d+/g) || []).forEach(function (n) { have[+n] = 1; });
    var ok = function (x) { return typeof x === 'string' && x.trim() && (x.replace(/(\d),(?=\d{3})/g, '$1').match(/\d+/g) || []).every(function (n) { return have[+n]; }); };
    var f = function (a) { return (Array.isArray(a) ? a : []).filter(ok).slice(0, 6).map(function (x) { return { t: -1, x: x.trim().slice(0, 160) }; }); };
    ai = ai || {}; return { by: 'ai', head: ok(ai.head) ? ai.head.trim().slice(0, 120) : '', want: f(ai.want), money: f(ai.money), todo: f(ai.todo) };
  }
  function clock(s) { s = Math.max(0, Math.round(s || 0)); var h = Math.floor(s / 3600); return (h ? h + ':' + pad(Math.floor(s % 3600 / 60)) : Math.floor(s / 60)) + ':' + pad(s % 60); }
  function when(ts) { var d = new Date(ts); return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  var TITLE = [['todo', '약속·할 일'], ['want', '찾는 조건'], ['money', '금액']];
  function sumText(s) { var o = []; if (s && s.head) o.push(s.head); TITLE.forEach(function (k) { var a = (s && s[k[0]]) || []; if (a.length) o.push('[' + k[1] + '] ' + a.map(function (x) { return x.x; }).join(' / ')); }); return o.join('\n') || '눈에 띄는 조건·금액·약속이 없는 통화'; }
  function search(notes, q) {
    var ws = String(q || '').toLowerCase().split(/\s+/).filter(Boolean); if (!ws.length) return notes;
    return notes.filter(function (n) { var h = (n.name + ' ' + n.phone + ' ' + digits(n.phone) + ' ' + (n.segs || []).map(function (s) { return s.x; }).join(' ') + ' ' + sumText(n.sum)).toLowerCase(), hs = h.replace(/\s+/g, ''); return ws.every(function (w) { return h.indexOf(w) >= 0 || hs.indexOf(w) >= 0; }); });
  }
  var api = { digits: digits, phoneFmt: phoneFmt, parseName: parseName, findCustomer: findCustomer, cuts: cuts, loud: loud, clean: clean, sentences: sentences, summarize: summarize, mask: mask, grounded: grounded, clock: clock, when: when, TITLE: TITLE, sumText: sumText, search: search };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else g.CN = api;
})(typeof window !== 'undefined' ? window : globalThis);
