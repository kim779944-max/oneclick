/* ============================================================================
   KTS 공용 — 카카오톡 인앱 브라우저 안내 (PDF·이미지 저장 차단) · 691번
   ----------------------------------------------------------------------------
   각 앱 HTML 끝에 한 줄만 넣으면 동작한다:

   <script src="/shared/kakao-open.js?v=20261228a" defer></script>

   · 카카오톡 인앱(KAKAOTALK UA)에서만 동작한다 — 일반 크롬·사파리·PC 에서는
     아무것도 만들지 않는다(기존 화면 0% 간섭).
   · 화면 위에 딥네이비·오렌지 안내 띠 (닫기 × 가능, 이 화면에서만):
       "카톡 안에선 PDF·이미지 저장이 막혀요"
       - 안드로이드: [크롬으로 열기] → intent://… package=com.android.chrome … (실패하면 원래 주소)
       - 아이폰:     "⋯ → 다른 브라우저로 열기" 한 줄 + [주소 복사]
   · PDF·이미지(PNG) 저장은 a[download] · blob:/data: 링크 클릭을 지켜보다가
     (가로채지 않는다 — 기존 핸들러 그대로 동작) 짧은 토스트로
     "오른쪽 아래 ⋮ → 다른 브라우저로 열기" 를 알려 준다.
   · 카톡 안에서는 shared/pwa-install.js 의 하단 설치 띠(같은 '크롬으로 열기')가
     겹치지 않게 CSS 로만 잠근다(파일은 건드리지 않음).
   ========================================================================== */
