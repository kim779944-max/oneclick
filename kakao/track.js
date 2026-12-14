/* 029 — ?from=kakao_* 유입을 숫자로만 센다. 개인정보 0 · 실패하면 조용히 끝 */
(function () {
  'use strict';
  var OK = ['kakao_land', 'kakao_deed', 'kakao_mcp', 'kakao_slope', 'kakao_listing'], f = new URLSearchParams(location.search).get('from');
  if (OK.indexOf(f) < 0) return;
  try { if (sessionStorage.getItem('kts_from')) return; sessionStorage.setItem('kts_from', f); } catch (e) { return; }
  addEventListener('load', function () {
    var s = document.createElement('script'); s.src = '/shared/visit.js';
    s.onload = function () { try { window.KTSVisit.hit('p-' + f).catch(function () { }); } catch (e) { } };
    document.head.appendChild(s);
  });
})();
