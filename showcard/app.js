/* ═════════ 쇼카드 프린터 · 앱 로직 ═════════
   36칸(4×9) A4 쇼카드: 상품 정보·행사 배지·누끼 사진·바코드·행사기간 → 인쇄 */
(function () {
  'use strict';

  const CELLN = 36;                    /* 저장 최대 칸(4×9). 실제 화면 칸 수는 settings.cols×rows */
  const MM = 96 / 25.4;
  const LS_KEY = 'showcard.v1';

  const $ = function (s, r) { return (r || document).querySelector(s); };
  const $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ── 상태 ─────────────────────────────────────────────────── */
  function emptyCell() {
    /* 480·482 — fz(누끼 배율, 기본 113%) · fx·fy(누끼 위치 mm) / 481 — bw·bh(배지 가로·세로 비율) */
    return { name: '', price: '', barcode: '', event: 'none', custom: '', color: '#E8322B', shape: 'band', bs: 1, bw: 1, bh: 1, img: null, useOrig: false, period: '', usePeriod: false, band: '', fz: 1.13, fx: 0, fy: 0 };
  }
  /* 355번 — 행사 띠·배지 도형 이름 */
  const SHAPE_NAME = { band: '가로띠', round: '둥근 띠', diag: '사선 띠', ribbon: '리본', zig: '지그재그 줄', circle: '원형 배지', ellipse: '타원 배지', moon: '반달 배지', star: '별 배지', bolt: '번개 배지', bubble: '말풍선', corner: '구석 배지' };
  const BADGE_SHAPES = { circle: 1, ellipse: 1, moon: 1, star: 1, bolt: 1, bubble: 1, corner: 1 };
  /* 402번 — 행사 도형 크기(0.7~1.5배) */
  function clampBs(v) { var n = parseFloat(v); if (!isFinite(n)) n = 1; return Math.max(0.7, Math.min(1.5, Math.round(n * 100) / 100)); }
  let state = {
    cells: Array.from({ length: CELLN }, emptyCell),
    images: {},          // id -> {o:원본 dataURL, c:누끼 dataURL}
    sel: [0],
    /* 484 — 칸 수: 기본 4×9(36칸), 2×5(10칸) ~ 4×9(36칸) */
    settings: { guides: true, offX: 0, offY: 0, priceBlack: false, cutout: true, ocr: true, cols: 4, rows: 9 }
  };
  let imgSeq = 0;
  let saveTimer = null;
  let renderTimer = null;
  let lastFocusCell = 0;

  /* ── 저장/불러오기 ─────────────────────────────────────────── */
  function load() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d && Array.isArray(d.cells)) {
        state.cells = d.cells.map(function (c) { return Object.assign(emptyCell(), c || {}); });
        while (state.cells.length < CELLN) state.cells.push(emptyCell());
        state.cells.length = CELLN;
      }
      if (d && d.images) state.images = d.images;
      if (d && d.settings) state.settings = Object.assign(state.settings, d.settings);
      state.settings.cols = gridCols(); state.settings.rows = gridRows();
      Object.keys(state.images).forEach(function (k) {
        const n = parseInt(k.replace(/\D/g, ''), 10) || 0;
        if (n > imgSeq) imgSeq = n;
      });
    } catch (e) { /* 손상된 저장은 무시 */ }
  }

  function save(now) {
    if (saveTimer) clearTimeout(saveTimer);
    const doIt = function () {
      saveTimer = null;
      setSaveState(true);
      try {
        localStorage.setItem(LS_KEY, JSON.stringify({ cells: state.cells, images: state.images, settings: state.settings }));
        setSaveState(false);
      } catch (e) {
        // 용량 초과: 사진 제외하고 저장
        try {
          localStorage.setItem(LS_KEY, JSON.stringify({ cells: state.cells, images: {}, settings: state.settings }));
          setSaveState(false);
          toast('저장 공간이 부족해 사진은 이번 작업에만 남습니다');
        } catch (e2) {
          setSaveState(false);
        }
      }
    };
    if (now) doIt(); else saveTimer = setTimeout(doIt, 450);
  }

  function setSaveState(busy) {
    const el = $('#saveState');
    if (!el) return;
    el.classList.toggle('busy', !!busy);
    $('#saveText').textContent = busy ? '저장 중…' : '자동 저장됨';
  }

  /* ── 유틸 ─────────────────────────────────────────────────── */
  function toast(msg, ms) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.classList.remove('show'); }, ms || 2400);
  }
  function digits(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }

  /* 숫자 전용 인식 결과 → 가격 ("1 800"·"11.700"·"14 000" 같은 끊김을 이어 붙임) */
  function priceFromDigits(t) {
    let s = String(t || '').replace(/\n/g, ' ');
    s = s.replace(/(\d{1,3})[.,]?\s+(\d{3})(?!\d)/g, '$1$2');
    const ms = s.match(/\d{1,3}(?:[.,]\d{3})+|\d{2,7}/g);
    if (!ms) return '';
    const vals = ms.map(function (m) { return parseInt(m.replace(/[.,]/g, ''), 10); })
      .filter(function (v) { return v >= 50 && v <= 9999999; });
    if (!vals.length) return '';
    vals.sort(function (a, b) { return b - a; });
    return String(vals[0]);
  }
  function fmtPrice(s) {
    const d = digits(s);
    if (!d) return '';
    return d.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* 484 — 지금 용지의 칸 수(열×행) */
  function gridCols() { var n = parseInt(state.settings.cols, 10); return (n >= 2 && n <= 4) ? n : 4; }
  function gridRows() { var n = parseInt(state.settings.rows, 10); return (n >= 5 && n <= 9) ? n : 9; }
  function gridN() { return gridCols() * gridRows(); }

  function firstSel() {
    const arr = state.sel.slice().sort(function (a, b) { return a - b; });
    return arr.length ? arr[0] : 0;
  }
  function selCells() { return state.sel.map(function (i) { return state.cells[i]; }); }

  function isFilled(c) {
    return !!(c && (c.name || c.price || c.barcode || c.img));
  }

  /* ── 바코드 ───────────────────────────────────────────────── */
  function pickFormat(v) {
    const d = digits(v);
    if (/^\d{13}$/.test(d)) return 'EAN13';
    if (/^\d{12}$/.test(d)) return 'UPC';
    if (/^\d{8}$/.test(d)) return 'EAN8';
    return 'CODE128';
  }

  function makeBarcodeSVG(value) {
    const v = String(value || '').trim();
    if (!v) return null;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const tries = [pickFormat(v), 'CODE128'];
    for (let i = 0; i < tries.length; i++) {
      try {
        window.JsBarcode(svg, v, {
          format: tries[i], displayValue: false, margin: 0,
          width: 2, height: 44, background: '#ffffff', lineColor: '#000000'
        });
        const w = parseFloat(svg.getAttribute('width') || '0');
        const h = parseFloat(svg.getAttribute('height') || '0');
        if (!w || !h) continue;
        svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
        svg.setAttribute('preserveAspectRatio', 'none');
        svg.removeAttribute('width');
        svg.removeAttribute('height');
        svg.setAttribute('shape-rendering', 'crispEdges');
        return svg;
      } catch (e) { /* 다음 포맷 */ }
    }
    return null;
  }

  /* ── 누끼(배경 제거) ──────────────────────────────────────── */
  function toCanvas(img, maxSide) {
    const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
    const s = Math.min(1, (maxSide || 900) / Math.max(W, H));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(W * s));
    c.height = Math.max(1, Math.round(H * s));
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  function borderColor(data, w, h) {
    let r = 0, g = 0, b = 0, n = 0;
    const push = function (x, y) {
      const i = (y * w + x) * 4;
      r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
    };
    for (let x = 0; x < w; x += 2) { push(x, 0); push(x, h - 1); }
    for (let y = 0; y < h; y += 2) { push(0, y); push(w - 1, y); }
    return { r: r / n, g: g / n, b: b / n };
  }

  let cutStrength = 1;

  /* ── 누끼 2패스 ────────────────────────────────────────────
     1패스: 테두리 색 모델(배경색)로 배경 제거 — 테두리에서 안쪽으로 번지는 채우기
     2패스: 남은 그림자·번진 테두리를 한 겹 더 파고들어 지우고,
            작은 얼룩 제거 + 가장자리 1px 정리
     「2단계 연속 누끼」: 1단계로 지운 뒤에도 그림이 네 테두리에 걸쳐 있으면
            (배경이 덜 지워졌다는 뜻) 같은 누끼를 한 단계 센 세기로 한 번 더 돌린다.
     이미 투명한 PNG는 배경 제거를 건너뛰고 투명 여백만 잘라 고정 크기로 맞춘다. */
  function removeBackground(src) {
    // 0) 이미 투명한 PNG(휴대폰 자체 누끼 등): 배경 제거 없이 Tight Crop → 고정 크기
    const probe = toCanvas(src, 820);
    const probeCtx = probe.getContext('2d', { willReadFrequently: true });
    const probeData = probeCtx.getImageData(0, 0, probe.width, probe.height).data;
    let transparent = 0;
    for (let i = 3; i < probeData.length; i += 4) if (probeData[i] < 250) transparent++;
    if (transparent > (probeData.length / 4) * 0.02) return fixedBox(trim(probe, probeCtx));

    /* 1단계 → (배경이 남았으면) 2단계를 연속으로 돌리고, 테두리에 덜 걸치고
       잔여 배경이 적은 쪽을 고른다. 제품이 거의 다 지워진 결과(불투명 5% 미만)는 버린다. */
    const cands = [];
    const strengths = [cutStrength, cutStrength * 1.45];
    for (let k = 0; k < strengths.length; k++) {
      let out = null;
      try { out = cutOnce(src, strengths[k]); } catch (e) { out = null; }
      if (!out) continue;
      const score = borderOpaque(out);
      const ratio = opaqueRatio(out);
      cands.push({ cv: out, score: score, ratio: ratio });
      if (score <= 1 && ratio <= 0.55) break;   // 충분히 지워졌으면 2단계는 건너뛴다
    }
    if (!cands.length) return null;
    const usable = cands.filter(function (c2) { return c2.ratio >= 0.05; });
    const pool = usable.length ? usable : cands;
    pool.sort(function (a, b) { return (a.score - b.score) || (a.ratio - b.ratio); });
    const best = pool[0];
    return fixedBox(trim(best.cv, best.cv.getContext('2d', { willReadFrequently: true })));
  }

  /* 남아 있는(불투명) 화소 비율 — 배경 제거가 얼마나 됐는지 */
  function opaqueRatio(cv) {
    const w = cv.width, h = cv.height;
    const p = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    let n = 0;
    for (let i = 3; i < p.length; i += 4) if (p[i] > 40) n++;
    return n / (w * h);
  }

  function cutOnce(src, strength) {
    const prev = cutStrength;
    cutStrength = strength;
    try { return cutPass(src); } finally { cutStrength = prev; }
  }

  /* 누끼 한 단계(1패스 + 2패스) */
  function cutPass(src) {
    const c = toCanvas(src, 820);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    const w = c.width, h = c.height;
    const imgData = ctx.getImageData(0, 0, w, h);
    const p = imgData.data;
    const bg = bgModel(p, w, h);
    const first = pass1(c, ctx, imgData, bg);
    if (!first) return regionCut(c, ctx, imgData);
    return pass2(first, bg);
  }

  /* 그림이 네 테두리에 걸쳐 있는 개수(0~4) — 배경이 남았는지 판정 */
  function borderOpaque(cv) {
    const w = cv.width, h = cv.height;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    const p = ctx.getImageData(0, 0, w, h).data;
    const op = function (x, y) { return p[(y * w + x) * 4 + 3] > 40; };
    const sides = [0, 0, 0, 0];   // 위 · 아래 · 왼 · 오른
    for (let x = 0; x < w; x++) {
      if (op(x, 0)) sides[0]++;
      if (op(x, h - 1)) sides[1]++;
    }
    for (let y = 0; y < h; y++) {
      if (op(0, y)) sides[2]++;
      if (op(w - 1, y)) sides[3]++;
    }
    const minPx = Math.max(4, Math.round((w + h) * 0.01));
    let n = 0;
    for (let i = 0; i < 4; i++) if (sides[i] >= minPx) n++;
    return n;
  }

  /* 테두리 띠의 색 분포(배경 색 모델) — 나뭇결·무늬도 잡아낸다 */
  function bgModel(p, w, h) {
    const mm = Math.min(w, h);
    const bw = Math.max(2, Math.round(mm * 0.045));
    const bins = new Set();
    const counts = new Map();
    let sr = 0, sg = 0, sb = 0, sn = 0;
    const addPx = function (x, y) {
      const i = (y * w + x) * 4;
      const r = p[i], g = p[i + 1], b = p[i + 2];
      sr += r; sg += g; sb += b; sn++;
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      counts.set(key, (counts.get(key) || 0) + 1);
    };
    for (let x = 0; x < w; x++) { for (let d = 0; d < bw; d++) { addPx(x, d); addPx(x, h - 1 - d); } }
    for (let y = 0; y < h; y++) { for (let d = 0; d < bw; d++) { addPx(d, y); addPx(w - 1 - d, y); } }
    counts.forEach(function (v, k) { if (v >= 3) bins.add(k); });
    return { r: sr / sn, g: sg / sn, b: sb / sn, bins: bins };
  }

  /* 1패스 — 배경색에 해당하는 테두리에서 안쪽으로 번지는 채우기
     제품 몸판이 배경색과 비슷해도(어두운 병·어두운 진열대) 실루엣 경계(엣지)에 가로막혀
     제품을 먹어 들어가지 않도록, 엣지가 강한 화소에서는 채우기를 멈춘다. */
  function pass1(c, ctx, imgData, bg) {
    const w = c.width, h = c.height;
    const p = imgData.data;
    const bins = bg.bins;
    const bgR = bg.r, bgG = bg.g, bgB = bg.b;

    const isBg = function (i) {
      const r = p[i], g = p[i + 1], b = p[i + 2];
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      if (bins.has(key)) return true;
      const dr = r - bgR, dg = g - bgG, db = b - bgB;
      return Math.sqrt(dr * dr + dg * dg + db * db) <= 30 * cutStrength;
    };

    const mag = edgeMap(p, w, h);
    const gThr = 26;

    const flood = function (gated) {
      const seen = new Uint8Array(w * h);
      const stack = new Int32Array(w * h);
      let sp = 0;
      const ok = function (idx) {
        if (!isBg(idx * 4)) return false;
        if (gated && mag[idx] > gThr) return false;
        return true;
      };
      const seed = function (x, y) {
        const idx = y * w + x;
        if (seen[idx]) return;
        if (ok(idx)) { seen[idx] = 1; stack[sp++] = idx; }
      };
      for (let x = 0; x < w; x++) { seed(x, 0); seed(x, h - 1); }
      for (let y = 0; y < h; y++) { seed(0, y); seed(w - 1, y); }
      let removed = 0;
      while (sp) {
        const idx = stack[--sp];
        removed++;
        const x = idx % w, y = (idx / w) | 0;
        for (let k = 0; k < 4; k++) {
          const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0);
          const ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const nIdx = ny * w + nx;
          if (seen[nIdx]) continue;
          if (ok(nIdx)) { seen[nIdx] = 1; stack[sp++] = nIdx; }
        }
      }
      // 테두리에 배경이 얼마나 남았는가(실패 판정용)
      let borderTotal = 0, borderLeft = 0;
      const scanBorder = function (x, y) {
        borderTotal++;
        if (!seen[y * w + x]) borderLeft++;
      };
      for (let x = 0; x < w; x++) { for (let d = 0; d < 3; d++) { scanBorder(x, d); scanBorder(x, h - 1 - d); } }
      for (let y = 0; y < h; y++) { for (let d = 0; d < 3; d++) { scanBorder(d, y); scanBorder(w - 1 - d, y); } }
      return { seen: seen, removed: removed, borderTotal: borderTotal, borderLeft: borderLeft };
    };

    const N = w * h;
    const good = function (r) {
      const ratio = r.removed / N;
      return ratio > 0.004 && ratio < 0.93 && r.borderLeft / r.borderTotal <= (cutStrength > 1.2 ? 0.4 : 0.2);
    };

    // 엣지 가로막기 우선, 너무 많이 남으면(나뭇결·무늬 배경) 가로막지 않은 채우기로 한 번 더
    let res = flood(true);
    let used = 'gated';
    if (!good(res)) {
      const plain = flood(false);
      if (good(plain)) { res = plain; used = 'plain'; }
    }
    if (window.__CUTDEBUG) console.log('[cut] mode=' + used + ' removed=' + (res.removed / (w * h)).toFixed(3) + ' borderLeft=' + (res.borderLeft / res.borderTotal).toFixed(3) + ' good=' + good(res));
    if (!good(res)) return null;
    const seen = res.seen;

    // 알파 적용 + 경계 부드럽게
    for (let idx = 0, i = 0; idx < N; idx++, i += 4) {
      if (seen[idx]) { p[i + 3] = 0; continue; }
      const x = idx % w, y = (idx / w) | 0;
      let near = false;
      for (let k = 0; k < 4; k++) {
        const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0);
        const ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        if (seen[ny * w + nx]) { near = true; break; }
      }
      if (near) {
        const dr = p[i] - bgR, dg = p[i + 1] - bgG, db = p[i + 2] - bgB;
        const d = Math.sqrt(dr * dr + dg * dg + db * db) / 80;
        p[i + 3] = Math.round(255 * clamp(d, 0.15, 1));
      }
    }
    ctx.putImageData(imgData, 0, 0);
    return c;
  }

  /* 모폴로지 — dilate=true면 팽창, false면 침식 (정사각 반경 r) */
  function morph(mask, w, h, dilate, r) {
    const tmp = new Uint8Array(w * h);
    const pick = dilate ? Math.max : Math.min;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let v = mask[y * w + x];
        for (let d = -r; d <= r; d++) {
          const nx = x + d;
          if (nx < 0 || nx >= w) continue;
          v = pick(v, mask[y * w + nx]);
        }
        tmp[y * w + x] = v;
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let v = tmp[y * w + x];
        for (let d = -r; d <= r; d++) {
          const ny = y + d;
          if (ny < 0 || ny >= h) continue;
          v = pick(v, tmp[ny * w + x]);
        }
        mask[y * w + x] = v;
      }
    }
  }

  /* 회색조 Sobel 경사(엣지) 세기 — 제품 실루엣에서 채우기를 멈추는 데 쓴다 */
  function edgeMap(p, w, h) {
    const gray = new Float32Array(w * h);
    for (let i = 0, j = 0; i < w * h; i++, j += 4) {
      gray[i] = p[j] * 0.299 + p[j + 1] * 0.587 + p[j + 2] * 0.114;
    }
    const mag = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const gx = (gray[i - w + 1] + 2 * gray[i + 1] + gray[i + w + 1])
          - (gray[i - w - 1] + 2 * gray[i - 1] + gray[i + w - 1]);
        const gy = (gray[i + w - 1] + 2 * gray[i + w] + gray[i + w + 1])
          - (gray[i - w - 1] + 2 * gray[i - w] + gray[i - w + 1]);
        const m = Math.sqrt(gx * gx + gy * gy) * 0.25;
        mag[i] = m > 255 ? 255 : m;
      }
    }
    return mag;
  }

  /* 2패스 — 잔여 그림자·번진 테두리 정리, 작은 얼룩 제거, 가장자리 1px 정돈 */
  function pass2(canvas, bg) {
    const w = canvas.width, h = canvas.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const imgData = ctx.getImageData(0, 0, w, h);
    const p = imgData.data;
    const N = w * h;

    const solid = new Uint8Array(N);
    let solidCount = 0;
    for (let i = 0; i < N; i++) { solid[i] = p[i * 4 + 3] > 36 ? 1 : 0; solidCount += solid[i]; }
    if (!solidCount) return canvas;

    const bgY = 0.299 * bg.r + 0.587 * bg.g + 0.114 * bg.b;
    const lim = 30 * cutStrength;
    const stack = new Int32Array(N);
    const seen = new Uint8Array(N);
    const mag = edgeMap(p, w, h);

    /* 배경색과 거의 같거나, 같은 배경색이 어두워진 그림자(밝은 배경). 엣지가 강하면 제품으로 보고 멈춘다 */
    const bgish = function (idx) {
      if (mag[idx] > 30) return false;
      const i = idx * 4;
      const r = p[i], g = p[i + 1], b = p[i + 2];
      const dr = r - bg.r, dg = g - bg.g, db = b - bg.b;
      if (Math.sqrt(dr * dr + dg * dg + db * db) <= lim * 1.55) return true;
      if (bgY > 110) {
        const Y = 0.299 * r + 0.587 * g + 0.114 * b;
        const k = Y / bgY;
        if (k > 0.34 && k < 1.08) {
          return Math.abs(r - k * bg.r) <= 24 && Math.abs(g - k * bg.g) <= 24 && Math.abs(b - k * bg.b) <= 24;
        }
      }
      return false;
    };

    // 투명해진 곳에서 한 겹 더 파고들기
    let sp = 0;
    for (let i = 0; i < N; i++) if (!solid[i]) { seen[i] = 1; stack[sp++] = i; }
    while (sp) {
      const idx = stack[--sp];
      const x = idx % w, y = (idx / w) | 0;
      for (let k = 0; k < 4; k++) {
        const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0);
        const ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const n = ny * w + nx;
        if (!solid[n] || seen[n]) continue;
        seen[n] = 1;
        if (bgish(n)) { solid[n] = 0; stack[sp++] = n; }
      }
    }

    // 가까이 끊긴 조각을 이어 붙인다(모폴로지 닫기) — 같은 제품이 토막나지 않게
    morph(solid, w, h, true, 2);
    morph(solid, w, h, false, 2);

    // 연결 요소 — 주 물체와 그 주변 조각만 남기고 나머지 얼룩은 버린다
    const label = new Int32Array(N).fill(-1);
    const areas = [];
    const boxes = [];
    let bestI = -1, bestA = 0;
    for (let s = 0; s < N; s++) {
      if (!solid[s] || label[s] >= 0) continue;
      const ci = areas.length;
      let q = 0; stack[q++] = s; label[s] = ci;
      let area = 0, mnx = w, mxx = 0, mny = h, mxy = 0;
      while (q) {
        const idx = stack[--q]; area++;
        const x = idx % w, y = (idx / w) | 0;
        if (x < mnx) mnx = x; if (x > mxx) mxx = x;
        if (y < mny) mny = y; if (y > mxy) mxy = y;
        for (let k = 0; k < 4; k++) {
          const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0);
          const ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const n = ny * w + nx;
          if (solid[n] && label[n] < 0) { label[n] = ci; stack[q++] = n; }
        }
      }
      areas.push(area);
      boxes.push([mnx, mny, mxx, mxy]);
      if (area > bestA) { bestA = area; bestI = ci; }
    }

    const minArea = Math.max(48, Math.round(N * 0.0012));
    if (bestI >= 0) {
      // 주 물체의 상자(주변 얼룩은 무시)
      const bb = boxes[bestI];
      const padx = Math.round((bb[2] - bb[0]) * 0.12) + 2;
      const pady = Math.round((bb[3] - bb[1]) * 0.12) + 2;
      const x0 = bb[0] - padx, x1 = bb[2] + padx, y0 = bb[1] - pady, y1 = bb[3] + pady;
      for (let ci = 0; ci < areas.length; ci++) {
        if (ci === bestI) continue;
        const b = boxes[ci];
        const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
        const near = cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1;
        // 주 물체의 22%가 안 되는 옆 조각(이웃 상품 뚜껑·바닥 반사)은 지운다 — 사진이 작아 보이지 않게
        const keep = areas[ci] >= minArea && near && areas[ci] >= bestA * 0.22;
        if (!keep) {
          for (let i = 0; i < N; i++) if (label[i] === ci) solid[i] = 0;
        }
      }
    }

    // 물체 안쪽의 작은 구멍은 메운다(그림자로 뚫린 틈이 그대로 보이지 않게)
    const hole = new Uint8Array(N);
    for (let s = 0; s < N; s++) {
      if (solid[s] || hole[s]) continue;
      let q = 0; stack[q++] = s; hole[s] = 1;
      let touch = false, n2 = 0;
      const cells = [];
      while (q) {
        const idx = stack[--q]; n2++;
        const x = idx % w, y = (idx / w) | 0;
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1) touch = true;
        cells.push(idx);
        for (let k = 0; k < 4; k++) {
          const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0);
          const ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const n = ny * w + nx;
          if (!solid[n] && !hole[n]) { hole[n] = 1; stack[q++] = n; }
        }
      }
      if (!touch && n2 < N * 0.05) {
        for (let c2 = 0; c2 < cells.length; c2++) solid[cells[c2]] = 1;
      }
    }

    // 가장자리 1px 깎아 번진 테두리 색을 없앤다(얇은 물체가 사라지면 그대로 둔다)
    const ero = new Uint8Array(N);
    let kept = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        if (!solid[idx]) continue;
        const l = x > 0 ? solid[idx - 1] : 0;
        const r = x < w - 1 ? solid[idx + 1] : 0;
        const u = y > 0 ? solid[idx - w] : 0;
        const d = y < h - 1 ? solid[idx + w] : 0;
        if (l && r && u && d) { ero[idx] = 1; kept++; }
      }
    }
    let remain = 0;
    for (let i = 0; i < N; i++) if (solid[i]) remain++;
    const useEro = kept > remain * 0.55;

    for (let i = 0; i < N; i++) {
      if (!solid[i]) { p[i * 4 + 3] = 0; continue; }
      p[i * 4 + 3] = (useEro && !ero[i]) ? 0 : 255;
    }
    ctx.putImageData(imgData, 0, 0);
    return canvas;
  }

  /* 투명 여백 크롭 → 긴 변을 520px로 맞춘 고정 크기 상자(비율 유지).
     칸 그림 박스는 CSS에서 칸마다 같게 고정되므로, 그림마다 제각각 커지거나 작아지지 않는다. */
  function fixedBox(cv) {
    const maxSide = 520;
    const s = Math.min(1, maxSide / Math.max(cv.width, cv.height));
    if (s >= 1) return cv;
    const w = Math.max(1, Math.round(cv.width * s)), h = Math.max(1, Math.round(cv.height * s));
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    const x = out.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(cv, 0, 0, w, h);
    return out;
  }

  /* 배경이 복잡할 때: 가장 큰 밝은 사각 영역(라벨/제품)만 남기고 바깥을 투명하게 */
  function regionCut(c, ctx, imgData) {
    const w = c.width, h = c.height;
    const p = imgData.data;
    const small = 300;
    const s = Math.min(1, small / Math.max(w, h));
    const sw = Math.max(8, Math.round(w * s)), sh = Math.max(8, Math.round(h * s));
    const gray = new Float32Array(sw * sh);
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const sx = Math.min(w - 1, Math.round(x / s)), sy = Math.min(h - 1, Math.round(y / s));
        const i = (sy * w + sx) * 4;
        gray[y * sw + x] = p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114;
      }
    }
    let sum = 0;
    for (let i = 0; i < gray.length; i++) sum += gray[i];
    const mean = sum / gray.length;
    let vs = 0;
    for (let i = 0; i < gray.length; i++) { const d = gray[i] - mean; vs += d * d; }
    const sd = Math.sqrt(vs / gray.length);
    const th = Math.max(mean + sd * 0.55, mean + 10);

    const mask = new Uint8Array(sw * sh);
    for (let i = 0; i < gray.length; i++) mask[i] = gray[i] > th ? 1 : 0;
    const seen = new Uint8Array(sw * sh);
    const stack = new Int32Array(sw * sh);
    let best = null;
    for (let st = 0; st < mask.length; st++) {
      if (!mask[st] || seen[st]) continue;
      let sp = 0; stack[sp++] = st; seen[st] = 1;
      let mnx = sw, mxx = 0, mny = sh, mxy = 0, area = 0;
      while (sp) {
        const q = stack[--sp];
        const qx = q % sw, qy = (q / sw) | 0;
        area++;
        if (qx < mnx) mnx = qx; if (qx > mxx) mxx = qx;
        if (qy < mny) mny = qy; if (qy > mxy) mxy = qy;
        for (let k = 0; k < 4; k++) {
          const nx = qx + (k === 0 ? 1 : k === 1 ? -1 : 0);
          const ny = qy + (k === 2 ? 1 : k === 3 ? -1 : 0);
          if (nx < 0 || ny < 0 || nx >= sw || ny >= sh) continue;
          const nq = ny * sw + nx;
          if (mask[nq] && !seen[nq]) { seen[nq] = 1; stack[sp++] = nq; }
        }
      }
      const bw = mxx - mnx + 1, bh = mxy - mny + 1;
      const areaR = area / (sw * sh), fill = area / (bw * bh);
      if (areaR < 0.06 || areaR > 0.92 || fill < 0.45) continue;
      if (!best || areaR > best.areaR) best = { x: mnx, y: mny, w: bw, h: bh, areaR: areaR };
    }
    if (!best) return null;
    const padX = Math.round(best.w * 0.02 * (w / sw));
    const padY = Math.round(best.h * 0.02 * (h / sh));
    const x0 = Math.max(0, Math.round(best.x * w / sw) - padX);
    const y0 = Math.max(0, Math.round(best.y * h / sh) - padY);
    const x1 = Math.min(w, Math.round((best.x + best.w) * w / sw) + padX);
    const y1 = Math.min(h, Math.round((best.y + best.h) * h / sh) + padY);
    const feather = 2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const dx = Math.min(x - x0, x1 - 1 - x);
        const dy = Math.min(y - y0, y1 - 1 - y);
        const d = Math.min(dx, dy);
        if (d < -feather) { p[i + 3] = 0; }
        else if (d < feather) { p[i + 3] = Math.round(255 * clamp((d + feather) / (feather * 2), 0, 1)); }
      }
    }
    ctx.putImageData(imgData, 0, 0);
    const out = document.createElement('canvas');
    out.width = Math.max(1, x1 - x0); out.height = Math.max(1, y1 - y0);
    out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    return out;
  }

  function trim(c, ctx, imgData) {
    const w = c.width, h = c.height, p = ctx.getImageData(0, 0, w, h).data;
    let minX = w, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (p[(y * w + x) * 4 + 3] > 12) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return c;
    const pad = Math.round(Math.max(2, Math.min(maxX - minX, maxY - minY) * 0.03));
    const x0 = Math.max(0, minX - pad), y0 = Math.max(0, minY - pad);
    const x1 = Math.min(w, maxX + pad + 1), y1 = Math.min(h, maxY + pad + 1);
    const out = document.createElement('canvas');
    out.width = x1 - x0; out.height = y1 - y0;
    out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    return out;
  }

  /* ── 사진 투입 ────────────────────────────────────────────── */
  function loadImageFromBlob(blob) {
    return new Promise(function (resolve, reject) {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('사진을 열 수 없습니다')); };
      img.src = url;
    });
  }

  async function putPhoto(blob) {
    if (!state.sel.length) { toast('먼저 칸을 고르세요'); return; }
    let img;
    try { img = await loadImageFromBlob(blob); } catch (e) { toast('사진을 열 수 없습니다'); return; }
    const orig = toCanvas(img, 760);
    // 투명 PNG(휴대폰 자체 누끼)는 원본도 PNG로 남겨야 배경이 검게 굳지 않는다
    let alphaPng = false;
    try {
      const oc = orig.getContext('2d', { willReadFrequently: true });
      const od = oc.getImageData(0, 0, orig.width, orig.height).data;
      let t = 0;
      for (let i = 3; i < od.length; i += 4) if (od[i] < 250) { t++; if (t > 400) break; }
      alphaPng = t > 400;
    } catch (e) { alphaPng = false; }
    const id = 'i' + (++imgSeq);
    let cut = null;
    if (state.settings.cutout) {
      try { cut = removeBackground(img); } catch (e) { cut = null; }
    }
    state.images[id] = {
      o: alphaPng ? orig.toDataURL('image/png') : orig.toDataURL('image/jpeg', 0.86),
      c: cut ? cut.toDataURL('image/png') : null
    };
    state.sel.forEach(function (i) { state.cells[i].img = id; state.cells[i].useOrig = false; });
    scheduleRender(); syncPanel(); save();
    toast(cut ? (alphaPng ? '사진 넣고 투명 여백을 정리했습니다' : '사진 넣고 배경을 지웠습니다') : '사진을 넣었습니다');
  }

  async function putBandImage(file) {
    if (!state.sel.length) { toast('먼저 칸을 고르세요'); return; }
    let img;
    try { img = await loadImageFromBlob(file); } catch (e) { toast('그림을 열 수 없습니다'); return; }
    const cv = toCanvas(img, 1000);
    const id = 'b' + (++imgSeq);
    state.images[id] = { o: cv.toDataURL('image/jpeg', 0.88) };
    state.sel.forEach(function (i) { state.cells[i].band = id; });
    scheduleRender(); syncPanel(); save();
    toast('행사 띠 배너를 넣었습니다');
  }

  async function recutSelected() {
    const c = state.cells[firstSel()];
    if (!c || !c.img || !state.images[c.img]) { toast('먼저 사진을 넣으세요'); return; }
    const entry = state.images[c.img];
    const img = await loadImageFromBlob(await (await fetch(entry.o)).blob());
    const cut = removeBackground(img);
    if (!cut) { toast('배경을 찾지 못했습니다 — 원본을 그대로 씁니다'); return; }
    entry.c = cut.toDataURL('image/png');
    state.sel.forEach(function (i) { state.cells[i].useOrig = false; });
    scheduleRender(); syncPanel(); save();
    toast('누끼를 다시 땄습니다');
  }

  /* ── 렌더 ─────────────────────────────────────────────────── */
  function scheduleRender() {
    if (renderTimer) clearTimeout(renderTimer);
    renderTimer = setTimeout(function () { renderTimer = null; renderSheet(); }, 70);
  }

  function renderSheet() {
    const grid = $('#grid');
    if (!grid) return;
    const cols = gridCols(), rows = gridRows(), n = cols * rows;
    /* 484 — A4 안쪽(가로 210-26=184mm · 세로 297-30=267mm)을 칸 수로 나눠 칸 크기를 다시 잡는다 */
    grid.style.setProperty('--cols', String(cols));
    grid.style.setProperty('--rows', String(rows));
    grid.style.setProperty('--cw', (184 / cols).toFixed(4) + 'mm');
    grid.style.setProperty('--ch', (267 / rows).toFixed(4) + 'mm');
    const cp = $('#cellPick'); if (cp) cp.style.setProperty('--cols', String(cols));
    if (state.sel.some(function (i) { return i >= n; })) state.sel = [0];
    const frag = document.createDocumentFragment();
    for (let i = 0; i < n; i++) {
      frag.appendChild(renderCell(state.cells[i], i));
    }
    grid.textContent = '';
    grid.appendChild(frag);
    const chip = $('#chipInfo'); if (chip) chip.textContent = 'A4 ' + cols + '×' + rows + ' · ' + n + '칸';
    const fa = $('#btnFillAll'); if (fa) fa.textContent = '전체 ' + n + '칸 채우기';
    fitAllPrices();
    renderCellPick();
  }

  function renderCell(c, i) {
    const el = document.createElement('div');
    const entry = (c.img && state.images[c.img]) ? state.images[c.img] : null;
    const band = (c.band && state.images[c.band]) ? state.images[c.band] : null;
    const evLabel = (c.event && c.event !== 'none') ? (c.event === 'custom' ? (c.custom || '') : c.event) : '';
    const shape = SHAPE_NAME[c.shape] ? c.shape : 'band';
    const badge = !!BADGE_SHAPES[shape];
    const hasStrip = !!band || !!evLabel;
    const stripRow = hasStrip && !badge;          /* 배지 모양은 띠 줄을 비우고 사진 위에 얹힌다 */
    el.className = 'cell' + (isFilled(c) ? '' : ' empty') + (state.settings.priceBlack ? ' price-black' : '')
      + (stripRow ? '' : ' nostrip') + (entry ? '' : ' nopic');
    el.dataset.i = i;
    if (i === firstSel()) el.classList.add('sel');
    if (!isFilled(c)) return el;

    /* 위 — 행사 띠: 절취선 상단까지 여백 없이 꽉 찬다. 배너 그림이 있으면 그림이 띠가 된다 */
    if (hasStrip) {
      const strip = document.createElement('div');
      strip.className = 'strip s-' + shape + (badge ? ' badge' : '');
      strip.style.setProperty('--bs', String(clampBs(c.bs)));
      strip.style.setProperty('--bw', String(clampRatio(c.bw)));
      strip.style.setProperty('--bh', String(clampRatio(c.bh)));
      if (band) {
        strip.classList.add('img');
        strip.style.backgroundImage = 'url("' + band.o + '")';
      } else {
        const tx = document.createElement('span');
        tx.className = 'tx';
        tx.textContent = evLabel;
        strip.appendChild(tx);
        strip.style.background = c.color || '#E8322B';
        if (isLight(c.color)) strip.dataset.ink = 'dark';
      }
      el.appendChild(strip);
    }

    /* 왼쪽 영역 — 누끼 상품 사진(행사 띠 뒤까지 올라가 크게 보인다) */
    if (entry) {
      const src = (!c.useOrig && entry.c) ? entry.c : entry.o;
      if (src) {
        const left = document.createElement('div');
        left.className = 'left';
        const pic = document.createElement('div');
        pic.className = 'pic';
        const im = document.createElement('img');
        im.src = src;
        im.alt = '';
        pic.appendChild(im);
        /* 480·482 — 기본 113%, 칸마다 손으로 맞춘 배율·위치(fz·fx·fy)를 그대로 그린다 */
        im.style.transform = picTransform(c);
        const fitZoom = function () { im.style.transform = picTransform(c); };
        if (im.complete) requestAnimationFrame(fitZoom); else im.addEventListener('load', fitZoom, { once: true });
        left.appendChild(pic);
        el.appendChild(left);
      }
    }

    /* 오른쪽 영역 — 상품명(2줄) · 행사기간 · 큰 빨간 가격 */
    const info = document.createElement('div');
    info.className = 'info';
    if (c.name) {
      const n = document.createElement('div');
      n.className = 'name';
      n.textContent = c.name;
      info.appendChild(n);
    }
    if (c.usePeriod && c.period) {
      const pd = document.createElement('div');
      pd.className = 'period';
      pd.textContent = c.period;
      info.appendChild(pd);
    }
    if (c.price) {
      const pr = document.createElement('div');
      pr.className = 'price';
      pr.appendChild(document.createTextNode(fmtPrice(c.price)));
      const w = document.createElement('span');
      w.className = 'won';
      w.textContent = '원';
      pr.appendChild(w);
      info.appendChild(pr);
    }
    el.appendChild(info);

    // 바코드 (맨 아래 전체 폭)
    if (c.barcode) {
      const code = document.createElement('div');
      code.className = 'code';
      const svg = makeBarcodeSVG(c.barcode);
      if (svg) code.appendChild(svg);
      const num = document.createElement('div');
      num.className = 'num';
      num.textContent = c.barcode;
      code.appendChild(num);
      el.appendChild(code);
    }
    return el;
  }

  /* 481·482 — 배지 비율(0.6~2.0)과 누끼 변형 문자열 */
  function clampRatio(v) { var n = parseFloat(v); if (!isFinite(n)) n = 1; return Math.max(0.6, Math.min(2, Math.round(n * 100) / 100)); }
  function picTransform(c) {
    var fz = clamp(parseFloat(c.fz) || 1.13, 0.4, 3.5);
    var fx = clamp(parseFloat(c.fx) || 0, -30, 30);
    var fy = clamp(parseFloat(c.fy) || 0, -30, 30);
    return 'translate(' + fx.toFixed(2) + 'mm,' + fy.toFixed(2) + 'mm) scale(' + fz.toFixed(3) + ')';
  }

  function isLight(hex) {
    const h = String(hex || '').replace('#', '');
    if (h.length !== 6) return false;
    const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) > 165;
  }

  /* 행사 띠 글자·가격이 칸을 넘치면 자동으로 줄임 (칸마다 따로 잴 수 있게 root를 받는다) */
  function fitCell(root) {
    const cells = (root && root.classList && root.classList.contains('cell')) ? [root] : $$('.cell', root || document);
    cells.forEach(function (cell) {
      // 행사 띠 — 절취선 폭 안에 꽉 차게, 길면 글자를 줄인다
      const strip = cell.querySelector('.strip');
      if (strip && !strip.classList.contains('img')) {
        const tx = strip.querySelector('.tx');
        if (tx) {
          /* 355번 — 배지 모양은 작은 도형 안에 들어가므로 시작 크기를 도형에 맞춘다 */
          const badge = strip.classList.contains('badge');
          const tight = strip.classList.contains('s-star') || strip.classList.contains('s-bolt');
          let s = badge ? (tight ? 1.7 : 2.3) : 5.6;
          strip.style.fontSize = s.toFixed(2) + 'mm';
          const room = (strip.clientWidth || 0) * (badge ? 0.9 : 0.95);
          let guard = 0;
          while (room && !badge && tx.offsetWidth > room && s > 2.5 && guard++ < 60) {
            s -= 0.12;
            strip.style.fontSize = s.toFixed(2) + 'mm';
          }
        }
      }
      // 가격 — 폭을 넘치면 줄이고, 그래도 세로로 넘치면 이름을 먼저 줄여 가격을 지킨다
      const el = cell.querySelector('.price');
      if (!el) return;
      const info = cell.querySelector('.info');
      const name = cell.querySelector('.name');
      const won = el.querySelector('.won');
      let size = 8.4;
      const setSize = function (v) {
        el.style.fontSize = v.toFixed(2) + 'mm';
        if (won) won.style.fontSize = Math.max(2, v * 0.38).toFixed(2) + 'mm';
      };
      setSize(size);
      let guard = 0;
      while (el.scrollWidth > el.clientWidth + 0.5 && size > 4.6 && guard++ < 40) {
        size -= 0.12;
        setSize(size);
      }
      if (info && info.scrollHeight > info.clientHeight + 0.5) {
        // 실제로 넘쳤는지는 자식 높이 합으로 본다(가격 line-height가 좁아 scrollHeight가 늘 커 보인다)
        const cs = getComputedStyle(info);
        const padY = parseFloat(cs.paddingTop || 0) + parseFloat(cs.paddingBottom || 0);
        const over = function () {
          let need = padY;
          for (let k = 0; k < info.children.length; k++) need += info.children[k].offsetHeight;
          return need - info.clientHeight;
        };
        if (over() > 0.5) {
          if (name) {
            let ns = parseFloat(getComputedStyle(name).fontSize) / MM;
            if (!isFinite(ns) || ns <= 0) ns = 2.9;
            let g3 = 0;
            while (over() > 0.5 && ns > 2.0 && g3++ < 14) {
              ns -= 0.1;
              name.style.fontSize = ns.toFixed(2) + 'mm';
            }
          }
          let g4 = 0;
          while (over() > 0.5 && size > 4.2 && g4++ < 30) {
            size -= 0.2;
            setSize(size);
          }
        }
      }
    });
  }
  function fitAllPrices() { fitCell(document); }

  function renderCellPick() {
    const wrap = $('#cellPick');
    if (!wrap) return;
    wrap.textContent = '';
    for (let i = 0; i < gridN(); i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = String(i + 1);
      if (isFilled(state.cells[i])) b.classList.add('filled');
      if (state.sel.indexOf(i) >= 0) b.setAttribute('aria-pressed', 'true');
      b.dataset.i = i;
      wrap.appendChild(b);
    }
    const n = state.sel.length;
    const label = n === 0 ? '없음' : n === 1 ? (firstSel() + 1) + '번' : n + '칸';
    $('#selCount').textContent = label;
  }

  /* ── 패널 ↔ 상태 ──────────────────────────────────────────── */
  function syncPanel() {
    const c = state.cells[firstSel()] || emptyCell();
    $('#fName').value = c.name || '';
    $('#fPrice').value = c.price ? fmtPrice(c.price) : '';
    $('#fBarcode').value = c.barcode || '';
    $('#fEventCustom').value = c.custom || '';
    $('#fPeriod').value = c.period || '';
    $('#fPeriodOn').checked = !!c.usePeriod;
    $('#periodWrap').classList.toggle('hidden', !c.usePeriod);
    $('#fColor').value = c.color || '#E8322B';
    const shNow = $('#shapeNow');
    if (shNow) shNow.textContent = SHAPE_NAME[c.shape] || '가로띠';

    $$('#segEvent button').forEach(function (b) {
      b.setAttribute('aria-pressed', String((c.event || 'none') === b.dataset.v));
    });
    const isCustom = c.event === 'custom';
    $('#customEventWrap').classList.toggle('hidden', !isCustom);
    $$('#swatches .sw').forEach(function (s) {
      s.setAttribute('aria-pressed', String((s.dataset.c || '').toUpperCase() === String(c.color || '').toUpperCase()));
    });

    // 사진 썸네일
    const th = $('#photoThumbs');
    th.textContent = '';
    const seen = {};
    state.sel.forEach(function (i) {
      const cc = state.cells[i];
      if (!cc.img || !state.images[cc.img] || seen[cc.img]) return;
      seen[cc.img] = 1;
      const entry = state.images[cc.img];
      const d = document.createElement('div');
      d.className = 'thumb';
      const im = document.createElement('img');
      im.src = (!cc.useOrig && entry.c) ? entry.c : entry.o;
      d.appendChild(im);
      const x = document.createElement('button');
      x.className = 'x';
      x.type = 'button';
      x.textContent = '×';
      x.title = '사진 지우기';
      x.addEventListener('click', function (ev) {
        ev.stopPropagation();
        state.sel.forEach(function (k) { state.cells[k].img = null; state.cells[k].useOrig = false; });
        scheduleRender(); syncPanel(); save();
      });
      d.appendChild(x);
      th.appendChild(d);
    });
    const hasImg = state.sel.some(function (i) { return state.cells[i].img; });
    $('#cutTools').classList.toggle('hidden', !hasImg);
    $('#cutStrengthWrap').classList.toggle('hidden', !hasImg);
  }

  function updateSelected(mutator) {
    if (!state.sel.length) { toast('먼저 칸을 고르세요'); return; }
    state.sel.forEach(function (i) { mutator(state.cells[i], i); });
    scheduleRender(); save();
  }

  /* ── 선택 ─────────────────────────────────────────────────── */
  function setSelection(list) {
    state.sel = list.slice().sort(function (a, b) { return a - b; });
    renderCellPick();
    syncPanel();
    if (state.sel.length) lastFocusCell = firstSel();
  }

  function toggleSel(i, additive) {
    if (additive) {
      const k = state.sel.indexOf(i);
      if (k >= 0) state.sel.splice(k, 1); else state.sel.push(i);
    } else {
      state.sel = [i];
    }
    if (!state.sel.length) state.sel = [i];
    renderCellPick(); syncPanel();
  }

  /* ── 미리보기 배율 ────────────────────────────────────────── */
  let zoomMode = 'fit';
  let zoomMul = 1;

  function applyZoom() {
    const wrap = $('#paperWrap');
    const scaleEl = $('#paperScale');
    const box = $('#paperBox');
    if (!wrap || !scaleEl) return;
    const stageEl = $('#stage');
    const toolsEl = $('.stage-tools');
    const availW = (stageEl.clientWidth || wrap.clientWidth) - 44;
    const availH = (stageEl.clientHeight || wrap.clientHeight) - ((toolsEl ? toolsEl.offsetHeight : 0)) - 44;
    const pageW = 210 * MM, pageH = 297 * MM;
    /* 341번 — 휴대폰은 폭에 맞춰 크게 보여 준다(칸을 손가락으로 누를 수 있게). PC는 한 눈에 다 보이게 */
    const narrow = (window.innerWidth || 390) <= 900;
    const fit = narrow ? Math.min(availW / pageW, 1.6) : Math.min(availW / pageW, availH / pageH, 1.6);
    const s = zoomMode === 'fit' ? clamp(fit, 0.12, 1.6) : clamp(fit * zoomMul, 0.12, 3);
    scaleEl.style.transform = 'scale(' + s + ')';
    if (box) {
      box.style.width = (pageW * s) + 'px';
      box.style.height = (pageH * s) + 'px';
    }
    const zv = $('#zoomVal');
    if (zv) zv.textContent = zoomMode === 'fit' ? '맞춤' : Math.round(s * 100 / (96 / 25.4) * 25.4 / 25.4 * 100) / 100 + '%';
    if (zv && zoomMode !== 'fit') zv.textContent = Math.round(zoomMul * 100) + '%';
  }

  /* ── 라벨 사진 인식 ──────────────────────────────────────── */
  let importRows = [];       // [{file, thumb, barcode, name, price, event, period, ok, cell, tag}]
  let sheetData = null;      // {values:[...]}
  let multiInfo = null;      // 여러 칸 사진 분할 결과 요약 {files, cells, barcodes}

  /* A4 4×9 용지 사진인지 (세로로 긴 흰 종이가 화면을 크게 차지) */
  function looksLikeSheet(img) {
    const w = img.naturalWidth, h = img.naturalHeight;
    const ar = w / h;
    if (ar < 0.58 || ar > 0.86) return false;
    const base = window.ShowCardBarcode.drawScaled(img, 1200);
    const paper = window.ShowCardBarcode.findPaper ? window.ShowCardBarcode.findPaper(base) : null;
    if (!paper) return false;
    const area = (paper.w * paper.h) / (base.width * base.height);
    const par = paper.w / paper.h;
    return area > 0.35 && par > 0.56 && par < 0.86;
  }

  function fullImageDataURL(img, maxSide) {
    const c = toCanvas(img, maxSide || 300);
    return c.toDataURL('image/jpeg', 0.7);
  }

  async function importLabelFiles(files) {
    if (!files || !files.length) return;
    importRows = [];
    sheetData = null;
    multiInfo = null;
    $('#sheetResult').classList.add('hidden');
    $('#recList').textContent = '';
    $('#modalImport').classList.remove('hidden');
    $('#importProgress').firstElementChild.style.width = '0%';
    $('#importStatus').textContent = '사진을 준비하는 중…';
    $('#btnApplyImport').disabled = true;

    const useOCR = $('#fOcr').checked;
    const list = Array.prototype.slice.call(files);
    let ocrNote = false;

    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      const stem = (i + 1) + '/' + list.length;
      $('#importStatus').textContent = stem + ' · 여러 칸인지 확인하는 중…';
      $('#importProgress').firstElementChild.style.width = Math.round((i / list.length) * 100) + '%';
      let img;
      try { img = await loadImageFromBlob(f); } catch (e) { continue; }

      // 0) A4 36칸 용지 전체 사진이면 먼저 칸별 읽기로
      if (looksLikeSheet(img)) {
        $('#importStatus').textContent = stem + ' · 36칸 용지로 나눠 읽는 중…';
        let cells = null;
        try {
          cells = await window.ShowCardBarcode.readSheetCells(img, function (idx, val) {
            $('#importStatus').textContent = stem + ' · 칸 ' + (idx + 1) + '/36';
          });
        } catch (e) { cells = null; }
        const hits = cells ? cells.filter(Boolean).length : 0;
        sheetData = { values: cells || new Array(36).fill(null), thumb: fullImageDataURL(img, 300) };
        renderSheetResult(sheetData.values);
        $('#sheetSummary').textContent = hits
          ? '36칸 중 ' + hits + '칸의 바코드를 읽었습니다. 못 읽은 칸은 빨간색입니다.'
          : '이 사진은 36칸 용지로 보이지만 바코드가 작아 읽지 못했습니다. 칸마다 더 가까이 찍어 올리거나, 칸을 눌러 직접 입력해 주세요.';
        continue;
      }

      // 1) 한 사진에 여러 칸이 찍혔는지 확인 → 칸별로 자동 분할
      let multi = null;
      try {
        multi = await window.ShowCardBarcode.findBarcodes(img, {
          onStep: function (txt) { $('#importStatus').textContent = stem + ' · ' + txt; }
        });
      } catch (e) { multi = null; }

      if (multi && multi.multi && multi.items && multi.items.length >= 2) {
        const tot = multi.items.length;
        const okB = multi.items.filter(function (v) { return v.value; }).length;
        if (!multiInfo) multiInfo = { files: 0, cells: 0, barcodes: 0 };
        multiInfo.files++;
        multiInfo.cells += tot;
        multiInfo.barcodes += okB;

        for (let j = 0; j < tot; j++) {
          const it = multi.items[j];
          const row = {
            thumb: it.label ? it.label.toDataURL('image/jpeg', 0.72) : '',
            barcode: it.value || '', name: '', price: '', event: '', period: '',
            ok: !!it.value, sheet: false, tag: '칸 ' + (j + 1) + '/' + tot
          };
          if (useOCR) {
            $('#importStatus').textContent = stem + ' · 칸 ' + (j + 1) + '/' + tot + ' 상품명·가격 읽는 중…';
            try {
              const p = window.ShowCardOCR.parse(
                await (window.ShowCardOCR.readOnce ? window.ShowCardOCR.readOnce(it.topCrop, { psm: '4', scale: 1.6 }) : window.ShowCardOCR.read(it.topCrop)),
                { barcode: row.barcode }
              );
              if (p) {
                row.name = p.name || '';
                row.price = p.price || '';
                row.event = p.event || '';
                row.period = p.period || '';
              }
            } catch (e) { ocrNote = true; }
            // 가격은 큰 숫자 줄만 따로 떼서 숫자 전용으로 한 번 더 (작은 글씨 오독 방지)
            if (it.priceBand && window.ShowCardOCR.readDigits) {
              try {
                const pv = priceFromDigits(await window.ShowCardOCR.readDigits(it.priceBand));
                if (pv) row.price = pv;
              } catch (e) { /* 무시 */ }
            }
            if (row.name || row.price || row.barcode) row.ok = true;
          }
          importRows.push(row);
          renderRecList();
        }
        $('#importProgress').firstElementChild.style.width = Math.round(((i + 1) / list.length) * 100) + '%';
        continue;
      }

      $('#importStatus').textContent = stem + ' · 바코드 읽는 중…';
      const row = {
        thumb: fullImageDataURL(img, 300), barcode: '', name: '', price: '', event: '', period: '',
        ok: false, sheet: false
      };

      // 2) 바코드
      let res = null;
      try {
        res = await window.ShowCardBarcode.readBarcode(img, {
          onStep: function (name, n, total) {
            $('#importStatus').textContent = stem + ' · 바코드 ' + Math.min(n, total) + '/' + total;
          }
        });
      } catch (e) { res = null; }

      if (res && res.value) {
        row.barcode = res.value;
        row.ok = true;
      }

      // 3) OCR — 상품명·가격 (바코드 위치 크롭 → 안 되면 라벨 영역 크롭)
      if (useOCR) {
        $('#importStatus').textContent = (i + 1) + '/' + list.length + ' · 상품명·가격 읽는 중…';
        try {
          const score = function (p) {
            if (!p) return -1;
            let sc = 0;
            if (p.price) sc += 3;
            if (p.name) sc += Math.min(5, (p.name.match(/[가-힣]/g) || []).length / 3);
            if (p.event) sc += 1;
            if (p.period) sc += 1;
            return sc;
          };
          let best = null;
          if (res && res.label) best = window.ShowCardOCR.parse(await window.ShowCardOCR.read(res.label), { barcode: row.barcode });
          if (!best || !best.price || !best.name) {
            const alt = window.ShowCardOCR.parse(await window.ShowCardOCR.read(window.ShowCardBarcode.labelCrop(img, 1600)), { barcode: row.barcode });
            if (score(alt) > score(best)) best = alt;
          }
          if (best) {
            row.name = best.name || '';
            row.price = best.price || '';
            row.event = best.event || '';
            row.period = best.period || '';
            if (row.name || row.price) row.ok = true;
          }
        } catch (e) {
          ocrNote = true;
        }
      }

      importRows.push(row);
      renderRecList();
    }

    $('#importProgress').firstElementChild.style.width = '100%';
    const sheetHits = sheetData ? (sheetData.values || []).filter(Boolean).length : 0;
    $('#importStatus').textContent = sheetData
      ? (sheetHits
          ? '36칸 용지 사진에서 ' + sheetHits + '칸을 읽었습니다. 빨간 칸은 직접 고쳐 주세요.'
          : '36칸 용지 사진으로 보이지만 바코드를 읽지 못했습니다. 칸마다 더 가까이 찍어 올려 주세요.')
      : (importRows.length ? importRows.length + '장을 읽었습니다. 빨간 칸은 손으로 고쳐 주세요.' : '읽을 수 있는 사진이 없습니다.');
    if (ocrNote) $('#importStatus').textContent += ' (OCR을 불러오지 못해 바코드만 채웠습니다)';
    if (multiInfo) {
      $('#importStatus').textContent = '한 사진의 여러 칸을 자동으로 나눴습니다 — '
        + (multiInfo.files > 1 ? multiInfo.files + '장·' : '')
        + '모두 ' + multiInfo.cells + '칸, 바코드 ' + multiInfo.barcodes + '/' + multiInfo.cells + '칸 인식'
        + (ocrNote ? ' (OCR을 불러오지 못해 바코드만 채웠습니다)' : '. 빨간 칸은 직접 고쳐 주세요.');
    }
    $('#btnApplyImport').disabled = !(importRows.length || sheetHits > 0);
    $('#importHint').textContent = ocrNote
      ? 'OCR을 쓸 수 없어 상품명·가격은 직접 입력합니다.'
      : (multiInfo ? '칸 순서대로 왼쪽 위 칸부터 채웁니다. 빨간 칸은 못 읽은 값입니다.' : '빨간 칸은 못 읽은 값입니다. 그 자리에서 고쳐 주세요.');
  }

  function renderRecList() {
    const wrap = $('#recList');
    wrap.textContent = '';
    importRows.forEach(function (r, idx) {
      const item = document.createElement('div');
      item.className = 'rec-item' + (r.ok ? '' : ' bad');
      item.dataset.idx = idx;

      const im = document.createElement('img');
      im.src = r.thumb;
      im.alt = '';
      item.appendChild(im);

      const f = document.createElement('div');
      f.className = 'f';

      const flag = document.createElement('div');
      flag.className = 'rec-flag' + (r.ok ? ' ok' : '');
      flag.style.gridColumn = '1 / -1';
      flag.textContent = (r.tag ? r.tag + ' · ' : '') + (r.ok ? '읽음 — 확인해 주세요' : '못 읽음 — 직접 입력하세요');
      f.appendChild(flag);

      f.appendChild(field('바코드', 'barcode', r.barcode, '번호', 'mono'));
      f.appendChild(field('금액', 'price', r.price, '원', 'mono'));
      f.appendChild(field('상품명', 'name', r.name, '상품명', 'wide'));
      f.appendChild(field('행사', 'event', r.event, '1+1', 'tight'));
      f.appendChild(field('기간', 'period', r.period, '10.1~10.31', 'tight'));

      item.appendChild(f);
      wrap.appendChild(item);
    });
  }

  function field(label, key, value, ph, cls) {
    const d = document.createElement('div');
    d.className = 'field' + (cls === 'wide' ? ' wide' : '');
    const l = document.createElement('label');
    l.textContent = label;
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.value = value || '';
    inp.placeholder = ph || '';
    inp.dataset.k = key;
    if (cls === 'mono') inp.classList.add('mono');
    inp.addEventListener('input', function () {
      const idx = parseInt(inp.closest('.rec-item').dataset.idx, 10);
      importRows[idx][key] = inp.value;
      importRows[idx].ok = !!(importRows[idx].barcode || importRows[idx].name || importRows[idx].price);
      const it = inp.closest('.rec-item');
      it.classList.toggle('bad', !importRows[idx].ok);
      it.querySelector('.rec-flag').textContent = (importRows[idx].tag ? importRows[idx].tag + ' · ' : '') + (importRows[idx].ok ? '읽음 — 확인해 주세요' : '못 읽음 — 직접 입력하세요');
      it.querySelector('.rec-flag').classList.toggle('ok', importRows[idx].ok);
    });
    d.appendChild(l);
    d.appendChild(inp);
    return d;
  }

  function renderSheetResult(values) {
    $('#sheetResult').classList.remove('hidden');
    const hit = values.filter(Boolean).length;
    $('#sheetSummary').textContent = '36칸 중 ' + hit + '칸의 바코드를 읽었습니다. 못 읽은 칸은 빨간색이니 그 자리에서 고쳐 주세요.';
    const wrap = $('#sheetCells');
    wrap.textContent = '';
    for (let i = 0; i < 36; i++) {
      const d = document.createElement('div');
      d.className = values[i] ? 'ok' : 'bad';
      const b = document.createElement('b');
      b.textContent = (i + 1) + '번';
      d.appendChild(b);
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.inputMode = 'numeric';
      inp.className = 'mono';
      inp.value = values[i] || '';
      inp.placeholder = '못 읽음';
      inp.style.cssText = 'width:100%;padding:4px 5px;font-size:11px;border-radius:6px;background:#0c1626;border:1px solid #32465f;color:#eaf1fb;margin-top:2px';
      inp.addEventListener('input', function () {
        const v = digits(inp.value);
        inp.value = v;
        if (sheetData && sheetData.values) sheetData.values[i] = v || null;
        d.className = v ? 'ok' : 'bad';
        const any = sheetData.values.some(Boolean);
        $('#btnApplyImport').disabled = !any;
      });
      d.appendChild(inp);
      wrap.appendChild(d);
    }
  }

  function applyImport() {
    let target = firstSel();
    // 빈 칸부터 차례로
    const empties = [];
    for (let i = 0; i < CELLN; i++) if (!isFilled(state.cells[i])) empties.push(i);
    let ei = 0;

    if (sheetData && sheetData.values) {
      let count = 0;
      for (let i = 0; i < 36; i++) {
        const v = sheetData.values[i];
        if (!v) continue;
        state.cells[i].barcode = String(v);
        count++;
      }
      setSelection([0]);
      scheduleRender(); syncPanel(); save();
      closeModal('modalImport');
      toast(count + '칸에 바코드를 넣었습니다');
      return;
    }

    importRows.forEach(function (r) {
      if (!(r.barcode || r.name || r.price)) return;
      const idx = empties.length ? empties[ei++] : (target + ei++) % CELLN;
      if (idx === undefined) return;
      const c = state.cells[idx];
      if (r.barcode) c.barcode = digits(r.barcode);
      if (r.name) c.name = r.name;
      if (r.price) c.price = digits(r.price);
      if (r.event) { c.event = r.event; }
      if (r.period) { c.period = r.period; c.usePeriod = true; }
    });
    const n = importRows.filter(function (r) { return r.barcode || r.name || r.price; }).length;
    scheduleRender(); syncPanel(); save();
    closeModal('modalImport');
    toast(n + '칸을 채웠습니다');
  }

  /* ── 모달 ─────────────────────────────────────────────────── */
  function openModal(id) { $('#' + id).classList.remove('hidden'); }
  function closeModal(id) { $('#' + id).classList.add('hidden'); }

  /* ── 355번: 행사 모양(도형) 고르기 — 누르면 도형 목록이 뜨고 골라서 적용 ── */
  let shapeTarget = 'sel';
  function shapeOf(mode) {
    if (mode === 'cell' && editIdx >= 0) return state.cells[editIdx].shape || 'band';
    const c = state.cells[state.sel[0]] || emptyCell();
    return c.shape || 'band';
  }
  function bsOf(mode) {
    if (mode === 'cell' && editIdx >= 0) return clampBs(state.cells[editIdx].bs);
    const c = state.cells[state.sel[0]] || emptyCell();
    return clampBs(c.bs);
  }
  function ratioOf(mode, which) {
    const c = (mode === 'cell' && editIdx >= 0) ? state.cells[editIdx] : (state.cells[state.sel[0]] || emptyCell());
    return clampRatio(which === 'w' ? c.bw : c.bh);
  }
  function applyShapeRatio(which, v) {
    const r = clampRatio((parseInt(v, 10) || 100) / 100);
    if (shapeTarget === 'cell' && editIdx >= 0) editCell(function (c) { if (which === 'w') c.bw = r; else c.bh = r; });
    else updateSelected(function (c) { if (which === 'w') c.bw = r; else c.bh = r; });
    paintShapePicker();
  }
  function paintShapePicker() {
    const cur = shapeOf(shapeTarget);
    $$('#shapeGrid .shape-opt').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.s === cur));
    });
    const sl = $('#shapeSize');
    if (sl) { sl.value = String(Math.round(bsOf(shapeTarget) * 100)); paintShapeSizeLabel(); }
    const sw = $('#shapeW'), shh = $('#shapeH');
    if (sw) sw.value = String(Math.round(ratioOf(shapeTarget, 'w') * 100));
    if (shh) shh.value = String(Math.round(ratioOf(shapeTarget, 'h') * 100));
    paintRatioLabels();
  }
  function paintRatioLabels() {
    const sw = $('#shapeW'), shh = $('#shapeH'), lw = $('#shapeWVal'), lh = $('#shapeHVal');
    if (sw && lw) lw.textContent = (parseInt(sw.value, 10) || 100) + '%';
    if (shh && lh) lh.textContent = (parseInt(shh.value, 10) || 100) + '%';
  }
  function paintShapeSizeLabel() {
    const sl = $('#shapeSize'), lb = $('#shapeSizeVal');
    if (!sl || !lb) return;
    lb.textContent = (Math.round(parseInt(sl.value, 10) || 100) / 100).toFixed(2) + '배';
  }
  function applyShapeSize(v) {
    const bs = clampBs((parseInt(v, 10) || 100) / 100);
    if (shapeTarget === 'cell' && editIdx >= 0) editCell(function (c) { c.bs = bs; });
    else updateSelected(function (c) { c.bs = bs; });
    paintShapeSizeLabel();
  }
  function openShapePicker(target) {
    shapeTarget = target || 'sel';
    paintShapePicker();
    openModal('modalShape');
  }
  function bindShapePicker() {
    if ($('#btnShapePick')) $('#btnShapePick').addEventListener('click', function () { openShapePicker('sel'); });
    if ($('#ceShapePick')) $('#ceShapePick').addEventListener('click', function () { openShapePicker('cell'); });
    if ($('#shapeGrid')) $('#shapeGrid').addEventListener('click', function (e) {
      const b = e.target.closest('.shape-opt');
      if (!b) return;
      const s = b.dataset.s;
      if (shapeTarget === 'cell' && editIdx >= 0) editCell(function (c) { c.shape = s; });
      else updateSelected(function (c) { c.shape = s; });
      paintShapePicker();
      const lbl1 = $('#shapeNow'); if (lbl1) lbl1.textContent = SHAPE_NAME[s] || '가로띠';
      const lbl2 = $('#ceShapeNow'); if (lbl2) lbl2.textContent = SHAPE_NAME[s] || '가로띠';
      closeModal('modalShape');
      toast('행사 모양을 ' + (SHAPE_NAME[s] || '가로띠') + '로 바꿨습니다');
    });
    const sl = $('#shapeSize');
    if (sl) {
      sl.addEventListener('input', function () { applyShapeSize(sl.value); });
      sl.addEventListener('change', function () { applyShapeSize(sl.value); });
    }
    ['w', 'h'].forEach(function (which) {
      const el = $(which === 'w' ? '#shapeW' : '#shapeH');
      if (!el) return;
      el.addEventListener('input', function () { applyShapeRatio(which, el.value); });
      el.addEventListener('change', function () { applyShapeRatio(which, el.value); });
    });
  }

  /* ── 341번: 미리보기 칸을 누를 때만 뜨는 「칸 고치기」 창 ──────────
     상품명·금액·바코드 번호·행사 배지·사진을 이 칸 하나만 고친다.
     여러 칸을 한꺼번에 채우는 기능은 왼쪽 「칸 선택」에 그대로 있다. */
  let editIdx = -1;
  function openCellEditor(i) {
    editIdx = i;
    state.sel = [i];
    renderCellPick(); syncPanel(); save();
    openModal('modalCell');
    paintCellEditor();
  }
  function paintCellEditor() {
    if (editIdx < 0) return;
    const c = state.cells[editIdx] || emptyCell();
    $('#ceNo').textContent = (editIdx + 1) + '번';
    $('#ceName').value = c.name || '';
    $('#cePrice').value = c.price ? fmtPrice(c.price) : '';
    $('#ceBarcode').value = c.barcode || '';
    $('#ceCustom').value = c.custom || '';
    $('#ceCustomWrap').classList.toggle('hidden', c.event !== 'custom');
    $('#ceColor').value = c.color || '#E8322B';
    const ceSh = $('#ceShapeNow');
    if (ceSh) ceSh.textContent = SHAPE_NAME[c.shape] || '가로띠';
    $$('#ceEvent button').forEach(function (b) {
      b.setAttribute('aria-pressed', String((c.event || 'none') === b.dataset.v));
    });
    $$('#ceSwatches .sw').forEach(function (s) {
      s.setAttribute('aria-pressed', String((s.dataset.c || '').toUpperCase() === String(c.color || '').toUpperCase()));
    });
    paintCellEditorPreview();
  }
  /* 미리보기는 인쇄될 칸 그대로 — 행사 띠·누끼 사진·이름·가격·바코드를 같은 부품으로 그린다 */
  function paintCellEditorPreview() {
    if (editIdx < 0) return;
    const c = state.cells[editIdx] || emptyCell();
    const pic = $('#cePic');
    pic.textContent = '';
    if (!isFilled(c)) {
      const em = document.createElement('span');
      em.className = 'ce-pic-empty';
      em.textContent = '빈 칸 — 사진·이름·가격·행사 띠를 넣으세요';
      pic.appendChild(em);
      $('#cePicTools').classList.add('hidden');
      return;
    }
    /* 484 — 칸 수에 맞춰 편집창 미리보기 비율도 같이 바뀐다 */
    pic.style.aspectRatio = (184 / gridCols()) + ' / ' + (267 / gridRows());
    const box = renderCell(c, editIdx);
    box.classList.remove('sel');
    pic.appendChild(box);
    fitCell(box);
    const scale = function () {
      const w = pic.clientWidth || 230;
      const natural = box.offsetWidth || (gridCols() ? (184 / gridCols()) * MM : 46 * MM);
      ceScale = w / natural;
      box.style.transform = 'scale(' + ceScale + ')';
    };
    scale();
    requestAnimationFrame(scale);
    $('#cePicTools').classList.toggle('hidden', !(c.img && state.images[c.img]));
    /* 481 — 이 칸 배지의 크기·가로·세로 비율을 창 안에서 바로 */
    const bs = $('#ceBs'), bw = $('#ceBw'), bh = $('#ceBh');
    if (bs) bs.value = String(Math.round(clampBs(c.bs) * 100));
    if (bw) bw.value = String(Math.round(clampRatio(c.bw) * 100));
    if (bh) bh.value = String(Math.round(clampRatio(c.bh) * 100));
    const hint = $('#ceHint');
    if (hint) hint.style.display = (c.img && state.images[c.img]) ? '' : 'none';
  }
  function editCell(mut) {
    if (editIdx < 0) return;
    mut(state.cells[editIdx]);
    scheduleRender(); save();
    paintCellEditor();
  }

  /* ── 482번: 큰 편집창에서 누끼를 손가락·마우스로 직접 (끌기=위치, 두 손가락/휠=크기) ── */
  let cePts = new Map(), ceDrag = null, ceScale = 1;
  function ceApplyLive() {
    const c = state.cells[editIdx];
    const im = $('#cePic .pic img');
    if (im) im.style.transform = picTransform(c);
    scheduleRender(); save();
  }
  function ceDist() {
    const a = Array.from(cePts.values());
    return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
  }
  function bindCePic() {
    const pic = $('#cePic');
    if (!pic || pic.dataset.gest) return;
    pic.dataset.gest = '1';
    pic.addEventListener('pointerdown', function (e) {
      if (editIdx < 0) return;
      const c = state.cells[editIdx];
      if (!c.img || !state.images[c.img]) return;
      if (!e.target.closest('.cell')) return;
      e.preventDefault();
      try { pic.setPointerCapture(e.pointerId); } catch (err) { }
      cePts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (cePts.size === 1) {
        ceDrag = { mode: 'move', fx: parseFloat(c.fx) || 0, fy: parseFloat(c.fy) || 0, x: e.clientX, y: e.clientY };
      } else if (cePts.size === 2) {
        ceDrag = { mode: 'zoom', z: clamp(parseFloat(c.fz) || 1.13, 0.4, 3.5), d: ceDist() || 1 };
      }
    });
    pic.addEventListener('pointermove', function (e) {
      if (editIdx < 0 || !cePts.has(e.pointerId) || !ceDrag) return;
      e.preventDefault();
      cePts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const c = state.cells[editIdx];
      if (ceDrag.mode === 'zoom' && cePts.size >= 2) {
        c.fz = clamp(ceDrag.z * (ceDist() / ceDrag.d), 0.4, 3.5);
        ceApplyLive();
      } else if (ceDrag.mode === 'move' && cePts.size === 1) {
        const k = (ceScale || 1) * MM;
        c.fx = clamp(ceDrag.fx + (e.clientX - ceDrag.x) / k, -30, 30);
        c.fy = clamp(ceDrag.fy + (e.clientY - ceDrag.y) / k, -30, 30);
        ceApplyLive();
      }
    });
    const up = function (e) {
      if (!cePts.has(e.pointerId)) return;
      cePts.delete(e.pointerId);
      if (cePts.size === 0) ceDrag = null;
      else if (cePts.size === 1) {
        const c = state.cells[editIdx];
        const a = Array.from(cePts.values())[0];
        ceDrag = { mode: 'move', fx: parseFloat(c.fx) || 0, fy: parseFloat(c.fy) || 0, x: a.x, y: a.y };
      }
    };
    pic.addEventListener('pointerup', up);
    pic.addEventListener('pointercancel', up);
    pic.addEventListener('wheel', function (e) {
      if (editIdx < 0) return;
      const c = state.cells[editIdx];
      if (!c.img || !state.images[c.img]) return;
      e.preventDefault();
      c.fz = clamp((clamp(parseFloat(c.fz) || 1.13, 0.4, 3.5)) * (e.deltaY < 0 ? 1.08 : 1 / 1.08), 0.4, 3.5);
      ceApplyLive();
    }, { passive: false });
    pic.addEventListener('dblclick', function (e) {
      if (editIdx < 0) return;
      const c = state.cells[editIdx];
      if (!c.img) return;
      e.preventDefault();
      c.fz = 1.13; c.fx = 0; c.fy = 0;
      ceApplyLive();
      toast('누끼를 기본(113%·가운데)으로 되돌렸습니다');
    });
  }

  function bindCellEditor() {
    $('#ceName').addEventListener('input', function (e) {
      const v = e.target.value;
      state.cells[editIdx].name = v;
      scheduleRender(); save();
      paintCellEditorPreview();
    });
    $('#cePrice').addEventListener('input', function (e) {
      const v = digits(e.target.value);
      e.target.value = fmtPrice(v);
      state.cells[editIdx].price = v;
      scheduleRender(); save();
      paintCellEditorPreview();
    });
    $('#ceBarcode').addEventListener('input', function (e) {
      const v = digits(e.target.value);
      e.target.value = v;
      state.cells[editIdx].barcode = v;
      scheduleRender(); save();
      paintCellEditorPreview();
    });
    $('#ceCustom').addEventListener('input', function (e) {
      const v = e.target.value;
      state.cells[editIdx].custom = v;
      if (state.cells[editIdx].event === 'custom') state.cells[editIdx].eventLabel = v;
      scheduleRender(); save();
      paintCellEditorPreview();
    });
    $('#ceEvent').addEventListener('click', function (e) {
      const b = e.target.closest('button[data-v]');
      if (!b) return;
      state.cells[editIdx].event = b.dataset.v;
      scheduleRender(); save(); paintCellEditor();
    });
    $('#ceSwatches').addEventListener('click', function (e) {
      const s = e.target.closest('.sw');
      if (!s) return;
      state.cells[editIdx].color = s.dataset.c;
      $('#ceColor').value = s.dataset.c;
      scheduleRender(); save(); paintCellEditor();
    });
    $('#ceColor').addEventListener('input', function (e) {
      state.cells[editIdx].color = e.target.value;
      scheduleRender(); save(); paintCellEditor();
    });
    $('#ceScan').addEventListener('click', function () {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*';
      inp.addEventListener('change', async function () {
        const f = inp.files && inp.files[0];
        if (!f) return;
        toast('바코드를 읽는 중…', 6000);
        try {
          const img = await loadImageFromBlob(f);
          const r = await window.ShowCardBarcode.readBarcode(img, {});
          if (r && r.value) {
            state.cells[editIdx].barcode = digits(r.value);
            scheduleRender(); save(); paintCellEditor();
            toast('바코드 ' + r.value + ' 를 읽었습니다');
          } else toast('바코드를 못 읽었습니다 — 번호를 직접 입력해 주세요');
        } catch (e) { toast('바코드를 읽지 못했습니다'); }
      });
      inp.click();
    });
    $('#cePhoto').addEventListener('click', function () { $('#ceFile').click(); });
    $('#ceCam').addEventListener('click', function () { $('#ceFileCam').click(); });
    $('#ceFile').addEventListener('change', async function (e) {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      await putPhoto(f);
      paintCellEditor();
    });
    $('#ceFileCam').addEventListener('change', async function (e) {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      await putPhoto(f);
      paintCellEditor();
    });
    $('#ceRecut').addEventListener('click', async function () {
      await recutSelected();
      paintCellEditor();
    });
    $('#ceOrig').addEventListener('click', function () {
      editCell(function (c) { if (c.img) c.useOrig = true; });
      state.cells[editIdx].useOrig = true;
      paintCellEditor();
    });
    $('#cePicClear').addEventListener('click', function () {
      state.cells[editIdx].img = null; state.cells[editIdx].useOrig = false;
      scheduleRender(); syncPanel(); save(); paintCellEditor();
    });
    $('#ceBand').addEventListener('click', function () { $('#ceBandFile').click(); });
    $('#ceBandFile').addEventListener('change', async function (e) {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      await putBandImage(f);
      paintCellEditor();
    });
    $('#ceBandClear').addEventListener('click', function () {
      if (editIdx < 0) return;
      state.cells[editIdx].band = '';
      scheduleRender(); syncPanel(); save(); paintCellEditor();
      toast('글자 띠로 돌아갔습니다');
    });
    $('#ceClear').addEventListener('click', function () {
      state.cells[editIdx] = emptyCell();
      scheduleRender(); syncPanel(); save();
      closeModal('modalCell');
      toast((editIdx + 1) + '번 칸을 비웠습니다');
    });
    /* 481 — 이 칸 배지 크기·비율 */
    [['#ceBs', 'bs'], ['#ceBw', 'bw'], ['#ceBh', 'bh']].forEach(function (pair) {
      const el = $(pair[0]);
      if (!el) return;
      const apply = function () {
        if (editIdx < 0) return;
        const v = (parseInt(el.value, 10) || 100) / 100;
        if (pair[1] === 'bs') editCell(function (c) { c.bs = clampBs(v); });
        else editCell(function (c) { if (pair[1] === 'bw') c.bw = clampRatio(v); else c.bh = clampRatio(v); });
      };
      el.addEventListener('input', apply);
      el.addEventListener('change', apply);
    });
    bindCePic();
    $('#ceDone').addEventListener('click', function () {
      save(true);
      closeModal('modalCell');
      scheduleRender();
      toast((editIdx + 1) + '번 칸을 저장했습니다');
    });
    $('#ceBatch').addEventListener('click', function () {
      closeModal('modalCell');
      const det = $$('.panel details')[0];
      if (det && !det.open) det.open = true;
      const panel = $('#panel');
      if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      toast('「칸 선택」에서 여러 칸을 고른 뒤 왼쪽에서 한꺼번에 고치세요', 3200);
    });
  }

  /* ── 이벤트 연결 ──────────────────────────────────────────── */
  function bind() {
    // 칸 선택
    $('#cellPick').addEventListener('click', function (e) {
      const b = e.target.closest('button[data-i]');
      if (!b) return;
      toggleSel(parseInt(b.dataset.i, 10), e.ctrlKey || e.metaKey || e.shiftKey);
      save();
    });
    $('#btnSelAll').addEventListener('click', function () { setSelection(Array.from({ length: gridN() }, function (_, i) { return i; })); save(); });
    $('#btnSelEmpty').addEventListener('click', function () {
      setSelection(Array.from({ length: gridN() }, function (_, i) { return i; }).filter(function (i) { return !isFilled(state.cells[i]); }));
      save();
    });
    $('#btnSelNone').addEventListener('click', function () { setSelection([firstSel()]); save(); });

    // 미리보기 칸 클릭 — 그 칸만 고치는 창이 뜬다(341번)
    $('#grid').addEventListener('click', function (e) {
      if (e.target.closest('.cell-edit-hit')) return;
      const el = e.target.closest('.cell');
      if (!el) return;
      openCellEditor(parseInt(el.dataset.i, 10));
    });

    // 텍스트 필드
    $('#fName').addEventListener('input', function (e) {
      const v = e.target.value;
      updateSelected(function (c) { c.name = v; });
    });
    $('#fPrice').addEventListener('input', function (e) {
      const v = digits(e.target.value);
      e.target.value = fmtPrice(v);
      updateSelected(function (c) { c.price = v; });
    });
    $('#fBarcode').addEventListener('input', function (e) {
      const v = digits(e.target.value);
      e.target.value = v;
      updateSelected(function (c) { c.barcode = v; });
    });
    $('#fEventCustom').addEventListener('input', function (e) {
      const v = e.target.value;
      updateSelected(function (c) { c.custom = v; if (c.event === 'custom') c.eventLabel = v; });
    });
    $('#fPeriod').addEventListener('input', function (e) {
      const v = e.target.value;
      updateSelected(function (c) { c.period = v; });
    });
    $('#fPeriodOn').addEventListener('change', function (e) {
      const on = e.target.checked;
      $('#periodWrap').classList.toggle('hidden', !on);
      updateSelected(function (c) { c.usePeriod = on; });
    });

    // 행사 세그먼트
    $('#segEvent').addEventListener('click', function (e) {
      const b = e.target.closest('button[data-v]');
      if (!b) return;
      const v = b.dataset.v;
      $$('#segEvent button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      $('#customEventWrap').classList.toggle('hidden', v !== 'custom');
      updateSelected(function (c) { c.event = v; });
    });

    // 배지 색
    $('#swatches').addEventListener('click', function (e) {
      const s = e.target.closest('.sw');
      if (!s) return;
      const col = s.dataset.c;
      $$('#swatches .sw').forEach(function (x) { x.setAttribute('aria-pressed', String(x === s)); });
      $('#fColor').value = col;
      updateSelected(function (c) { c.color = col; });
    });
    $('#fColor').addEventListener('input', function (e) {
      const col = e.target.value;
      $$('#swatches .sw').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
      updateSelected(function (c) { c.color = col; });
    });

    // 사진
    const drop = $('#dropPhoto');
    drop.addEventListener('click', function () { $('#filePhoto').click(); });
    drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', function () { drop.classList.remove('over'); });
    drop.addEventListener('drop', function (e) {
      e.preventDefault(); drop.classList.remove('over');
      const f = e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) putPhoto(f);
    });
    $('#filePhoto').addEventListener('change', function (e) {
      const f = e.target.files && e.target.files[0];
      if (f) putPhoto(f);
      e.target.value = '';
    });
    $('#btnCamera').addEventListener('click', function () { $('#filePhotoCam').click(); });
    $('#filePhotoCam').addEventListener('change', function (e) {
      const f = e.target.files && e.target.files[0];
      if (f) putPhoto(f);
      e.target.value = '';
    });
    $('#btnPaste').addEventListener('click', async function () {
      try {
        const items = await navigator.clipboard.read();
        for (const it of items) {
          const type = it.types.find(function (t) { return t.indexOf('image') === 0; });
          if (type) { putPhoto(await it.getType(type)); return; }
        }
        toast('클립보드에 사진이 없습니다 — Ctrl+V로 붙여넣어 보세요');
      } catch (e) {
        toast('브라우저가 붙여넣기를 막았습니다 — Ctrl+V를 눌러 주세요');
      }
    });
    document.addEventListener('paste', function (e) {
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (const it of items) {
        if (it.type && it.type.indexOf('image') === 0) {
          const f = it.getAsFile();
          if (f) { putPhoto(f); e.preventDefault(); return; }
        }
      }
    });
    $('#fCutout').addEventListener('change', function (e) {
      state.settings.cutout = e.target.checked; save();
    });
    $('#btnRecut').addEventListener('click', recutSelected);
    $('#segStrength').addEventListener('click', function (e) {
      const b = e.target.closest('button[data-s]');
      if (!b) return;
      cutStrength = parseFloat(b.dataset.s) || 1;
      $$('#segStrength button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      recutSelected();
    });
    $('#btnOriginal').addEventListener('click', function () {
      updateSelected(function (c) { if (c.img) c.useOrig = true; });
      syncPanel();
      toast('원본 사진을 그대로 씁니다');
    });

    // 바코드 사진 읽기 (한 칸)
    $('#btnScanBarcode').addEventListener('click', function () {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*';
      inp.addEventListener('change', async function () {
        const f = inp.files && inp.files[0];
        if (!f) return;
        toast('바코드를 읽는 중…', 6000);
        const img = await loadImageFromBlob(f);
        const r = await window.ShowCardBarcode.readBarcode(img, {});
        if (r && r.value) {
          updateSelected(function (c) { c.barcode = digits(r.value); });
          $('#fBarcode').value = digits(r.value);
          toast('바코드 ' + r.value + ' 를 읽었습니다');
        } else {
          toast('바코드를 못 읽었습니다 — 번호를 직접 입력해 주세요');
        }
      });
      inp.click();
    });
    $('#btnClearItem').addEventListener('click', function () {
      updateSelected(function (c, i) { state.cells[i] = emptyCell(); });
      syncPanel();
    });

    // 행사 띠 배너 (직접 만든 그림)
    $('#btnBandImg').addEventListener('click', function () { $('#fileBand').click(); });
    $('#fileBand').addEventListener('change', async function (e) {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      await putBandImage(f);
    });
    $('#btnBandText').addEventListener('click', function () {
      updateSelected(function (c) { c.band = ''; });
      syncPanel();
      toast('글자 띠로 돌아갔습니다');
    });

    // 라벨 사진
    $('#btnImportLabels').addEventListener('click', function () { $('#fileLabels').click(); });
    $('#fileLabels').addEventListener('change', function (e) {
      if (e.target.files && e.target.files.length) importLabelFiles(e.target.files);
      e.target.value = '';
    });
    $('#btnImportCamera').addEventListener('click', function () { $('#fileLabelsCam').click(); });
    $('#fileLabelsCam').addEventListener('change', function (e) {
      if (e.target.files && e.target.files.length) importLabelFiles(e.target.files);
      e.target.value = '';
    });
    $('#fOcr').addEventListener('change', function (e) { state.settings.ocr = e.target.checked; save(); });
    $('#btnApplyImport').addEventListener('click', applyImport);

    // 칸 고치기 창 (341번)
    bindCellEditor();
    bindShapePicker();

    // 출력 설정
    $('#fGuides').addEventListener('change', function (e) {
      state.settings.guides = e.target.checked;
      $('#sheet').classList.toggle('guides', e.target.checked);
      save();
    });
    $('#chipGuides').addEventListener('click', function () {
      const on = !$('#sheet').classList.contains('guides');
      state.settings.guides = on;
      $('#fGuides').checked = on;
      $('#sheet').classList.toggle('guides', on);
      save();
    });
    $$('[data-off]').forEach(function (b) {
      b.addEventListener('click', function () {
        const d = parseFloat(b.dataset.d);
        const axis = b.dataset.off;
        if (axis === 'x') {
          state.settings.offX = clamp((state.settings.offX || 0) + d, -15, 15);
          $('#fOffX').value = state.settings.offX;
        } else {
          state.settings.offY = clamp((state.settings.offY || 0) + d, -20, 20);
          $('#fOffY').value = state.settings.offY;
        }
        applyOffset(); save();
      });
    });
    $('#fOffX').addEventListener('change', function (e) {
      state.settings.offX = clamp(parseFloat(e.target.value) || 0, -15, 15);
      e.target.value = state.settings.offX;
      applyOffset(); save();
    });
    $('#fOffY').addEventListener('change', function (e) {
      state.settings.offY = clamp(parseFloat(e.target.value) || 0, -20, 20);
      e.target.value = state.settings.offY;
      applyOffset(); save();
    });
    $('#fPriceBlack').addEventListener('change', function (e) {
      state.settings.priceBlack = e.target.checked;
      scheduleRender(); save();
    });
    $('#btnResetAll').addEventListener('click', function () {
      if (!confirm('36칸과 사진을 모두 지웁니다. 계속할까요?')) return;
      state.cells = Array.from({ length: CELLN }, emptyCell);
      state.images = {};
      setSelection([0]);
      renderSheet(); syncPanel(); save(true);
      toast('초기화했습니다');
    });

    // 채우기/인쇄/저장
    $('#btnFillAll').addEventListener('click', function () {
      const src = state.cells[firstSel()];
      if (!isFilled(src)) { toast('먼저 칸 하나를 채우세요'); return; }
      const n = gridN();
      for (let i = 0; i < n; i++) state.cells[i] = Object.assign(emptyCell(), src);
      setSelection(Array.from({ length: n }, function (_, i) { return i; }));
      renderSheet(); syncPanel(); save();
      toast(n + '칸을 채웠습니다');
    });
    $('#btnPrint').addEventListener('click', doPrint);
    const p2 = $('#btnPrint2'); if (p2) p2.addEventListener('click', doPrint);
    const s2 = $('#btnSave2'); if (s2) s2.addEventListener('click', function () {
      const hint = $('#saveHint');
      if (hint) hint.innerHTML = inKakao()
        ? '카톡 안에서 열려 있으면 <b>이미지(PNG) 저장</b>이 가장 확실합니다. PDF·인쇄는 오른쪽 위 <b>⋮ → 다른 브라우저로 열기</b>로 크롬·삼성인터넷에서 눌러 주세요.'
        : '폰은 저장한 이미지가 <b>사진첩/다운로드</b>에 들어갑니다. PDF는 인쇄 창에서 대상 「PDF로 저장」을 고르세요.';
      openModal('modalSave');
    });
    const sp = $('#btnSavePrint'); if (sp) sp.addEventListener('click', function () { closeModal('modalSave'); setTimeout(doPrint, 120); });
    const spd = $('#btnSavePdf'); if (spd) spd.addEventListener('click', function () { closeModal('modalSave'); setTimeout(doPrint, 120); });
    const spng = $('#btnSavePng'); if (spng) spng.addEventListener('click', function () { closeModal('modalSave'); savePng(); });
    bindCellsModal();

    // 도움말
    $('#btnHelp').addEventListener('click', function () { openModal('modalHelp'); });
    $$('[data-close]').forEach(function (b) {
      b.addEventListener('click', function () { closeModal(b.dataset.close); });
    });
    $$('.modal').forEach(function (m) {
      m.addEventListener('click', function (e) { if (e.target === m) m.classList.add('hidden'); });
    });

    // 확대/축소
    $('#zoomIn').addEventListener('click', function () { zoomMode = 'num'; zoomMul = clamp(zoomMul + 0.1, 0.4, 2.4); applyZoom(); });
    $('#zoomOut').addEventListener('click', function () { zoomMode = 'num'; zoomMul = clamp(zoomMul - 0.1, 0.4, 2.4); applyZoom(); });
    $('#zoomFit').addEventListener('click', function () { zoomMode = 'fit'; zoomMul = 1; applyZoom(); });

    window.addEventListener('resize', function () { requestAnimationFrame(applyZoom); });
    if (window.ResizeObserver) new ResizeObserver(function () { requestAnimationFrame(applyZoom); }).observe($('#stage'));

    // 단축키
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') { /* 브라우저 인쇄 유지 */ }
    });
  }

  /* ── 483번: 전체 창 인쇄·저장 ───────────────────────────── */
  function anyFilled() {
    const n = gridN();
    for (let i = 0; i < n; i++) if (isFilled(state.cells[i])) return true;
    return false;
  }
  function inKakao() { return /KAKAOTALK/i.test(navigator.userAgent || ''); }
  function doPrint() {
    if (!anyFilled()) { toast('인쇄할 칸이 없습니다'); return; }
    if (inKakao()) {
      toast('카톡 안에서는 인쇄 창이 막힙니다 — ⋮ → 다른 브라우저로 열기로 크롬에서 눌러 주세요', 5200);
      return;
    }
    try { window.print(); } catch (e) { toast('인쇄 창을 열지 못했습니다 — [저장]의 이미지 저장을 써 보세요'); }
  }
  function savePng() {
    if (!anyFilled()) { toast('저장할 칸이 없습니다'); return; }
    const sheet = $('#sheet'), ps = $('#paperScale');
    if (!window.html2canvas) { toast('이미지 저장 도구를 불러오지 못했습니다 — 새로고침 후 다시'); return; }
    if (ps) ps.dataset.tf = ps.style.transform || '';
    if (ps) ps.style.transform = 'none';
    toast('이미지로 저장하는 중…', 5000);
    window.html2canvas(sheet, {
      scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
      width: sheet.offsetWidth, height: sheet.offsetHeight,
      /* 482 — html2canvas 는 <img object-fit> 을 잘못 그린다 → 복제본에서만 배경그림으로 바꿔 원본 그대로 담는다 */
      onclone: function (doc) {
        doc.querySelectorAll('.pic img').forEach(function (im) {
          if (!im.src) return;
          var d = doc.createElement('div');
          d.style.cssText = 'position:absolute;left:0;right:0;top:0;width:100%;height:100%;'
            + 'background-image:url("' + im.src + '");background-size:contain;background-position:center top;background-repeat:no-repeat;'
            + 'transform:' + (im.style.transform || 'scale(1.13)') + ';transform-origin:center top';
          im.parentNode.appendChild(d);
          im.style.visibility = 'hidden';
        });
      }
    })
      .then(function (cv) {
        if (ps) ps.style.transform = ps.dataset.tf || '';
        cv.toBlob(function (b) {
          if (!b) { toast('이미지 저장에 실패했습니다'); return; }
          const a = document.createElement('a');
          const url = URL.createObjectURL(b);
          const d = new Date();
          const nm = 'KTS_쇼카드_' + d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2) + '_' + gridCols() + 'x' + gridRows() + '.png';
          a.href = url; a.download = nm;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
          toast('이미지로 저장했습니다 — 사진첩/다운로드에서 확인하세요');
        }, 'image/png');
      })
      .catch(function () {
        if (ps) ps.style.transform = ps.dataset.tf || '';
        toast('이미지 저장에 실패했습니다 — [PDF로 저장]을 써 보세요');
      });
  }

  /* ── 484번: 칸 수 정하기 (표 만들 듯이 2×5 ~ 4×9) ───────────── */
  let cgCols = 4, cgRows = 9;
  function paintCellGrid() {
    const wrap = $('#cellGrid');
    if (!wrap) return;
    wrap.style.gridTemplateColumns = 'repeat(3, auto)';
    wrap.textContent = '';
    for (let r = 5; r <= 9; r++) {
      for (let c = 2; c <= 4; c++) {
        const i = document.createElement('i');
        i.dataset.c = c; i.dataset.r = r;
        i.classList.toggle('on', c <= cgCols && r <= cgRows);
        wrap.appendChild(i);
      }
    }
    const now = $('#cgNow');
    if (now) now.textContent = cgCols + ' × ' + cgRows + ' · ' + (cgCols * cgRows) + '칸';
  }
  function bindCellsModal() {
    const chip = $('#chipCells');
    if (chip) chip.addEventListener('click', function () {
      cgCols = gridCols(); cgRows = gridRows(); paintCellGrid(); openModal('modalCells');
    });
    const wrap = $('#cellGrid');
    if (wrap && !wrap.dataset.bind) {
      wrap.dataset.bind = '1';
      wrap.addEventListener('pointerover', function (e) {
        const i = e.target.closest('i[data-c]');
        if (!i) return;
        cgCols = parseInt(i.dataset.c, 10); cgRows = parseInt(i.dataset.r, 10);
        paintCellGrid();
      });
      wrap.addEventListener('click', function (e) {
        const i = e.target.closest('i[data-c]');
        if (!i) return;
        cgCols = parseInt(i.dataset.c, 10); cgRows = parseInt(i.dataset.r, 10);
        applyCellGrid();
      });
    }
    const ap = $('#btnCellsApply');
    if (ap) ap.addEventListener('click', applyCellGrid);
  }
  function applyCellGrid() {
    state.settings.cols = cgCols; state.settings.rows = cgRows;
    if (state.sel.some(function (i) { return i >= gridN(); })) state.sel = [0];
    closeModal('modalCells');
    renderSheet(); syncPanel(); applyZoom(); save(true);
    toast('A4 ' + cgCols + '×' + cgRows + ' · ' + gridN() + '칸으로 바꿨습니다');
  }

  function applyOffset() {
    const g = $('#grid');
    g.style.setProperty('--offx', (state.settings.offX || 0) + 'mm');
    g.style.setProperty('--offy', (state.settings.offY || 0) + 'mm');
  }

  /* ── PWA ──────────────────────────────────────────────────── */
  let deferredPrompt = null;
  function bindPWA() {
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredPrompt = e;
      $('#btnInstall').classList.remove('hidden');
    });
    $('#btnInstall').addEventListener('click', async function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      try { await deferredPrompt.userChoice; } catch (e) { }
      deferredPrompt = null;
      $('#btnInstall').classList.add('hidden');
    });
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () { /* 오프라인 캐시는 없어도 동작 */ });
      });
    }
  }

  /* ── 시작 ─────────────────────────────────────────────────── */
  function init() {
    load();
    bind();
    bindPWA();
    renderSheet();
    syncPanel();
    applyOffset();
    applyZoom();
    $('#fGuides').checked = state.settings.guides;
    $('#sheet').classList.toggle('guides', state.settings.guides);
    $('#fPriceBlack').checked = state.settings.priceBlack;
    $('#fCutout').checked = state.settings.cutout;
    $('#fOcr').checked = state.settings.ocr;
    $('#fOffX').value = state.settings.offX || 0;
    $('#fOffY').value = state.settings.offY || 0;
    setSaveState(false);
    setTimeout(applyZoom, 60);
    setTimeout(applyZoom, 300);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
