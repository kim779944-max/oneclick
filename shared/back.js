/* ==========================================================================
   KTS 공통 [← 뒤로] — 홈(index.html)을 뺀 모든 페이지 위에 한 줄로 붙는다 (317번)
   --------------------------------------------------------------------------
   · 이미 「← 쇼룸」 같은 뒤로 가기가 있는 페이지에는 겹쳐 붙이지 않는다.
   · 앱처럼 설치해 연 화면(standalone)에서는 감춘다.
   · 누르면: 같은 사이트에서 들어왔으면 브라우저 뒤로, 아니면 홈으로.
   ========================================================================== */
(function () {
  'use strict';
  function boot() {
    try {
      var path = location.pathname.replace(/\/+$/, '');
      if (path === '' || path === '/index.html' || path === '/index') return;   /* 홈은 제외 */
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return;
      if (document.documentElement.getAttribute('data-no-back') === '1') return;
      if (document.querySelector('.kts-bb')) return;
      try { if (window.top !== window.self && /^\/listing2\//.test(window.parent.location.pathname)) return; } catch (e) { }   /* 자동매물장 안에서 열리면 뒤로 단추가 이미 있다 */

      /* 이미 뒤로 가기가 있으면 두 줄이 되지 않게 그대로 둔다 */
      var nodes = document.querySelectorAll('a, button, .back');
      for (var i = 0; i < nodes.length && i < 120; i++) {
        var t = (nodes[i].textContent || '').replace(/\s+/g, ' ').trim();
        if (/^[←‹«]/.test(t) || t === '뒤로' || t === '뒤로가기') return;
      }

      var css = ''
        + '.kts-bb{position:sticky;top:0;z-index:2147483000;display:flex;align-items:center;gap:8px;'
        + 'height:38px;padding:0 10px;background:rgba(10,23,37,.96);'
        + '-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);'
        + 'border-bottom:1px solid rgba(255,255,255,.08);box-sizing:border-box;'
        + 'font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif}'
        + '.kts-bb button{display:inline-flex;align-items:center;gap:4px;height:27px;padding:0 11px 1px;'
        + 'border-radius:8px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);'
        + 'color:#eef3fb;font-size:12.8px;font-weight:800;letter-spacing:-.2px;cursor:pointer}'
        + '.kts-bb button:active{transform:translateY(1px);background:rgba(255,255,255,.12)}'
        + '.kts-bb .kts-bb-w{margin-left:auto;font-size:9.5px;font-weight:900;letter-spacing:.3px;color:#71829f}'
        + '.kts-bb .kts-bb-w i{font-style:normal;color:#c6a054}';
      var st = document.createElement('style');
      st.textContent = css;
      document.head.appendChild(st);

      var bar = document.createElement('div');
      bar.className = 'kts-bb';
      bar.setAttribute('role', 'navigation');
      bar.setAttribute('aria-label', '뒤로 가기');
      bar.innerHTML = '<button type="button">← 뒤로</button><span class="kts-bb-w">KTS <i>원클릭</i></span>';
      bar.querySelector('button').addEventListener('click', function () {
        var ref = '';
        try { ref = document.referrer || ''; } catch (e) { }
        if (history.length > 1 && (!ref || ref.indexOf(location.origin) === 0)) history.back();
        else location.href = '/';
      });
      document.body.insertBefore(bar, document.body.firstChild);
    } catch (e) { }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
