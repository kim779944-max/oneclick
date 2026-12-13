/* ==========================================================================
   필지 경사 — /slope/ 화면의 계산(지형 타일 → Horn 경사 → 5m÷3 격자를 필지 안만)을 그대로 옮긴 것 (020)
   · slope/index.html 의 buildTerrain·buildPx·parcelStat 과 같은 식이다. 저쪽을 바꾸면 여기도 맞춘다.
   · 원본 지형은 공개 수치표고(30m 급). 인허가용 수치는 1/5,000 수치지형도로 다시 내야 한다.
   ========================================================================== */
(function (g) {
  'use strict';
  var CIRC = 40075016.686, cache = {};
  function wx(lon) { return (lon + 180) / 360 }
  function wy(lat) { var s = Math.sin(lat * Math.PI / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI) }
  function tile(z, x, y) {
    var k = z + '/' + x + '/' + y;
    return cache[k] || (cache[k] = new Promise(function (res, rej) {
      var im = new Image(); im.crossOrigin = 'anonymous';
      var tm = setTimeout(function () { delete cache[k]; rej(new Error('dem timeout')) }, 12000);
      im.onload = function () {
        clearTimeout(tm);
        var c = document.createElement('canvas'); c.width = c.height = 256; var x2 = c.getContext('2d', { willReadFrequently: true }); x2.drawImage(im, 0, 0);
        var d = x2.getImageData(0, 0, 256, 256).data, f = new Float32Array(65536);
        for (var i = 0, j = 0; i < 65536; i++, j += 4) f[i] = d[j] * 256 + d[j + 1] + d[j + 2] / 256 - 32768;
        res(f);
      };
      im.onerror = function () { clearTimeout(tm); delete cache[k]; rej(new Error('dem')) };
      im.src = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/' + k + '.png';
    }));
  }
  function grid(z, u0, v0, u1, v1) {
    var n = Math.pow(2, z), x0 = Math.floor(u0 * n), x1 = Math.floor(u1 * n), y0 = Math.floor(v0 * n), y1 = Math.floor(v1 * n);
    var cols = (x1 - x0 + 1) * 256, rows = (y1 - y0 + 1) * 256, e = new Float32Array(cols * rows), jobs = [];
    if (cols * rows > 6e6) return Promise.reject(new Error('too big'));
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) (function (x, y) {
      jobs.push(tile(z, x, y).then(function (f) { for (var r = 0; r < 256; r++) e.set(f.subarray(r * 256, r * 256 + 256), ((y - y0) * 256 + r) * cols + (x - x0) * 256) }));
    })(x, y);
    return Promise.all(jobs).then(function () { return { e: e, cols: cols, rows: rows, wx0: x0 / n, wy0: y0 / n, cell: 1 / (n * 256) } });
  }
  function samp(G, a, u, v) {
    var fx = (u - G.wx0) / G.cell, fy = (v - G.wy0) / G.cell;
    if (fx < 0 || fy < 0 || fx >= G.cols - 1 || fy >= G.rows - 1) return null;
    var x = Math.floor(fx), y = Math.floor(fy), tx = fx - x, ty = fy - y, i = y * G.cols + x;
    return (a[i] * (1 - tx) + a[i + 1] * tx) * (1 - ty) + (a[i + G.cols] * (1 - tx) + a[i + G.cols + 1] * tx) * ty;
  }
  var DIR = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
  function dir(a) { return DIR[Math.round(a / 45) % 8] + '향' }

  function parcel(P) {
    var lat = P.lat, lon = P.lon, mW = CIRC * Math.cos(lat * Math.PI / 180);
    var R = (P.rings || []).map(function (r) { return r.map(function (p) { return [wx(p[0]), wy(p[1])] }) });
    if (!R.length) return Promise.reject(new Error('no ring'));
    var u0 = 9, u1 = -9, v0 = 9, v1 = -9;
    R.forEach(function (r) { r.forEach(function (p) { u0 = Math.min(u0, p[0]); u1 = Math.max(u1, p[0]); v0 = Math.min(v0, p[1]); v1 = Math.max(v1, p[1]) }) });
    var z = 15, pad = 40 / mW;
    while (z > 12 && Math.max(u1 - u0, v1 - v0) * Math.pow(2, z) > 6) z--;
    return grid(z, u0 - pad, v0 - pad, u1 + pad, v1 + pad).then(function (G) {
      var c = G.cols, w = G.rows, e = G.e, mpp = 156543.03392 * Math.cos(lat * Math.PI / 180) / Math.pow(2, z);
      var sl = new Float32Array(c * w), gx = new Float32Array(c * w), gy = new Float32Array(c * w);
      for (var y = 0; y < w; y++) {
        var a = (y > 0 ? y - 1 : 0) * c, m = y * c, b = (y < w - 1 ? y + 1 : y) * c;
        for (var x = 0; x < c; x++) {
          var l = x > 0 ? x - 1 : 0, r = x < c - 1 ? x + 1 : x;
          var dx = ((e[a + r] + 2 * e[m + r] + e[b + r]) - (e[a + l] + 2 * e[m + l] + e[b + l])) / (8 * mpp);
          var dy = ((e[b + l] + 2 * e[b + x] + e[b + r]) - (e[a + l] + 2 * e[a + x] + e[a + r])) / (8 * mpp);
          gx[m + x] = dx; gy[m + x] = dy; sl[m + x] = Math.atan(Math.sqrt(dx * dx + dy * dy)) * 57.29577951;
        }
      }
      var cm = 5 / 3, du = cm / mW; while ((u1 - u0) / du * (v1 - v0) / du > 1500000) { cm *= 2; du = cm / mW }
      var i0 = Math.floor(u0 / du), j0 = Math.floor(v0 / du), i1 = Math.floor(u1 / du), j1 = Math.floor(v1 / du);
      var vals = [], s = 0, s15 = 0, s25 = 0, mn = 1e9, mx = -1e9, sx = 0, sy = 0;
      function add(u, v) {
        var q = samp(G, sl, u, v); if (q == null) return;
        vals.push(q); s += q; if (q >= 15) s15++; if (q >= 25) s25++;
        var h = samp(G, e, u, v); if (h < mn) mn = h; if (h > mx) mx = h;
        sx += samp(G, gx, u, v); sy += samp(G, gy, u, v);
      }
      for (var j = j0; j <= j1; j++) {
        var v = (j + 0.5) * du, xs = [];
        R.forEach(function (r) { for (var k = 0; k < r.length; k++) { var p = r[k], t = r[(k + 1) % r.length]; if ((p[1] > v) !== (t[1] > v)) xs.push(p[0] + (v - p[1]) * (t[0] - p[0]) / (t[1] - p[1])) } });
        xs.sort(function (a, b) { return a - b });
        for (var t = 0; t + 1 < xs.length; t += 2) for (var i = Math.max(i0, Math.ceil(xs[t] / du - 0.5)); i <= Math.min(i1, Math.floor(xs[t + 1] / du - 0.5)); i++) add((i + 0.5) * du, v);
      }
      if (vals.length < 9) { vals = []; s = s15 = s25 = sx = sy = 0; mn = 1e9; mx = -1e9; for (var jj = j0; jj <= j1; jj++) for (var ii = i0; ii <= i1; ii++) add((ii + 0.5) * du, (jj + 0.5) * du) }
      if (!vals.length) throw new Error('no cell');
      vals.sort(function (a, b) { return a - b });
      var n = vals.length, cu = wx(lon), cv = wy(lat), asp = (Math.atan2(-sx, sy) * 57.29577951 + 360) % 360;
      /* 단면 — 필지 중심을 지나는 동서·남북 두 줄 */
      function prof(ns) {
        var o = [], a = ns ? v0 : u0, b = ns ? v1 : u1;
        for (var k = 0; k <= 40; k++) { var q = a + (b - a) * k / 40; o.push(Math.round(samp(G, e, ns ? cu : q, ns ? q : cv) * 10) / 10) }
        return { len: Math.round((b - a) * mW), h: o };
      }
      function r2(q) { return Math.round(q * 100) / 100 }
      var S = { mean: r2(s / n), center: r2(samp(G, sl, cu, cv)), max: r2(vals[n - 1]), p95: r2(vals[Math.min(n - 1, Math.floor(n * 0.95))]),
        over15: r2(s15 / n * 100), over25: r2(s25 / n * 100), lo: Math.round(mn), hi: Math.round(mx), asp: Math.round(asp), dir: dir(asp), cells: n, ew: prof(false), ns: prof(true) };
      S.pct = Math.round(Math.tan(S.mean * Math.PI / 180) * 1000) / 10;
      return near(cu, cv, mW).then(function (q) { if (q) { S.peak = Math.round(q.hi); S.foot = Math.round(q.lo); if (q.hi > q.lo) S.ridge = Math.round((mx - q.lo) / (q.hi - q.lo) * 100) } return S }, function () { return S });
    });
  }
  /* 반경 1km 안 최고·최저 — 표고(산자락~산정부) 참고 비율용 */
  function near(cu, cv, mW) {
    var d = 1000 / mW;
    return grid(13, cu - d, cv - d, cu + d, cv + d).then(function (G) {
      var lo = 1e9, hi = -1e9, k = G.cell;
      for (var v = cv - d; v <= cv + d; v += k) for (var u = cu - d; u <= cu + d; u += k) {
        if ((u - cu) * (u - cu) + (v - cv) * (v - cv) > d * d) continue;
        var h = samp(G, G.e, u, v); if (h == null) continue; if (h < lo) lo = h; if (h > hi) hi = h;
      }
      return hi > lo ? { lo: lo, hi: hi } : null;
    });
  }
  g.KTS_TERRAIN = { parcel: parcel };
})(window);
