/* 459 — 3D 입체 투어 뷰어 (공통 부품)
 *
 *  KTSTour.view(el, tour, base)        : el 안에 뷰어 1개. tour = tour.json 내용, base = 사진 폴더('/tour/BN-2048/')
 *  KTSTour.tabs(hostEls, id, opts)     : 상세 1칸에 [🔄 3D 입체 보기 | 일반 사진] 두 탭. 투어가 없으면 아무것도 하지 않는다(탭 숨김).
 *  KTSTour.detect(files|imgs)          : 자동 판별 → '360' | 'pano' | 'multi' | 'single'
 *
 *  종류별 뷰어(대표님 확정 4종 · 547 파노라마 추가)
 *   single : 일반 사진 1장 → 좌우 제한 회전(기본 ±45°, 넘지 않음). 벽이 휘지 않게 평면 이동 + 아주 약한 기울기만.
 *   multi  : 일반 사진 2~6장 → 공간 전환(‹ › · 자동 3초 · 멈춤 · 핫스팟). 시차는 낮게(살짝만 입체).
 *   pano   : 2:1보다 넓은 가로 파노라마 → 세로 꽉 채우고 사진이 넓은 만큼만 좌우 이동. 왼쪽 끝(0%)~오른쪽 끝(100%)에서 멈춤.
 *   360    : 2:1 사진 → 구형 360°(Three.js). 위아래 끝은 시야 제한 + 가림 띠로 이음새를 감춘다.
 *  Three.js 는 360 에만, CDN 2곳 + 로컬 사본(/shared/three.module.min.js) (three@0.160). 실패하면 그 자리에 [사진으로 보기] 로 대체 — 빈 화면 금지.
 */
