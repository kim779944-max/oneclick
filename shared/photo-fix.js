/* ==========================================================================
   사진 손질 — 폰 화면 캡처(로드뷰·디스코·내비)에서 위아래 상태바·광고·내비바를 잘라 낸다
   (370 · 2026-12-02 트랙3)
   --------------------------------------------------------------------------
   · 사진은 자르지 않는다(100% 다 보이게). 다만 **화면 캡처**는 사진이 아닌 띠가
     위아래에 붙어 있어서, 사진 부분만 남기고 잘라 낸다.
   · 판단: 세로 사진이고, 위/아래 끝 줄과 같은 색이 이어지는 구간(띠)을 찾는다.
     띠가 전체 높이의 22%를 넘으면 자르지 않는다(사진을 잘못 자르지 않게).
     KTS_PHOTO.clean(dataUrl)  → Promise<dataUrl>   (자를 것이 없으면 그대로)
     KTS_PHOTO.isCapture(img)  → true/false
   ========================================================================== */
(function (g) {
  'use strict';
  var K = g.KTS_PHOTO = {};

  function load(src) {
    return new Promise(function (res) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = function () { res(null); };
      im.src = src;
    });
  }

  function pxRow(x, w, y) {
    var d = x.getImageData(0, y, w, 1).data;
    var r = 0, gg = 0, b = 0, n = w, i;
    for (i = 0; i < w; i++) { r += d[i * 4]; gg += d[i * 4 + 1]; b += d[i * 4 + 2]; }
    r /= n; gg /= n; b /= n;
    var dev = 0;
    for (i = 0; i < w; i++) {
      dev += Math.abs(d[i * 4] - r) + Math.abs(d[i * 4 + 1] - gg) + Math.abs(d[i * 4 + 2] - b);
    }
    return { r: r, g: gg, b: b, flat: dev / (n * 3) };
  }

  /* 줄마다 「사진다운 색」이 얼마나 되는지 (UI 띠와 사진을 가른다) */
  function photoRows(x, w, h) {
    var rows = [];
    for (var y = 0; y < h; y++) {
      var d = x.getImageData(0, y, w, 1).data, col = 0, n = 0;
      for (var i = 0; i < w; i++) {
        var r = d[i * 4], g2 = d[i * 4 + 1], b = d[i * 4 + 2];
        var mx = Math.max(r, g2, b), mn = Math.min(r, g2, b);
        if (mx - mn > 26) col++;
        n++;
      }
      rows.push(col / n);
    }
    return rows;
  }
  /* 위에서부터 「사진이 이어지는」 첫 줄 / 아래에서부터 마지막 줄 */
  function edgeRun(rows, th) {
    var H = rows.length, win = Math.max(6, Math.round(H * 0.10)), i, k, good;
    var start = 0;
    for (i = 0; i < H; i++) {
      good = 0;
      for (k = i; k < Math.min(H, i + win); k++) if (rows[k] >= th) good++;
      if (good >= win * 0.65) { start = i; break; }
    }
    var end = H - 1;
    for (i = H - 1; i >= 0; i--) {
      good = 0;
      for (k = Math.max(0, i - win + 1); k <= i; k++) if (rows[k] >= th) good++;
      if (good >= win * 0.65) { end = i; break; }
    }
    return { s: start, e: end };
  }

  K.clean = function (src, pre) {
    return (pre && pre.naturalWidth ? Promise.resolve(pre) : load(src)).then(function (im) {
      if (!im || !im.naturalWidth) return src;
      var w0 = im.naturalWidth, h0 = im.naturalHeight;
      /* 세로로 긴 폰 캡처만 대상 (가로 사진·정사각은 손대지 않는다) */
      if (w0 / h0 > 0.66) return src;
      var W = 120, H = Math.max(80, Math.round(W * h0 / w0));
      var c = document.createElement('canvas');
      c.width = W; c.height = H;
      var x = c.getContext('2d');
      if (!x) return src;
      x.drawImage(im, 0, 0, W, H);
      var rows = photoRows(x, W, H);
      var run = edgeRun(rows, 0.26);
      var topShare = run.s / H, botShare = (H - 1 - run.e) / H;
      /* 사진 부분이 45~92%이고, 위나 아래에 UI 띠가 8% 이상 있어야 자른다 */
      if ((run.e - run.s) / H < 0.45 || (run.e - run.s) / H > 0.96) return src;
      if (topShare < 0.045 && botShare < 0.045) return src;
      if (topShare > 0.34 || botShare > 0.24) return src;
      var pad = Math.round(H * 0.008);
      var extraTop = topShare > 0.08 ? Math.round(H * 0.03) : 0;
      var y1 = Math.min(H - 8, run.s + extraTop), y2 = Math.min(H, run.e + 1 - pad);
      var sy = Math.round(y1 * h0 / H), sh = Math.round((y2 - y1) * h0 / H);
      if (sh < h0 * 0.4) return src;
      var o = document.createElement('canvas');
      o.width = w0; o.height = sh;
      var ox = o.getContext('2d');
      if (!ox) return src;
      ox.drawImage(im, 0, sy, w0, sh, 0, 0, w0, sh);
      try { return o.toDataURL('image/jpeg', 0.9); } catch (e) { return src; }
    });
  };

  K.debug = function (src) {
    return load(src).then(function (im) {
      var W = 120, H = Math.max(80, Math.round(W * im.naturalHeight / im.naturalWidth));
      var c = document.createElement('canvas'); c.width = W; c.height = H;
      var x = c.getContext('2d'); x.drawImage(im, 0, 0, W, H);
      var rows = photoRows(x, W, H);
      var run = edgeRun(rows, 0.26);
      return { w: im.naturalWidth, h: im.naturalHeight, W: W, H: H, run: run,
        topShare: run.s / H, botShare: (H - 1 - run.e) / H, cover: (run.e - run.s) / H };
    });
  };
  K.isCapture = function (im) {
    return !!(im && im.naturalWidth && im.naturalWidth / im.naturalHeight < 0.78);
  };
})(window);