(function (g) {
  'use strict';
  if (g.__KTS_KAKAO_OPEN_LOADED) return;
  g.__KTS_KAKAO_OPEN_LOADED = 1;

  var D = g.document;
  var UA = (g.navigator && g.navigator.userAgent) || '';
  if (!/KAKAOTALK/i.test(UA)) return;   /* 카톡이 아니면 여기서 끝 — DOM 손대지 않음 */

  var isAndroid = /Android/i.test(UA);
  var isIOS = /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/i.test(UA) && 'ontouchend' in D);
  var Z = 2147482400;   /* pwa-install 띠(2147482000)보다 위, 전체화면 미리보기보다는 아래 */

  function css() {
    if (D.getElementById('kko-css')) return;
    var st = D.createElement('style');
    st.id = 'kko-css';
    st.textContent = ''
      + '.kko-bar{position:fixed;left:0;right:0;top:0;z-index:' + Z + ';display:flex;align-items:center;gap:9px;'
      + 'box-sizing:border-box;padding:8px 10px calc(8px + env(safe-area-inset-top,0px));'
      + 'background:linear-gradient(180deg,#13253f,#0b1a31);color:#F3F6FA;'
      + 'border-bottom:1px solid rgba(255,107,0,.62);box-shadow:0 8px 22px rgba(0,0,0,.45);'
      + 'font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",Roboto,sans-serif;'
      + 'letter-spacing:-.2px;animation:kkoDown .24s ease-out;-webkit-tap-highlight-color:transparent}'
      + '.kko-bar *{box-sizing:border-box}'
      + '.kko-ic{flex:none;width:26px;height:26px;border-radius:50%;background:#FF6B00;color:#0A1224;'
      + 'font-size:15px;font-weight:900;line-height:26px;text-align:center;display:block}'
      + '.kko-tx{flex:1;min-width:0;line-height:1.25;word-break:keep-all;overflow-wrap:anywhere}'
      + '.kko-tx b{display:block;font-size:12.5px;font-weight:800;line-height:1.25}'
      + '.kko-tx span{display:block;font-size:11px;font-weight:500;color:#AFBDD0;line-height:1.3;margin-top:2px}'
      + '.kko-go{flex:none;display:inline-block;background:#FF6B00;color:#0A1224;border:0;border-radius:10px;'
      + 'padding:8px 11px;font-size:12px;font-weight:800;font-family:inherit;line-height:1.2;'
      + 'white-space:nowrap;text-decoration:none;cursor:pointer}'
      + '.kko-x{flex:none;background:transparent;border:0;color:#8FA0B8;font-size:20px;line-height:1;'
      + 'padding:4px 2px 4px 4px;font-family:inherit;cursor:pointer}'
      + '.kko-toast{position:fixed;left:50%;bottom:88px;transform:translate(-50%,14px);z-index:' + (Z + 1) + ';'
      + 'max-width:88%;box-sizing:border-box;padding:10px 14px;border-radius:12px;'
      + 'background:#0d1f3a;border:1px solid rgba(255,107,0,.7);color:#fff;'
      + 'font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",Roboto,sans-serif;'
      + 'font-size:12.5px;font-weight:700;line-height:1.4;text-align:center;word-break:keep-all;'
      + 'box-shadow:0 10px 26px rgba(0,0,0,.5);opacity:0;pointer-events:none;transition:opacity .18s,transform .18s}'
      + '.kko-toast.on{opacity:1;transform:translate(-50%,0)}'
      + '@keyframes kkoDown{from{transform:translateY(-110%)}to{transform:translateY(0)}}'
      + '@media print{.kko-bar,.kko-toast{display:none!important}}'
      /* 카톡 안에선 같은 '크롬으로 열기'가 두 개로 겹치지 않게 — pwa-install 하단 띠만 잠근다 */
      + 'html.kko-inapp .kts-pwa{display:none!important}';
    (D.head || D.documentElement).appendChild(st);
  }

  /* ---------- 토스트 ---------- */
  var toastEl = null, toastTimer = 0;
  function toast(msg) {
    try {
      if (!D.body) return;
      if (!toastEl) {
        toastEl = D.createElement('div');
        toastEl.className = 'kko-toast';
        toastEl.id = 'kkoToast';
        toastEl.setAttribute('role', 'status');
        toastEl.setAttribute('aria-live', 'polite');
        D.body.appendChild(toastEl);
      }
      toastEl.textContent = msg;
      toastEl.classList.add('on');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { if (toastEl) toastEl.classList.remove('on') }, 3200);
    } catch (e) {}
  }

  /* ---------- 다운로드 클릭 지켜보기 (가로채지 않음) ---------- */
  function isDownloadAnchor(a) {
    if (!a || a.nodeType !== 1 || a.tagName !== 'A') return false;
    if (a.hasAttribute('download')) return true;
    var h = a.getAttribute('href') || '';
    return /^(blob:|data:)/i.test(h);
  }
  function warnDownload() {
    toast(isIOS ? '⋯ → 다른 브라우저로 열기' : '오른쪽 아래 ⋮ → 다른 브라우저로 열기');
  }
  /* 저장 버튼은 보통 <a download> 를 만들어 .click() 을 부른다 — 원래 click 은 그대로 실행한다 */
  try {
    var apo = g.HTMLAnchorElement && g.HTMLAnchorElement.prototype;
    if (apo && apo.click) {
      var origClick = apo.click;
      apo.click = function () {
        try { if (isDownloadAnchor(this)) warnDownload() } catch (e) {}
        return origClick.apply(this, arguments);
      };
    }
  } catch (e) {}
  /* 화면에 실제로 붙은 a[download] 를 직접 누른 경우 */
  try {
    D.addEventListener('click', function (e) {
      try {
        var el = e.target;
        while (el && el.nodeType === 1 && el.tagName !== 'A') el = el.parentNode;
        if (isDownloadAnchor(el)) warnDownload();
      } catch (err) {}
    }, true);
  } catch (e) {}

  /* ---------- 주소 복사 (iOS) ---------- */
  function copyUrl(done) {
    var url = location.href;
    function fallback() {
      var ok = false;
      try {
        var ta = D.createElement('textarea');
        ta.value = url; ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
        D.body.appendChild(ta); ta.focus(); ta.select();
        try { ta.setSelectionRange(0, url.length) } catch (e) {}
        ok = D.execCommand('copy');
        ta.parentNode.removeChild(ta);
      } catch (e) { ok = false }
      done(ok);
    }
    try {
      if (g.navigator.clipboard && g.navigator.clipboard.writeText) {
        g.navigator.clipboard.writeText(url).then(function () { done(true) }, fallback);
      } else fallback();
    } catch (e) { fallback() }
  }

  /* ---------- 위쪽 안내 띠 ---------- */
  var bar = null, prevPadTop = null;

  function intentUrl() {
    var hostPath = location.host + (location.pathname || '/') + (location.search || '') + (location.hash || '');
    return 'intent://' + hostPath + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url='
      + encodeURIComponent(location.href) + ';end';
  }

  function restorePad() {
    if (prevPadTop === null) return;
    try { D.body.style.paddingTop = prevPadTop } catch (e) {}
    prevPadTop = null;
  }
  function closeBar() {
    if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
    bar = null;
    restorePad();
  }

  function buildBar() {
    if (bar || !D.body) return;
    var b = D.createElement('div');
    b.className = 'kko-bar';
    b.id = 'kkoBar';
    b.setAttribute('role', 'region');
    b.setAttribute('aria-label', '카카오톡 인앱 안내');

    var ic = D.createElement('span');
    ic.className = 'kko-ic'; ic.setAttribute('aria-hidden', 'true'); ic.textContent = '!';

    var tx = D.createElement('div');
    tx.className = 'kko-tx';
    var t1 = D.createElement('b'); t1.textContent = '카톡 안에선 PDF·이미지 저장이 막혀요';
    var t2 = D.createElement('span');
    tx.appendChild(t1); tx.appendChild(t2);

    var go;
    if (isAndroid) {
      t2.textContent = '크롬으로 열면 바로 저장돼요';
      go = D.createElement('a');
      go.className = 'kko-go'; go.id = 'kkoGo'; go.textContent = '크롬으로 열기';
      go.href = intentUrl();
      go.rel = 'noopener';
      go.addEventListener('click', function () {
        /* 크롬이 안 열리면 원래 페이지로 돌아온다 — 다시 누르면 아래 ⋮ 안내를 보여 준다 */
        setTimeout(function () { toast('크롬이 안 열리면 오른쪽 아래 ⋮ → 다른 브라우저로 열기') }, 1200);
      });
    } else if (isIOS) {
      t2.textContent = '⋯ → 다른 브라우저로 열기 (사파리)';
      go = D.createElement('button');
      go.className = 'kko-go'; go.id = 'kkoGo'; go.type = 'button'; go.textContent = '주소 복사';
      go.addEventListener('click', function () {
        copyUrl(function (ok) {
          if (ok) {
            go.textContent = '복사됨';
            toast('주소를 복사했어요 — 사파리에 붙여넣어 열어 주세요');
            setTimeout(function () { if (go) go.textContent = '주소 복사' }, 2200);
          } else {
            toast('주소를 복사하지 못했어요 — 주소창을 길게 눌러 복사해 주세요');
          }
        });
      });
    } else {
      t2.textContent = '⋮ → 다른 브라우저로 열기';
      go = D.createElement('button');
      go.className = 'kko-go'; go.id = 'kkoGo'; go.type = 'button'; go.textContent = '주소 복사';
      go.addEventListener('click', function () {
        copyUrl(function (ok) { toast(ok ? '주소를 복사했어요' : '주소를 복사하지 못했어요') });
      });
    }

    var x = D.createElement('button');
    x.className = 'kko-x'; x.type = 'button'; x.id = 'kkoX';
    x.setAttribute('aria-label', '닫기');
    x.innerHTML = '&times;';
    x.addEventListener('click', closeBar);

    b.appendChild(ic); b.appendChild(tx); b.appendChild(go); b.appendChild(x);
    D.body.appendChild(b);
    bar = b;

    /* 띠가 떠 있는 동안 첫 내용이 띠 밑에 깔리지 않게 그만큼 아래로 밀어 준다 */
    try {
      prevPadTop = D.body.style.paddingTop;
      var base = parseFloat(g.getComputedStyle(D.body).paddingTop) || 0;
      D.body.style.paddingTop = (base + b.offsetHeight) + 'px';
    } catch (e) { prevPadTop = null }
  }

  function boot() {
    try {
      css();
      D.documentElement.classList.add('kko-inapp');
      buildBar();
    } catch (e) {}
  }

  if (D.body) boot();
  else D.addEventListener('DOMContentLoaded', boot, { once: true });

  g.KTS_KAKAO_OPEN = {
    active: true,
    android: isAndroid,
    ios: isIOS,
    intent: isAndroid ? intentUrl() : '',
    warn: warnDownload,
    toast: toast,
    close: closeBar,
    state: function () { return { active: true, android: isAndroid, ios: isIOS, bar: !!bar, intent: isAndroid ? intentUrl() : '' } }
  };
})(window);
