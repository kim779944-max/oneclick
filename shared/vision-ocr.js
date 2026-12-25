/* =====================================================================
   KTS 원클릭 — 사진 글자 인식 호출 한 벌 (059 · 2026-12-25)
   서버는 054 의 /api/area-ocr 를 그대로 쓴다(새 API·새 열쇠 0).
   규칙은 /area/ 의 bVisionPrep·bVisionPack 과 같다: 긴 변 1800·JPEG 0.82 → 크면 1400·0.72.
   기기 id 도 /area/ 와 같은 kts_area_dev — 하루 한도를 함께 쓴다.
   KTS_VISION = { apiUrl, deviceId, prep, pack, run, say }
   ===================================================================== */
(function (w) {
  'use strict';
  if (w.KTS_VISION) return;
  function apiUrl() { return (w.KTS_GOV && w.KTS_GOV.BASE != null ? w.KTS_GOV.BASE : (/pages\.dev$/.test(location.hostname) ? '' : 'https://oneclick-4ex.pages.dev')) + '/api/area-ocr'; }
  function deviceId() {
    var k = '';
    try { k = localStorage.getItem('kts_area_dev') || ''; } catch (e) { }
    if (!k) { k = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); try { localStorage.setItem('kts_area_dev', k); } catch (e) { } }
    return k;
  }
  function prep(file, max, q) {
    return new Promise(function (ok, no) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () { URL.revokeObjectURL(url); ok(im); };
      im.onerror = function () { URL.revokeObjectURL(url); no(new Error('img')); };
      im.src = url;
    }).then(function (im) {
      var sc = Math.min(1, max / Math.max(im.width, im.height)), cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(im.width * sc)); cv.height = Math.max(1, Math.round(im.height * sc));
      var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, cv.width, cv.height);
      return cv.toDataURL('image/jpeg', q);
    });
  }
  function tooBig(a) { var s = 0; return a.some(function (x) { s += x.length; return x.length > 4 * 1024 * 1024; }) || s > 12 * 1024 * 1024; }
  /* make(max, q) → Promise<[dataURL]> — 사진이든 PDF 쪽이든 같은 크기 규칙 */
  function fit(make) { return make(1800, 0.82).then(function (a) { return tooBig(a) ? make(1400, 0.72) : a; }); }
  function pack(files) { return fit(function (m, q) { return Promise.all(files.map(function (f) { return prep(f, m, q); })); }); }

  /* images: dataURL 목록(최대 5) → 서버 응답 그대로. 실패는 Error(code) */
  function run(images, base) {
    var ctl = w.AbortController ? new AbortController() : null, tm = 0;
    var body = { images: images.map(function (x) { return { image: x, mimeType: 'image/jpeg' }; }), base: base || '', k: deviceId() };
    return Promise.race([
      fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
        .then(function (r) { return r.json(); }, function () { throw new Error('net'); })
        .catch(function (e) { throw e && e.message === 'net' ? e : new Error('ai_fail'); }),
      new Promise(function (_, no) { tm = setTimeout(function () { no(new Error('upstream_timeout')); if (ctl) ctl.abort(); }, 70000); })
    ]).then(function (j) {
      clearTimeout(tm);
      if (!j || !j.ok) throw new Error((j && j.code) || 'ai_fail');
      if (!Array.isArray(j.rows) || !j.rows.length) throw new Error('no_rows');
      return j;
    }, function (e) { clearTimeout(tm); throw e; });
  }
  var SAY = {
    exhausted: '오늘 사진 인식 횟수를 다 썼습니다 — 내일 다시, 또는 주소를 직접 입력해 주세요',
    no_key: '사진 인식이 준비되지 않았습니다 — 주소를 직접 입력해 주세요',
    too_many: '사진은 한 번에 5장까지입니다',
    too_large: '파일이 너무 큽니다 — 더 작게 잘라 다시 올려 주세요',
    upstream_timeout: '글자 인식이 오래 걸립니다 — 다시 시도하거나 주소를 직접 입력해 주세요',
    net: '인식 서버에 닿지 못했습니다 — 잠시 뒤 다시 또는 주소를 직접 입력해 주세요',
    img: '사진을 열지 못했습니다 — JPG·PNG 로 다시 올리거나 주소를 직접 입력해 주세요'
  };
  function say(code) { return SAY[code] || '사진에서 지번을 읽지 못했습니다 — 주소를 직접 입력해 주세요'; }
  w.KTS_VISION = { apiUrl: apiUrl, deviceId: deviceId, prep: prep, fit: fit, pack: pack, run: run, say: say };
})(window);
