/* KTS_PRINT — 5대 서류 출력 공통 도구 (677)
   미리보기가 만든 A4 쪽 목록 하나를 PDF 저장 · 이미지(PNG) 저장 · 인쇄 세 길이 같이 쓴다. 외부로 보내는 것은 없다.
   쪽: { name, w, h, draw() → Promise<canvas>, doc }   doc: land|bldg|useplan|jijeok|jiga|deed|sum|law
   ※ draw() 가 준 캔버스는 쓰고 나면 비운다 — 화면에 걸어 둔 캔버스를 그대로 돌려주지 말 것 */
(function (g) {
  'use strict';
  var KEY = 'kts_docsel_v1', D = g.document;
  var DOCS = [{ key: 'deed', label: '⑤ 등기부' }, { key: 'land', label: '① 토지대장' }, { key: 'bldg', label: '② 건축물대장' }, { key: 'useplan', label: '③ 토지이용계획' }, { key: 'jijeok', label: '④ 지적도' }, { key: 'air', label: '⑥ 항공지도' }, { key: 'jiga', label: '개별공시지가' }, { key: 'sum', label: '묶음 요약 표' }];
  var NO_PDF = 'PDF를 만들지 못했습니다 — 이미지(PNG)로 저장해 주세요', NO_PNG = '이미지를 만들지 못했습니다 — [PDF 저장]을 이용해 주세요', NO_PRN = '인쇄 창을 열지 못했습니다 — [PDF 저장]을 받아 인쇄해 주세요';
  var HINT = '휴대폰은 [인쇄]를 누르면 시스템 인쇄 창이 열립니다 — 같은 와이파이의 무선 프린터가 목록에 보이면 골라 인쇄하고, 없으면 [PDF 저장]을 받아 프린터 앱에서 인쇄하세요. (아이폰: 공유 → 프린트)';

  /* ---------- 문서 고르기 ---------- */
  function all() { var o = {}; DOCS.forEach(function (d) { o[d.key] = true; }); return o; }
  function load() {
    var o = all();
    try { var v = JSON.parse(g.localStorage.getItem(KEY)); if (v && typeof v === 'object') DOCS.forEach(function (d) { if (v[d.key] === false) o[d.key] = false; }); } catch (e) { }
    return o;
  }
  function save(sel) { try { var o = {}; DOCS.forEach(function (d) { o[d.key] = sel[d.key] === true; }); g.localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { } }
  function shown(avail) { return DOCS.filter(function (d) { return avail[d.key] === true; }); }
  /* 이번 미리보기에 쓸 선택. 골라 둔 문서가 여기 하나도 없으면(예: 등기부만 골랐는데 등기부가 없는 땅) 있는 문서를 모두 켠다 — 기억된 선택은 건드리지 않는다 */
  function pick(sel, avail) {
    var o = {}, L = shown(avail), n = 0;
    DOCS.forEach(function (d) { o[d.key] = avail[d.key] === true && sel[d.key] === true; if (o[d.key]) n++; });
    if (!n) L.forEach(function (d) { o[d.key] = true; });
    return o;
  }
  function toggle(sel, avail, key, on) {   /* → 새 선택. 마지막 하나는 못 끈다(null) */
    var now = pick(sel, avail), next = Object.assign({}, sel);
    shown(avail).forEach(function (d) { next[d.key] = now[d.key]; });
    next[key] = !!on;
    return shown(avail).some(function (d) { return next[d.key]; }) ? next : null;
  }
  function filter(pages, sel, avail) {   /* 'law'(조서)는 여러 문서가 섞인 쪽 — 그리기 전에 표 단위로 이미 뺐다 */
    return (pages || []).filter(function (p) { return !p.doc || p.doc === 'law' || (sel[p.doc] === true && (!avail || avail[p.doc] === true)); });
  }
  /* 접히는 한 줄 + 체크박스. o: { sel, avail, single, change(sel), say } → { el, info(쪽수) } */
  function panel(o) {
    css();
    var el = D.createElement('details'), L = shown(o.avail), sel = o.sel; el.className = 'kpk';
    el.innerHTML = '<summary><b>⚙ 인쇄·저장할 문서 ▾</b><span role="status"></span></summary><div class="kpk-l">' + L.map(function (d) {
      return '<label><input type="checkbox" data-doc="' + d.key + '"><span>' + (d.key === 'sum' && o.single ? '5대 요약 표' : d.label) + '</span></label>';
    }).join('') + '</div>';
    function paint() { var p = pick(sel, o.avail); Array.prototype.forEach.call(el.querySelectorAll('input'), function (i) { i.checked = p[i.getAttribute('data-doc')]; }); return p; }
    el.addEventListener('change', function (e) {
      var k = e.target.getAttribute('data-doc'); if (!k) return;
      var n = toggle(sel, o.avail, k, e.target.checked);
      if (!n) { e.target.checked = true; (o.say || say)('최소 한 가지 문서는 골라야 합니다'); return; }
      sel = n; save(sel); paint(); o.change(sel);
    });
    paint();
    return { el: el, info: function (n) { var p = pick(sel, o.avail); el.querySelector('summary span').textContent = '총 ' + n + '쪽 · ' + L.filter(function (d) { return p[d.key]; }).length + '개 문서'; } };
  }

  /* ---------- 공통 ---------- */
  function css() {
    if (!D || D.getElementById('ktsPrintCss')) return; var s = D.createElement('style'); s.id = 'ktsPrintCss';
    s.textContent = '.kpk{flex:none;background:#0f1c30;color:#e9effb;border-top:1px solid #22324e;font-size:13px}.kpk summary{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px;padding:0 12px;cursor:pointer;list-style:none}.kpk summary::-webkit-details-marker{display:none}.kpk summary::after{content:none!important}.kpk summary b{font-weight:800}.kpk summary span{color:#b9c7db;font-size:12px;white-space:nowrap}'
      + '.kpk-l{display:flex;flex-wrap:wrap;gap:6px;padding:2px 12px 10px;max-height:34vh;overflow:auto}.kpk-l label{display:flex;align-items:center;gap:7px;min-height:44px;padding:0 12px;border:1px solid #22324e;border-radius:10px;font-weight:700;cursor:pointer}.kpk-l input{width:20px;height:20px;margin:0;accent-color:#ff6b00}'
      + '.kts-hint{flex:1 0 100%;margin:0;color:#b9c7db;font-size:11.5px;line-height:1.45;text-align:center;word-break:keep-all}@media(min-width:861px) and (pointer:fine){.kts-hint{display:none}}'
      + '.kpk-shot{position:fixed;left:-20000px;top:0;background:#fff}'
      + '@media print{.kpg{width:297mm;height:209.8mm;overflow:hidden;break-after:page;break-inside:avoid}.kpg.port{width:210mm;height:296.8mm}.kpg:last-child{break-after:auto}.kpg img{display:block;width:100%;height:100%}}';
    D.head.appendChild(s);
  }
  function say(t) {
    var e = D.createElement('div'); e.setAttribute('role', 'status'); e.textContent = t;
    e.style.cssText = 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:99999;max-width:86%;padding:11px 16px;border-radius:12px;border:1px solid #22324e;background:#0f1c30;color:#e9effb;font-size:13px';
    D.body.appendChild(e); setTimeout(function () { e.remove(); }, 4200);
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  /* 796 — 그림 압축은 뒤쪽 일꾼(worker)이 한다. toBlob 은 화면이 바쁘거나 가려지면 1초까지 밀린다. 일꾼을 못 쓰는 브라우저는 예전 방식 */
  /* 802 — 일꾼은 최대 셋. t 가 'pdf' 면 PDF 에 넣을 모양으로 줄인다: 글자·선 서류는 색표(64색)+무손실, 사진은 JPEG — 둘 중 작은 쪽 */
  function workerMain() {
    function pack(c, q) {
      var W = c.width, H = c.height, n = W * H, D = new Uint32Array(c.getContext('2d').getImageData(0, 0, W, H).data.buffer), N = new Uint32Array(4096), R = new Float64Array(4096), G = new Float64Array(4096), B = new Float64Array(4096), i, v, k, m;
      function jpg() { return c.convertToBlob({ type: 'image/jpeg', quality: q }).then(function (b) { return b.arrayBuffer(); }).then(function (a) { return { bytes: new Uint8Array(a) }; }); }
      if (typeof CompressionStream === 'undefined') return jpg();
      for (i = 0; i < n; i++) { v = D[i]; k = (v >> 4 & 15) << 8 | (v >> 12 & 15) << 4 | (v >> 20 & 15); N[k]++; R[k] += v & 255; G[k] += v >> 8 & 255; B[k] += v >> 16 & 255; }
      var U = [], E = [], M = new Uint8Array(4096), P = []; for (k = 0; k < 4096; k++) if (N[k]) { U.push(k); R[k] /= N[k]; G[k] /= N[k]; B[k] /= N[k]; E.push(1e9); }
      for (m = 0; m < 64; m++) {   /* 많이 쓰이고 지금 색표에서 먼 색부터 */
        var best = -1, bv = 0; for (i = 0; i < U.length; i++) { v = N[U[i]] * E[i]; if (v > bv) { bv = v; best = U[i]; } } if (best < 0 || bv < 1) break; P.push(best);
        for (i = 0; i < U.length; i++) { k = U[i]; v = (R[k] - R[best]) * (R[k] - R[best]) + (G[k] - G[best]) * (G[k] - G[best]) + (B[k] - B[best]) * (B[k] - B[best]); if (v < E[i]) { E[i] = v; M[k] = m; } }
      }
      var err = 0; for (i = 0; i < U.length; i++) err += E[i] * N[U[i]]; if (err / n > 24) return jpg();   /* 사진 */
      var O = new Uint8Array(n), pal = new Uint8Array(P.length * 3); P.forEach(function (k, i) { pal[i * 3] = Math.round(R[k]); pal[i * 3 + 1] = Math.round(G[k]); pal[i * 3 + 2] = Math.round(B[k]); });
      for (i = 0; i < n; i++) { v = D[i]; O[i] = M[(v >> 4 & 15) << 8 | (v >> 12 & 15) << 4 | (v >> 20 & 15)]; }
      return new Response(new Blob([O]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer().then(function (a) {
        var z = { bytes: new Uint8Array(a), pal: pal }; return a.byteLength < 200000 ? z : jpg().then(function (x) { return x.bytes.length < a.byteLength ? x : z; });
      });
    }
    onmessage = function (e) {
      var d = e.data, b = d.b, i = d.i;
      try { var c = new OffscreenCanvas(b.width, b.height); c.getContext('2d', { willReadFrequently: d.t === 'pdf' }).drawImage(b, 0, 0); b.close(); (d.t === 'pdf' ? pack(c, d.q) : c.convertToBlob({ type: d.t, quality: d.q })).then(function (r) { postMessage({ i: i, r: r }); }, function () { postMessage({ i: i }); }); } catch (x) { postMessage({ i: i }); }
    };
  }
  var ENC = null, encN = 0, encW = {};
  function encoder() {
    if (ENC !== null) return ENC; ENC = false;
    try {
      if (!g.OffscreenCanvas || !g.createImageBitmap || !g.Worker) return ENC;
      var u = g.URL.createObjectURL(new g.Blob(['(' + workerMain + ')()'], { type: 'text/javascript' })), L = [], n = Math.max(1, Math.min(3, ((g.navigator || {}).hardwareConcurrency || 2) - 1));
      for (var k = 0; k < n; k++) { var w = new g.Worker(u); w.onmessage = function (e) { var f = encW[e.data.i]; delete encW[e.data.i]; if (f) f(e.data.r || null); }; w.onerror = function () { var o = encW; encW = {}; ENC = false; Object.keys(o).forEach(function (k) { o[k](null); }); }; L.push(w); }
      ENC = L;
    } catch (e) { ENC = false; }
    return ENC;
  }
  function send(cv, type, q) { return g.createImageBitmap(cv).then(function (b) { if (!ENC) return null; return new Promise(function (ok) { var i = ++encN; encW[i] = ok; ENC[i % ENC.length].postMessage({ i: i, b: b, t: type, q: q }, [b]); }); }, function () { return null; }); }
  function blobOf(cv, type, q) {
    function old() { return new Promise(function (ok, no) { cv.toBlob(function (b) { if (b && b.size) ok(b); else no(new Error('blob')); }, type, q); }); }
    return encoder() ? send(cv, type, q).then(function (b) { return b && b.size ? b : old(); }) : old();
  }
  function packOf(cv, q) {   /* → { bytes, pal? } */
    function old() { return blobOf(cv, 'image/jpeg', q).then(function (b) { return b.arrayBuffer(); }).then(function (a) { return { bytes: new Uint8Array(a) }; }); }
    return encoder() ? send(cv, 'pdf', .75).then(function (r) { return r && r.bytes && r.bytes.length ? r : old(); }) : old();
  }
  function quality(n) { return n > 40 ? 0.85 : 0.95; }
  var busy = false;
  /* 쪽을 하나씩 그려 넘기고 바로 비운다. o.step(i, n) 이 'closed' 를 던지면 조용히 멈춘다 */
  function run(pages, o, bad, each, end) {
    o = o || {}; var out = o.say || say, n = (pages || []).length;
    if (busy) { out('지금 만드는 중입니다 — 잠시만 기다려 주세요'); return Promise.resolve(0); }
    if (!n) { out('담을 내용이 없습니다'); return Promise.resolve(0); }
    busy = true; var i = 0;
    function next() {
      if (i >= n) return; if (o.step) o.step(i, n);
      return Promise.resolve(pages[i].draw()).then(function (cv) { return Promise.resolve(each(cv, pages[i], i)).then(function () { cv.width = cv.height = 0; i++; return next(); }); });
    }
    return Promise.resolve().then(next).then(end).then(function () { return n; }).catch(function (e) { if (!e || e.message !== 'closed') out(bad); return 0; })
      .then(function (r) { busy = false; return r; });
  }
  /* 802 — 몇 쪽씩 한꺼번에 그리고, 압축은 뒤에서 하는 동안 다음 묶음을 그린다. 쪽 순서는 each 의 i 로 지킨다 */
  function runMany(pages, o, bad, each, end) {
    o = o || {}; var out = o.say || say, n = (pages || []).length, W = o.batch || ((g.navigator || {}).maxTouchPoints > 1 ? 3 : 6), done = 0, prev = Promise.resolve();
    if (busy) { out('지금 만드는 중입니다 — 잠시만 기다려 주세요'); return Promise.resolve(0); }
    if (!n) { out('담을 내용이 없습니다'); return Promise.resolve(0); }
    busy = true;
    function next(at) {
      if (at >= n) return prev; if (o.step) o.step(Math.min(done, n - 1), n);
      return Promise.all(pages.slice(at, at + W).map(function (p) { return p.draw(); })).then(function (C) {
        var before = prev, now = Promise.all(C.map(function (cv, k) { return Promise.resolve(each(cv, pages[at + k], at + k)).then(function () { cv.width = cv.height = 0; done++; if (o.step) o.step(Math.min(done, n - 1), n); }); }));
        now.catch(function () { }); prev = before.then(function () { return now; }); prev.catch(function () { });
        return before.then(function () { return next(at + W); });
      });
    }
    return Promise.resolve().then(function () { return next(0); }).then(end).then(function () { return n; }).catch(function (e) { if (!e || e.message !== 'closed') out(bad); return 0; })
      .then(function (r) { busy = false; return r; });
  }
  function down(blob, name) {
    var u = g.URL.createObjectURL(blob), a = D.createElement('a'); setTimeout(function () { g.URL.revokeObjectURL(u); }, 60000);
    if (!('download' in a)) { if (!g.open(u, '_blank')) throw new Error('blocked'); return false; }
    a.href = u; a.download = name; a.rel = 'noopener'; D.body.appendChild(a); a.click(); a.remove(); return true;
  }

  /* ---------- 세 출력 ---------- */
  function savePdf(pages, name, o) {
    o = o || {}; var P = g.KTS_PDF, out = [], q = quality((pages || []).length);
    if (!P) { (o.say || say)(NO_PDF); return Promise.resolve(0); }
    return runMany(pages, o, NO_PDF, function (cv, p, i) {
      var w = cv.width, h = cv.height, land = w > h;
      return packOf(cv, q).then(function (a) { out[i] = { bytes: a.bytes, pal: a.pal, w: w, h: h, ptW: land ? P.A4H : P.A4W, ptH: land ? P.A4W : P.A4H }; });
    }, function () { down(P.build(out, {}), String(name).replace(/\.pdf$/i, '') + '.pdf'); (o.say || say)('PDF ' + out.length + '쪽을 저장했습니다 · 다운로드 폴더를 보세요'); });
  }
  function pngName(name, i, n, page) { return typeof name === 'function' ? name(i, page) : String(name).replace(/\.png$/i, '') + (n > 1 ? '_' + (i + 1) + '쪽' : '') + '.png'; }
  function savePng(pages, name, o) {
    o = o || {}; var n = (pages || []).length, tab = false;
    return run(pages, o, NO_PNG, function (cv, p, i) {
      return blobOf(cv, 'image/png').then(function (b) { if (!down(b, pngName(name, i, n, p))) tab = true; return wait(i < n - 1 ? 350 : 0); });
    }, function () { (o.say || say)(tab ? '새 탭이 열리면 길게 눌러 사진에 저장' : n + '쪽을 그림으로 저장했습니다 · 안 보이면 [PDF 저장]을 쓰세요'); });
  }
  function print(pages, name, o) {   /* name 은 시스템 인쇄 창이 PDF 이름으로 쓴다 */
    o = o || {}; css(); var urls = [], cls = [], first = null, q = quality((pages || []).length), box, st, title = D.title;
    return runMany(pages, o, NO_PRN, function (cv, p, i) {
      cls[i] = cv.height > cv.width;
      return blobOf(cv, 'image/jpeg', q).then(function (b) { urls[i] = g.URL.createObjectURL(b); });
    }, function () {
      first = cls[0];
      var id = o.targetId || 'kPrint'; box = D.getElementById(id);
      if (!box) { box = D.createElement('div'); box.id = id; box.setAttribute('aria-hidden', 'true'); D.body.appendChild(box); }
      if (o.plain) { var one = box.querySelector('img'); Array.prototype.slice.call(box.children).forEach(function (x) { if (x !== one) x.remove(); }); urls.forEach(function (u, i) { var im = i || !one ? D.createElement('img') : one; im.alt = ''; im.src = u; if (im !== one) box.appendChild(im); }); }
      else box.innerHTML = urls.map(function (u, i) { return '<div class="kpg' + (cls[i] ? ' port' : '') + '"><img alt="" src="' + u + '"></div>'; }).join('');
      /* 가로·세로 쪽이 섞여도 쪽마다 제 방향의 A4 로 — 이름 붙인 @page 를 모르는 브라우저는 첫 쪽 방향을 쓴다 */
      st = D.createElement('style'); st.textContent = '@page{size:A4 ' + (first ? 'portrait' : 'landscape') + ';margin:0}' + (cls.indexOf(true) >= 0 && cls.indexOf(false) >= 0 ? '@page ktsL{size:A4 landscape;margin:0}@page ktsP{size:A4 portrait;margin:0}@media print{.kpg{page:ktsL}.kpg.port{page:ktsP}}' : '');
      D.head.appendChild(st);
      return Promise.all(Array.prototype.map.call(box.querySelectorAll('img'), function (im) { return im.decode ? im.decode().catch(function () { }) : 0; })).then(function () { return wait(60); }).then(function () {
        g.addEventListener('afterprint', function off() { g.removeEventListener('afterprint', off); st.remove(); D.title = title; });
        if (name) D.title = String(name).replace(/\.(pdf|png)$/i, '');
        g.print();
        setTimeout(function () { D.title = title; urls.forEach(function (u) { g.URL.revokeObjectURL(u); }); }, 60000);
      });
    });
  }

  /* ---------- HTML 시트 → A4 쪽 (/diag/) : 머리는 쪽마다 반복, 덩어리·표 줄 단위로 나눈다 ---------- */
  var h2cP = null;
  function h2c() {
    if (g.html2canvas) return Promise.resolve(g.html2canvas);
    function one(u) { return new Promise(function (ok, no) { var s = D.createElement('script'); s.src = u; s.onload = function () { g.html2canvas ? ok(g.html2canvas) : no(new Error('lib')); }; s.onerror = function () { no(new Error('lib')); }; D.head.appendChild(s); }); }
    return h2cP || (h2cP = one('/v/lib/html2canvas.min.js').catch(function () { h2cP = null; throw new Error('lib'); }));
  }
  var ATOM = /^(IMG|SVG|CANVAS|FIGURE|TR|LI|P|H1|H2|H3|H4|LABEL|BUTTON|DT|DD)$/i;
  function htmlPages(html, o) {
    o = o || {}; css(); var port = !!o.port, cw = port ? 703 : 1055, ch = port ? 1030 : 718, W = port ? 1587 : 2245, H = port ? 2245 : 1587, out = [], box = D.createElement('div');
    box.className = 'kpk-shot'; box.innerHTML = html; D.body.appendChild(box);
    var root = box.querySelector('.sheet') || box.firstElementChild;
    return Promise.all([D.fonts && D.fonts.ready].concat(Array.prototype.map.call(box.querySelectorAll('img'), function (im) { return im.decode ? im.decode().catch(function () { }) : 0; }))).then(function () {
      if (!root) return out;
      root.style.cssText = 'width:' + cw + 'px;min-width:0;max-width:none;box-sizing:border-box;margin:0;padding:0';
      Array.prototype.forEach.call(root.querySelectorAll('details'), function (d) { d.open = true; });
      var head = Array.prototype.filter.call(root.children, function (e) { return e.matches('.sh,.pph,.ppa'); }), src = root.cloneNode(false), pg;
      Array.prototype.slice.call(root.children).forEach(function (e) { if (head.indexOf(e) < 0) src.appendChild(e); }); root.remove();
      function fits() { return pg.scrollHeight <= ch; }
      function bare(e) { return !Array.prototype.some.call(e.children, function (x) { return !/^(H[1-4]|THEAD|COLGROUP)$/.test(x.tagName) && (x.children.length ? !bare(x) || ATOM.test(x.tagName) : true); }); }
      function fill(dst, from) {   /* 들어가는 만큼 옮긴다. 다 옮기면 true */
        while (from.firstElementChild) {
          var c = from.firstElementChild; dst.appendChild(c); if (fits()) continue;
          from.insertBefore(c, from.firstElementChild);
          if (ATOM.test(c.tagName) || !c.children.length || c.classList.contains('mapwrap') || Array.prototype.some.call(c.childNodes, function (t) { return t.nodeType === 3 && t.nodeValue.trim(); })) return false;
          var part = c.cloneNode(false), hd = c.tagName === 'TABLE' && c.querySelector('thead'); if (hd) part.appendChild(hd.cloneNode(true)); dst.appendChild(part);
          var mine = c; if (hd) hd.remove(); fill(part, mine);
          if (bare(part)) {   /* 제목만 남으면 그 제목도 다음 쪽으로 */
            Array.prototype.slice.call(part.children).reverse().forEach(function (x) { if (x.tagName !== 'THEAD') mine.insertBefore(x, mine.firstElementChild); }); part.remove();
          }
          if (!mine.firstElementChild) { mine.remove(); continue; }
          if (hd) mine.insertBefore(hd, mine.firstElementChild);
          return false;
        }
        return true;
      }
      function done() {
        var el = pg, h0 = Math.max(ch, el.scrollHeight); el.remove();
        out.push({ name: o.name || '', w: W, h: H, draw: function () { return shoot(el, h0); } });
      }
      function shoot(el, h0) {   /* 쪽 하나 → A4 캔버스. 한 덩어리가 쪽보다 큰 쪽만 비율로 맞춘다 */
        var b = D.createElement('div'); b.className = 'kpk-shot'; b.appendChild(el); D.body.appendChild(b);
        return h2c().then(function (f) { return f(el, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false, width: cw, height: el.offsetHeight, windowWidth: cw + 40, windowHeight: el.offsetHeight + 40, ignoreElements: function (e) { return e.parentNode === D.body && e !== b && !/^(STYLE|LINK)$/.test(e.tagName); } }); }).then(function (im) {
          var cv = D.createElement('canvas'), x = cv.getContext('2d'), mm = W / (port ? 210 : 297), mx = (port ? 12 : 9) * mm, my = (port ? 12 : 10) * mm, k = Math.min((W - mx * 2) / cw, (H - my * 2) / h0);
          cv.width = W; cv.height = H; x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.imageSmoothingQuality = 'high'; x.drawImage(im, (W - cw * k) / 2, my, cw * k, el.offsetHeight * k); im.width = im.height = 0; return cv;
        }).then(function (cv) { b.remove(); return cv; }, function (e) { b.remove(); throw e; });
      }
      while (src.firstElementChild) {
        pg = src.cloneNode(false); head.forEach(function (e) { pg.appendChild(e.cloneNode(true)); }); box.appendChild(pg);
        var end = fill(pg, src); if (!end && pg.children.length === head.length) pg.appendChild(src.firstElementChild);   /* 나눌 수 없는 큰 덩어리 */
        done();
      }
      return out;
    }).then(function (r) { box.remove(); return r; }, function (e) { box.remove(); throw e; });
  }
  function hint() { css(); return '<p class="kts-hint">' + HINT + '</p>'; }

  g.KTS_PRINT = { encode: blobOf, DOCS: DOCS, KEY: KEY, load: load, save: save, pick: pick, toggle: toggle, filter: filter, panel: panel, savePdf: savePdf, savePng: savePng, print: print, htmlPages: htmlPages, hint: hint, HINT: HINT };
})(typeof window !== 'undefined' ? window : globalThis);
