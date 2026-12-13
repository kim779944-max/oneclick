/* A4 확대 미리보기 — 배율·뒤로가기·PNG·PDF·인쇄 (020 권리분석 · 021 수지분석 공용)
   KTS_SHEET.init({paper:'#paper', name:function(){return '권리분석_…'}, back:'/rights/'}) */
(function (g) {
  'use strict';
  var Z = 1, O = null;
  function $(s) { return document.querySelector(s) }
  function toast(t) { var e = $('#svT'); e.textContent = t; e.className = 'on'; clearTimeout(toast.t); toast.t = setTimeout(function () { e.className = '' }, 3200) }
  function apply() { var p = $(O.paper); p.style.transform = 'scale(' + Z + ')'; var b = $('#svBox'); b.style.width = Math.floor(p.offsetWidth * Z) + 'px'; b.style.height = Math.ceil(p.offsetHeight * Z) + 'px'; $('#svZ').textContent = Math.round(Z * 100) + '%' }
  function fit() { Z = Math.min(1.3, ($('#svStage').clientWidth - 20) / $(O.paper).offsetWidth); apply() }
  function lib(src, name) {
    return g[name] ? Promise.resolve() : new Promise(function (r, j) { var s = document.createElement('script'); s.src = src; s.onload = r; s.onerror = function () { j(new Error('lib')) }; document.head.appendChild(s) });
  }
  function shot() {
    return lib('/v/lib/html2canvas.min.js', 'html2canvas').then(function () {
      if (document.activeElement) document.activeElement.blur();
      return g.html2canvas($(O.paper), { scale: 2, backgroundColor: '#ffffff', logging: false, windowWidth: 1280, onclone: function (d) { d.querySelector(O.paper).style.transform = 'none' } });
    });
  }
  function down(blob, name) { var a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u) }, 30000); toast(name + ' 저장했습니다') }
  function blob(c, t, q) { return new Promise(function (r, j) { c.toBlob(function (b) { b ? r(b) : j(new Error('blob')) }, t, q) }) }
  function fail() { toast('저장하지 못했습니다 — [인쇄]에서 「PDF로 저장」을 골라 주세요') }
  function png() { toast('그림을 만드는 중…'); return shot().then(function (c) { return blob(c, 'image/png') }).then(function (b) { down(b, O.name() + '.png') }).catch(fail) }
  function pdf() {
    toast('PDF를 만드는 중…');
    return Promise.all([shot(), lib('/v/ktspdf.js', 'KTS_PDF')]).then(function (r) {
      var c = r[0], ph = Math.round(c.width * 297 / 210), k = Math.max(1, Math.ceil((c.height - 8) / ph)), jobs = [];
      for (var i = 0; i < k; i++) jobs.push(page(c, i, ph));
      return Promise.all(jobs);
    }).then(function (pg) { down(g.KTS_PDF.build(pg), O.name() + '.pdf') }).catch(fail);
  }
  function page(c, i, ph) {
    var k = document.createElement('canvas'); k.width = c.width; k.height = ph;
    var x = k.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, k.width, ph); x.drawImage(c, 0, -i * ph);
    return blob(k, 'image/jpeg', .93).then(function (b) { return b.arrayBuffer() }).then(function (a) { return { bytes: new Uint8Array(a), w: k.width, h: ph } });
  }
  var CSS = 'body{margin:0;background:#0b1526;color:#e9effb;font-family:"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif}' +
    '#svBar{position:sticky;top:0;z-index:9;display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px 10px;background:#0f1c30;border-bottom:1px solid #22324e}' +
    '#svBar button,#svBar a{min-height:44px;min-width:44px;justify-content:center;padding:0 12px;border-radius:10px;border:1px solid #22324e;background:#0b1526;color:#e9effb;font-family:inherit;font-size:14px;font-weight:700;display:inline-flex;align-items:center;text-decoration:none;cursor:pointer}' +
    '#svBar .p{background:#ff6b00;border-color:#ff6b00;color:#1a0d02}#svBar i{flex:1}#svZ{min-width:46px;text-align:center;font-size:13px;color:#b9c7db}' +
    '#svH{margin:8px 12px 0;font-size:13px;color:#b9c7db}#svStage{overflow:auto;padding:10px}#svBox{margin:0 auto}' +
    '#svT{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);width:max-content;max-width:88vw;background:#ff6b00;color:#1a0d02;font-weight:700;font-size:14px;padding:11px 16px;border-radius:12px;opacity:0;pointer-events:none;transition:opacity .2s}#svT.on{opacity:1}';
  function init(o) {
    O = o;
    var st = document.createElement('style');
    st.textContent = CSS + o.paper + '{transform-origin:0 0;background:#fff;color:#111}@media print{@page{size:A4 portrait;margin:0}html,body{background:#fff}#svBar,#svH,#svT{display:none!important}#svStage{padding:0;overflow:visible}#svBox{width:auto!important;height:auto!important}' + o.paper + '{transform:none!important}}';
    document.head.appendChild(st);
    var bar = document.createElement('div'); bar.id = 'svBar';
    bar.innerHTML = '<a href="' + o.back + '">‹ 뒤로</a><button id="svM" aria-label="작게">−</button><span id="svZ"></span><button id="svP" aria-label="크게">+</button><button id="svF">맞춤</button><i></i><button id="svD" class="p">PDF 저장</button>' + (o.extra || '') + '<button id="svG">이미지</button><button id="svR">인쇄</button>';
    var h = document.createElement('p'); h.id = 'svH'; h.textContent = o.hint || '종이 위 글자를 누르면 그 자리에서 고칠 수 있습니다. 고친 내용은 저장·인쇄에 들어갑니다.';
    var stg = document.createElement('div'); stg.id = 'svStage';
    var bx = document.createElement('div'); bx.id = 'svBox'; stg.appendChild(bx);
    var p = $(o.paper); document.body.insertBefore(bar, document.body.firstChild); bar.after(h); h.after(stg); bx.appendChild(p);
    var t = document.createElement('div'); t.id = 'svT'; t.setAttribute('role', 'status'); document.body.appendChild(t);
    $('#svM').onclick = function () { Z = Math.max(.3, Z - .15); apply() };
    $('#svP').onclick = function () { Z = Math.min(3, Z + .15); apply() };
    $('#svF').onclick = fit; $('#svD').onclick = pdf; $('#svG').onclick = png; $('#svR').onclick = function () { g.print() };
    p.addEventListener('input', apply); g.addEventListener('resize', fit); fit();
  }
  g.KTS_SHEET = { init: init, toast: toast, down: down, fit: fit };
})(window);
