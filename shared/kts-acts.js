/* KTS 공통 [저장 · 인쇄 · 나가기] (2026-12-24 대표님: "모든 화면마다 있어야 하고 자리는 안 차지하게")
   save(el, name): el 을 흰 종이 모양 사진(PNG)으로 내려받는다. html2canvas 는 처음 누를 때만 받는다.
   sheet(on): <body class="sheet"> — 인쇄와 저장이 같은 모양을 쓰게 하는 표시. 화면별 CSS 가 숨길 것을 정한다 */
(function (w) {
  'use strict';
  var lib = null;
  function load() {
    if (w.html2canvas) return Promise.resolve();
    return lib || (lib = new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = '/showcard/vendor/html2canvas.min.js'; s.onload = ok;
      s.onerror = function () { lib = null; no(new Error('lib')); }; document.head.appendChild(s);
    }));
  }
  function stamp() { var d = new Date(), z = function (n) { return String(n).padStart(2, '0'); }; return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()); }
  function file(n) { return String(n || '저장').replace(/[^0-9A-Za-z가-힣 ._-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) + '_' + stamp() + '.png'; }
  function sheet(on) { document.body.classList.toggle('sheet', on); }
  function save(el, name) {
    return load().then(function () {
      sheet(true);
      var h = el.scrollHeight || 1, k = Math.min(2, 15000 / h);   /* 폰 브라우저가 그릴 수 있는 높이를 넘지 않게 */
      return w.html2canvas(el, { backgroundColor: '#ffffff', scale: k, logging: false, windowWidth: document.documentElement.clientWidth });
    }).then(function (c) { sheet(false); return new Promise(function (ok, no) { c.toBlob(function (b) { b ? ok(b) : no(new Error('blob')); }, 'image/png'); }); })
      .then(function (b) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = file(name); document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 8000); return a.download; })
      .catch(function (e) { sheet(false); throw e; });
  }
  function print(name) { var t = document.title; sheet(true); if (name) document.title = file(name).replace(/\.png$/, ''); var back = function () { sheet(false); document.title = t; w.removeEventListener('afterprint', back); }; w.addEventListener('afterprint', back); w.print(); }
  w.KTSActs = { save: save, print: print };
})(window);
