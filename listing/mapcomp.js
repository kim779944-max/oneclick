/* ==========================================================================
   지적항공도 그리기 (011 §6-7 · 2026-12-11)
   · 브이월드 이미지 API(api.vworld.kr/req/image)는 CORS 헤더가 없어 캔버스(PNG)에 담기지 않고,
     Cloudflare 프록시는 브이월드가 받아 주지 않는다(502 실측).
   · 그래서 CORS 가 열린 브이월드 WMTS 타일(xdworld.vworld.kr · Satellite + Hybrid)로 위성 그림을 직접 붙이고,
     연속지적도(LP_PA_CBND_BUBUN, JSONP)의 필지 경계선을 그 위에 그린다 → 오염 없는 data:image/png.
   · KTS_MAPCOMP.draw(lat, lng, {w,h,z}) → Promise<{url, w, h, parcels, hit}>  (실패하면 reject)
   ========================================================================== */
(function (g) {
  'use strict';
  var T = 'https://xdworld.vworld.kr/2d/';
  var KEY = '0C4AD93D-75D2-447B-B533-C5ADDD4A5B2F', DOMAIN = 'autooneclick.com';
  var MEM = {};

  function px(lat, lng, z) {                     /* 웹 메르카토르 → 전역 픽셀 */
    var s = 256 * Math.pow(2, z), sn = Math.sin(lat * Math.PI / 180);
    return { x: (lng + 180) / 360 * s, y: (0.5 - Math.log((1 + sn) / (1 - sn)) / (4 * Math.PI)) * s };
  }
  function lnglat(x, y, z) {
    var s = 256 * Math.pow(2, z), n = Math.PI - 2 * Math.PI * y / s;
    return { lng: x / s * 360 - 180, lat: 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))) };
  }
  function img(src, ms) {
    return new Promise(function (ok) {
      var im = new Image(), t = setTimeout(function () { ok(null); }, ms || 8000);
      im.crossOrigin = 'anonymous';
      im.onload = function () { clearTimeout(t); ok(im); };
      im.onerror = function () { clearTimeout(t); ok(null); };
      im.src = src;
    });
  }
  function jsonp(url, ms) {
    return new Promise(function (res) {
      var cb = '__ktsmc' + Math.floor(Math.random() * 1e7), s = document.createElement('script'), done = false;
      function fin(v) { if (done) return; done = true; try { delete g[cb]; } catch (e) { g[cb] = null; } if (s.parentNode) s.parentNode.removeChild(s); res(v); }
      var tm = setTimeout(function () { fin(null); }, ms || 9000);
      g[cb] = function (d) { clearTimeout(tm); fin(d); };
      s.onerror = function () { clearTimeout(tm); fin(null); };
      s.src = url + '&callback=' + cb;
      document.head.appendChild(s);
    });
  }
  function parcels(b) {                          /* 화면 범위 안 필지 경계(최대 100필지) */
    var url = 'https://api.vworld.kr/req/data?service=data&request=GetFeature&version=2.0&data=LP_PA_CBND_BUBUN'
      + '&key=' + KEY + '&domain=' + DOMAIN + '&format=json&size=100&page=1&geometry=true&attribute=true&crs=EPSG:4326'
      + '&geomFilter=' + encodeURIComponent('BOX(' + b.w.toFixed(7) + ',' + b.s.toFixed(7) + ',' + b.e.toFixed(7) + ',' + b.n.toFixed(7) + ')');
    return jsonp(url, 9000).then(function (r) {
      var fc = r && r.response && r.response.status === 'OK' && r.response.result && r.response.result.featureCollection;
      return (fc && fc.features) || [];
    });
  }
  function rings(geom) {
    if (!geom) return [];
    if (geom.type === 'Polygon') return geom.coordinates;
    if (geom.type === 'MultiPolygon') return [].concat.apply([], geom.coordinates);
    return [];
  }
  function inside(pt, ring) {
    var c = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if (((yi > pt[1]) !== (yj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi)) c = !c;
    }
    return c;
  }

  function draw(lat, lng, o) {
    o = o || {};
    lat = +lat; lng = +lng;
    if (!isFinite(lat) || !isFinite(lng)) return Promise.reject(new Error('좌표 없음'));
    var W = o.w || 1000, H = o.h || 680, Z = o.z || 18;
    var key = [lat.toFixed(6), lng.toFixed(6), W, H, Z].join(',');
    if (MEM[key]) return MEM[key];
    var c = px(lat, lng, Z), x0 = c.x - W / 2, y0 = c.y - H / 2;
    var tx0 = Math.floor(x0 / 256), ty0 = Math.floor(y0 / 256), tx1 = Math.floor((x0 + W) / 256), ty1 = Math.floor((y0 + H) / 256);
    var jobs = [];
    for (var tx = tx0; tx <= tx1; tx++) for (var ty = ty0; ty <= ty1; ty++) {
      (function (tx, ty) {
        jobs.push(Promise.all([img(T + 'Satellite/service/' + Z + '/' + tx + '/' + ty + '.jpeg'), img(T + 'Hybrid/service/' + Z + '/' + tx + '/' + ty + '.png')])
          .then(function (r) { return { tx: tx, ty: ty, sat: r[0], hyb: r[1] }; }));
      })(tx, ty);
    }
    var nw = lnglat(x0, y0, Z), se = lnglat(x0 + W, y0 + H, Z);
    var P = Promise.all([Promise.all(jobs), parcels({ w: nw.lng, n: nw.lat, e: se.lng, s: se.lat }).catch(function () { return []; })]).then(function (r) {
      var tiles = r[0], feats = r[1];
      var got = tiles.filter(function (t) { return t.sat; }).length;
      if (got < Math.ceil(tiles.length * 0.6)) throw new Error('위성 타일을 받지 못했습니다(' + got + '/' + tiles.length + ')');
      var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      var x = cv.getContext('2d');
      x.fillStyle = '#1b2a3f'; x.fillRect(0, 0, W, H);
      tiles.forEach(function (t) {
        var dx = t.tx * 256 - x0, dy = t.ty * 256 - y0;
        if (t.sat) x.drawImage(t.sat, dx, dy, 256, 256);
        if (t.hyb) x.drawImage(t.hyb, dx, dy, 256, 256);
      });
      /* 필지 경계 — 주변은 노란 실선, 이 필지는 주황 굵은 선 */
      var hit = null;
      function path(ring) {
        ring.forEach(function (p, i) { var q = px(p[1], p[0], Z); var X = q.x - x0, Y = q.y - y0; if (i) x.lineTo(X, Y); else x.moveTo(X, Y); });
        x.closePath();
      }
      x.lineJoin = 'round';
      feats.forEach(function (f) {
        var rs = rings(f.geometry);
        rs.forEach(function (ring) { if (!hit && inside([lng, lat], ring)) hit = f; });
        x.beginPath(); rs.forEach(path);
        x.strokeStyle = 'rgba(255,236,120,.85)'; x.lineWidth = 1.4; x.stroke();
      });
      if (hit) {
        x.beginPath(); rings(hit.geometry).forEach(path);
        x.fillStyle = 'rgba(255,107,0,.16)'; x.fill();
        x.strokeStyle = '#ff6b00'; x.lineWidth = 4; x.stroke();
      } else {
        x.beginPath(); x.arc(W / 2, H / 2, 9, 0, Math.PI * 2); x.fillStyle = '#ff6b00'; x.fill(); x.lineWidth = 3; x.strokeStyle = '#fff'; x.stroke();
      }
      x.font = '600 13px "Noto Sans KR","Malgun Gothic",sans-serif'; x.fillStyle = 'rgba(255,255,255,.85)';
      x.fillText('© 브이월드 · 연속지적도', 10, H - 10);
      return { url: cv.toDataURL('image/jpeg', 0.9), w: W, h: H, parcels: feats.length, hit: hit ? ((hit.properties || {}).jibun || '') : '' };
    });
    MEM[key] = P;
    P.catch(function () { delete MEM[key]; });
    return P;
  }

  g.KTS_MAPCOMP = { draw: draw };
})(window);
