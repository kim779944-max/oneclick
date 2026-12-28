/* shared/hb-map.js — 한방발급 합본에 들어가는 지도(위성 + 지적도) 한 벌 (684 · 2026-12-28)
   쓰는 곳: /index.html · /diag/ · /kakao/
     KTS_HBMAP.make({ own: 필지들, feat: K.feat, tile: kTile, items: mapItems }) → { sat, line } (그림 주소, 위성을 못 받으면 sat = '')
     KTS_HBMAP.slot(열쇠) → 합본 글에 넣을 빈 자리   ·   KTS_HBMAP.fill(상자, { 열쇠: make 결과 }) → 자리에 그림을 끼운다
   그림 글자(base64)는 코드번호 지우개(scrubCodes)를 지나면 깨지므로, 반드시 지우개를 지난 뒤에 fill 한다. */
(function (g) {
  'use strict';
  var W = 360, H = 260, R = 2.5, RAD = Math.PI / 180, F = '"Noto Sans KR","Malgun Gothic",sans-serif';
  function X(lon, z) { return (lon + 180) / 360 * 256 * Math.pow(2, z); }
  function Y(lat, z) { var s = Math.sin(lat * RAD); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * Math.pow(2, z); }
  function bbox(rs) { var b = [1e9, 1e9, -1e9, -1e9]; rs.forEach(function (r) { r.forEach(function (p) { if (!isFinite(p[0]) || !isFinite(p[1])) return; b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); }); }); return b; }
  function cap(p, ms, dv) { return new Promise(function (ok) { var t = setTimeout(function () { ok(dv); }, ms); Promise.resolve(p).then(function (v) { clearTimeout(t); ok(v); }, function () { clearTimeout(t); ok(dv); }); }); }

  function make(o) {
    var own = (o.own || []).filter(function (p) { return p && p.rings && p.rings.length; });
    if (!own.length) return Promise.resolve(null);
    var b = bbox([].concat.apply([], own.map(function (p) { return p.rings; }))), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, z = 20;
    if (!isFinite(cx) || b[0] > b[2]) return Promise.resolve(null);
    for (; z > 6; z -= 0.25) if (X(b[2], z) - X(b[0], z) <= W * 0.6 && Y(b[1], z) - Y(b[3], z) <= H * 0.6) break;
    var x0 = X(cx, z) - W / 2, y0 = Y(cy, z) - H / 2, mpp = 156543.03392 * Math.cos(cy * RAD) / Math.pow(2, z), mine = {};
    own.forEach(function (p) { mine[p.pnu] = 1; });
    function sheet() { var c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W * R; c.height = H * R; x.setTransform(R, 0, 0, R, 0, 0); x.fillStyle = '#F7F3EA'; x.fillRect(0, 0, W, H); return { c: c, x: x }; }
    function photo(src) {   /* 한 칸이라도 비면 null — 회색으로 구멍 난 사진은 쓰지 않는다 */
      var s = sheet(), tz = Math.min(src === 'esri' ? 18 : 19, Math.ceil(z)), t = 256 * Math.pow(2, z - tz), jobs = [];
      for (var tx = Math.floor(x0 / t); tx <= Math.floor((x0 + W) / t); tx++) for (var ty = Math.floor(y0 / t); ty <= Math.floor((y0 + H) / t); ty++) (function (tx, ty) {
        jobs.push(cap(o.tile(tz, tx, ty, src), 12000, null).then(function (im) { if (im) s.x.drawImage(im, tx * t - x0, ty * t - y0, t + 0.6, t + 0.6); return !!im; }));
      })(tx, ty);
      return Promise.all(jobs).then(function (a) { return a.every(Boolean) ? s : null; });
    }
    /* 이웃 필지 — 넓게 볼 때(가로 1.5km 초과)는 너무 많아 우리 필지만 그린다 */
    var dO = W / 2 * mpp / (111320 * Math.cos(cy * RAD)), dA = H / 2 * mpp / 111132;
    var near = W * mpp > 1500 ? Promise.resolve([]) : cap(o.feat('LP_PA_CBND_BUBUN', 'BOX(' + [cx - dO, cy - dA, cx + dO, cy + dA].join(',') + ')', 300).then(o.items), 20000, []);

    function ink(s, items, line) {
      var x = s.x, used = [];
      function path(rs) { x.beginPath(); rs.forEach(function (r) { r.forEach(function (p, i) { var a = X(p[0], z) - x0, c = Y(p[1], z) - y0; if (i) x.lineTo(a, c); else x.moveTo(a, c); }); x.closePath(); }); }
      function tag(p, size, bg, fg, must) {
        var q = bbox(p.rings), t = String(p.no || '').trim(), l = X(q[0], z) - x0, r = X(q[2], z) - x0, u = Y(q[3], z) - y0, d = Y(q[1], z) - y0; if (!t || r < 0 || l > W || d < 0 || u > H) return;
        x.font = '900 ' + size + 'px ' + F; var w = x.measureText(t).width + 8, h = size + 5; if (!must && (r - l < w || d - u < h)) return;
        var a = Math.max(3, Math.min(W - w - 3, (l + r - w) / 2)), c = Math.max(3, Math.min(H - h - 3, (u + d - h) / 2));
        if (used.some(function (k) { return a < k[0] + k[2] && k[0] < a + w && c < k[1] + k[3] && k[1] < c + h; })) return;
        used.push([a, c, w, h]); x.fillStyle = bg; x.fillRect(a, c, w, h); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, a + w / 2, c + h / 2 + 0.5);
      }
      x.lineJoin = 'round';
      items.forEach(function (p) { if (mine[p.pnu]) return; path(p.rings); if (line) { x.fillStyle = 'rgba(255,255,255,.6)'; x.fill(); } x.strokeStyle = line ? 'rgba(30,42,66,.6)' : 'rgba(255,255,255,.75)'; x.lineWidth = 0.9; x.stroke(); });
      own.forEach(function (p) { path(p.rings); x.fillStyle = 'rgba(255,107,0,.18)'; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 4.4; x.stroke(); x.strokeStyle = '#FF6B00'; x.lineWidth = 2.4; x.stroke(); });
      /* 자리 먼저 : 축척 · N · 참고용 */
      var m = [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50, 20, 10, 5].filter(function (v) { return v / mpp <= 90; })[0] || 5, w = m / mpp;
      used.push([6, H - 26, w + 14, 20], [W - 28, 6, 22, 22], [W - 46, H - 20, 42, 16]);
      own.forEach(function (p) { tag(p, 12, '#FF6B00', '#0A1124', true); });
      items.forEach(function (p) { if (!mine[p.pnu]) tag(p, 9, line ? 'rgba(255,255,255,.85)' : 'rgba(6,14,30,.7)', line ? '#1A2745' : '#E8EEF8'); });
      x.fillStyle = 'rgba(10,17,40,.65)'; x.fillRect(6, H - 26, w + 14, 20); x.fillStyle = '#FF6B00'; x.fillRect(13, H - 11, w, 2);
      x.fillStyle = '#fff'; x.font = '700 9px ' + F; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillText(m >= 1000 ? m / 1000 + 'km' : m + 'm', 13, H - 14);
      x.beginPath(); x.arc(W - 17, 17, 10, 0, Math.PI * 2); x.fillStyle = 'rgba(10,17,40,.65)'; x.fill(); x.fillStyle = '#FF6B00'; x.font = '900 11px ' + F; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('N', W - 17, 17.5);
      x.font = '700 9px ' + F; x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.lineWidth = 2.4; x.strokeStyle = line ? '#fff' : 'rgba(6,14,30,.7)'; x.strokeText('참고용', W - 8, H - 8); x.fillStyle = line ? '#1A2745' : '#fff'; x.fillText('참고용', W - 8, H - 8);
    }
    return Promise.all([near, photo('vworld').then(function (s) { return s || photo('esri'); })]).then(function (r) {
      var out = { sat: '', line: '' }, l = sheet(), items = r[0] || [];
      ink(l, items, true); out.line = l.c.toDataURL('image/png');
      if (r[1]) try { ink(r[1], items, false); out.sat = r[1].c.toDataURL('image/jpeg', 0.88); } catch (e) { out.sat = ''; }
      return out;
    });
  }

  function slot(k) { return '<div class="mapwrap hb-maps" data-hbm="' + k + '"></div>'; }
  function fill(box, maps) {
    if (!document.getElementById('hbMapCss')) {
      var c = document.createElement('style'); c.id = 'hbMapCss';
      c.textContent = '.sheet .mapwrap.hb-maps{display:flex!important;flex-wrap:wrap;gap:8px;margin-top:4px;border:0;border-radius:0;background:none;overflow:visible}'
        + '.sheet .hb-maps .snapfig{flex:1 1 210px;min-width:0;margin:0}#kPrint .sheet .hb-maps .snapfig{flex-basis:38mm}#kPrint .sheet .card.hb-all{grid-column:1/-1}#kPrint .sheet .hb-all .snapfig{flex:0 1 76mm}#kPrint .sheet .hb-all .hb-maps{justify-content:center}'
        + '.sheet .hb-maps .snapfig img{width:100%;height:auto;max-height:none!important}.sheet .hb-maps p{flex:1 0 100%;margin:0}';
      document.head.appendChild(c);
    }
    Array.prototype.forEach.call(box.querySelectorAll('[data-hbm]'), function (e) {
      var m = maps[e.getAttribute('data-hbm')]; e.removeAttribute('data-hbm');
      function fig(src, t) { return '<figure class="snapfig"><img width="' + W * R + '" height="' + H * R + '" alt="' + t + '" src="' + src + '"><figcaption>' + t + '</figcaption></figure>'; }
      e.innerHTML = !m ? '<p class="s">지도를 만들지 못했습니다</p>' : (m.sat ? fig(m.sat, '위성') : '') + fig(m.line, '지적도(필지 경계)') + (m.sat ? '' : '<p class="s">위성사진을 받지 못해 지적도만 넣었습니다</p>');
    });
  }
  g.KTS_HBMAP = { make: make, slot: slot, fill: fill };
})(window);
