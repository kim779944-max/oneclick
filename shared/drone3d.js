/* 475 — 드론 공중 360° 오빗 (추가 비용 0)
 *  KTSDrone.view(el, {lat, lon} | {q}, opts) → { destroy }
 *  지형: terrarium DEM 타일(z15, 키 불필요) 65×65 격자 · 위성: Vworld WMTS Satellite(사이트 공용 기본 키) → 실패 시 Esri
 *  카메라: 필지 대각의 1.6배 반경 · 내려보는 각 50° 고정(세로 끌기로 각도 안 바뀜) · 자동 회전 6°/초(60초 한 바퀴) · 가로 끌기 = 360° 회전 · 핀치/휠 = 거리만
 *  필지 경계: Vworld 연속지적도 LP_PA_CBND_BUBUN(JSONP — Vworld는 CORS가 없다) → 지형 위 선(항상 보이게) + 파란 점(중심)
 *  WebGL 실패 → 정지 위성 컷 + 안내(빈 화면 금지). DEM·텍스처는 한 번만 받아 메모리 1개(회전 중 재요청 없음).
 */
(function (root) {
  'use strict';
  var VW_KEY = '0C4AD93D-75D2-447B-B533-C5ADDD4A5B2F';           /* gongbu VW_DEF 와 같은 공용 기본 키 */
  var DOM = (function () { try { return location.hostname || 'autooneclick.com' } catch (e) { return 'autooneclick.com' } })();
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  var jn = 0;
  function jsonp(url, ms) {
    return new Promise(function (ok, no) {
      var cb = '__ktsDr' + (++jn) + '_' + Date.now(), s = document.createElement('script'), t = setTimeout(function () { done(); no(new Error('timeout')); }, ms || 9000);
      function done() { clearTimeout(t); try { delete root[cb]; } catch (e) { root[cb] = undefined; } s.remove(); }
      root[cb] = function (d) { done(); ok(d); };
      s.onerror = function () { done(); no(new Error('net')); };
      s.src = url + (url.indexOf('?') < 0 ? '?' : '&') + 'callback=' + cb; document.head.appendChild(s);
    });
  }
  function loadImg1(u) { return new Promise(function (ok) { var i = new Image(); i.crossOrigin = 'anonymous'; i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = u; }); }
  /* 479 — 동시 6장 제한(나머지는 큐) · 실패 타일 1회 재시도 */
  var QN = 0, QQ = [];
  function qNext() { while (QN < 6 && QQ.length) { var j = QQ.shift(); QN++; j(); } }
  function loadImg(u) { return new Promise(function (ok) { QQ.push(function () { loadImg1(u).then(function (im) { return im || loadImg1(u + (u.indexOf('?') < 0 ? '?' : '&') + 'r=1'); }).then(function (im) { QN--; ok(im); qNext(); }); }); qNext(); }); }
  function maxTex() { try { var g = document.createElement('canvas').getContext('webgl'); var v = g && g.getParameter(g.MAX_TEXTURE_SIZE); return v || 2048; } catch (e) { return 2048; } }
  function tx(lon, z) { return (lon + 180) / 360 * Math.pow(2, z); }
  function ty(lat, z) { var r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * Math.pow(2, z); }

  function geocode(q) {
    function one(type) {
      return jsonp('https://api.vworld.kr/req/address?service=address&request=getcoord&version=2.0&crs=EPSG:4326&format=json&type=' + type
        + '&key=' + VW_KEY + '&domain=' + encodeURIComponent(DOM) + '&address=' + encodeURIComponent(q)).then(function (r) {
        var p = r && r.response && r.response.result && r.response.result.point; if (!p) throw 0; return { lat: +p.y, lon: +p.x };
      });
    }
    return one('parcel').catch(function () { return one('road'); });
  }
  function parcel(lat, lon) {
    return jsonp('https://api.vworld.kr/req/data?service=data&request=GetFeature&version=2.0&data=LP_PA_CBND_BUBUN&format=json&size=1&geometry=true&attribute=true&crs=EPSG:4326'
      + '&geomFilter=' + encodeURIComponent('POINT(' + lon + ' ' + lat + ')') + '&key=' + VW_KEY + '&domain=' + encodeURIComponent(DOM)).then(function (r) {
      var f = r && r.response && r.response.result && r.response.result.featureCollection && r.response.result.featureCollection.features;
      if (!f || !f.length) return null;
      var g = f[0].geometry || {}, rings = [];
      if (g.type === 'Polygon') rings = g.coordinates || [];
      if (g.type === 'MultiPolygon') (g.coordinates || []).forEach(function (p) { (p || []).forEach(function (r2) { rings.push(r2); }); });
      return { rings: rings.filter(function (x) { return x && x.length > 2; }), jibun: (f[0].properties || {}).jibun || '' };
    }).catch(function () { return null; });
  }
  /* bbox(경위도) 를 덮는 타일을 이어 붙여, bbox 만 잘라 낸 캔버스(W×W) */
  function stitch(b, z, W, urlOf, raw, onProgress) {
    var x0 = Math.floor(tx(b.w, z)), x1 = Math.floor(tx(b.e, z)), y0 = Math.floor(ty(b.n, z)), y1 = Math.floor(ty(b.s, z));
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 100) return Promise.resolve(null);   /* 479 — z19(440m 필지 8×8=64장)까지 */
    var jobs = [];
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) jobs.push({ x: x, y: y });
    var got = 0, lastP = 0, tot = jobs.length;
    function prog(force) { if (!onProgress) return; var t = Date.now(); if (force || t - lastP >= 120) { lastP = t; try { onProgress(got, tot); } catch (e) { } } }   /* 015 — 120ms 스로틀 */
    prog(true);
    return Promise.all(jobs.map(function (j) { return loadImg(urlOf(z, j.x, j.y)).then(function (im) { j.im = im; got++; prog(got === tot); return j; }); })).then(function (js) {
      var ok = js.filter(function (j) { return j.im; }).length; if (!ok) return null;
      var big = document.createElement('canvas'); big.width = (x1 - x0 + 1) * 256; big.height = (y1 - y0 + 1) * 256;
      var g = big.getContext('2d'); js.forEach(function (j) { if (j.im) g.drawImage(j.im, (j.x - x0) * 256, (j.y - y0) * 256, 256, 256); });
      var c = document.createElement('canvas'); c.width = c.height = W;
      if (raw) { var cg = c.getContext('2d'); cg.imageSmoothingEnabled = false; }   /* DEM: 색이 곧 숫자라 보간하면 깨진다 */
      var sx = (tx(b.w, z) - x0) * 256, sy = (ty(b.n, z) - y0) * 256, sw = (tx(b.e, z) - tx(b.w, z)) * 256, sh = (ty(b.s, z) - ty(b.n, z)) * 256;
      c.getContext('2d').drawImage(big, sx, sy, sw, sh, 0, 0, W, W);
      return { c: c, miss: js.length - ok, z: z };
    });
  }

  function view(el, loc, opts) {
    opts = opts || {};
    el.innerHTML = ''; el.classList.add('kts-tour', 'kts-drone');
    var alive = true, raf = 0, ren = null, st = { fps: 0, az: 0, el: 50 };
    var wait = h('div', 'fallback', '드론 뷰를 준비하고 있습니다… (지형·위성 받는 중)'); el.appendChild(wait);
    var PG = { sat: null, dem: null };
    function showProg() {   /* 015 — 받는 중 n/m장 */
      if (!alive || !wait.parentNode || el.dataset.fallback === '1') return;
      var parts = [];
      if (PG.sat && PG.sat[0] < PG.sat[1]) parts.push('위성 ' + PG.sat[0] + '/' + PG.sat[1] + '장');
      if (PG.dem && PG.dem[0] < PG.dem[1]) parts.push('지형 ' + PG.dem[0] + '/' + PG.dem[1] + '장');
      if (!parts.length && PG.sat) parts.push('위성 ' + PG.sat[0] + '/' + PG.sat[1] + '장');
      if (parts.length) { wait.textContent = '드론 뷰를 준비하고 있습니다… ' + parts.join(' · '); el.dataset.prog = parts.join(' · '); }
    }
    var bar = h('div', 'dbar', '<button type="button" data-k="auto" class="on">자동 회전</button><button type="button" data-k="bnd" class="on">필지 경계</button><button type="button" data-k="fs">⛶ 전체화면</button>');
    var badge = h('span', 'lbl', '드론 뷰'); el.appendChild(badge);
    function fail(msg, still) {
      if (!alive) return;
      wait.innerHTML = msg + (still ? '' : '');
      if (still) { el.insertBefore(still, el.firstChild); still.className = 'still'; }
      el.dataset.fallback = '1';
    }
    var P = loc && loc.lat != null ? Promise.resolve({ lat: +loc.lat, lon: +loc.lon }) : (loc && loc.q ? geocode(loc.q) : Promise.reject(new Error('noloc')));
    P.then(function (c) {
      if (!alive) return;
      return parcel(c.lat, c.lon).then(function (pc) {
        var mLat = 111320, mLon = 111320 * Math.cos(c.lat * Math.PI / 180), diag = 60;
        if (pc && pc.rings.length) {
          var w = 1e9, e = -1e9, s = 1e9, n = -1e9;
          pc.rings.forEach(function (r) { r.forEach(function (q) { w = Math.min(w, q[0]); e = Math.max(e, q[0]); s = Math.min(s, q[1]); n = Math.max(n, q[1]); }); });
          diag = Math.max(30, Math.hypot((e - w) * mLon, (n - s) * mLat));
          c.lat = (s + n) / 2; c.lon = (w + e) / 2;
        }
        var R = Math.max(90, diag * 1.0), E = Math.max(220, R * 1.5);          /* 카메라 반경 · 지형 반폭(m) */
        var b = { w: c.lon - E / mLon, e: c.lon + E / mLon, s: c.lat - E / mLat, n: c.lat + E / mLat };
        var narrow = (root.innerWidth || 1024) <= 480;                    /* 폰 세로 */
        var TW = Math.min(narrow ? 1024 : 2048, maxTex());                  /* 015 — 480px 이하 1024 (479: 데스크톱 2048) */
        var mpp = 2 * E / TW, zs = clamp(Math.floor(Math.log2(156543 * Math.cos(c.lat * Math.PI / 180) / mpp)), 15, 19);
        var satV = function (z, x, y) { return 'https://api.vworld.kr/req/wmts/1.0.0/' + VW_KEY + '/Satellite/' + z + '/' + y + '/' + x + '.jpeg'; };
        var satE = function (z, x, y) { return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/' + z + '/' + y + '/' + x; };
        var dem = function (z, x, y) { return 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/' + z + '/' + x + '/' + y + '.png'; };
        return Promise.all([
          /* 479 — ① Vworld zs → ② Vworld zs-1 → ③ Esri zs → ④ Esri zs-1 (빠진 타일 0일 때만 채택, 모두 안 되면 받은 것 중 가장 나은 것) */
          (function () {
            /* 015 — 줌을 한 단계씩 내려가며(바닥 12) Vworld → Esri(z18 상한). 큰 필지에서 100장 상한에 막혀도 탈출 */
            var plan = [], best = null;
            for (var zz = zs; zz >= Math.max(12, zs - 6); zz--) {
              plan.push([satV, zz, 'vworld']);
              plan.push([satE, Math.min(zz, 18), 'esri']);
            }
            function tryAt(i) {
              if (i >= plan.length) return Promise.resolve(best);
              return stitch(b, plan[i][1], TW, plan[i][0], false, function (n, m) { PG.sat = [n, m]; showProg(); }).then(function (r) {
                if (r) { r.src = plan[i][2]; if (r.miss === 0) return r; if (!best || r.miss < best.miss) best = r; }
                return tryAt(i + 1);
              });
            }
            return tryAt(0).then(function (r) { if (r) r.tw = TW; return r; });
          })(),
          stitch(b, 15, 260, dem, true, function (n, m) { PG.dem = [n, m]; showProg(); })
        ]).then(function (res) { return { c: c, pc: pc, R: R, E: E, b: b, sat: res[0], dem: res[1], mLat: mLat, mLon: mLon }; });
      });
    }).then(function (D) {
      if (!alive || !D) return;
      if (!D.sat) { fail('위성 사진을 받지 못했습니다 — 잠시 뒤 다시 열어 주세요.'); return; }
      var N = 65, Hm = new Float32Array(N * N), mn = 1e9;
      if (D.dem) {
        var px = D.dem.c.getContext('2d').getImageData(0, 0, 260, 260).data;
        for (var gy = 0; gy < N; gy++) for (var gx = 0; gx < N; gx++) {
          var q = (Math.round(gy * 259 / (N - 1)) * 260 + Math.round(gx * 259 / (N - 1))) * 4, i = gy * N + gx;
          var v = px[q] * 256 + px[q + 1] + px[q + 2] / 256 - 32768; Hm[i] = v; if (v < mn) mn = v;
        }
        for (var k = 0; k < N * N; k++) Hm[k] -= mn;
      }
      el.dataset.dem = D.dem ? '1' : '0'; el.dataset.sat = D.sat.src || 'vworld'; el.dataset.satZoom = D.sat.z || ''; el.dataset.texW = D.sat.tw || '';
      var still = D.sat.c;
      var Tp = root.KTSTour && root.KTSTour.loadThree ? root.KTSTour.loadThree() : Promise.reject(new Error('nothree'));
      return Tp.then(function (THREE) {
        if (!alive) return;
        var W = el.clientWidth || 360, HH = el.clientHeight || 270;
        try { ren = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); } catch (e) { fail('이 기기에서 입체 화면을 열 수 없어 위성 사진으로 보여 드립니다.', still); return; }
        var narrow2 = (root.innerWidth || 1024) <= 480;
        ren.setPixelRatio(Math.min(narrow2 ? 1.5 : 2, root.devicePixelRatio || 1)); ren.setSize(W, HH);   /* 015 — 폰 1.5 */
        el.dataset.dpr = ren.getPixelRatio();
        var scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b1526);
        var cam = new THREE.PerspectiveCamera(50, W / HH, 1, D.E * 8);
        var geo = new THREE.PlaneGeometry(2 * D.E, 2 * D.E, N - 1, N - 1); geo.rotateX(-Math.PI / 2);
        var pos = geo.attributes.position;
        for (var j = 0; j < pos.count; j++) pos.setY(j, Hm[j] || 0);   /* PlaneGeometry 정점 순서 = 북→남 행, 서→동 열(이미지와 같음) */
        geo.computeVertexNormals();
        var tex = new THREE.CanvasTexture(D.sat.c); tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(8, (ren.capabilities.getMaxAnisotropy && ren.capabilities.getMaxAnisotropy()) || 4);   /* 479 — 비스듬한 각도 선명도 */
        tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; el.dataset.aniso = tex.anisotropy;
        scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex })));
        function hAt(xm, zm) {   /* 지형 높이(m) — x: 동(+), z: 남(+) */
          var u = (xm / (2 * D.E) + 0.5) * (N - 1), v = (zm / (2 * D.E) + 0.5) * (N - 1);
          var i0 = clamp(Math.floor(u), 0, N - 2), j0 = clamp(Math.floor(v), 0, N - 2), fu = clamp(u - i0, 0, 1), fv = clamp(v - j0, 0, 1);
          var a = Hm[j0 * N + i0], b2 = Hm[j0 * N + i0 + 1], c2 = Hm[(j0 + 1) * N + i0], d = Hm[(j0 + 1) * N + i0 + 1];
          return (a * (1 - fu) + b2 * fu) * (1 - fv) + (c2 * (1 - fu) + d * fu) * fv;
        }
        function toXZ(lon, lat) { return [(lon - D.c.lon) * D.mLon, -(lat - D.c.lat) * D.mLat]; }
        var bnd = new THREE.Group(); scene.add(bnd);
        if (D.pc && D.pc.rings.length) {
          D.pc.rings.forEach(function (r) {
            var pts = [];
            for (var q = 0; q < r.length; q++) {
              var a1 = r[q], a2 = r[(q + 1) % r.length];
              for (var t = 0; t < 6; t++) { var lo = a1[0] + (a2[0] - a1[0]) * t / 6, la = a1[1] + (a2[1] - a1[1]) * t / 6, p = toXZ(lo, la); pts.push(new THREE.Vector3(p[0], hAt(p[0], p[1]) + 1.2, p[1])); }
            }
            pts.push(pts[0].clone());
            var ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xff6b00, depthTest: false, transparent: true }));
            ln.renderOrder = 9; bnd.add(ln);
          });
        }
        var dot = new THREE.Mesh(new THREE.SphereGeometry(Math.max(1.6, D.R * 0.02), 16, 12), new THREE.MeshBasicMaterial({ color: 0x2f8cff, depthTest: false }));
        dot.position.set(0, hAt(0, 0) + 2, 0); dot.renderOrder = 10; bnd.add(dot);
        wait.remove(); el.insertBefore(ren.domElement, el.firstChild); el.appendChild(bar);
        el.dataset.ready = '1'; el.dataset.elvLock = '1';
        var ELV = 50, az = 0, elv = ELV, r = D.R, auto = true, last = performance.now(), fr = 0, ft = last, cy = hAt(0, 0);
        var ptrs = {}, pinch0 = 0, r0 = r;
        /* 536 — 끌기 입력: 손가락(touch)과 포인터(마우스·트랙패드·터치노트북·일부 인앱웹뷰)를 **둘 다** 받는다.
         *  예전에는 'ontouchstart' 가 있으면 포인터를 아예 안 붙였는데, 그런 기기에서도 브라우저가 포인터로만
         *  입력을 주면(예: 마우스·덱스·일부 웹뷰) 드래그가 전혀 먹지 않았다. 같은 손가락이 두 번 세어지지 않게
         *  방금 손가락(touch)으로 들어온 입력이 있으면 그 직후의 포인터 이벤트는 무시한다. */
        var touchOK = ('ontouchstart' in root) || (root.navigator && root.navigator.maxTouchPoints > 0);
        var lastTouch = 0, dragging = false;
        try { el.style.touchAction = 'none'; } catch (e0) { }
        /* 015 — 손가락 수가 바뀔 때만 핀치 기준을 다시 잡는다 */
        function rebase() {
          var ks = Object.keys(ptrs);
          if (ks.length === 2) { var A = ptrs[ks[0]], B = ptrs[ks[1]]; pinch0 = Math.hypot(A.x - B.x, A.y - B.y) || 1; r0 = r; }
          else pinch0 = 0;
        }
        function ptrSet(id, x, y) { ptrs[id] = { x: x, y: y }; rebase(); }
        function ptrMove(id, x, y) {
          var p = ptrs[id]; if (!p) return; var ks = Object.keys(ptrs);
          if (ks.length >= 2) { p.x = x; p.y = y; var A = ptrs[ks[0]], B = ptrs[ks[1]], d = Math.hypot(A.x - B.x, A.y - B.y) || 1; if (pinch0) r = clamp(r0 * pinch0 / d, D.R * 0.4, D.R * 2.6); return; }
          az -= (x - p.x) * 0.35; p.x = x; p.y = y;   /* 006 — 세로 성분은 버린다(각도 50° 잠금) */
        }
        function ptrUp(id) { delete ptrs[id]; rebase(); }
        function dropPtr() { Object.keys(ptrs).forEach(function (k) { if (k.charAt(0) === 'p') delete ptrs[k]; }); rebase(); }   /* 손가락이 시작되면 포인터 쪽 것은 버린다(한 제스처를 두 번 세지 않게) */
        /* ── 손가락 ── */
        el.addEventListener('touchstart', function (e) {
          lastTouch = Date.now(); dropPtr();
          if (e.target.closest('button')) return;
          for (var i = 0; i < e.touches.length; i++) { var t = e.touches[i]; if (!ptrs['f' + t.identifier]) ptrSet('f' + t.identifier, t.clientX, t.clientY); }
          dragging = true;
        }, { passive: true });
        el.addEventListener('touchmove', function (e) {
          lastTouch = Date.now();
          e.preventDefault();
          for (var i = 0; i < e.touches.length; i++) { var t = e.touches[i]; ptrMove('f' + t.identifier, t.clientX, t.clientY); }
        }, { passive: false });
        function tEnd(e) {
          lastTouch = Date.now();
          for (var i = 0; i < e.changedTouches.length; i++) delete ptrs['f' + e.changedTouches[i].identifier];
          for (var j = 0; j < e.touches.length; j++) { var t = e.touches[j]; ptrs['f' + t.identifier] = { x: t.clientX, y: t.clientY }; }   /* 남은 손가락 좌표를 지금 자리로(점프 방지) */
          rebase(); if (!e.touches.length) dragging = false;
        }
        el.addEventListener('touchend', tEnd); el.addEventListener('touchcancel', tEnd);
        /* ── 포인터(마우스·펜·터치 겸용 기기): touchOK 여부와 상관없이 항상 붙인다 ── */
        el.addEventListener('pointerdown', function (e) {
          if (e.pointerType === 'touch' && (Date.now() - lastTouch) < 700) return;   /* 손가락은 touch 쪽이 처리 */
          if (e.target.closest('button')) return;
          ptrSet('p' + e.pointerId, e.clientX, e.clientY); dragging = true;
          try { el.setPointerCapture(e.pointerId); } catch (er) { }
        });
        el.addEventListener('pointermove', function (e) {
          if (e.pointerType === 'touch' && (Date.now() - lastTouch) < 700) return;
          ptrMove('p' + e.pointerId, e.clientX, e.clientY);
        });
        function pEnd(e) { if (e.pointerType === 'touch' && (Date.now() - lastTouch) < 700) return; ptrUp('p' + e.pointerId); dragging = false; }
        el.addEventListener('pointerup', pEnd); el.addEventListener('pointercancel', pEnd);
        /* 캡처가 풀려도(el 밖으로 나가도) 끊기지 않게 창에서도 받는다 */
        root.addEventListener('pointermove', function (e) {
          if (!dragging || e.pointerType === 'touch') return; ptrMove('p' + e.pointerId, e.clientX, e.clientY);
        }, { passive: true });
        root.addEventListener('pointerup', function (e) { if (e.pointerType !== 'touch') { ptrUp('p' + e.pointerId); dragging = false; } }, { passive: true });        el.addEventListener('wheel', function (e) { e.preventDefault(); r = clamp(r * (e.deltaY > 0 ? 1.1 : 0.9), D.R * 0.4, D.R * 2.6); }, { passive: false });
        bar.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b) return; var k = b.dataset.k;
          if (k === 'auto') { auto = !auto; b.classList.toggle('on', auto); }
          if (k === 'bnd') { bnd.visible = !bnd.visible; b.classList.toggle('on', bnd.visible); }
          if (k === 'fs') { setTimeout(placeBar, 0); var on = !el.classList.contains('dfull'); el.classList.toggle('dfull', on); b.textContent = on ? '✕ 닫기' : '⛶ 전체화면'; try { if (on && el.requestFullscreen) el.requestFullscreen().catch(function () {}); else if (!on && document.fullscreenElement) document.exitFullscreen(); } catch (er) {} setTimeout(rs, 60); }
        });
        function onKey(e) { if (e.key === 'Escape' && el.classList.contains('dfull')) { el.classList.remove('dfull'); setTimeout(placeBar, 0); var fb = bar.querySelector('[data-k="fs"]'); if (fb) fb.textContent = '⛶ 전체화면'; setTimeout(rs, 60); } }
        document.addEventListener('keydown', onKey);
        /* 006 — 화면 아래 고정 바가 덮는 높이(guard)를 재서, 컨트롤 바가 그 위로 비켜 앉는다 */
        function bottomGuard() {
          if (el.classList.contains('dfull')) return 0;            /* 전체화면에서는 페이지 바가 안 보임 */
          var g = 0, vh = root.innerHeight, me = el.getBoundingClientRect();
          var list = document.querySelectorAll('.bar,#kbar,body > *');
          for (var i = 0; i < list.length; i++) {
            var c = list[i]; if (c === el || el.contains(c) || c.contains(el)) continue;
            if (getComputedStyle(c).position !== 'fixed') continue;
            var b = c.getBoundingClientRect();
            if (b.height <= 0 || b.height > vh * 0.45) continue;   /* 화면 절반 넘게 덮는 요소는 제외 */
            if (b.bottom < vh - 2) continue;                       /* 화면 아래에 붙은 것만 */
            if (b.right < me.left || b.left > me.right) continue;
            if (b.height > g) g = b.height;
          }
          return g;
        }
        function placeBar() {
          if (!alive) return;
          var g = bottomGuard(), hb = el.getBoundingClientRect(), need = 10;
          var over = hb.bottom - (root.innerHeight - g - 8);       /* 드론 아래끝이 바 위 여백을 넘은 양 */
          if (g > 0 && over > 0) need = 10 + over;
          need = Math.min(need, Math.max(10, el.clientHeight - 56)); /* 드론 밖으로 나가거나 화면을 덮지 않게 */
          bar.style.bottom = need.toFixed(0) + 'px';
        }
        function rs() { var w2 = el.clientWidth, h2 = el.clientHeight; placeBar(); if (!w2 || !h2 || !ren) return; ren.setSize(w2, h2); cam.aspect = w2 / h2; cam.updateProjectionMatrix(); }
        root.addEventListener('resize', rs);
        document.addEventListener('fullscreenchange', rs);   /* 015 — 전체화면 진입·이탈 때 크기 재기 */
        var hint = h('span', 'hint', '가로 = 회전 · 두 손가락 = 거리 · 각도는 50° 고정');   /* 015 — 각도 버튼 없이 안내만 */
        hint.style.bottom = '48px'; el.appendChild(hint);
        setTimeout(function () { if (hint.parentNode) hint.parentNode.removeChild(hint); }, 5000);
        root.addEventListener('scroll', placeBar, { passive: true });
        var pbT = 0;
        function loop(now) {
          if (!alive) return;
          var dt = Math.min(0.1, (now - last) / 1000); last = now;
          if (auto) az = (az + 6 * dt) % 360;
          var A = az * Math.PI / 180, Ev = elv * Math.PI / 180;
          cam.position.set(r * Math.cos(Ev) * Math.sin(A), cy + r * Math.sin(Ev), r * Math.cos(Ev) * Math.cos(A));
          cam.lookAt(0, cy, 0);
          ren.render(scene, cam);
          fr++; if (now - ft >= 1000) { st.fps = Math.round(fr * 1000 / (now - ft)); fr = 0; ft = now; el.dataset.fps = st.fps; }
          el.dataset.az = (((az % 360) + 360) % 360).toFixed(1); el.dataset.elv = elv.toFixed(1);
          if (now - pbT > 200) { pbT = now; placeBar(); }          /* 006 — 200ms에 한 번 비켜 앉기 */
          raf = requestAnimationFrame(loop);
        }
        raf = requestAnimationFrame(loop);
        el._drone = { setAz: function (v) { az = v; }, setAuto: function (v) { auto = !!v; }, rings: D.pc ? D.pc.rings.length : 0, R: D.R, E: D.E };
        el._destroyKey = onKey; el._rs = rs; el._pb = placeBar;
      }).catch(function () { fail('입체 화면을 열 수 없어 위성 사진으로 보여 드립니다.', still); });
    }).catch(function (e) {
      var q = (loc && loc.q) ? String(loc.q).slice(0, 40) : '';
      fail(e && e.message === 'noloc' ? '주소 정보가 없는 투어라 드론 뷰를 만들 수 없습니다.'
        : (q ? '주소 "' + q + '"를 찾지 못했습니다 — 주소를 확인해 주세요.' : '위치를 찾지 못했습니다 — 주소를 확인해 주세요.'));
    });
    return { destroy: function () { alive = false; cancelAnimationFrame(raf); if (el._destroyKey) document.removeEventListener('keydown', el._destroyKey); if (el._rs) { root.removeEventListener('resize', el._rs); document.removeEventListener('fullscreenchange', el._rs); } if (el._pb) root.removeEventListener('scroll', el._pb); if (ren) { try { ren.dispose(); } catch (e) {} } el.classList.remove('kts-drone', 'dfull'); } };
  }
  root.KTSDrone = { view: view };
})(window);