(function (root) {
  'use strict';
  /* 015 — CDN 2곳 → 로컬 사본. 하나 막혀도 3D가 열린다. */
  var THREE_URLS = [
    'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js',
    'https://unpkg.com/three@0.160.0/build/three.module.min.js',
    '/shared/three.module.min.js'
  ];
  var THREE_URL = THREE_URLS[0];              /* 기존 키 이름 유지(다른 곳에서 읽어도 안 깨지게) */
  var threeP = null;
  function loadThree() {
    if (root.__KTS_THREE) return Promise.resolve(root.__KTS_THREE);
    if (threeP) return threeP;
    threeP = (function next(i) {
      if (i >= THREE_URLS.length) return Promise.reject(new Error('three_unavailable'));
      return new Function('u', 'return import(u)')(THREE_URLS[i])
        .then(function (m) { root.__KTS_THREE = m; root.__KTS_THREE_SRC = THREE_URLS[i]; return m; })
        .catch(function () { return next(i + 1); });
    })(0).catch(function (e) { threeP = null; throw e; });   /* 실패는 캐시하지 않는다 */
    return threeP;
  }
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function src(base, img) { return /^(https?:|blob:|data:|\/)/.test(img) ? img : (base || '') + img; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- 자동 판별 (547 — 2:1은 360°, 그보다 넓은 가로는 파노라마) ---------- */
  /* 'pano'·'panorama' 는 힌트에서 뺀다 — 폰 기본 파노라마 파일 이름에도 붙어서 360°로 잘못 잡혔다 */
  var HINT = /360|equirect|ricoh|theta|insta360|GPano/i;
  function detect(items) {
    items = items || [];
    var pano = false;
    for (var i = 0; i < items.length; i++) {
      var it = items[i] || {}, w = it.width || it.naturalWidth || 0, hh = it.height || it.naturalHeight || 0, nm = it.name || '';
      if (w && hh) {
        var r = w / hh;
        if (r >= 1.85 && r <= 2.15) { if (!pano && w >= 3000) return '360'; }   /* 2:1 ±7.5% · 가로 3,000px 이상만 구면 360° */
        else if (r > 2.15) { pano = true; }                                     /* 더 넓은 가로 = 파노라마(끝에서 멈춤) */
      }
      if (HINT.test(nm) || HINT.test(it.exif || '')) return '360';
    }
    if (pano) return 'pano';
    return items.length >= 2 ? 'multi' : 'single';
  }

  /* ---------- 끌기 공통 (485 — 손가락 터치 완전 수리) ----------
   *  폰(카톡 인앱·삼성인터넷 포함)은 touch 이벤트로, PC는 마우스/포인터로 받는다.
   *  touchmove 에서 preventDefault 를 걸고 CSS touch-action:none 을 함께 둬서, 화면이 스크롤로 먹히지 않고 회전한다.
   *  두 손가락이면 onPinch(배율) 로 줌. */
  function dist2(t) { var a = t[0], b = t[1]; return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1; }
  function drag(el, onMove, onEnd, onPinch) {
    var on = false, x0 = 0, y0 = 0, pinch = 0, touchOK = ('ontouchstart' in root) || (root.navigator && root.navigator.maxTouchPoints > 0);
    var lastTouch = 0;   /* 536 — 손가락과 포인터가 같이 오는 기기에서 한 제스처를 두 번 세지 않게 */
    try { el.style.touchAction = 'none'; } catch (e0) { }
    function up() { if (on || pinch) { on = false; pinch = 0; onEnd && onEnd(); } }
    /* ── 손가락 ── */
    el.addEventListener('touchstart', function (e) {
      lastTouch = Date.now();
      if (e.target.closest('button')) return;
      if (e.touches.length >= 2) { pinch = dist2(e.touches); on = false; return; }
      on = true; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
    }, { passive: true });
    el.addEventListener('touchmove', function (e) {
      lastTouch = Date.now();
      if (e.touches.length >= 2) {
        if (!onPinch) return;
        e.preventDefault();
        var d = dist2(e.touches); if (pinch) onPinch(d / pinch); pinch = d; return;
      }
      if (!on || !e.touches.length) return;
      e.preventDefault();
      var t = e.touches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      x0 = t.clientX; y0 = t.clientY; onMove(dx, dy);
    }, { passive: false });
    el.addEventListener('touchend', function (e) { lastTouch = Date.now(); if (!e.touches.length) up(); }, { passive: true });
    el.addEventListener('touchcancel', up, { passive: true });
    /* ── 마우스·포인터: touchOK 여부와 상관없이 항상 붙인다(536) ── */
    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch' && (Date.now() - lastTouch) < 700) return;
      if (e.target.closest('button')) return; on = true; x0 = e.clientX; y0 = e.clientY;
      try { el.setPointerCapture(e.pointerId); } catch (er) { }
    });
    el.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch' && (Date.now() - lastTouch) < 700) return;
      if (!on) return; onMove(e.clientX - x0, e.clientY - y0); x0 = e.clientX; y0 = e.clientY;
    });
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up);
    el.addEventListener('wheel', function (e) { if (!onPinch) return; e.preventDefault(); onPinch(e.deltaY < 0 ? 1.08 : 1 / 1.08); }, { passive: false });
  }

  /* ---------- single: 2.5D (475) ----------
   * 같은 사진 3장을 층으로: 아래(가까운 땅) 이동 1.00·배율 1.10 / 가운데(건물) 0.62·1.06 / 위(하늘·먼 산) 0.30·1.02.
   * 각 층은 좌우 거울 복제(25%) + overscan 으로 빈 곳이 절대 안 생기고, 층 경계는 44px 페더(마스크)로 잇는다(8px는 경계가 보여 넓힘).
   * yaw ±35°(tour.limit 있으면 그 값) · pitch ±6° · 한계 밖은 0.25배 고무줄 저항 후 복귀. */
  function mirrorExt(im) {
    var iw = im.naturalWidth || 4, ih = im.naturalHeight || 3, m = Math.round(iw * 0.25), c = document.createElement('canvas');
    c.width = iw + m * 2; c.height = ih; var g = c.getContext('2d');
    g.drawImage(im, m, 0);
    g.save(); g.translate(m, 0); g.scale(-1, 1); g.drawImage(im, 0, 0, m, ih, 0, 0, m, ih); g.restore();              /* 왼쪽 거울 */
    g.save(); g.translate(m + iw + m, 0); g.scale(-1, 1); g.drawImage(im, iw - m, 0, m, ih, 0, 0, m, ih); g.restore();  /* 오른쪽 거울 */
    /* 479 — base64 왕복·JPEG 0.9 재압축 대신 Blob(webp 0.95 우선, 안 되면 jpeg 0.95) → objectURL */
    return new Promise(function (ok) {
      function jpg() { try { c.toBlob(function (b) { ok(b ? URL.createObjectURL(b) : null); }, 'image/jpeg', 0.95); } catch (e) { ok(null); } }
      try { c.toBlob(function (b) { if (b && b.type === 'image/webp') ok(URL.createObjectURL(b)); else jpg(); }, 'image/webp', 0.95); } catch (e) { ok(null); }
    });
  }
  function viewSingle(box, tour, base) {
    var sp = (tour.spaces || [])[0] || {}, LIM = clamp(+tour.limit || 35, 15, 45), PLIM = 6;
    var L = [{ k: 1.00, s: 1.10, m: null }, { k: 0.62, s: 1.06, m: 'linear-gradient(#000 0, #000 calc(66.6% - 22px), transparent calc(66.6% + 22px))' }, { k: 0.30, s: 1.02, m: 'linear-gradient(#000 0, #000 calc(33.3% - 22px), transparent calc(33.3% + 22px))' }];
    var st = h('div', 'stage'); box.appendChild(st);
    var raw = new Image(); raw.crossOrigin = 'anonymous';
    var layers = L.map(function (l, i) { var im = h('img', 'pic l25'); im.alt = i ? '' : (sp.name || '사진'); im.draggable = false; if (l.m) { im.style.webkitMaskImage = l.m; im.style.maskImage = l.m; } st.appendChild(im); return im; });
    box.appendChild(h('span', 'lbl', esc(sp.name || '실내')));
    box.appendChild(h('span', 'badge25', '각도 ±' + LIM + '°'));
    var yawEl = h('span', 'yaw', '0°'); box.appendChild(yawEl);
    var hint = h('span', 'hint', '좌우로 밀어 둘러보기 · ±' + LIM + '°'); box.appendChild(hint);
    var ctl = h('div', 'ctl25', '<button type="button" data-k="rst">↺ 각도 리셋</button><button type="button" data-k="fs">⛶ 전체화면</button>'); box.appendChild(ctl);
    var yaw = 0, pitch = 0, vy = 0, vp = 0, ext = null, ew = 4, eh = 3, holding = false, spring = 0, zoom = 1;
    function eff(v, lim) { if (Math.abs(v) <= lim) return v; var o = Math.abs(v) - lim; return (v < 0 ? -1 : 1) * (lim + o * 0.25); }   /* 고무줄 */
    function paint() {
      if (!ext) return;
      var bw = box.clientWidth, bh = box.clientHeight;
      /* 가장 덜 확대되는 층(1.02)에서도 최대 이동 + pitch 여유가 남게 크기를 잡는다 */
      var w = Math.max(bw * 1.32, bh * 1.12 * ew / eh), hh = w * eh / ew;
      /* 479 — 원본 확장 폭보다 크게 그리지 않는다. 단 빈 가장자리 0(001 판정)을 지키는 최소 크기 아래로는 줄이지 않는다 */
      var wNeed = Math.max(bw * 1.32, bh * 1.12 * ew / eh); if (w > ew && ew >= wNeed) { w = ew; hh = w * eh / ew; }
      var room = Math.min((w - bw) / 2, bw * 0.18), vroom = Math.min((hh - bh) / 2, bh * 0.05);   /* 시차는 살짝만 — 층 경계가 눈에 띄지 않게 */
      var Y = clamp(eff(yaw, LIM), -LIM * 1.18, LIM * 1.18), P = clamp(eff(pitch, PLIM), -PLIM * 1.18, PLIM * 1.18);
      layers.forEach(function (im, i) {
        var l = L[i], dx = -(Y / (LIM * 1.18)) * room * l.k, dy = (P / (PLIM * 1.18)) * vroom * l.k * 0.8;
        im.style.width = w + 'px'; im.style.height = hh + 'px'; im.style.left = (bw - w) / 2 + 'px'; im.style.top = (bh - hh) / 2 + 'px';
        im.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + (l.s * zoom).toFixed(3) + ')';
      });
      var shown = clamp(Y, -LIM, LIM);
      yawEl.textContent = (shown > 0 ? '+' : '') + Math.round(shown) + '°';
      box.dataset.yaw = shown.toFixed(1); box.dataset.pitch = clamp(P, -PLIM, PLIM).toFixed(1); box.dataset.raw = Y.toFixed(1);
    }
    function back() {     /* 손을 떼면 한계 안으로 돌아온다 */
      cancelAnimationFrame(spring);
      (function step() { var ty = clamp(yaw, -LIM, LIM), tp = clamp(pitch, -PLIM, PLIM); yaw += (ty - yaw) * 0.22; pitch += (tp - pitch) * 0.22; paint();
        if (Math.abs(ty - yaw) > 0.05 || Math.abs(tp - pitch) > 0.05) spring = requestAnimationFrame(step); else { yaw = ty; pitch = tp; paint(); } })();
    }
    raw.onload = function () {
      ew = (raw.naturalWidth || 4) * 1.5; eh = raw.naturalHeight || 3;
      Promise.resolve(mirrorExt(raw)).then(function (d) {
        ext = d || raw.src;
        if (!d) ew = raw.naturalWidth || 4;   /* 캔버스가 막히면(교차 출처) 원본 그대로 — 그래도 overscan 으로 빈 곳 없음 */
        layers.forEach(function (im) { im.src = ext; }); paint(); box.dataset.ready = '1'; box.dataset.srcW = raw.naturalWidth || 0;
      });
    };
    raw.onerror = function () { box.appendChild(h('div', 'fallback', '사진을 불러오지 못했습니다.')); };
    raw.src = src(base, sp.img);
    window.addEventListener('resize', paint);
    drag(box, function (dx, dy) { cancelAnimationFrame(spring); var k = 90 / Math.max(240, box.clientWidth);
      yaw = clamp(yaw - dx * k, -LIM * 2, LIM * 2); pitch = clamp(pitch + dy * k * 0.5, -PLIM * 2, PLIM * 2); paint(); }, back,
      function (r) { zoom = clamp(zoom * r, 1, 1.9); paint(); });
    ctl.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.k === 'rst') { yaw = 0; pitch = 0; zoom = 1; paint(); }
      if (b.dataset.k === 'fs') fullToggle(box, b); });
    box.tabIndex = 0;
    box.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') { yaw = clamp(yaw - 5, -LIM, LIM); paint(); } if (e.key === 'ArrowRight') { yaw = clamp(yaw + 5, -LIM, LIM); paint(); } });
    box._setYaw = function (v, p) { yaw = clamp(v, -LIM, LIM); if (p != null) pitch = clamp(p, -PLIM, PLIM); paint(); return yaw; };   /* 검수용 */
    box._pushYaw = function (v) { yaw = v; paint(); return +box.dataset.yaw; };                                                     /* 검수용 — 한계 넘겨 밀기 */
    return { destroy: function () { window.removeEventListener('resize', paint); cancelAnimationFrame(spring); } };
  }
  /* 475 — 뷰어 전체화면(CSS 먼저, 되면 브라우저 전체화면도). ESC·닫기·해제 셋 다 복구 */
  function fullToggle(box, btn) {
    var on = !box.classList.contains('tfull'); box.classList.toggle('tfull', on);
    if (btn) btn.textContent = on ? '✕ 닫기' : '⛶ 전체화면';
    try { if (on && box.requestFullscreen) box.requestFullscreen().catch(function () {}); else if (!on && document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
    setTimeout(function () { window.dispatchEvent(new Event('resize')); }, 60);
  }
  document.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; var b = document.querySelector('.kts-tour.tfull'); if (!b) return; b.classList.remove('tfull'); var fb = b.querySelector('[data-k="fs"]'); if (fb) fb.textContent = '⛶ 전체화면'; window.dispatchEvent(new Event('resize')); });
  document.addEventListener('fullscreenchange', function () { if (document.fullscreenElement) return; var b = document.querySelector('.kts-tour.tfull'); if (b) { b.classList.remove('tfull'); var fb = b.querySelector('[data-k="fs"]'); if (fb) fb.textContent = '⛶ 전체화면'; window.dispatchEvent(new Event('resize')); } });

  /* ---------- pano: 가로 파노라마 (547) ----------
   * 폰 기본 파노라마처럼 가로가 넓은 사진(2:1보다 넓은 전경)을 세로는 뷰어 높이에 딱 맞추고(위아래 빈 곳 0),
   * 사진이 뷰어보다 넓은 만큼만 좌우로 민다. 거울 복제·구면 왜곡 없음 — 왼쪽 끝(0%)에서 오른쪽 끝(100%)까지만, 끝에서 멈춘다.
   * 사진이 뷰어보다 좁으면 가운데 정렬. 끌기·터치·키보드 ←→ · 위치 막대 · [↺ 처음으로] · [⛶ 전체화면]. */
  function viewPano(box, tour, base) {
    var sp = (tour.spaces || [])[0] || {};
    var st = h('div', 'stage'); box.appendChild(st);
    var im = h('img', 'pic pano'); im.alt = sp.name || '파노라마 사진'; im.draggable = false; st.appendChild(im);
    box.appendChild(h('span', 'lbl', esc(sp.name || '파노라마')));
    box.appendChild(h('span', 'badge25', '파노라마 · 보이는 만큼'));
    var pct = h('span', 'yaw', '50%'); box.appendChild(pct);
    var hint = h('span', 'hint', '좌우로 밀어 사진 끝까지 보기'); box.appendChild(hint);
    var track = h('div', 'pbar'), thumb = h('i'); track.appendChild(thumb); box.appendChild(track);
    var ctl = h('div', 'ctl25', '<button type="button" data-k="rst">↺ 처음으로</button><button type="button" data-k="fs">⛶ 전체화면</button>'); box.appendChild(ctl);
    var p = 0.5, iw = 0, ih = 0, maxX = 0, v = 0, raf = 0, seen = false, alive = true, ro = null;
    function paint() {
      if (!alive || !iw || !ih) return;
      var bw = box.clientWidth, bh = box.clientHeight; if (!bw || !bh) return;
      var w = bh * iw / ih;                      /* 폭은 사진 비율 그대로 · 세로만 뷰어 높이에 딱 */
      maxX = Math.max(0, w - bw);                /* 실제로 움직일 수 있는 거리 */
      p = clamp(p, 0, 1);
      im.style.width = w.toFixed(1) + 'px'; im.style.height = bh + 'px'; im.style.top = '0px';
      im.style.left = (maxX > 0 ? -p * maxX : (bw - w) / 2).toFixed(1) + 'px';
      box.dataset.p = p.toFixed(4); box.dataset.maxx = maxX.toFixed(1);
      box.dataset.imgw = iw; box.dataset.imgh = ih; box.dataset.panw = Math.round(w);
      pct.textContent = Math.round(p * 100) + '%';
      var frac = maxX > 0 ? clamp(bw / w, 0.1, 1) : 1;   /* 지금 보이는 만큼 */
      thumb.style.width = (frac * 100).toFixed(1) + '%';
      thumb.style.left = (p * (1 - frac) * 100).toFixed(1) + '%';
      track.style.display = maxX > 0 ? '' : 'none';
      hint.style.opacity = (maxX > 0 && !seen) ? '1' : '0';
    }
    function step() {                            /* 손을 뗀 뒤 관성 — 끝에 닿으면 그 자리에서 멈춘다 */
      raf = 0; if (!v || !alive) return;
      var nx = clamp(p + v, 0, 1);
      if (nx === 0 || nx === 1) v = 0; else v *= 0.92;
      p = nx; paint();
      if (v && Math.abs(v) > 0.0004) raf = requestAnimationFrame(step);
    }
    function stopGlide() { cancelAnimationFrame(raf); raf = 0; v = 0; }
    drag(box, function (dx) {
      if (!maxX) return;
      seen = true; cancelAnimationFrame(raf); raf = 0;
      var dp = -dx / maxX;                       /* 왼쪽으로 밀면 오른쪽 끝이 보인다 */
      p = clamp(p + dp, 0, 1);
      v = clamp(dp * 0.9, -0.06, 0.06);          /* 이어서 미끄러질 속도 */
      paint();
    }, function () { if (v && Math.abs(v) > 0.0008) raf = requestAnimationFrame(step); else v = 0; });
    im.onload = function () {
      iw = im.naturalWidth || 0; ih = im.naturalHeight || 0;
      if (!iw || !ih) return;
      paint(); box.dataset.ready = '1';
    };
    im.onerror = function () { box.appendChild(h('div', 'fallback', '사진을 불러오지 못했습니다.')); };
    im.src = src(base, sp.img);
    window.addEventListener('resize', paint);
    try { if (root.ResizeObserver) { ro = new root.ResizeObserver(paint); ro.observe(box); } } catch (e) { }
    ctl.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.k === 'rst') { seen = true; stopGlide(); p = 0.5; paint(); }   /* 처음 자리(사진 중앙) */
      if (b.dataset.k === 'fs') fullToggle(box, b);
    });
    box.tabIndex = 0;
    box.addEventListener('keydown', function (e) {
      if (!maxX) return;
      var k = clamp(box.clientWidth * 0.6 / maxX, 0.04, 0.3);   /* 한 번에 화면 60%만큼 */
      if (e.key === 'ArrowLeft') { seen = true; stopGlide(); p = clamp(p - k, 0, 1); paint(); e.preventDefault(); }
      if (e.key === 'ArrowRight') { seen = true; stopGlide(); p = clamp(p + k, 0, 1); paint(); e.preventDefault(); }
    });
    box._setP = function (x) { seen = true; stopGlide(); p = clamp(+x || 0, 0, 1); paint(); return +box.dataset.p; };   /* 검수용 */
    return { destroy: function () { alive = false; stopGlide(); window.removeEventListener('resize', paint); if (ro) { try { ro.disconnect(); } catch (e) {} } } };
  }

  /* ---------- multi: 공간 전환 ---------- */
  function viewMulti(box, tour, base) {
    var S = (tour.spaces || []).slice(0, 6), cur = 0, timer = null, playing = true, PAR = 10;   /* 시차 10px — 살짝만 */
    var st = h('div', 'stage'); box.appendChild(st);
    var imgs = S.map(function (s, i) { var im = h('img', 'pic fit' + (i ? ' hide' : '')); im.alt = s.name || ''; im.draggable = false; im.src = src(base, s.img); im.loading = i < 2 ? 'eager' : 'lazy'; st.appendChild(im); return im; });
    var lbl = h('span', 'lbl'); box.appendChild(lbl);
    var dots = h('div', 'dots', S.map(function () { return '<i></i>'; }).join('')); box.appendChild(dots);
    var hsWrap = h('div'); box.appendChild(hsWrap);
    var prev = h('button', 'nav p', '‹'), next = h('button', 'nav n', '›'), play = h('button', 'play', '❚❚ 멈춤');
    prev.type = next.type = play.type = 'button'; prev.setAttribute('aria-label', '이전 공간'); next.setAttribute('aria-label', '다음 공간');
    box.appendChild(prev); box.appendChild(next); box.appendChild(play);
    var px = 0, py = 0, zoom = 1;
    function tilt() { var im = imgs[cur]; if (im) im.style.transform = 'scale(' + (1.06 * zoom).toFixed(3) + ') translate(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px)'; }
    function go(i) {
      cur = (i + S.length) % S.length;
      imgs.forEach(function (im, j) { im.classList.toggle('hide', j !== cur); });
      lbl.textContent = (cur + 1) + '/' + S.length + ' · ' + (S[cur].name || '공간');
      Array.prototype.forEach.call(dots.children, function (d, j) { d.className = j === cur ? 'on' : ''; });
      hsWrap.innerHTML = '';
      (S[cur].hotspots || []).forEach(function (hs) {
        if (hs.to == null || !S[hs.to]) return;
        var b = h('button', 'hs', esc(hs.label || S[hs.to].name || '다음') + ' →'); b.type = 'button';
        b.style.left = (clamp(+hs.x || 0.7, 0.2, 0.72) * 100) + '%'; b.style.top = (clamp(+hs.y || 0.5, 0.2, 0.78) * 100) + '%';
        b.addEventListener('click', function () { stop(); go(hs.to); });
        hsWrap.appendChild(b);
      });
      box.dataset.cur = cur; tilt();
    }
    function stop() { playing = false; clearInterval(timer); timer = null; play.textContent = '▶ 자동'; }
    function start() { playing = true; clearInterval(timer); timer = setInterval(function () { go(cur + 1); }, 3000); play.textContent = '❚❚ 멈춤'; }
    prev.addEventListener('click', function () { stop(); go(cur - 1); });
    next.addEventListener('click', function () { stop(); go(cur + 1); });
    play.addEventListener('click', function () { playing ? stop() : start(); });
    var sx = 0;
    drag(box, function (dx, dy) { sx += dx; px = clamp(px + dx * 0.15, -PAR, PAR); py = clamp(py + dy * 0.15, -PAR / 2, PAR / 2); tilt(); },
      function () { if (Math.abs(sx) > 60) { stop(); go(cur + (sx < 0 ? 1 : -1)); } sx = 0; px = py = 0; zoom = 1; tilt(); },
      function (r) { zoom = clamp(zoom * r, 1, 1.8); tilt(); });
    function onOri(e) { if (e.gamma == null) return; px = clamp(e.gamma / 3, -PAR, PAR); py = clamp((e.beta - 45) / 6, -PAR / 2, PAR / 2); tilt(); }
    window.addEventListener('deviceorientation', onOri);
    go(0); if (S.length > 1) start(); else { prev.hidden = next.hidden = play.hidden = true; }
    return { destroy: function () { clearInterval(timer); window.removeEventListener('deviceorientation', onOri); } };
  }

  /* ---------- 360: 구형 ---------- */
  function view360(box, tour, base, opts) {
    opts = opts || {};
    var sp = (tour.spaces || [])[0] || {}, alive = true, raf = 0, ren = null;
    box.appendChild(h('span', 'lbl', esc(sp.name || '360°')));
    var hint = h('span', 'hint', '손가락으로 한 바퀴 둘러보기'); box.appendChild(hint);
    var wait = h('div', 'fallback', '입체 화면을 준비하고 있습니다…'); box.appendChild(wait);
    function fallback() {
      if (!alive) return;
      wait.innerHTML = '입체 화면을 열 수 없어 사진으로 보여 드립니다.<button type="button">사진으로 보기</button>';
      wait.querySelector('button').addEventListener('click', function () {
        box.innerHTML = ''; var st = h('div', 'stage'); st.style.overflowX = 'auto'; st.style.touchAction = 'pan-x';
        var im = h('img'); im.src = src(base, sp.img); im.alt = sp.name || '360 사진'; im.style.height = '100%'; im.style.maxWidth = 'none';
        st.appendChild(im); box.appendChild(st); box.appendChild(h('span', 'lbl', esc(sp.name || '사진')));
      });
      box.dataset.fallback = '1';
    }
    loadThree().then(function (THREE) {
      if (!alive) return;
      var w = box.clientWidth || 360, hh = box.clientHeight || 270;
      ren = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      ren.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); ren.setSize(w, hh);
      var scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, w / hh, 1, 1100);
      var geo = new THREE.SphereGeometry(500, 60, 40); geo.scale(-1, 1, 1);
      new THREE.TextureLoader().load(src(base, sp.img), function (tex) {
        if (!alive) return;
        tex.colorSpace = THREE.SRGBColorSpace;
        scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex })));
        wait.remove(); box.insertBefore(ren.domElement, box.firstChild);
        box.appendChild(h('div', 'mask t')); box.appendChild(h('div', 'mask b'));
        box.dataset.ready = '1';
        ratioCheck(tex.image);
      }, undefined, fallback);
      /* 031·545 — 첫 화면은 사진 한가운데. yaw=0 이면 텍스처 이음새(u=0/1)가 화면 정중앙에 와서 고장처럼 보였다 */
      var startYaw = (sp.startYaw != null && sp.startYaw !== '') ? +sp.startYaw : ((+sp.yaw || 0) + 180);
      var lon = startYaw, lat = 0, auto = true;
      box.dataset.startLon = String(Math.round(startYaw));
      drag(box, function (dx, dy) { auto = false; lon -= dx * 0.18; lat = clamp(lat + dy * 0.18, -55, 55); }, null,
        function (r) { cam.fov = clamp(cam.fov / r, 35, 95); cam.updateProjectionMatrix(); });   /* 485 — 두 손가락 줌 */
      function loop() {
        if (!alive) return;
        if (auto) lon += 0.04;
        var phi = (90 - lat) * Math.PI / 180, th = lon * Math.PI / 180;
        cam.lookAt(500 * Math.sin(phi) * Math.cos(th), 500 * Math.cos(phi), 500 * Math.sin(phi) * Math.sin(th));
        ren.render(scene, cam); box.dataset.lon = lon.toFixed(1); box.dataset.lat = lat.toFixed(1);
        raf = requestAnimationFrame(loop);
      }
      loop();
      root.addEventListener('resize', function () { var W = box.clientWidth, H = box.clientHeight; if (!W || !H || !ren) return; ren.setSize(W, H); cam.aspect = W / H; cam.updateProjectionMatrix(); });
    }).catch(fallback);
    /* 031·545 — 2:1 파노라마가 아니면 한 줄 안내 + [일반 1장으로 보기](opts.onToOne 이 있는 화면에서만) */
    function ratioCheck(img) {
      var iw = img && (img.naturalWidth || img.width), ih = img && (img.naturalHeight || img.height);
      if (!iw || !ih) return;
      /* 360 카메라·앱 사진은 정확히 2:1(줄여도 ±0.2% 안). 1745×859 페이지 캡처(2.031)도 걸러야 해서 ±1% 로 본다 */
      var r = iw / ih, warn = Math.abs(r - 2) > 0.02;
      box.dataset.ratio = r.toFixed(3); box.dataset.ratioWarn = warn ? '1' : '0';
      if (opts.onToOne) document.body.dataset.kts360 = warn ? 'ratio' : 'ok';
      if (!warn) return;
      var bar = h('div', 'ratio');
      bar.style.cssText = 'position:absolute;left:8px;right:8px;top:44px;z-index:4;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;background:rgba(11,21,38,.9);border:1px solid #22324e;color:#e9effb;font:600 12px/1.45 "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
      var msg = h('span', '', '가로:세로 2:1 파노라마 사진이 아닙니다 — 일반 1장으로 보시는 게 맞습니다');
      msg.setAttribute('role', 'status'); msg.style.flex = '1 1 180px';
      if (opts.onToOne) msg.id = 'pvRatio';
      bar.appendChild(msg);
      if (opts.onToOne) {
        var b = h('button', '', '일반 1장으로 보기'); b.type = 'button'; b.id = 'pvToOne';
        b.style.cssText = 'min-height:44px;padding:0 14px;border:0;border-radius:10px;background:#ff6b00;color:#fff;font:800 13px "Noto Sans KR","Malgun Gothic",sans-serif;cursor:pointer;-webkit-tap-highlight-color:transparent';
        b.addEventListener('click', function () { opts.onToOne(); });
        bar.appendChild(b);
      }
      box.appendChild(bar);
    }
    return { destroy: function () { alive = false; cancelAnimationFrame(raf); if (ren) { try { ren.dispose(); } catch (e) {} } } };
  }

  /* ---------- 공개 ---------- */
  function view(el, tour, base, opts) {
    el.innerHTML = ''; el.classList.add('kts-tour'); delete el.dataset.fallback;
    delete el.dataset.ratio; delete el.dataset.ratioWarn; delete el.dataset.startLon; delete el.dataset.ready;
    var t = String(tour && tour.type || '');
    if (!tour || !(tour.spaces || []).length) { el.appendChild(h('div', 'fallback', '입체 투어 사진이 없습니다.')); return { destroy: function () {} }; }
    el.dataset.type = t;
    if (opts && opts.onToOne && t !== '360') document.body.dataset.kts360 = 'off';
    return t === '360' ? view360(el, tour, base, opts) : t === 'pano' ? viewPano(el, tour, base) : t === 'multi' ? viewMulti(el, tour, base) : viewSingle(el, tour, base);
  }

  var idxP = null;
  function indexP() {
    if (root.KTSTourData) return new Promise(function (ok) { root.KTSTourData.ready(ok); });
    if (!idxP) idxP = fetch('/tour/index.json?v=' + Math.floor(Date.now() / 600000), { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) { return (j && j.tours) || {}; }, function () { return {}; });
    return idxP;
  }

  /* 상세 1칸 두 탭 — hostEls: 일반 사진 쪽 요소(배열 가능). 투어 없으면 탭도 만들지 않는다. */
  function tabs(hostEls, id, opts) {
    opts = opts || {};
    hostEls = [].concat(hostEls).filter(Boolean);
    if (!hostEls.length || !id) return Promise.resolve(null);
    var base = opts.base || ('/tour/' + encodeURIComponent(id) + '/');
    /* 목록(index.json)에 있는 매물만 tour.json 을 부른다 — 없는 매물에 404 를 만들지 않음 */
    return indexP().then(function (T) {
      if (!opts.base && !T[id]) return null;
      return fetch(base + 'tour.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }, function () { return null; });
    }).then(function (tour) {
      if (!tour || !(tour.spaces || []).length) return null;
      var first = hostEls[0];
      if (first.previousElementSibling && first.previousElementSibling.classList.contains('kts-tour-tabs')) return null;   /* 두 번 붙이지 않음 */
      var bar = h('div', 'kts-tour-tabs', '<button type="button" role="tab" aria-selected="true" data-t="3d">🔄 3D 입체 보기</button><button type="button" role="tab" aria-selected="false" data-t="ph">일반 사진</button>');
      bar.setAttribute('role', 'tablist');
      var box = h('div'); box.setAttribute('role', 'tabpanel');
      first.parentNode.insertBefore(bar, first); first.parentNode.insertBefore(box, first);
      var disp = hostEls.map(function (e) { return e.style.display; }), inst = null;
      function show(k) {
        Array.prototype.forEach.call(bar.children, function (b) { b.setAttribute('aria-selected', b.dataset.t === k ? 'true' : 'false'); });
        if (k === '3d') { hostEls.forEach(function (e) { e.style.display = 'none'; }); box.style.display = ''; if (!inst) inst = view(box, tour, base); }
        else { if (inst) { inst.destroy(); inst = null; box.innerHTML = ''; } box.style.display = 'none'; hostEls.forEach(function (e, i) { e.style.display = disp[i]; }); }
        opts.onChange && opts.onChange(k);
      }
      bar.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) show(b.dataset.t); });
      show(opts.start === 'ph' ? 'ph' : '3d');          /* 처음 열면 3D 먼저(다시 그릴 때만 보던 탭) */
      return { tour: tour, show: show, bar: bar, box: box };
    });
  }

  root.KTSTour = { view: view, tabs: tabs, detect: detect, loadThree: loadThree, THREE_URL: THREE_URL, THREE_URLS: THREE_URLS, full: fullToggle };
})(window);
