/* KTS 원클릭 — 앱별 방문수 한 줄 (454 · 2026-12-08)
   <script src="/shared/visit-kv.js" data-app="slope" defer></script>
   · 손님 방문만 센다: ?admin=1 · /ceo/ · /ops/ · 로컬호스트 · 봇은 보내지 않는다(서버도 한 번 더 거른다).
   · 같은 앱은 30분에 한 번만(sessionStorage) · 실패해도 화면에 아무것도 쓰지 않는다. */
(function () {
  try {
    var s = document.currentScript, app = (s && s.getAttribute('data-app')) || 'home';
    var h = location.hostname, p = location.pathname, q = location.search;
    if (/^(localhost|127\.0\.0\.1)$/.test(h) || /[?&]admin=1/.test(q) || /^\/(ceo|ops)\//.test(p) || /bot|crawl|spider|preview|headless/i.test(navigator.userAgent)) return;
    try { if (localStorage.getItem('kts_admin') === '1') return; } catch (e) {}
    var k = 'kts_vkv_' + app, now = Date.now(), last = 0;
    try { last = +sessionStorage.getItem(k) || 0; } catch (e) {}
    if (now - last < 30 * 60 * 1000) return;
    try { sessionStorage.setItem(k, String(now)); } catch (e) {}
    var api = /pages\.dev$/.test(h) ? '/api/visit' : 'https://oneclick-4ex.pages.dev/api/visit';
    fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ app: app, path: p }), keepalive: true, credentials: 'omit' }).catch(function () {});
  } catch (e) {}
})();
