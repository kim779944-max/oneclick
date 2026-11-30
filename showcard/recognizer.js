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

  /* ═════════ 다중 라벨(여러 칸이 한 사진에) 자동 탐지 ═════════
     종이 기울기·형광등 반사·나뭇결 배경과 무관하게, 사진 안의 '촘촘한 세로줄 패턴'
     = 바코드 블록을 모두 찾아내고, 블록마다 위쪽 상품명·가격까지 포함한 칸으로 잘라낸다. */

  /* 적분 영상 + 박스 평균 */
  function boxMean(mask, w, h, r) {
    const S = new Int32Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
      let rowSum = 0;
      const o = (y + 1) * (w + 1), op = y * (w + 1);
      for (let x = 0; x < w; x++) { rowSum += mask[y * w + x]; S[o + x + 1] = S[op + x + 1] + rowSum; }
    }
    const out = new Float32Array(w * h);
    const W1 = w + 1;
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      const a0 = y0 * W1, a1 = y1 * W1;
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
        const s = S[a1 + x1] - S[a0 + x1] - S[a1 + x0] + S[a0 + x0];
        out[y * w + x] = s / ((y1 - y0) * (x1 - x0));
      }
    }
    return out;
  }

  /* 바코드 블록 후보: 지역평균 이진화 → x방향 전이 → 밀도 지도 → 연결요소 */
  function detectBarBoxes(canvas, opts) {
    opts = opts || {};
    const w = canvas.width, h = canvas.height;
    if (w < 80 || h < 80) return [];
    const g = grayOf(canvas);
    const minSide = Math.min(w, h);

    // 1) 지역 평균보다 확실히 어두운 화소 (조명 얼룩·반사에 강함)
    const rw = Math.max(10, Math.round(minSide * 0.03));
    const mean = boxMean(g, w, h, rw);
    const dark = new Uint8Array(w * h);
    for (let i = 0; i < dark.length; i++) {
      const m = mean[i];
      dark[i] = (m > 70 && g[i] < m - 16) ? 1 : 0;
    }

    // 2) 가로 스캔에서 어둠↔밝음이 바뀌는 지점 (바코드 세로줄 = 촘촘한 전이)
    const t = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const o = y * w;
      for (let x = 1; x < w; x++) t[o + x] = dark[o + x] !== dark[o + x - 1] ? 1 : 0;
    }

    // 3) 전이 밀도 (13~23px 창)
    const br = Math.max(4, Math.round(minSide * 0.009));
    const dens = boxMean(t, w, h, br);
    const th = opts.threshold || 0.20;
    const mask = new Uint8Array(w * h);
    for (let i = 0; i < mask.length; i++) mask[i] = dens[i] > th ? 1 : 0;

    // 4) 연결요소
    const lab = new Int32Array(w * h);
    const stack = new Int32Array(w * h);
    const boxes = [];
    for (let start = 0; start < mask.length; start++) {
      if (!mask[start] || lab[start]) continue;
      let sp = 0; stack[sp++] = start; lab[start] = 1;
      let minX = w, maxX = 0, minY = h, maxY = 0, cnt = 0;
      while (sp) {
        const p = stack[--sp];
        const px = p % w, py = (p / w) | 0;
        cnt++;
        if (px < minX) minX = px; if (px > maxX) maxX = px;
        if (py < minY) minY = py; if (py > maxY) maxY = py;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = py + dy; if (ny < 0 || ny >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = px + dx; if (nx < 0 || nx >= w) continue;
            const q = ny * w + nx;
            if (mask[q] && !lab[q]) { lab[q] = 1; stack[sp++] = q; }
          }
        }
      }
      const bw = maxX - minX + 1, bh = maxY - minY + 1;
      boxes.push({ x: minX, y: minY, w: bw, h: bh, area: cnt, fill: cnt / (bw * bh) });
    }

    // 5) 바코드다운 모양만 (가로로 길고, 납작하고, 속이 꽉 참)
    let cand = boxes.filter(function (b) {
      if (b.w < w * 0.05 || b.w > w * 0.92) return false;
      if (b.h < h * 0.008 || b.h > h * 0.22) return false;
      const ar = b.w / b.h;
      if (ar < 1.5 || ar > 11) return false;
      if (b.fill < 0.45) return false;
      return true;
    });

    // 6) 반사·이물로 끊긴 조각 붙이기 (같은 줄에서 가까운 조각)
    cand.sort(function (a, b) { return b.area - a.area; });
    const merged = [];
    cand.forEach(function (b) {
      for (const m of merged) {
        const ov = Math.min(b.y + b.h, m.y + m.h) - Math.max(b.y, m.y);
        if (ov < Math.min(b.h, m.h) * 0.55) continue;
        const gap = Math.max(m.x, b.x) - Math.min(m.x + m.w, b.x + b.w);
        if (gap > Math.max(b.h, m.h) * 0.45) continue;
        const x0 = Math.min(b.x, m.x), x1 = Math.max(b.x + b.w, m.x + m.w);
        const y0 = Math.min(b.y, m.y), y1 = Math.max(b.y + b.h, m.y + m.h);
        m.x = x0; m.y = y0; m.w = x1 - x0; m.h = y1 - y0; m.area += b.area;
        m.fill = m.area / (m.w * m.h);
        return;
      }
      merged.push({ x: b.x, y: b.y, w: b.w, h: b.h, area: b.area, fill: b.fill });
    });

    return merged.filter(function (b) {
      return (b.w / b.h) >= 1.5 && b.w >= w * 0.05;
    }).sort(function (a, b) { return (a.y - b.y) || (a.x - b.x); });
  }

  /* 후보 블록 하나 → 바코드 값 (여백을 달리해 여러 번 시도) */
  async function decodeBarBox(big, box) {
    const targetW = Math.min(1500, Math.max(700, box.w * 4));
    const cfgs = [
      [0.06, 0.20, 'raw'], [0.06, 0.20, 'b170'], [0.14, 0.26, 'raw'], [0.14, 0.26, 'b170'],
      [0.03, 0.12, 'raw'], [0.03, 0.12, 'b150'], [0.20, 0.30, 'raw'], [0.06, 0.20, 'otsu'],
      [0.14, 0.26, 'otsu'], [0.03, 0.12, 'otsu']
    ];
    for (let i = 0; i < cfgs.length; i++) {
      const c = cfgs[i];
      const x = Math.max(0, box.x - box.w * c[0]), y = Math.max(0, box.y - box.h * c[1]);
      const w = Math.min(big.width - x, box.w + box.w * c[0] * 2);
      const h = Math.min(big.height - y, box.h + box.h * c[1] * 2);
      if (w < 12 || h < 8) continue;
      let cc = crop(big, { x: x, y: y, w: w, h: h }, targetW, 0);
      if (c[2] === 'b170') cc = fixedBin(cc, 170);
      else if (c[2] === 'b150') cc = fixedBin(cc, 150);
      else if (c[2] === 'otsu') cc = binarize(cc);
      const hit = await tryCanvas(cc);
      if (hit) return hit;
      if (i === cfgs.length - 1) {
        // 위아래가 뒤집혀 찍힌 사진
        const r180 = rotate(cc, 180);
        const hit2 = await tryCanvas(r180);
        if (hit2) return hit2;
      }
    }
    return null;
  }

  function digitsOf(v) {
    const s = String(v || '').replace(/\D/g, '');
    return s.length >= 4 && s.length <= 20 ? s : '';
  }

  /* 사진 한 장 → 여러 칸(다중 라벨) 탐지·분할·인식
     반환 { multi, items:[{value,format,box,rect,row,col,index,label,topCrop}], canvas } */  async function findBarcodes(img, opts) {
    opts = opts || {};
    const onStep = opts.onStep || function () {};
    const W0 = img.naturalWidth || img.width, H0 = img.naturalHeight || img.height;

    // 1) 후보 탐지(빠른 저해상도)
    const small = drawScaled(img, 1100);
    const f = small.width / W0;
    const rawBoxes = detectBarBoxes(small, opts);
    if (!rawBoxes.length) return { multi: false, items: [], count: 0 };

    // 여러 칸으로 볼 만한 크기·개수인가 (36칸 용지처럼 작은 바코드가 수십 개면 기존 용지 경로로)
    const widthInFull = rawBoxes[0].w / f;
    if (rawBoxes.length < 2 || rawBoxes.length > 24 || widthInFull < W0 * 0.06) {
      return { multi: false, items: [], count: rawBoxes.length };
    }

    // 3) 인식은 원본에 가까운 해상도에서
    const big = drawScaled(img, Math.min(2600, Math.max(W0, H0)));
    const k = big.width / small.width;
    const boxes = rawBoxes.map(function (b) {
      return { x: b.x * k, y: b.y * k, w: b.w * k, h: b.h * k };
    });

    // 4) 후보마다 바코드 읽기
    const items = [];
    for (let i = 0; i < boxes.length; i++) {
      onStep('바코드 ' + (i + 1) + '/' + boxes.length, i, boxes.length);
      const hit = await decodeBarBox(big, boxes[i]);
      items.push({
        box: boxes[i], value: hit ? (digitsOf(hit.value) || String(hit.value)) : '', format: hit ? hit.format : ''
      });
    }
    const okN = items.filter(function (it) { return it.value; }).length;
    // 여러 칸이 아니라 A4 36칸 용지처럼 아주 많은 후보만 잡힌 경우는 기존 용지 경로로 넘긴다
    const ratio = items.length ? okN / items.length : 0;
    if (okN < 2 || (items.length > 8 && ratio < 0.5)) return { multi: false, items: items, count: boxes.length };

    // 같은 바코드를 중복으로 잡은 후보는 하나만 남긴다
    const uniq = [];
    items.forEach(function (it) {
      for (const o of uniq) {
        const ocx = o.box.x + o.box.w / 2, ocy = o.box.y + o.box.h / 2;
        const cx = it.box.x + it.box.w / 2, cy = it.box.y + it.box.h / 2;
        if (Math.abs(cx - ocx) < o.box.w * 0.35 && Math.abs(cy - ocy) < o.box.h * 0.35) {
          if (!o.value && it.value) { o.value = it.value; o.format = it.format; }
          return;
        }
      }
      uniq.push(it);
    });
    items.length = 0;
    uniq.forEach(function (v) { items.push(v); });

    // 5) 후보 정리: 읽힌 바코드와 같은 크기·모양인 칸만 남긴다
    //    (상품명·가격 글자 덩어리나 배경 무늬가 칸으로 새는 것을 막음)
    const ws = items.filter(function (it) { return it.value; }).map(function (it) { return it.box.w; }).sort(function (a, b) { return a - b; });
    const hs2 = items.filter(function (it) { return it.value; }).map(function (it) { return it.box.h; }).sort(function (a, b) { return a - b; });
    const mw = ws[Math.floor(ws.length / 2)] || 1;
    const mh2 = hs2[Math.floor(hs2.length / 2)] || 1;
    const kept = items.filter(function (it) {
      if (it.value) return true;
      const rw = it.box.w / mw, rh = it.box.h / mh2, ar = it.box.w / it.box.h;
      if (!(rw >= 0.55 && rw <= 1.6 && rh >= 0.5 && rh <= 1.8 && ar >= 1.8 && ar <= 6.5)) return false;
      // 이미 읽힌 칸과 겹치면 버림
      for (const o of items) {
        if (!o.value) continue;
        const ox = Math.min(it.box.x + it.box.w, o.box.x + o.box.w) - Math.max(it.box.x, o.box.x);
        const oy = Math.min(it.box.y + it.box.h, o.box.y + o.box.h) - Math.max(it.box.y, o.box.y);
        if (ox > 0 && oy > 0 && ox > Math.min(it.box.w, o.box.w) * 0.5 && oy > Math.min(it.box.h, o.box.h) * 0.5) return false;
      }
      return true;
    });
    items.length = 0;
    kept.forEach(function (v) { items.push(v); });

    layoutCells(items, big.width, big.height);
    // 칸 이미지(검토 창 썸네일)와 상품명·가격 크롭을 준비
    items.forEach(function (it) {
      it.label = crop(big, it.rect, 520, 0);
      it.barsTop = barTopOf(big, it.box);
      it.topCrop = textCrop(big, it.rect, it.barsTop);
      it.priceBand = priceBandOf(it.topCrop);
    });
    return { multi: true, items: items, count: boxes.length, canvas: big };
  }

  /* 바코드 줄이 실제로 시작하는 y (가격 숫자와 바코드를 가르는 기준) */
  function barTopOf(big, box) {
    const x0 = Math.max(0, Math.round(box.x + box.w * 0.08));
    const x1 = Math.min(big.width, Math.round(box.x + box.w * 0.92));
    const y0 = Math.max(0, Math.round(box.y - box.h * 0.20));
    const y1 = Math.min(big.height, Math.round(box.y + box.h * 0.90));
    const w = x1 - x0, h = y1 - y0;
    if (w < 20 || h < 10) return box.y;
    const d = ctx2d(big).getImageData(x0, y0, w, h).data;
    const g = new Uint8Array(w * h);
    for (let i = 0, j = 0; i < d.length; i += 4, j++) g[j] = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) | 0;
    const t = otsuOf(g);
    const need = w * 0.13;
    const counts = new Int32Array(h);
    for (let y = 0; y < h; y++) {
      const o = y * w;
      let n = 0;
      for (let x = 1; x < w; x++) if ((g[o + x] < t) !== (g[o + x - 1] < t)) n++;
      counts[y] = n;
    }
    for (let y = 0; y + 2 < h; y++) {
      if (counts[y] > need && counts[y + 1] > need && counts[y + 2] > need) return y0 + y;
    }
    return box.y;
  }

  /* 상품명·가격 크롭: 바코드 줄 아래는 흰색으로 지워 글자만 남긴다 */
  function textCrop(big, rect, barsTop) {
    const h = Math.max(16, Math.min(rect.h, barsTop - rect.y + 4));
    const c = crop(big, { x: rect.x, y: rect.y, w: rect.w, h: h }, 1300, 0);
    const s = c.height / h;
    const x = ctx2d(c);
    x.fillStyle = '#fff';
    x.fillRect(0, Math.max(0, Math.floor((barsTop - rect.y - 2) * s)), c.width, c.height);
    return c;
  }

  /* 가격 띠: 글자 크롭의 맨 아랫줄(가장 큰 숫자 줄)만 잘라 숫자 전용 인식에 넘긴다 */
  function priceBandOf(textCanvas) {
    const c = textCanvas;
    const w = c.width, h = c.height;
    if (w < 20 || h < 10) return null;
    const g = grayOf(c);
    const t = otsuOf(g);
    const rows = new Int32Array(h);
    for (let y = 0; y < h; y++) {
      const o = y * w;
      let n = 0;
      for (let x = 0; x < w; x++) if (g[o + x] < t) n++;
      rows[y] = n;
    }
    const minC = Math.max(3, w * 0.004);
    let y1 = h - 1;
    while (y1 > 0 && rows[y1] < minC) y1--;
    if (y1 <= 0) return null;
    let y0 = y1, gap = 0;
    const maxGap = Math.max(3, Math.round(h * 0.02));
    while (y0 > 0) {
      if (rows[y0 - 1] >= minC) { y0--; gap = 0; }
      else { gap++; if (gap > maxGap) break; y0--; }
    }
    const pad = Math.round((y1 - y0 + 1) * 0.14);
    const y = Math.max(0, y0 - pad);
    const hh = Math.min(h, y1 + pad + 1) - y;
    if (hh < 8) return null;
    return crop(c, { x: 0, y: y, w: w, h: hh }, 900, 0);
  }

  /* 칸 위치 잡기: 행→열(위→아래, 왼→오른) 순서 + 칸 사각형 */
  function layoutCells(items, W, H) {
    const arr = items.slice().sort(function (a, b) { return (a.box.y + a.box.h / 2) - (b.box.y + b.box.h / 2); });
    const hs = arr.map(function (i) { return i.box.h; }).sort(function (a, b) { return a - b; });
    const mh = hs[Math.floor(hs.length / 2)] || 10;
    const rows = [];
    arr.forEach(function (it) {
      const cy = it.box.y + it.box.h / 2;
      let row = null;
      for (let i = 0; i < rows.length; i++) {
        if (Math.abs(rows[i].cy - cy) < mh * 0.9) { row = rows[i]; break; }
      }
      if (!row) { row = { cy: cy, items: [] }; rows.push(row); }
      row.items.push(it);
      row.cy = (row.cy * (row.items.length - 1) + cy) / row.items.length;
    });
    rows.sort(function (a, b) { return a.cy - b.cy; });
    rows.forEach(function (r) { r.items.sort(function (a, b) { return a.box.x - b.box.x; }); });

    // 세로 간격(행 피치)
    const tops = rows.map(function (r) { return Math.min.apply(null, r.items.map(function (i) { return i.box.y; })); });
    let vpitch = 0;
    if (rows.length > 1) {
      let s = 0;
      for (let i = 1; i < tops.length; i++) s += tops[i] - tops[i - 1];
      vpitch = s / (rows.length - 1);
    }
    if (!(vpitch > 0)) {
      const hh = rows[0] ? Math.max.apply(null, rows[0].items.map(function (i) { return i.box.h; })) : 40;
      vpitch = hh * 3.2;
    }

    let index = 0;
    rows.forEach(function (row, ri) {
      const rowBottom = Math.max.apply(null, row.items.map(function (i) { return i.box.y + i.box.h; }));
      const prevBottom = ri > 0
        ? Math.max.apply(null, rows[ri - 1].items.map(function (i) { return i.box.y + i.box.h; }))
        : 0;
      row.items.forEach(function (it, ci) {
        const b = it.box;
        const cx = b.x + b.w / 2;
        let left, right;
        if (row.items.length > 1) {
          left = ci > 0 ? (row.items[ci - 1].box.x + row.items[ci - 1].box.w / 2 + cx) / 2 : cx - ((row.items[1].box.x + row.items[1].box.w / 2) - cx) * 0.5 - b.w * 0.12;
          right = ci < row.items.length - 1 ? (cx + (row.items[ci + 1].box.x + row.items[ci + 1].box.w / 2)) / 2 : cx + (cx - (row.items[ci - 1].box.x + row.items[ci - 1].box.w / 2)) * 0.5 + b.w * 0.12;
        } else {
          left = cx - b.w * 0.62; right = cx + b.w * 0.62;
        }
        const top0 = b.y - vpitch * 0.70;
        let top = top0 < 0 ? 0 : top0;
        if (top < prevBottom - vpitch * 0.30) top = Math.max(0, prevBottom - vpitch * 0.30);
        if (top < 0) top = 0;
        let bottom = b.y + b.h + vpitch * 0.30;
        if (bottom > H) bottom = H;
        left = Math.max(0, left - b.w * 0.04);
        right = Math.min(W, right + b.w * 0.04);
        it.row = ri; it.col = ci; it.index = index++;
        it.rect = { x: left, y: top, w: Math.max(20, right - left), h: Math.max(20, bottom - top) };
      });
    });
    items.sort(function (a, b) { return a.index - b.index; });
    return items;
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
    findBarcodes: findBarcodes,
    priceBandOf: priceBandOf,
    detectBarBoxes: detectBarBoxes,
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
