/* 029 1호 — 주소 → 필지 → 경사·맹지·도로 필지·공부. 경사는 경사도(/slope/)와 같은 타일(z15)·같은 격자·같은 식 */
(function (g) {
  'use strict';
  var K = g.KTSK, esc = K.esc, num = K.num, D = K.data, RAD = Math.PI / 180, NA = '<b class="na">미확인</b>';
  var HUB = 'https://apis.data.go.kr/1613000/BldRgstHubService/getBrTitleInfo', DG = '0d89734b150bc7aa2fea54bfb25c64a1e5119fc2345dab1f047c39b84b810a3c';   /* gongbu 와 같은 내장 키 */
  function polys(gm) { return !gm ? [] : gm.type === 'Polygon' ? [gm.coordinates] : gm.type === 'MultiPolygon' ? gm.coordinates : []; }
  function split(j) {   /* '산302-30임' → {no:'산 302-30', mok:'임'} */
    var m = String(j || '').trim().match(/^(산)?\s*(\d+(?:-\d+)?)\s*([가-힣]*)$/); return m ? { no: (m[1] ? '산 ' : '') + m[2], mok: m[3] } : { no: String(j || ''), mok: '' };
  }
  function grid(a) { return '<div class="grid">' + a.map(function (x) { return '<div><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div>'; }
  function card(k, t, b) { return '<div class="card" data-k="' + k + '"><h2>' + t + '</h2>' + b + '</div>'; }
  var T = { slope: '경사도', meng: '맹지(도로 접면)', road: '도로 필지 · 토지사용승낙서', book: '공시지가 · 건축물' };
  function put(k, h) { K.set(k, '<h2>' + T[k] + '</h2>' + h); }

  /* ---------- 경사: terrarium z15 → Sobel → 필지 안 5/3m 칸 평균 ---------- */
  function tile(x, y) {
    return new Promise(function (ok, no) {
      var im = new Image(), t = setTimeout(no, 12000); im.crossOrigin = 'anonymous'; im.decoding = 'async';
      im.onload = function () { clearTimeout(t); ok(im); }; im.onerror = function () { clearTimeout(t); no(new Error('tile')); };
      im.src = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/15/' + x + '/' + y + '.png';
    });
  }
  function slope(rings) {
    var N = 32768 * 256, xs = [], ys = [], la = [];
    var R = rings.map(function (r) { return r.map(function (v) { var s = Math.sin(v[1] * RAD), p = [(v[0] + 180) / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)]; xs.push(p[0]); ys.push(p[1]); la.push(v[1]); return p; }); });
    function mm(a) { return a.reduce(function (o, v) { return [Math.min(o[0], v), Math.max(o[1], v)]; }, [Infinity, -Infinity]); }
    var bx = mm(xs), by = mm(ys), bl = mm(la), lat = (bl[0] + bl[1]) / 2, x0 = Math.floor(bx[0] * 32768) - 1, x1 = Math.floor(bx[1] * 32768) + 1, y0 = Math.floor(by[0] * 32768) - 1, y1 = Math.floor(by[1] * 32768) + 1, c = x1 - x0 + 1, h = y1 - y0 + 1, job = [];
    if (c * h > 49) return Promise.reject(new Error('big'));
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) job.push(tile(x, y));
    return Promise.all(job).then(function (im) {
      var W = c * 256, H = h * 256, cv = document.createElement('canvas'), cx; cv.width = W; cv.height = H; cx = cv.getContext('2d', { willReadFrequently: true });
      im.forEach(function (m, i) { cx.drawImage(m, i % c * 256, Math.floor(i / c) * 256); });
      var d = cx.getImageData(0, 0, W, H).data, E = new Float32Array(W * H), S = new Float32Array(W * H).fill(-1), m8 = 8 * 156543.03392 * Math.cos(lat * RAD) / 32768, i;
      for (i = 0; i < E.length; i++) E[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
      function e(x, y) { return E[Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))]; }
      function s(x, y) {
        var k = y * W + x; if (S[k] >= 0) return S[k];
        var dx = (e(x + 1, y - 1) + 2 * e(x + 1, y) + e(x + 1, y + 1) - e(x - 1, y - 1) - 2 * e(x - 1, y) - e(x - 1, y + 1)) / m8, dy = (e(x - 1, y + 1) + 2 * e(x, y + 1) + e(x + 1, y + 1) - e(x - 1, y - 1) - 2 * e(x, y - 1) - e(x + 1, y - 1)) / m8;
        return (S[k] = Math.atan(Math.hypot(dx, dy)) / RAD);
      }
      function bil(f, u, w) { var ix = Math.floor(u), iy = Math.floor(w), a = u - ix, b = w - iy; return (f(ix, iy) * (1 - a) + f(ix + 1, iy) * a) * (1 - b) + (f(ix, iy + 1) * (1 - a) + f(ix + 1, iy + 1) * a) * b; }
      var st = 5 / 3 / (40075016.68 * Math.cos(lat * RAD)), o = { n: 0, sum: 0, a15: 0, a25: 0, max: 0, lo: 1e9, hi: -1e9 };
      for (var j = Math.floor(by[0] / st); j <= Math.floor(by[1] / st); j++) {
        var v = (j + 0.5) * st, X = [];
        R.forEach(function (r) { for (var i = 0; i < r.length; i++) { var a = r[i], b = r[(i + 1) % r.length]; if ((a[1] > v) !== (b[1] > v)) X.push(a[0] + (v - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); } });
        X.sort(function (a, b) { return a - b; });
        for (var q = 0; q + 1 < X.length; q += 2) for (i = Math.ceil(X[q] / st - 0.5); i <= Math.floor(X[q + 1] / st - 0.5); i++) {
          var fx = (i + 0.5) * st * N - x0 * 256, fy = v * N - y0 * 256, sv = bil(s, fx, fy), ev = bil(e, fx, fy);
          o.n++; o.sum += sv; if (sv >= 15) o.a15++; if (sv >= 25) o.a25++; if (sv > o.max) o.max = sv; if (ev < o.lo) o.lo = ev; if (ev > o.hi) o.hi = ev;
        }
      }
      if (!o.n) throw new Error('empty');
      return { avg: o.sum / o.n, p15: 100 * o.a15 / o.n, p25: 100 * o.a25 / o.n, max: o.max, dh: o.hi - o.lo };
    });
  }

  /* ---------- 접한 필지: 변끼리 0.5m 이내 + 나란함(10° 이내) + 0.5m 넘게 겹침 ---------- */
  function touching(rings, list, pnu, lat) {
    var kx = 111320 * Math.cos(lat * RAD), ky = 111132, o = rings[0][0];
    function segs(rs) { var a = []; rs.forEach(function (r) { for (var i = 0; i + 1 < r.length; i++) a.push([(r[i][0] - o[0]) * kx, (r[i][1] - o[1]) * ky, (r[i + 1][0] - o[0]) * kx, (r[i + 1][1] - o[1]) * ky]); }); return a; }
    var A = segs(rings).map(function (s) { var l = Math.hypot(s[2] - s[0], s[3] - s[1]); return { s: s, l: l, u: (s[2] - s[0]) / l, v: (s[3] - s[1]) / l }; }).filter(function (a) { return a.l > 0.01; });
    return list.filter(function (f) { return f.properties.pnu !== pnu; }).map(function (f) {
      var len = 0;
      segs([].concat.apply([], polys(f.geometry))).forEach(function (b) {
        var bl = Math.hypot(b[2] - b[0], b[3] - b[1]); if (bl < 0.01) return;
        A.forEach(function (a) {
          if (Math.abs(a.u * (b[3] - b[1]) - a.v * (b[2] - b[0])) / bl > 0.174) return;
          function pr(x, y) { x -= a.s[0]; y -= a.s[1]; return [x * a.u + y * a.v, Math.abs(y * a.u - x * a.v)]; }
          var p = pr(b[0], b[1]), q = pr(b[2], b[3]), lo = Math.max(0, Math.min(p[0], q[0])), hi = Math.min(a.l, Math.max(p[0], q[0])); if (hi <= lo) return;
          /* 겹치는 구간 가운데에서의 거리 */
          var t = q[0] === p[0] ? 0 : ((lo + hi) / 2 - p[0]) / (q[0] - p[0]); if (p[1] + (q[1] - p[1]) * t <= 0.5) len += hi - lo;
        });
      });
      var j = split(f.properties.jibun); return { no: j.no, mok: j.mok, pnu: f.properties.pnu, len: len };
    }).filter(function (x) { return x.len > 0.5; }).sort(function (a, b) { return b.len - a.len; });
  }
  function ned(op, pnu, key, more) { return K.vw('ned/data/' + op, Object.assign({ pnu: pnu, numOfRows: 10, pageNo: 1 }, more)).then(function (r) { var a = ((r || {})[key] || {})[key === 'ladfrlVOList' ? key : 'field']; return [].concat(a || []); }).catch(function () { return []; }); }
  function title(pnu) {
    var u = HUB + '?serviceKey=' + DG + '&sigunguCd=' + pnu.slice(0, 5) + '&bjdongCd=' + pnu.slice(5, 10) + '&platGbCd=' + (pnu.charAt(10) === '2' ? 1 : 0) + '&bun=' + pnu.slice(11, 15) + '&ji=' + pnu.slice(15, 19) + '&_type=json&numOfRows=30&pageNo=1';
    function go(left) {
      return fetch(u, { cache: 'no-store', signal: AbortSignal.timeout ? AbortSignal.timeout(10000) : undefined }).then(function (r) { return r.json(); }).then(function (j) {
        var b = j.response && j.response.body; if (!b) throw new Error('hub'); return [].concat((b.items && b.items.item) || []);
      }).catch(function (e) { if (!left) throw e; return K.wait(900).then(function () { return go(left - 1); }); });
    }
    return go(2);
  }

  K.svc.land = {
    frame: function (i) {
      return '<p class="q" data-k="addr">' + esc(i.addr) + '</p>' + card('slope', T.slope, '<div class="big na">—</div><p class="s">지형을 받아 경사를 계산하는 중… (1~3초)</p>') + card('meng', T.meng, '<div class="big na">—</div>') +
        card('road', T.road, '<div class="big na">—</div>') + card('book', T.book, grid([['공시지가', '—'], ['면적', '—'], ['지목', '—'], ['건축물', '—']]));
    },
    run: function (i, live, spend) {
      var S = K.state;
      return K.geo(i.addr).catch(function (e) {
        throw K.say(e.message === 'addr' ? '주소를 찾지 못했습니다 — 시·군·동을 함께 넣어 주세요<br>예: 서울 동대문구 장안동 310-4 · 포천시 화현면 화현리 산 302-3' : '지도 자료가 응답하지 않습니다 — 잠시 뒤 다시 조회해 주세요');
      }).then(function (c) {
        if (!live()) return; spend(); S.lat = c.lat; S.lon = c.lon; S.pnu = c.pnu;
        K.set('addr', esc(i.addr) + (c.addr !== i.addr ? '<small>→ ' + esc(c.addr) + '</small>' : ''));
        return K.feat('LP_PA_CBND_BUBUN', 'POINT(' + c.lon + ' ' + c.lat + ')', 1).catch(function () { return null; }).then(function (f) {
          if (!live()) return;
          if (!f || !f.length) {
            D.meng = 'unknown'; var w = f ? '이 지점의 지적 자료가 없습니다' : '지적 자료를 받지 못했습니다 — 잠시 뒤 다시';
            put('slope', '<div class="big na">미확인</div><p class="s">' + w + '</p>'); put('meng', '<div class="big na">미확인 — 지적도 확인 필요</div><p class="s">' + w + '</p>'); K.hide('road'); put('book', '<p class="s">' + w + '</p>'); return;
          }
          var pr = f[0].properties, rings = [].concat.apply([], polys(f[0].geometry)), jb = split(pr.jibun); S.pnu = pr.pnu || c.pnu; S.jibun = jb.no;
          var A = slope(rings).then(function (o) {
            if (!live()) return; S.slope = o; D.slope = o.avg.toFixed(1); D.slope15 = o.p15.toFixed(1);
            put('slope', '<div class="big">평균 ' + o.avg.toFixed(1) + '° <small>필지 안 전체 평균</small></div>' + grid([['15° 이상 면적', o.p15.toFixed(1) + '%'], ['25° 이상 면적', o.p25.toFixed(1) + '%'], ['가장 가파른 곳', o.max.toFixed(1) + '°'], ['필지 안 고저차', num(o.dh, 1) + 'm']]) + '<p class="s">공개 지형자료(30m급)를 잘게 나눠 계산한 값입니다.</p>');
          }).catch(function (e) { if (live()) put('slope', '<div class="big na">미확인</div><p class="s">' + (e.message === 'big' ? '필지가 매우 넓어 여기서는 계산하지 않습니다 — 정밀 분석을 이용해 주세요' : '지형 자료를 받지 못했습니다') + '</p>'); });
          var B = near(rings, pr, live), C = B.then(function () { return live() && book(c, pr, jb, live); });
          return Promise.all([A, C]);
        });
      });
    }
  };

  function near(rings, pr, live) {
    var S = K.state, w = 180, s = 90, e = -180, n = -90; rings.forEach(function (r) { r.forEach(function (v) { w = Math.min(w, v[0]); e = Math.max(e, v[0]); s = Math.min(s, v[1]); n = Math.max(n, v[1]); }); });
    var my = 40 / 111132, mx = 40 / (111320 * Math.cos(s * RAD));
    return Promise.all([
      K.feat('LP_PA_CBND_BUBUN', 'BOX(' + [w - mx, s - my, e + mx, n + my].join(',') + ')', 1000).catch(function () { return []; }),
      ned('getLandCharacteristics', pr.pnu, 'landCharacteristicss', { numOfRows: 30 })
    ]).then(function (r) {
      if (!live()) return;
      var t = r[0].length ? touching(rings, r[0], pr.pnu, s) : [], road = t.filter(function (x) { return x.mok === '도'; }), dark = t.some(function (x) { return !x.mok; });
      var f = r[1].sort(function (a, b) { return (b.stdrYear + (b.lastUpdtDt || '')).localeCompare(a.stdrYear + (a.lastUpdtDt || '')); })[0] || {}, side = f.roadSideCodeNm || '', m = !t.length || !road.length && dark ? 'unknown' : road.length ? 'yes' : 'suspect';
      S.meng = D.meng = m; S.roadJibun = D.roadJibun = road.length ? road[0].no : '';
      var h = m === 'yes' ? '<div class="big good">도로 접면 있음</div><p>접한 도로 필지: <b>' + road.slice(0, 3).map(function (x) { return esc(x.no) + '(도)'; }).join(' · ') + '</b>' + (road.length > 3 ? ' 외 ' + (road.length - 3) + '건' : '') + '</p>'
        : m === 'suspect' ? '<div class="big bad">맹지 의심</div><p>접한 필지에 도로가 없습니다.</p>' : '<div class="big na">미확인</div><p>지적도 확인이 필요합니다.</p>';
      if (t.length) h += '<p class="s">접한 필지 ' + t.length + '곳: ' + t.slice(0, 8).map(function (x) { return esc(x.no) + (x.mok ? '(' + esc(x.mok) + ')' : '(지목 미확인)'); }).join(', ') + (t.length > 8 ? ' 외 ' + (t.length - 8) + '곳' : '') + '</p>';
      if (side) h += '<p>공부상 도로접면: <b>' + esc(side) + '</b></p>';
      if (side && m !== 'unknown' && (/맹지/.test(side)) === (m === 'yes')) h += '<p class="bad">공부와 지적이 다릅니다 — 토지대장·지적도 확인</p>';
      put('meng', h + '<p class="s">건축법 §44 접도요건(4m)은 지적도·현장 확인이 필요합니다.</p>');
      if (!road.length) { K.hide('road'); return; }
      road = road.slice(0, 3).concat({ more: road.length - 3 }); var more = road.pop().more;
      /* 소유구분은 토지임야목록(공부)에 적힌 값만 쓴다. 없으면 미확인 */
      return Promise.all(road.map(function (x) { return ned('ladfrlList', x.pnu, 'ladfrlVOList').then(function (a) { x.own = (a[0] || {}).posesnSeCodeNm || ''; }); })).then(function () {
        if (!live()) return;
        put('road', '<p style="margin:0">이 토지가 접한 도로는</p><div class="big">「' + road.map(function (x) { return esc(x.no); }).join('」 「') + '」 <small>(도) 필지' + (more > 0 ? ' 외 ' + more + '건' : '') + '</small></div><p>사유지라면 그 토지 소유자의 <b>토지사용승낙서</b>가 필요합니다.</p><ul>' +
          road.map(function (x) { return '<li style="grid-template-columns:minmax(0,1fr) auto"><span>' + esc(x.no) + '</span><b>' + (x.own ? '소유구분 ' + esc(x.own) : '소유구분 미확인 — 토지대장 열람 또는 정부24') + '</b></li>'; }).join('') + '</ul><p class="s">소유구분은 토지대장 공개자료 기준입니다. 등기부등본으로 최종 확인이 필요합니다.</p>');
      });
    });
  }

  function book(c, pr, jb, live) {
    var S = K.state, bad = false;
    return Promise.all([
      ned('ladfrlList', pr.pnu, 'ladfrlVOList'),
      K.feat('LT_C_BLDGINFO', 'POINT(' + c.lon + ' ' + c.lat + ')', 5).catch(function () { return null; }),
      title(pr.pnu).catch(function () { bad = true; return []; })
    ]).then(function (r) {
      if (!live()) return;
      var L = r[0][0] || {}, ar = +L.lndpclAr || 0, q = r[1] && r[1][0] && r[1][0].properties, t = r[2].slice().sort(function (a, b) { return (+b.totArea || 0) - (+a.totArea || 0); })[0], jiga = +pr.jiga || 0, h;
      S.area = ar; S.jiga = D.jiga = jiga;
      if (t || q) {
        t = t || {}; q = q || {}; var up = +t.grndFlrCnt || +q.grnd_flr || 0, dn = +t.ugrndFlrCnt || +q.ugrnd_flr || 0, ht = +t.heit || +q.height || 0;
        h = [esc(t.mainPurpsCdNm || ''), esc(t.strctCdNm || ''), up ? (dn ? '지하' + dn + '/' : '') + '지상' + up : '', ht ? '높이 ' + num(ht, 1) + 'm' : up ? '높이 ' + num(up * 3.3, 1) + 'm <span class="em">추정</span>' : ''].filter(Boolean).join(' · ') || '있음(세부 미확인)';
      } else h = bad || r[1] === null ? '미확인' : '건축물 없음 (임야·나대지)';
      S.bldg = h;
      put('book', grid([['공시지가', jiga ? num(jiga / 1e4, 1) + '만원/㎡ (' + esc(pr.gosi_year) + ')' : '미확인'], ['면적', ar ? num(ar, 1) + '㎡ (' + num(ar / 3.305785, 1) + '평)' : '미확인'], ['지번·지목', esc(jb.no) + (jb.mok ? '(' + esc(jb.mok) + ')' : '')], ['건축물', h]]) +
        (t && (t.totArea || t.useAprDay) ? '<p class="s">' + [+t.totArea ? '연면적 ' + num(t.totArea, 2) + '㎡' : '', /^\d{8}$/.test(String(t.useAprDay).trim()) ? '준공 ' + String(t.useAprDay).trim().replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3') : '', r[2].length > 1 ? '건물 ' + r[2].length + '동 중 가장 큰 동' : ''].filter(Boolean).join(' · ') + '</p>' : '') +
        (bad ? '<p class="s">대장 미확인 — 브이월드 자료만 표시</p>' : ''));
    });
  }
})(window);
