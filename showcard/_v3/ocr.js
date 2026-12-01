/* 쇼카드 OCR — Tesseract.js(한국어+영문) 지연 로딩 + 라벨 문구 해석
   네트워크가 없으면 조용히 실패하고, 화면은 손으로 고치는 창으로 넘어간다. */
(function (global) {
  'use strict';

  const CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  let worker = null;
  let loading = null;
  let disabled = false;

  function loadScript(src, timeoutMs) {
    return new Promise(function (resolve, reject) {
      if (global.Tesseract) return resolve(true);
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      let done = false;
      const timer = setTimeout(function () { if (!done) { done = true; reject(new Error('시간 초과')); } }, timeoutMs || 15000);
      s.onload = function () { if (!done) { done = true; clearTimeout(timer); resolve(true); } };
      s.onerror = function () { if (!done) { done = true; clearTimeout(timer); reject(new Error('불러오기 실패')); } };
      document.head.appendChild(s);
    });
  }

  async function getWorker() {
    if (worker) return worker;
    if (loading) return loading;
    loading = (async function () {
      await loadScript(CDN, 15000);
      if (!global.Tesseract) throw new Error('OCR 엔진 없음');
      try {
        return await global.Tesseract.createWorker('kor+eng', 1, {});
      } catch (e) {
        return await global.Tesseract.createWorker('eng', 1, {});
      }
    })();
    try {
      worker = await loading;
      return worker;
    } catch (e) {
      disabled = true;
      loading = null;
      throw e;
    } finally {
      loading = null;
    }
  }

  async function read(canvas) {
    if (disabled) throw new Error('OCR 사용 불가');
    const w = await getWorker();
    let out = '';
    for (const psm of ['6', '3']) {
      try {
        if (w.setParameters) await w.setParameters({ tessedit_pageseg_mode: psm });
        const res = await w.recognize(canvas);
        const data = res && res.data ? res.data : res;
        const t = (data && data.text) ? data.text : '';
        if (t && out.indexOf(t) < 0) out += (out ? '\n' : '') + t;
      } catch (e) { if (!out) throw e; }
    }
    return out;
  }

  /* 한 번만 읽기 — 여러 칸 사진처럼 반복 호출할 때(속도) */
  function upscale(canvas, f) {
    if (!f || f === 1) return canvas;
    const d = document.createElement('canvas');
    d.width = Math.round(canvas.width * f);
    d.height = Math.round(canvas.height * f);
    const x = d.getContext('2d');
    x.imageSmoothingEnabled = true;
    x.imageSmoothingQuality = 'high';
    x.drawImage(canvas, 0, 0, d.width, d.height);
    return d;
  }

  async function readOnce(canvas, opts) {
    opts = opts || {};
    if (disabled) throw new Error('OCR 사용 불가');
    const w = await getWorker();
    const c = upscale(canvas, opts.scale || 1);
    try { if (w.setParameters) await w.setParameters({ tessedit_pageseg_mode: opts.psm || '4', tessedit_char_whitelist: '' }); } catch (e) { /* 무시 */ }
    const res = await w.recognize(c);
    const data = res && res.data ? res.data : res;
    return (data && data.text) ? data.text : '';
  }

  /* 숫자만 읽기 — 가격 띠 전용(한 줄, 숫자·쉼표·마침표만) */
  async function readDigits(canvas) {
    if (disabled) throw new Error('OCR 사용 불가');
    const w = await getWorker();
    try {
      if (w.setParameters) await w.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: '0123456789,.' });
    } catch (e) { /* 무시 */ }
    const res = await w.recognize(canvas);
    const data = res && res.data ? res.data : res;
    try {
      if (w.setParameters) await w.setParameters({ tessedit_char_whitelist: '' });
    } catch (e) { /* 무시 */ }
    return (data && data.text) ? data.text : '';
  }

  /* OCR 문자열 → {name, price, event, period} */
  function parse(raw, opts) {
    const bc = (opts && opts.barcode) ? String(opts.barcode) : '';
    const text = String(raw || '').replace(/\u00a0/g, ' ');
    const lines = text.split(/\r?\n/).map(function (s) { return s.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    const out = { name: '', price: '', event: '', period: '', raw: text };

    // 행사 배지 1+1 / 2+1 / 3+1
    for (const l of lines) {
      const m = l.replace(/\s/g, '').match(/([123])\+1/);
      if (m) { out.event = m[1] + '+1'; break; }
      if (/원플러스원/.test(l)) { out.event = '1+1'; break; }
      if (/투플러스원|2\+1/.test(l)) { out.event = '2+1'; break; }
    }

    // 행사기간 (10.1~10.31 / 10/01-10/31 등)
    for (const l of lines) {
      const m = l.match(/(\d{1,2})\s*[.\/\-]\s*(\d{1,2})\s*[~\-]\s*(\d{1,2})\s*[.\/\-]\s*(\d{1,2})/);
      if (m) {
        const pad = function (v) { return String(v).padStart(2, '0'); };
        out.period = m[1] + '.' + m[2] + '~' + m[3] + '.' + m[4];
        break;
      }
    }

    // 가격: 쉼표/마침표 3자리 또는 3~7자리 숫자, '원' 동반 우선
    // OCR이 "1,800"을 "1 800"·"11. 700"처럼 끊어 읽는 경우를 이어 붙인다
    const cands = [];
    lines.forEach(function (l, idx) {
      if (/행사\s*기간/.test(l)) return;
      if (out.period && l.indexOf(out.period.slice(0, 4)) >= 0 && /\d\.\d{1,2}\s*[~\-]/.test(l)) return;
      const lp = l.replace(/(\d{1,3})[.,]?\s+(\d{3})(?!\d)/g, '$1$2');
      const ms = lp.match(/\d{1,3}(?:[.,]\d{3})+|\d{3,7}/g);
      if (!ms) return;
      ms.forEach(function (s) {
        const v = parseInt(s.replace(/[.,]/g, ''), 10);
        if (!(v >= 100 && v <= 9999999)) return;
        let score = 0;
        const dd = s.replace(/[.,]/g, '');
        if (bc && (bc.indexOf(dd) >= 0 || dd.indexOf(bc) >= 0)) score -= 12;   // 바코드 숫자는 가격이 아니다
        if (dd.length >= 6) score -= 5;
        if (/원/.test(l)) score += 4;
        if (/[.,]\d{3}(?!\d)/.test(s)) score += 3;
        if (v >= 300 && v <= 30000) score += 2;
        if (v > 100000 || v < 300) score -= 3;
        if (/\d{1,2}\.\d{1,2}\s*[~\-]/.test(l)) score -= 6;
        if (/\d{4}\s*년/.test(l)) score -= 3;
        cands.push({ v: v, score: score, line: idx });
      });
    });
    cands.sort(function (a, b) { return b.score - a.score || b.v - a.v; });
    if (cands.length && cands[0].score > 0) out.price = String(cands[0].v);

    // 상품명: 한글이 있는 줄 중 가장 긴 것
    let best = '', bestScore = -1;
    lines.forEach(function (l) {
      const hangul = (l.match(/[가-힣]/g) || []).length;
      if (hangul < 2) return;
      if (/행사\s*기간|교환|환불|유통기한/.test(l) && hangul < 6) return;
      let score = hangul * 2 - Math.abs(l.length - hangul) * 0.2;
      if (/\d+\s*ml|g$/i.test(l)) score += 2;
      if (score > bestScore) { bestScore = score; best = l; }
    });
    out.name = best.replace(/\s{2,}/g, ' ').replace(/^[\s|:·\-]+|[\s|:·\-]+$/g, '').trim().slice(0, 42);

    // 상품명에서 가격/기간 찌꺼기 제거
    if (out.name) {
      out.name = out.name.replace(/\d{1,2}\.\d{1,2}\s*[~\-]\s*\d{1,2}\.\d{1,2}/g, '')
        .replace(/행사\s*기간/g, '').replace(/\s{2,}/g, ' ').trim();
    }
    return out;
  }

  global.ShowCardOCR = { read: read, readOnce: readOnce, readDigits: readDigits, parse: parse, isDisabled: function () { return disabled; } };
})(window);
