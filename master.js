/* =============================================================================
   KTS 원클릭 — 대표님 전용 마스터 모드
   -----------------------------------------------------------------------------
   · 일반 손님: 이 파일이 있어도 아무 일도 일어나지 않습니다.
     (플래그가 꺼져 있으면 기존 무료/유료 한도·이용권 창이 그대로 동작)
   · PIN을 넣은 기기에서만 마스터 표시가 저장되어, 전 상품이 횟수 제한·이용권 창 없이 열립니다.
   · 034(2026-12-18) — PIN 값은 이 파일·저장소에 두지 않습니다.
     ① 서버 정본: POST /api/master {pin} (Cloudflare 환경변수 MASTER_PIN, 5회/10분 제한) → 받은 token 만 저장
     ② 서버가 없는 곳(GitHub Pages·환경변수 미등록)에서는 '가림값(소금+반복 해시)' 비교로 폴백 · 이 기기 5회/10분 잠금
     ③ KTS.masterPin 전역 노출은 없앴습니다.
   · 이 파일은 화면 틀을 바꾸지 않습니다. 마스터일 때 이용권 코드 입력창(.unlock)과
     PRO 잠금 표시(.lk)만 감춥니다.
   ============================================================================= */
(function (w, d) {
  'use strict';
  var KEY = 'kts_master', TOK = 'kts_master_tok', FAIL = 'kts_master_fail';
  var SALT = 'kts-034', HASH = '0c6a6d27';
  var MARK = 'm1:' + HASH;
  var MAX_FAIL = 5, WIN = 10 * 60e3;
  var API = (/pages\.dev$/.test(w.location.hostname) ? '' : 'https://oneclick-4ex.pages.dev') + '/api/master';

  /* 가림값 — 같은 글자면 같은 값. 원래 PIN 으로 되돌리는 용도가 아니다 */
  function mask(s) {
    var x = 0x811c9dc5, t = SALT + ':' + s;
    for (var r = 0; r < 2000; r++) {
      for (var i = 0; i < t.length; i++) { x ^= t.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; }
      t = x.toString(16) + ':' + s;
    }
    return ('0000000' + x.toString(16)).slice(-8);
  }
  function digits(c) { return String(c == null ? '' : c).replace(/\D/g, '').slice(0, 12); }
  function get(k) { try { return w.localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { v == null ? w.localStorage.removeItem(k) : w.localStorage.setItem(k, v); } catch (e) {} }

  function read() {
    var v = get(KEY);
    if (!v) return false;
    if (v === MARK) return true;
    /* 옛 저장값(034 이전)은 한 번 확인 후 새 표시로 바꿔 둔다 */
    if (mask(digits(v)) === HASH) { set(KEY, MARK); return true; }
    return false;
  }
  function failState() {
    var o = null; try { o = JSON.parse(get(FAIL) || 'null'); } catch (e) { o = null; }
    if (!o || !(o.until > Date.now())) o = { n: 0, until: 0 };
    return o;
  }
  function addFail() {
    var o = failState(); o.n += 1; if (!o.until) o.until = Date.now() + WIN;
    set(FAIL, JSON.stringify(o));
    return o;
  }
  function on() {
    set(KEY, MARK); set(FAIL, null);
    w.KTS_MASTER = true;
    paint(document, true); boot();
    try { d.dispatchEvent(new w.CustomEvent('kts:master', { detail: { on: true } })); } catch (e) {}
  }
  /* 이 기기에서 비교(서버가 없을 때) — {ok, code, left, wait} */
  function local(code) {
    var f = failState();
    if (f.n >= MAX_FAIL) return { ok: false, code: 'locked', left: 0, wait: Math.ceil((f.until - Date.now()) / 1000), via: 'local' };
    if (code && mask(code) === HASH) { on(); return { ok: true, via: 'local' }; }
    f = addFail();
    var left = Math.max(0, MAX_FAIL - f.n);
    return { ok: false, code: left ? 'bad_pin' : 'locked', left: left, wait: left ? 0 : Math.ceil(WIN / 1000), via: 'local' };
  }
  function server(code) {
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: code }) })
      .then(function (r) { return r.json().catch(function () { return null; }); })
      .catch(function () { return null; });
  }

  w.KTS_MASTER = read();
  w.KTS = w.KTS || {};
  w.KTS.isMaster = function () { return !!w.KTS_MASTER; };
  /* 동기(옛 호출부 admin·홈·ops) — 이 기기 비교로 바로 답하고, 서버가 있으면 뒤에서 token 을 받아 둔다 */
  w.KTS.setMaster = function (code) {
    var c = digits(code), r = local(c);
    if (r.ok) server(c).then(function (j) { if (j && j.ok && j.token) set(TOK, j.token); });
    return !!r.ok;
  };
  /* 비동기(새 호출부) — 서버가 답하면 서버가 정본, 서버가 없으면 이 기기 비교 */
  w.KTS.verifyMaster = function (code) {
    var c = digits(code);
    var f = failState();
    if (f.n >= MAX_FAIL) return Promise.resolve({ ok: false, code: 'locked', left: 0, wait: Math.ceil((f.until - Date.now()) / 1000), via: 'local' });
    return server(c).then(function (j) {
      if (j && j.ok && j.token) { set(TOK, j.token); on(); return { ok: true, via: 'server' }; }
      if (j && (j.code === 'bad_pin' || j.code === 'locked')) { if (j.code === 'locked') set(FAIL, JSON.stringify({ n: MAX_FAIL, until: Date.now() + WIN })); else addFail(); j.via = 'server'; return j; }
      return local(c);
    });
  };
  w.KTS.clearMaster = function () {
    set(KEY, null); set(TOK, null);
    w.KTS_MASTER = false;
    paint(document, false);
    try { d.dispatchEvent(new w.CustomEvent('kts:master', { detail: { on: false } })); } catch (e) {}
  };

  var CSS = '.unlock,.lk{display:none!important}' +
            'html[data-master] .kts-master-hide{display:none!important}';

  function paint(doc, on) {
    var el = doc.documentElement;
    if (!el) return;
    if (on) el.setAttribute('data-master', '1'); else el.removeAttribute('data-master');
  }

  function boot() {
    if (w.KTS_MASTER && !d.getElementById('kts-master-style')) {
      try {
        var st = d.createElement('style');
        st.id = 'kts-master-style';
        st.textContent = CSS;
        (d.head || d.documentElement).appendChild(st);
      } catch (e) {}
      paint(d, true);
    }
  }

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window, document);

/* 256 (2026-11-27) 방문 카운트 로더 — 한 번만 */
(function () {
  if (window.__ktsVisit || window.__ktsVisitLoader) return;
  window.__ktsVisitLoader = 1;
  var s = document.createElement('script');
  s.src = '/shared/visit.js?v=20261127a';
  s.async = true;
  (document.head || document.documentElement).appendChild(s);
})();
