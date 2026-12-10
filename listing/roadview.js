/* 470 — 1초 매물등록기 [로드뷰 바로가기] → 내장 뷰어 → [이 화면 캡처해 넣기]
 * 카카오·네이버 로드뷰는 CORS·약관상 캡처할 수 없어, 캡처 가능한 내장 뷰어를 쓴다:
 *   Vworld 위성(z18~19, crossOrigin) + DEM 음영(terrarium) + 필지 경계(연속지적도 JSONP) + 지번 라벨 + 방향 다이얼(0/90/180/270·슬라이더)
 * KTSRoadview.init({btn, getAddr, addPhoto(dataUrl, name), canAdd(), maxNote})   — 007: maxNote = 칸 수 문구(build 4개 · poster 6개)
 * 실패(키·타일 차단)하면 흰 바탕 + 지번 라벨 + "캡처할 지도가 없습니다"(빈 이미지 저장 금지).
 */
(function (root) {
  'use strict';
  var KEY = '0C4AD93D-75D2-447B-B533-C5ADDD4A5B2F';   /* 사이트 공용 기본 키(gongbu VW_DEF 와 같은 값) */
  var DOM = (function () { try { return location.hostname || 'autooneclick.com' } catch (e) { return 'autooneclick.com' } })();
  var jn = 0;
  function jsonp(url, ms) {
    return new Promise(function (ok, no) {
      var cb = '__ktsRv' + (++jn) + '_' + Date.now(), s = document.createElement('script'), t = setTimeout(function () { done(); no(new Error('timeout')); }, ms || 9000);
      function done() { clearTimeout(t); try { delete root[cb]; } catch (e) { root[cb] = undefined; } s.remove(); }
      root[cb] = function (d) { done(); ok(d); }; s.onerror = function () { done(); no(new Error('net')); };
      s.src = url + '&callback=' + cb; document.head.appendChild(s);
    });
  }
  function img(u) { return new Promise(function (ok) { var i = new Image(); i.crossOrigin = 'anonymous'; i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = u; }); }
  function tx(lon, z) { return (lon + 180) / 360 * Math.pow(2, z); }
  function ty(lat, z) { var r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * Math.pow(2, z); }
  function geocode(q) {
    function one(type) {
      return jsonp('https://api.vworld.kr/req/address?service=address&request=getcoord&version=2.0&crs=EPSG:4326&format=json&type=' + type + '&key=' + KEY + '&domain=' + encodeURIComponent(DOM) + '&address=' + encodeURIComponent(q))
        .then(function (r) { var p = r && r.response && r.response.result && r.response.result.point; if (!p) throw 0; return { lat: +p.y, lon: +p.x }; });
    }
    return one('parcel').catch(function () { return one('road'); });
  }
  function parcel(lat, lon) {
    return jsonp('https://api.vworld.kr/req/data?service=data&request=GetFeature&version=2.0&data=LP_PA_CBND_BUBUN&format=json&size=1&geometry=true&attribute=true&crs=EPSG:4326&geomFilter=' + encodeURIComponent('POINT(' + lon + ' ' + lat + ')') + '&key=' + KEY + '&domain=' + encodeURIComponent(DOM))
      .then(function (r) {
        var f = r && r.response && r.response.result && r.response.result.featureCollection && r.response.result.featureCollection.features;
        if (!f || !f.length) return null;
        var g = f[0].geometry || {}, rings = [];
        if (g.type === 'Polygon') rings = g.coordinates || [];
        if (g.type === 'MultiPolygon') (g.coordinates || []).forEach(function (p) { (p || []).forEach(function (q) { rings.push(q); }); });
        return { rings: rings, jibun: (f[0].properties || {}).jibun || '' };
      }).catch(function () { return null; });
  }
  var CSS = '.rvm{position:fixed;inset:0;z-index:2147483000;background:#0b1526;display:flex;flex-direction:column;color:#e9effb;font-family:"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif}'
    + '.rvm .rvh{display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid #22324e}.rvm .rvh b{flex:1;min-width:0;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.rvm button{min-height:40px;border:1px solid #22324e;background:#0f1c30;color:#e9effb;border-radius:10px;padding:0 12px;font:800 13px/1 inherit;cursor:pointer}'
    + '.rvm button.pri{background:#ff6b00;border-color:#ff6b00;color:#fff}.rvm button.on{border-color:#ff6b00;color:#ffa347}.rvm button:disabled{opacity:.45}'
    + '.rvm .rvc{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;background:#060d1a}.rvm canvas{max-width:100%;max-height:100%;display:block}'
    + '.rvm .rvd{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px 10px;border-top:1px solid #22324e}.rvm .rvd input{flex:1;min-width:120px;accent-color:#ff6b00}'
    + '.rvm .rva{display:flex;gap:6px;padding:0 10px 10px}.rvm .rva button{flex:1}.rvm .rvn{font-size:11.5px;color:#b9c7db;padding:0 10px 8px;line-height:1.5}';
  function open(o) {
    var addr = (o.getAddr() || '').trim(); if (!addr) return;
    if (!document.getElementById('rvCss')) { var st = document.createElement('style'); st.id = 'rvCss'; st.textContent = CSS; document.head.appendChild(st); }
    var m = document.createElement('div'); m.className = 'rvm'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', '로드뷰 내장 뷰어');
    m.innerHTML = '<div class="rvh"><button type="button" data-k="x">← 닫기</button><b id="rvT">로드뷰 · ' + addr.replace(/[<>&]/g, '') + '</b></div>'
      + '<div class="rvc"><canvas id="rvCv" width="1024" height="1024" aria-label="위성·필지 경계 지도"></canvas></div>'
      + '<div class="rvd"><span style="font-size:12px;font-weight:800">방향</span><button type="button" data-d="0" class="on">북 0°</button><button type="button" data-d="90">동 90°</button><button type="button" data-d="180">남 180°</button><button type="button" data-d="270">서 270°</button><input type="range" id="rvDeg" min="0" max="359" value="0" aria-label="방향(도)"><b id="rvDv" style="font-size:12px;width:38px">0°</b></div>'
      + '<div class="rva"><button type="button" class="pri" data-k="cap" disabled>이 화면 캡처해 넣기</button><button type="button" data-k="kakao">거리뷰 새 창으로</button></div>'
      + '<p class="rvn" id="rvN">지도를 받는 중… · 카카오·네이버 거리뷰는 화면 캡처가 막혀 있어 새 창으로만 엽니다(직접 스크린샷을 찍어 사진 칸에 넣는 길은 그대로).</p>';
    document.body.appendChild(m); document.body.style.overflow = 'hidden';
    var cv = m.querySelector('#rvCv'), g = cv.getContext('2d'), deg = 0, D = null, lat = null, lon = null;
    function close() { m.remove(); document.body.style.overflow = ''; document.removeEventListener('keydown', esc); }
    function esc(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', esc);
    function draw() {
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 1024);
      if (!D || !D.sat) {
        g.fillStyle = '#0b1526'; g.font = '900 40px "Noto Sans KR",sans-serif'; g.textAlign = 'center';
        g.fillText((D && D.jibun) || addr, 512, 480); g.font = '700 28px "Noto Sans KR",sans-serif'; g.fillStyle = '#555';
        g.fillText('캡처할 지도가 없습니다', 512, 540); return;
      }
      g.save(); g.translate(512, 512); g.rotate(-deg * Math.PI / 180); g.translate(-512, -512);
      var P = 1450, off = (1024 - P) / 2;   /* 회전해도 모서리가 비지 않게 크게 */
      g.drawImage(D.sat, off, off, P, P);
      if (D.hs) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.35; g.drawImage(D.hs, off, off, P, P); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
      if (D.rings && D.rings.length) {
        g.lineWidth = 5; g.strokeStyle = '#ff6b00'; g.fillStyle = 'rgba(255,107,0,.12)'; g.beginPath();
        D.rings.forEach(function (r) { r.forEach(function (q, i) { var x = off + (q[0] - D.b.w) / (D.b.e - D.b.w) * P, y = off + (D.b.n - q[1]) / (D.b.n - D.b.s) * P; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); });
        g.fill(); g.stroke();
      }
      g.restore();
      /* 지번 라벨 · 방향 표시(회전과 무관하게 바로 서 있게) */
      var lab = (D.jibun || addr), fs = 34; g.font = '900 ' + fs + 'px "Noto Sans KR",sans-serif'; g.textAlign = 'center';
      var w = g.measureText(lab).width + 28; g.fillStyle = 'rgba(11,21,38,.9)'; g.fillRect(512 - w / 2, 440, w, 50); g.strokeStyle = '#ff6b00'; g.lineWidth = 3; g.strokeRect(512 - w / 2, 440, w, 50);
      g.fillStyle = '#fff'; g.fillText(lab, 512, 477);
      g.fillStyle = 'rgba(11,21,38,.85)'; g.fillRect(16, 16, 230, 46); g.fillStyle = '#ffa347'; g.font = '800 24px "Noto Sans KR",sans-serif'; g.textAlign = 'left';
      g.fillText('위쪽 = ' + ['북', '북동', '동', '남동', '남', '남서', '서', '북서'][Math.round(deg / 45) % 8] + ' ' + deg + '°', 28, 48);
      g.save(); g.translate(960, 64); g.rotate(-deg * Math.PI / 180); g.fillStyle = '#ff6b00'; g.beginPath(); g.moveTo(0, -30); g.lineTo(14, 10); g.lineTo(-14, 10); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.font = '900 20px sans-serif'; g.textAlign = 'center'; g.fillText('N', 0, 34); g.restore();
    }
    function setDeg(d) { deg = ((Math.round(d) % 360) + 360) % 360; m.querySelector('#rvDeg').value = deg; m.querySelector('#rvDv').textContent = deg + '°'; Array.prototype.forEach.call(m.querySelectorAll('[data-d]'), function (b) { b.classList.toggle('on', +b.dataset.d === deg); }); draw(); }
    m.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.d != null) { setDeg(+b.dataset.d); return; }
      var k = b.dataset.k;
      if (k === 'x') close();
      if (k === 'kakao') { var u = lat != null ? 'https://map.kakao.com/link/roadview/' + lat + ',' + lon : 'https://map.naver.com/p/search/' + encodeURIComponent(addr); window.open(u, '_blank', 'noopener'); }
      if (k === 'cap') {
        if (!D || !D.sat) return;
        if (o.canAdd && !o.canAdd()) { m.querySelector('#rvN').textContent = '사진 칸 ' + (o.maxNote || '4개') + '가 다 찼습니다 — 하나를 빼고 다시 캡처해 주세요.'; return; }
        var d = null; try { d = cv.toDataURL('image/jpeg', 0.86); } catch (er) { d = null; }
        if (!d) { m.querySelector('#rvN').textContent = '이 지도는 캡처가 막혔습니다 — 거리뷰 새 창에서 스크린샷을 찍어 넣어 주세요.'; return; }
        var t = new Date(Date.now() + 9 * 3600e3).toISOString(), nm = '로드뷰_' + String(D.jibun || addr).replace(/\s+\S$/, '').replace(/[\\/:*?"<>|\s]+/g, '') + '_' + deg + '도_' + t.slice(0, 10).replace(/-/g, '') + t.slice(11, 16).replace(':', '') + '.jpg';
        o.addPhoto(d, nm); root.__KTS_RV_LAST = { name: nm, bytes: d.length, deg: deg };
        close();
      }
    });
    m.querySelector('#rvDeg').addEventListener('input', function () { setDeg(+this.value); });
    draw();
    geocode(addr).then(function (c) {
      lat = c.lat; lon = c.lon;
      return parcel(c.lat, c.lon).then(function (pc) {
        var z = 18, mLat = 111320, mLon = 111320 * Math.cos(c.lat * Math.PI / 180), E = 110;   /* 반폭 110m(회전 여유 포함) */
        if (pc && pc.rings.length) { var w = 1e9, e2 = -1e9, s = 1e9, n = -1e9; pc.rings.forEach(function (r) { r.forEach(function (q) { w = Math.min(w, q[0]); e2 = Math.max(e2, q[0]); s = Math.min(s, q[1]); n = Math.max(n, q[1]); }); });
          c.lat = (s + n) / 2; c.lon = (w + e2) / 2; E = Math.max(70, Math.min(260, Math.hypot((e2 - w) * mLon, (n - s) * mLat) * 1.1)); if (E > 160) z = 17; }
        var b = { w: c.lon - E / mLon, e: c.lon + E / mLon, s: c.lat - E / mLat, n: c.lat + E / mLat };
        function stitch(zz, urlOf, W, raw) {
          var x0 = Math.floor(tx(b.w, zz)), x1 = Math.floor(tx(b.e, zz)), y0 = Math.floor(ty(b.n, zz)), y1 = Math.floor(ty(b.s, zz)), js = [];
          for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) js.push({ x: x, y: y });
          if (js.length > 25) return Promise.resolve(null);
          return Promise.all(js.map(function (j) { return img(urlOf(zz, j.x, j.y)).then(function (i) { j.i = i; return j; }); })).then(function () {
            if (!js.some(function (j) { return j.i; })) return null;
            var big = document.createElement('canvas'); big.width = (x1 - x0 + 1) * 256; big.height = (y1 - y0 + 1) * 256; var bg = big.getContext('2d');
            js.forEach(function (j) { if (j.i) bg.drawImage(j.i, (j.x - x0) * 256, (j.y - y0) * 256); });
            var out = document.createElement('canvas'); out.width = out.height = W; var og = out.getContext('2d'); if (raw) og.imageSmoothingEnabled = false;
            og.drawImage(big, (tx(b.w, zz) - x0) * 256, (ty(b.n, zz) - y0) * 256, (tx(b.e, zz) - tx(b.w, zz)) * 256, (ty(b.s, zz) - ty(b.n, zz)) * 256, 0, 0, W, W);
            return out;
          });
        }
        return Promise.all([
          stitch(z, function (zz, x, y) { return 'https://api.vworld.kr/req/wmts/1.0.0/' + KEY + '/Satellite/' + zz + '/' + y + '/' + x + '.jpeg'; }, 1024)
            .then(function (s1) { return s1 || stitch(z, function (zz, x, y) { return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/' + zz + '/' + y + '/' + x; }, 1024); }),
          stitch(15, function (zz, x, y) { return 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/' + zz + '/' + x + '/' + y + '.png'; }, 128, true)
        ]).then(function (r) {
          var hs = null;
          if (r[1]) {   /* DEM 음영(북서 빛) */
            var N = 128, dd = r[1].getContext('2d').getImageData(0, 0, N, N).data, E2 = new Float32Array(N * N), mpp = 2 * E / N;
            for (var i = 0; i < N * N; i++) E2[i] = dd[i * 4] * 256 + dd[i * 4 + 1] + dd[i * 4 + 2] / 256 - 32768;
            hs = document.createElement('canvas'); hs.width = hs.height = N; var hx = hs.getContext('2d'), id = hx.createImageData(N, N);
            for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
              var xa = Math.max(0, x - 1), xb = Math.min(N - 1, x + 1), ya = Math.max(0, y - 1), yb = Math.min(N - 1, y + 1);
              var dx = (E2[y * N + xb] - E2[y * N + xa]) / (2 * mpp) * 2, dy = (E2[yb * N + x] - E2[ya * N + x]) / (2 * mpp) * 2, sl = Math.atan(Math.hypot(dx, dy)), as = Math.atan2(dy, -dx);
              var ill = Math.cos(Math.PI / 4) * Math.cos(sl) + Math.sin(Math.PI / 4) * Math.sin(sl) * Math.cos(Math.PI * 1.75 - Math.PI / 2 - as), v = Math.round(255 * Math.max(0, Math.min(1, 0.35 + 0.8 * ill))), p = (y * N + x) * 4;
              id.data[p] = id.data[p + 1] = id.data[p + 2] = v; id.data[p + 3] = 255;
            }
            hx.putImageData(id, 0, 0);
          }
          D = { sat: r[0], hs: hs, rings: pc ? pc.rings : [], jibun: pc ? pc.jibun : '', b: b };
          draw();
          var ok = !!D.sat; m.querySelector('[data-k="cap"]').disabled = !ok;
          m.querySelector('#rvN').textContent = ok ? '방향을 돌려 도로 쪽을 위로 맞춘 뒤 [이 화면 캡처해 넣기] · 거리뷰는 새 창으로만(캡처 불가)' : '캡처할 지도가 없습니다 — 거리뷰 새 창에서 스크린샷을 찍어 사진 칸에 넣어 주세요.';
          root.__KTS_RV = { ok: ok, rings: D.rings.length, jibun: D.jibun, z: z };
        });
      });
    }).catch(function () { D = { sat: null, jibun: '' }; draw(); m.querySelector('#rvN').textContent = '주소를 찾지 못해 캡처할 지도가 없습니다 — 주소를 확인해 주세요.'; root.__KTS_RV = { ok: false }; });
  }
  function init(o) {
    var b = o.btn; if (!b) return;
    function upd() { var a = (o.getAddr() || '').trim(); b.disabled = !a; b.title = a ? '' : '먼저 주소를 넣어 주세요'; var n = document.getElementById('rvHint'); if (n) n.textContent = a ? '' : '먼저 주소를 넣어 주세요'; }
    b.addEventListener('click', function () { if (!(o.getAddr() || '').trim()) { upd(); return; } open(o); });
    upd(); return upd;
  }
  root.KTSRoadview = { init: init };
})(window);
