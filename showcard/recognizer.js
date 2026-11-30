/* 쇼카드 인식 엔진 v3
   사진 → 바코드: 원본·밝기임계값·이진화·회전·영역크롭·타일을 순차 시도
   창(global)에 ShowCardBarcode 로 노출 */
(function (global) {
  'use strict';

  const FMT = ['EAN_13', 'EAN_8', 'UPC_A', 'CODE_128', 'CODE_39', 'ITF', 'QR_CODE'];

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }
  function ctx2d(c) { return c.getContext('2d', { willReadFrequently: true }); }

  function drawScaled(img, maxSide) {
    const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
    const s = Math.min(1, maxSide / Math.max(W, H));
    const c = makeCanvas(W * s, H * s);
    const x = ctx2d(c);
    x.imageSmoothingQuality = 'medium';
    x.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  function rotate(canvas, deg) {
    if (!deg) return canvas;
    const swap = deg % 180 !== 0;
    const c = makeCanvas(swap ? canvas.height : canvas.width, swap ? canvas.width : canvas.height);
    const x = ctx2d(c);
    x.save();
    if (deg === 90) { x.translate(c.width, 0); x.rotate(Math.PI / 2); }
    else if (deg === 180) { x.translate(c.width, c.height); x.rotate(Math.PI); }
    else { x.translate(0, c.height); x.rotate(-Math.PI / 2); }
    x.drawImage(canvas, 0, 0);
    x.restore();
    return c;
  }

  function otsuOf(gray) {
    const hist = new Uint32Array(256);
    for (let i = 0; i < gray.length; i++) hist[gray[i]]++;
    const total = gray.length;
    let sum = 0, sumB = 0, wB = 0, maxVar = -1, best = 128;
    for (let i = 0; i < 256; i++) sum += i * hist[i];
    for (let i = 0; i < 256; i++) {
      wB += hist[i]; if (!wB) continue;
      const wF = total - wB; if (!wF) break;
      sumB += i * hist[i];
      const mB = sumB / wB, mF = (sum - sumB) / wF;
      const v = wB * wF * (mB - mF) * (mB - mF);
      if (v > maxVar) { maxVar = v; best = i; }
    }
    return best;
  }

  function grayOf(canvas) {
    const d = ctx2d(canvas).getImageData(0, 0, canvas.width, canvas.height).data;
    const g = new Uint8Array(canvas.width * canvas.height);
    for (let i = 0, j = 0; i < d.length; i += 4, j++) g[j] = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) | 0;
    return g;
  }

  /* 고정 임계값 이진화 (모눈/나뭇결 같은 배경 잡음 제거에 강함) */
  function fixedBin(canvas, threshold) {
    const c = makeCanvas(canvas.width, canvas.height);
    const x = ctx2d(c);
    x.drawImage(canvas, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
    const t = threshold;
    for (let i = 0; i < p.length; i += 4) {
      const g = p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114;
      const v = g < t ? 0 : 255;
      p[i] = p[i + 1] = p[i + 2] = v; p[i + 3] = 255;
    }
    x.putImageData(d, 0, 0);
    return c;
  }

  function binarize(canvas) { return fixedBin(canvas, otsuOf(grayOf(canvas))); }

  /* 큰 단색 영역(라벨/용지) 찾기 */
  function components(canvas, bright, fixedThreshold) {
    const small = drawScaled(canvas, 320);
    const g = grayOf(small);
    const t = fixedThreshold || otsuOf(g);
    const w = small.width, h = small.height;
    const mask = new Uint8Array(w * h);
    for (let i = 0; i < g.length; i++) mask[i] = (bright ? g[i] > t : g[i] <= t) ? 1 : 0;
    const seen = new Uint8Array(w * h);
    const stack = new Int32Array(w * h);
    const out = [];
    for (let start = 0; start < mask.length; start++) {
      if (!mask[start] || seen[start]) continue;
      let sp = 0; stack[sp++] = start; seen[start] = 1;
      let minX = w, maxX = 0, minY = h, maxY = 0, area = 0;
      while (sp) {
        const p = stack[--sp];
        const px = p % w, py = (p / w) | 0;
        area++;
        if (px < minX) minX = px; if (px > maxX) maxX = px;
        if (py < minY) minY = py; if (py > maxY) maxY = py;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = py + dy; if (ny < 0 || ny >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = px + dx; if (nx < 0 || nx >= w) continue;
            const q = ny * w + nx;
            if (mask[q] && !seen[q]) { seen[q] = 1; stack[sp++] = q; }
          }
        }
      }
      const bw = maxX - minX + 1, bh = maxY - minY + 1;
      out.push({
        x: minX / w * canvas.width, y: minY / h * canvas.height,
        w: bw / w * canvas.width, h: bh / h * canvas.height,
        area: area / (w * h), fill: area / (bw * bh)
      });
    }
    out.sort(function (a, b) { return b.area - a.area; });
    return out.filter(function (r) { return r.area > 0.015 && r.fill > 0.3 && r.w > 40 && r.h > 30; }).slice(0, 2);
  }

  /* 흰 종이(라벨·용지) 찾기: 밝기 임계값 여러 개를 시도해 가장 그럴듯한 사각 영역 */
  function findPaper(canvas) {
    let best = null;
    [205, 190, 222, 175].forEach(function (th) {
      const cs = components(canvas, true, th);
      for (const r of cs) {
        if (r.area < 0.04 || r.area > 0.96) continue;
        if (r.fill < 0.45) continue;
        const ar = r.w / r.h;
        if (ar < 0.25 || ar > 4.2) continue;
        const score = r.area * r.fill;
        if (!best || score > best.score) best = { r: r, score: score, th: th };
      }
    });
    return best ? best.r : null;
  }

  function crop(canvas, r, targetW, padRatio) {
    const pad = Math.round(Math.min(r.w, r.h) * (padRatio === undefined ? 0.04 : padRatio));
    const x0 = Math.max(0, r.x - pad), y0 = Math.max(0, r.y - pad);
    const x1 = Math.min(canvas.width, r.x + r.w + pad), y1 = Math.min(canvas.height, r.y + r.h + pad);
    const rw = Math.max(1, x1 - x0), rh = Math.max(1, y1 - y0);
    const s = Math.min(3.5, Math.max(0.4, (targetW || 1200) / rw));
    const c = makeCanvas(rw * s, rh * s);
    const x = ctx2d(c);
    x.imageSmoothingQuality = 'medium';
    x.drawImage(canvas, x0, y0, rw, rh, 0, 0, c.width, c.height);
    return c;
  }

  function decodeZX(canvas) {
    const Z = global.ZXing;
    if (!Z) return null;
    try {
      const lum = new Z.HTMLCanvasElementLuminanceSource(canvas);
      const bmp = new Z.BinaryBitmap(new Z.HybridBinarizer(lum));
      const hints = new Map();
      hints.set(Z.DecodeHintType.TRY_HARDER, true);
      const fs = FMT.map(function (n) { return Z.BarcodeFormat[n]; }).filter(function (v) { return v !== undefined; });
      if (fs.length) hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, fs);
      const rd = new Z.MultiFormatReader();
      rd.setHints(hints);
      const res = rd.decode(bmp);
      if (res && res.getText()) {
        let pts = null;
        try {
          const rp = res.getResultPoints();
          if (rp && rp.length) pts = rp.map(function (q) { return { x: q.getX(), y: q.getY() }; });
        } catch (e) { pts = null; }
        return { value: res.getText(), format: String(res.getBarcodeFormat() || ''), points: pts };
      }
    } catch (e) { /* 못 찾음 */ }
    return null;
  }

  function decodeNative(canvas) {
    return new Promise(function (resolve) {
      if (typeof global.BarcodeDetector === 'undefined') return resolve(null);
      let det;
      try {
        det = new global.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf', 'qr_code'] });
      } catch (e) { return resolve(null); }
      det.detect(canvas).then(function (f) {
        resolve(f && f.length && f[0].rawValue ? { value: String(f[0].rawValue), format: f[0].format || '' } : null);
      }).catch(function () { resolve(null); });
    });
  }

  async function tryCanvas(c) {
    let r = decodeZX(c);
    if (r) return r;
    return await decodeNative(c);
  }

  /* 바코드 위치를 기준으로 라벨 영역을 잘라 OCR에 넘긴다 */
  function labelFromBarcode(canvas, pts) {
    if (!pts || pts.length < 2) return null;
    const xs = pts.map(function (p) { return p.x; });
    const ys = pts.map(function (p) { return p.y; });
    const x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    const y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    const bw = Math.max(6, x1 - x0), bh = Math.max(6, y1 - y0);
    let r;
    if (bh >= bw) {
      // 세로 바코드: 오른쪽(글자)까지 넓게
      r = { x: x0 - bw * 0.35, y: y0 - bh * 0.18, w: bw * 6.2, h: bh * 1.5 };
    } else {
      // 가로 바코드: 위쪽(상품명·가격)까지 넓게
      r = { x: x0 - bw * 0.10, y: y0 - bh * 3.1, w: bw * 1.25, h: bh * 4.2 };
    }
    const x = Math.max(0, r.x), y = Math.max(0, r.y);
    const w = Math.min(canvas.width - x, r.w), h = Math.min(canvas.height - y, r.h);
    if (w < 40 || h < 30) return null;
    return crop(canvas, { x: x, y: y, w: w, h: h }, 1400, 0);
  }

  function fixedScales(img) {
    const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
    const out = [];
    [1600, 1200, 2200].forEach(function (m) {
      const s = Math.min(1, m / Math.max(W, H));
      const key = Math.round(W * s) + 'x' + Math.round(H * s);
      if (!out.some(function (o) { return o.key === key; })) out.push({ key: key, maxSide: m });
    });
    return out;
  }

  /* ── 사진 한 장에서 바코드 ──────────────────────────────────── */
  async function readBarcode(img, opts) {
    opts = opts || {};
    const log = [];
    const onStep = opts.onStep || function () {};
    const source = opts.canvas || drawScaled(img, 1700);
    const scales = fixedScales(img);
    let step = 0;
    const estTotal = scales.length * 5 + 6 + 10;

    let winCanvas = null;
    async function attempt(name, canvas) {
      step++;
      onStep(name, step, estTotal);
      const hit = await tryCanvas(canvas);
      log.push({ name: name, hit: hit ? hit.value : null });
      if (hit) winCanvas = canvas;
      return hit;
    }

    // 1) 배율 × 임계값 스윕 (회전 없이)
    for (const sc of scales) {
      const base = sc.maxSide === 1700 ? source : drawScaled(img, sc.maxSide);
      const variants = [
        ['raw', base],
        ['t170', fixedBin(base, 170)],
        ['t150', fixedBin(base, 150)],
        ['t190', fixedBin(base, 190)],
        ['otsu', binarize(base)]
      ];
      for (const v of variants) {
        const hit = await attempt(v[0] + '@' + sc.key, v[1]);
        if (hit) return { value: hit.value, format: hit.format, via: log[log.length - 1].name, log: log, label: labelFromBarcode(v[1], hit.points), canvas: v[1] };
      }
    }

    // 2) 회전 (세로 바코드)
    const base0 = drawScaled(img, 1600);
    for (const rot of [90, 270, 180]) {
      for (const v of [['raw', base0], ['t170', fixedBin(base0, 170)]]) {
        const rotated = rotate(v[1], rot);
        const hit = await attempt(v[0] + '+' + rot, rotated);
        if (hit) return { value: hit.value, format: hit.format, via: log[log.length - 1].name, log: log, label: labelFromBarcode(rotated, hit.points), canvas: rotated };
      }
    }

    // 3) 라벨(밝은/어두운 큰 영역) 크롭
    const base = drawScaled(img, 1600);
    const regs = components(base, true).concat(components(base, false));
    for (let i = 0; i < regs.length && i < 2; i++) {
      const cc = crop(base, regs[i], 1200, 0.04);
      for (const t of [0, 170, 150]) {
        const cand = t ? fixedBin(cc, t) : cc;
        const hit = await attempt('reg' + i + (t ? '_t' + t : ''), cand);
        if (hit) return { value: hit.value, format: hit.format, via: log[log.length - 1].name, log: log, label: labelFromBarcode(cand, hit.points), canvas: cand };
      }
      for (const rot of [90, 270]) {
        const rc = rotate(cc, rot);
        const hit = await attempt('reg' + i + '+' + rot, rc);
        if (hit) return { value: hit.value, format: hit.format, via: log[log.length - 1].name, log: log, label: labelFromBarcode(rc, hit.points), canvas: rc };
      }
    }

    // 4) 겹침 타일
    const tw = base.width * 0.5, th = base.height * 0.5;
    for (let gy = 0; gy < 2; gy++) {
      for (let gx = 0; gx < 2; gx++) {
        const t = crop(base, { x: gx * (base.width - tw), y: gy * (base.height - th), w: tw, h: th }, 1200, 0);
        for (const rot of [0, 90]) {
          const tc = rot ? rotate(t, rot) : t;
          const hit = await attempt('tile' + gx + gy + (rot ? '+' + rot : ''), tc);
          if (hit) return { value: hit.value, format: hit.format, via: log[log.length - 1].name, log: log, label: labelFromBarcode(tc, hit.points), canvas: tc };
        }
      }
    }

    return { value: null, log: log };
  }

  /* ── 36칸 용지 사진 → 칸별 바코드 ───────────────────────────── */
  async function readSheetCells(img, onCell, opts) {
    opts = opts || {};
    const base = drawScaled(img, 2400);
    let page = findPaper(base);
    if (!page) {
      const bright = components(base, true);
      const dark = components(base, false);
      page = bright[0] || dark[0];
    }
    if (!page) page = { x: 0, y: 0, w: base.width, h: base.height };
    // 용지 비율 보정: 4:9 칸 격자가 들어가도록 여백 살짝
    const out = new Array(36).fill(null);
    const cw = page.w / 4, ch = page.h / 9;
    for (let r = 0; r < 9; r++) {
      for (let col = 0; col < 4; col++) {
        const i = r * 4 + col;
        const c = crop(base, { x: page.x + col * cw, y: page.y + r * ch, w: cw, h: ch }, 1100, 0.02);
        let hit = await tryCanvas(c);
        if (!hit) hit = await tryCanvas(fixedBin(c, 170));
        if (!hit) hit = await tryCanvas(rotate(c, 90));
        if (!hit) hit = await tryCanvas(rotate(c, 270));
        out[i] = hit ? hit.value : null;
        if (onCell) onCell(i, out[i]);
      }
    }
    return out;
  }

  /* ── OCR용 라벨 영역 크롭 ───────────────────────────────────── */
  function labelCrop(img, maxSide) {
    const base = drawScaled(img, maxSide || 1800);
    const paper = findPaper(base);
    if (paper) return crop(base, paper, 1500, 0.015);
    return base;
  }

  global.ShowCardBarcode = {
    readBarcode: readBarcode,
    findPaper: findPaper,
    readSheetCells: readSheetCells,
    labelCrop: labelCrop,
    drawScaled: drawScaled,
    rotate: rotate,
    binarize: binarize,
    fixedBin: fixedBin,
    components: components,
    crop: crop,
    decodeZX: decodeZX
  };
})(window);
