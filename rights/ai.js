/* AI 해설 — A단 결과(JSON)만 넘기고 정해진 네 칸만 받는다. 표에 없는 숫자가 든 문장은 버린다 (020) */
(function (g) {
  'use strict';
  var API = /pages\.dev$/.test(location.hostname) ? '/api/rights' : 'https://oneclick-4ex.pages.dev/api/rights';
  function payload(P, G) {
    var s = P.slope || {}, gate = {}, src = {};
    G.main.forEach(function (x) { gate[x.name] = x.v + ' — ' + x.why; src[x.name] = x.src });
    G.extra.forEach(function (x) { src[x.name] = x.src });
    return { jibun: P.short, area: G.plan, jimok: P.jimok || '', slopeMean: s.mean, over15: s.over15, over25: s.over25, dir: s.dir || '', zones: G.names.slice(0, 14), sanche: G.sanche, road: P.roadSide || '', gates: gate, src: src, unknown: G.unknown };
  }
  function nums(x) { return (String(x).replace(/(\d),(?=\d{3})/g, '$1').match(/\d+(?:\.\d+)?/g) || []).map(Number) }
  /* 문장 검사 — 넘긴 자료에 없는 숫자, 단정·보장 표현이 있으면 그 문장을 버린다 */
  function guard(data, doc) {
    var ok = {}; nums(JSON.stringify(data)).forEach(function (n) { ok[n] = 1; ok[Math.round(n * 10) / 10] = 1 });
    var cut = 0, bad = /보장|무조건|확실히|반드시 허가|허가가 (?:납니다|나옵니다)|(?:개발|건축|허가)(?:이|가)? (?:가능합니다|불가능합니다)/;
    function one(t) { return String(t || '').split(/(?<=[.!?다요])\s+(?=\S)|\n/).filter(function (s) { if (!s.trim()) return false; var b = nums(s).some(function (n) { return !ok[n] }) || bad.test(s); if (b) cut++; return !b }).join(' ').trim() }
    function list(a, n) { return (Array.isArray(a) ? a : []).map(one).filter(Boolean).slice(0, n) }
    var o = { head: one(doc.head), why: one(doc.why), look: list(doc.look, 3), next: list(doc.next, 3) };
    o.cut = cut; o.empty = !o.why && !o.look.length; return o;
  }
  function ask(P, G, ms) {
    var d = payload(P, G), ac = new AbortController(), tm = setTimeout(function () { ac.abort() }, ms || 8000);
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'explain', data: d }), signal: ac.signal }).then(function (r) { return r.json() }).then(function (j) {
      clearTimeout(tm); if (!j || !j.ok) throw new Error((j && j.code) || 'fail'); var o = guard(d, j.doc || {}); if (o.empty) throw new Error('guard'); return o;
    }, function (e) { clearTimeout(tm); throw e });
  }
  function deedPhoto(files) {
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'deed', files: files }) }).then(function (r) { return r.json() }).then(function (j) { if (!j || !j.ok || !j.text) throw new Error((j && j.code) || 'fail'); return j.text });
  }
  g.KTS_RIGHTS_AI = { ask: ask, payload: payload, guard: guard, deedPhoto: deedPhoto };
})(window);
