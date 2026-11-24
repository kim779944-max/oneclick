/* KTS 원클릭 — 공통 도장·간인 모듈 (적립 167 · 더싸인·계약서·더양식)
   · 내 도장 목록: localStorage 'kts_my_seals_v1'(최대 6개 · 각 200KB 이하) + 더싸인 도장함(kts_slots_v1_stamp) 읽기 전용 합침
   · 간인 규칙은 sign/index.html seamsFor() 와 같은 값: 폭 = 쪽 너비 13% · x = 84% · 앞장 아래 경계에 위 절반 / 뒷장 위 경계에 아래 절반
   · 서버 전송 0 — 이 기기 안에서만 */
(function (w) {
  'use strict';
  var KEY = 'kts_my_seals_v1', MAX = 6, MAXB = 200 * 1024, SLOT = 'kts_slots_v1_stamp';
  var SEAM_W = 0.13, SEAM_X = 0.84;
  function get(k) { try { return JSON.parse(w.localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function set(k, v) { try { w.localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function fnv(s) { var h = 0x811c9dc5; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16); }

  function own() { var l = get(KEY); return Array.isArray(l) ? l : []; }
  function list() {
    var out = own().slice(), seen = {};
    out.forEach(function (s) { seen[s.id] = 1; });
    var st = get(SLOT);
    (st && Array.isArray(st.items) ? st.items : []).forEach(function (it) {
      if (!it || !/^data:image\//.test(String(it.data || ''))) return;
      var id = 'box_' + it.id; if (seen[id]) return; seen[id] = 1;
      out.push({ id: id, name: '도장함', png: it.data, kind: 'seal', at: it.at || '', box: 1 });
    });
    return out;
  }
  function save(name, png, kind) {
    if (!/^data:image\//.test(String(png || ''))) return { ok: false, why: '이미지가 아닙니다' };
    if (png.length * 0.75 > MAXB) return { ok: false, why: '200KB 이하 도장만 담을 수 있습니다' };
    var l = own(), id = 'my_' + fnv(png);
    if (l.some(function (s) { return s.id === id; })) return { ok: true, id: id, dup: 1 };
    if (l.length >= MAX) return { ok: false, why: '내 도장은 6개까지입니다 · 하나를 지운 뒤 담아 주세요' };
    l.unshift({ id: id, name: name || '내 도장', png: png, kind: kind || 'seal', at: new Date().toISOString().slice(0, 10) });
    return set(KEY, l) ? { ok: true, id: id } : { ok: false, why: '이 기기 저장 공간이 부족합니다' };
  }
  function remove(id) { set(KEY, own().filter(function (s) { return s.id !== id; })); }
  function load(src) {
    return new Promise(function (ok, no) {
      if (src && src.getContext) return ok(src);
      var im = new Image(); im.onload = function () { ok(im); }; im.onerror = function () { no(new Error('도장을 열지 못했습니다')); }; im.src = src && src.png ? src.png : src;
    });
  }
  /* 쪽 대비 비율(x,y = 도장 가운데 · w = 쪽 너비 비율)로 찍기 — 더싸인 composePage 와 같은 방식 */
  function stamp(canvas, seal, o) {
    return load(seal).then(function (im) {
      var g = canvas.getContext('2d'), sw = im.naturalWidth || im.width, sh = im.naturalHeight || im.height;
      var ww = o.w * canvas.width, hh = ww * sh / sw;
      g.drawImage(im, o.x * canvas.width - ww / 2, o.y * canvas.height - hh / 2, ww, hh);
      return canvas;
    });
  }
  /* 간인 조각: 쪽 i 에 찍을 반쪽 도장 목록 (sign seamsFor 와 같은 좌표계: x·w 는 쪽 너비 비율, y 는 쪽 너비 기준 길이) */
  function seams(pageCount, seal, box) {
    var s = seal, i = box.i, pageAr = box.pageAr, out = [];
    if (!s || pageCount < 2) return out;
    var sw = s.naturalWidth || s.width, sh = s.naturalHeight || s.height, hh = SEAM_W * sh / sw;
    function half(top) { var c = document.createElement('canvas'); c.width = sw; c.height = Math.ceil(sh / 2); c.getContext('2d').drawImage(s, 0, top ? 0 : -Math.floor(sh / 2)); return c; }
    if (i < pageCount - 1) { var a = half(true); out.push({ page: i, side: 'bottom', c: a, url: a.toDataURL('image/png'), x: SEAM_X, y: pageAr - hh / 2, w: SEAM_W }); }
    if (i > 0) { var b = half(false); out.push({ page: i, side: 'top', c: b, url: b.toDataURL('image/png'), x: SEAM_X, y: 0, w: SEAM_W }); }
    return out;
  }
  /* 쪽 캔버스 목록에 간인을 바로 그려 넣는다 */
  function ganin(pages, seal) {
    if (!pages || pages.length < 2) return Promise.resolve(pages);
    return load(seal).then(function (im) {
      pages.forEach(function (pc, i) {
        var g = pc.getContext('2d');
        seams(pages.length, im, { i: i, pageAr: pc.height / pc.width }).forEach(function (s) {
          var ww = s.w * pc.width, hh = ww * s.c.height / s.c.width;
          g.drawImage(s.c, s.x * pc.width, s.y * pc.width, ww, hh);
        });
      });
      return pages;
    });
  }
  /* 내 도장 고르기 시트 (공통 UI) → Promise<seal|null> */
  function pick(opt) {
    opt = opt || {};
    return new Promise(function (ok) {
      var l = list(), dim = document.createElement('div');
      dim.setAttribute('role', 'dialog'); dim.setAttribute('aria-label', '내 도장');
      dim.style.cssText = 'position:fixed;inset:0;z-index:300;background:rgba(5,9,22,.72);display:flex;align-items:flex-end;justify-content:center';
      var cells = l.map(function (s, i) {
        return '<button type="button" data-i="' + i + '" style="min-height:88px;border:1px solid #2E4370;border-radius:10px;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:6px;cursor:pointer">' +
          '<img alt="" src="' + String(s.png).replace(/"/g, '') + '" style="max-width:100%;max-height:56px"><span style="font-size:11px;color:#334;font-weight:700">' + (s.name || '도장').replace(/</g, '&lt;') + '</span></button>';
      }).join('');
      dim.innerHTML = '<div style="width:100%;max-width:480px;background:#0E1A33;color:#F3F6FA;border-radius:16px 16px 0 0;padding:16px 16px 22px;font-family:inherit">' +
        '<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><b style="font-size:15px;flex:1">내 도장</b><button type="button" data-x="1" style="min-width:44px;min-height:44px;border:0;background:transparent;color:#fff;font-size:18px;cursor:pointer" aria-label="닫기">✕</button></div>' +
        (l.length ? '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">' + cells + '</div>' :
          '<p style="font-size:13px;color:#9FB0C8;line-height:1.6">아직 담아 둔 도장이 없습니다. <a href="' + (opt.signUrl || '../sign/') + '" style="color:#FFA24D;font-weight:800">더싸인</a>에서 사인·도장을 만들고 [도장함에 담기]를 누르면 여기서 불러올 수 있습니다.</p>') +
        '<p style="font-size:11px;color:#6E80A3;margin-top:10px">이 기기에만 저장 · 서버 전송 0</p></div>';
      function close(v) { dim.remove(); ok(v); }
      dim.addEventListener('click', function (e) {
        if (e.target === dim || e.target.closest('[data-x]')) return close(null);
        var b = e.target.closest('[data-i]'); if (b) close(l[+b.getAttribute('data-i')]);
      });
      document.body.appendChild(dim);
    });
  }
  w.KTSSIGN = { list: list, save: save, remove: remove, stamp: stamp, seams: seams, ganin: ganin, pick: pick, SEAM_W: SEAM_W, SEAM_X: SEAM_X };
})(window);
