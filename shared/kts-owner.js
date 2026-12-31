/* 732 (시야 2027-01-01) — 정식 토지·임야대장 PDF에서 소유자 이름·지분을 읽고, 주소·등록번호는 별표로 가려 보여 준다
   · 읽은 값은 화면에만 쓰고 어디에도 저장하지 않는다. 저장 단추는 가리지 않은 등본 원본을 준다 */
(function (w, d) {
  'use strict';
  var V = '/rights/vendor/', lib = null;
  function load() {
    return lib || (lib = new Promise(function (ok, bad) {
      function go() { w.pdfjsLib.GlobalWorkerOptions.workerSrc = V + 'pdf.worker.min.js'; ok(w.pdfjsLib); }
      if (w.pdfjsLib) return go(); var s = d.createElement('script'); s.src = V + 'pdf.min.js'; s.onload = go; s.onerror = function () { lib = null; bad(Error('pdf')); }; d.head.appendChild(s);
    }));
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function maskAddr(a) { var t = a.trim().split(/\s+/), o = []; while (t.length && o.length < 3 && /(특별시|광역시|특별자치시|특별자치도|도|시|군|구)$/.test(t[0])) o.push(t.shift()); return (o.join(' ') + ' *******').trim(); }
  var REG = /\d{6}-?[\d*]{7}/;
  function words(pg) {
    var H = pg.getViewport({ scale: 1 }).height;
    return pg.getTextContent().then(function (c) { return c.items.filter(function (i) { return i.str.trim(); }).map(function (i) { var h = Math.hypot(i.transform[2], i.transform[3]); return { t: i.str.trim(), x: i.transform[4], y: H - i.transform[5], w: i.width, h: h }; }); });
  }
  function join(L) { return L.sort(function (a, b) { return Math.abs(a.y - b.y) > 4 ? a.y - b.y : a.x - b.x; }).map(function (i) { return i.t; }).join(' ').replace(/\s+/g, ' ').trim(); }
  /* 한 쪽에서 소유자 줄과 가릴 글자를 찾는다. 자리는 A4 가로(842pt) 정부24 서식 기준 비율 */
  function scan(L, W) {
    var k = W / 842, all = L.map(function (i) { return i.t; }).join('').replace(/\s/g, ''), hide = L.filter(function (i) { return REG.test(i.t); }), own = [];
    if (/공유지연명부/.test(all)) {
      L.filter(function (i) { return /^\d{6}$/.test(i.t) && i.x < 100 * k; }).forEach(function (s) {
        var B = L.filter(function (i) { return Math.abs(i.y - s.y) < 14 * k; }), A = B.filter(function (i) { return i.x > 270 * k && i.x < 612 * k; }), sh = B.filter(function (i) { return i.x > 186 * k && i.x < 276 * k; });
        var N = B.filter(function (i) { return i.x >= 612 * k && !REG.test(i.t) && !/^[\d*-]+$/.test(i.t); });
        hide = hide.concat(A); if (N.length) own.push({ name: join(N), share: join(sh).replace(/\s/g, ''), addr: maskAddr(join(A)) });
      });
      return { kind: 'share', own: own, hide: hide, bad: !own.length };
    }
    if (/(토지|임야)대장/.test(all)) {
      var C = L.filter(function (i) { return /^\(\d+\)/.test(i.t) && i.x > 340 * k && i.x < 472 * k; });
      C.forEach(function (c) {
        var N = L.filter(function (i) { return Math.abs(i.y - c.y) < 6 * k && i.x > 472 * k && i.x < 718 * k; }), A = L.filter(function (i) { return i.y < c.y - 8 * k && i.y > c.y - 26 * k && i.x > 472 * k; });
        hide = hide.concat(A); if (N.length) own.push({ name: join(N), share: '', addr: maskAddr(join(A)) });
      });
      /* 자리가 어긋나도 주소처럼 생긴 글자는 한 번 더 거른다 */
      hide = hide.concat(L.filter(function (i) { return hide.indexOf(i) < 0 && i.x > 472 * k && i.y > 160 * k && i.y < 345 * k && /[시군구읍면동리로길]\s?.*\d/.test(i.t); }));
      return { kind: 'land', own: own.slice(-1), hide: hide, bad: !C.length };   /* 마지막 줄이 지금 소유자 */
    }
    return { kind: '', own: [], hide: hide };
  }
  function open(buf) { return load().then(function (p) { return p.getDocument({ data: new Uint8Array(buf.slice(0)), isEvalSupported: false, cMapUrl: V + 'cmaps/', cMapPacked: true }).promise; }).then(function (doc) { var P = [], q = Promise.resolve(); for (var n = 1; n <= doc.numPages; n++) (function (n) { q = q.then(function () { return doc.getPage(n); }).then(function (pg) { return words(pg).then(function (L) { var s = scan(L, pg.getViewport({ scale: 1 }).width); s.pg = pg; P.push(s); }); }); })(n); return q.then(function () { return P; }); }); }
  function owners(P) { var s = [], l = []; P.forEach(function (p) { if (p.kind === 'share') s = s.concat(p.own); else l = l.concat(p.own); }); return s.length ? s : l; }
  function read(buf) { return open(buf).then(owners); }
  function table(rows) {   /* rows = [{lot, own:[…]}] */
    return '<div style="overflow-x:auto"><table class="ow"><tr><th>지번</th><th>소유자</th><th>지분</th><th>주소</th><th>등록번호</th></tr>' + rows.map(function (r) {
      return r.own.length ? r.own.map(function (o) { return '<tr><td>' + esc(r.lot) + '</td><td>' + esc(o.name) + '</td><td>' + esc(o.share || (/외\s*\d+\s*인/.test(o.name) ? '등본 확인' : '단독')) + '</td><td>' + esc(o.addr) + '</td><td>******-*******</td></tr>'; }).join('') : '<tr><td>' + esc(r.lot) + '</td><td colspan="4">자동으로 읽지 못했어요. 등본에서 확인해 주세요.</td></tr>';
    }).join('') + '</table></div>';
  }
  function save(buf, name) { var a = d.createElement('a'); a.href = URL.createObjectURL(new Blob([buf], { type: 'application/pdf' })); a.download = name + '.pdf'; d.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 9000); }
  /** 가린 미리보기. 가릴 자리를 못 찾은 대장은 화면에 띄우지 않는다 */
  function show(buf, name, isLedger) {
    var el = d.createElement('div'), z = 1, last = d.activeElement; el.className = 'owv'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '서류 미리보기');
    el.innerHTML = '<div class="owb"><button class="b2" data-a="x">← 뒤로</button><button class="b2" data-a="m" aria-label="작게">−</button><button class="b2" data-a="p" aria-label="크게">+</button><button class="b2 o" data-a="s">원본 저장</button></div><p class="m" style="margin:10px 14px">' + (isLedger ? '화면에서는 주소와 등록번호를 별표로 가렸어요. 저장하면 등본 원본이 그대로 나와요.' : '저장하면 등본 원본이 그대로 나와요.') + '</p><div class="owp">불러오는 중…</div>';
    d.body.appendChild(el); var box = el.querySelector('.owp'); el.querySelector('button').focus();
    function close() { d.removeEventListener('keydown', key); el.remove(); if (last && last.isConnected) last.focus(); }
    function key(e) { if (e.key === 'Escape') close(); }
    d.addEventListener('keydown', key);
    function size() { Array.prototype.forEach.call(box.children, function (c) { c.style.width = z * 100 + '%'; }); }
    el.addEventListener('click', function (e) { var a = e.target.getAttribute('data-a'); if (a === 'x') close(); if (a === 's') save(buf, name); if (a === 'm') { z = Math.max(1, z - .4); size(); } if (a === 'p') { z = Math.min(4, z + .4); size(); } });
    return open(buf).then(function (P) {
      if (isLedger && P.some(function (p) { return p.bad || !p.kind; })) { box.textContent = '가릴 자리를 자동으로 찾지 못했어요. 원본 저장을 눌러 확인해 주세요.'; return false; }
      box.textContent = ''; var S = 2, q = Promise.resolve();
      P.forEach(function (p) { q = q.then(function () { var v = p.pg.getViewport({ scale: S }), c = d.createElement('canvas'), x = c.getContext('2d'); c.width = v.width; c.height = v.height;
        return p.pg.render({ canvasContext: x, viewport: v }).promise.then(function () {
          if (isLedger) p.hide.forEach(function (i) { x.fillStyle = '#fff'; x.fillRect((i.x - 1) * S, (i.y - i.h * .95) * S, (i.w + 2) * S, i.h * 1.22 * S); x.fillStyle = '#111'; x.font = i.h * S + 'px sans-serif'; x.fillText(REG.test(i.t) ? '******-*******' : '*******', i.x * S, (i.y + i.h * .1) * S, i.w * S); });
          box.appendChild(c); }); }); });
      return q.then(size).then(function () { return true; });
    }).catch(function () { box.textContent = '미리보기를 열지 못했어요. 원본 저장을 눌러 주세요.'; return false; });
  }
  w.KTSO = { read: read, show: show, table: table, save: save };
})(window, document);
