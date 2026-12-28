/* ==========================================================================
   주소 → 좌표·PNU·4대 공부 2중화 (392 · 397)
   --------------------------------------------------------------------------
   브이월드(api.vworld.kr)가 502·REFUSED_STREAM 으로 멈춰도 물건표가 서도록 갈래를 나눈다.
     ① 좌표·PNU  — 카카오 주소검색(dapi.kakao.com) 먼저 → 브이월드 지오코더
     ② 4대 공부  — 브이월드 NED(토지대장·공시지가·이용계획) · 공공데이터포털 건축HUB(건축물대장)
        건축물대장은 브이월드와 무관하게 늘 따로 받는다.
     ③ 지적도·지도 그림 — 브이월드 이미지 API. 실패하면 그림 칸만 「정부 서버 일시 점검 중」
   · 한 번 받은 공부는 PNU 별로 이 기기에 저장해(7일) 서버가 멈춘 뒤에도 다시 쓴다.
   · 브이월드 토지 3종이 응답하지 않으면 st:'PARTIAL' — 나머지 칸은 그대로 채운다.
   ========================================================================== */
(function (g) {
  'use strict';

  var KAKAO = '2f8d294507b9f6b2294bef46032ed3c9';     /* KTS교환연구소 REST 키 — 주소검색 전용 */
  var CACHE = 'kts_gb_cache_v1', CACHE_DAYS = 7;
  function LSR() { try { return JSON.parse(localStorage.getItem(CACHE) || '{}') || {}; } catch (e) { return {}; } }
  function LSW(o) { try { localStorage.setItem(CACHE, JSON.stringify(o)); } catch (e) { } }

  function dead(p, ms, fb) {
    var t = new Promise(function (res) { setTimeout(function () { res(fb); }, ms); });
    return Promise.race([p.catch(function () { return fb; }), t]);
  }
  function pad4(v) { v = String(v == null ? '' : v).replace(/[^\d]/g, ''); return ('0000' + v).slice(-4); }

  /* 카카오 주소 → 좌표 + 법정동코드 + 번지 → PNU 19자리 */
  function kakao(q) {
    if (!q) return Promise.resolve(null);
    var h = { Authorization: 'KakaoAK ' + KAKAO };
    function get(u) { return fetch(u, { headers: h }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
    function toPnu(d) {
      var a = d.address || {};
      if (!a.b_code || !a.main_address_no) return '';
      return a.b_code + (a.mountain_yn === 'Y' ? '2' : '1') + pad4(a.main_address_no) + pad4(a.sub_address_no || '0');
    }
    var q1 = 'https://dapi.kakao.com/v2/local/search/address.json?size=1&query=' + encodeURIComponent(q);
    return get(q1).then(function (j) {
      var d = j && j.documents && j.documents[0];
      if (d) return { lat: +d.y, lon: +d.x, pnu: toPnu(d), addr: (d.address && d.address.address_name) || d.address_name || q, jibun: d.address_name || '' };
      var q2 = 'https://dapi.kakao.com/v2/local/search/keyword.json?size=1&query=' + encodeURIComponent(q);
      return get(q2).then(function (j2) {
        var k = j2 && j2.documents && j2.documents[0];
        if (!k) return null;
        return { lat: +k.y, lon: +k.x, pnu: '', addr: k.address_name || q, jibun: k.address_name || '' };
      });
    });
  }

  function fromGB(gb) {
    /* KTS_GB.lookup() 이 통째로 돌려준 결과를 같은 모양으로 */
    var out = {
      st: gb.st || 'ERR', lat: gb.lat, lon: gb.lon, pnu: gb.pnu || '', addr: gb.addr || '',
      jibun: gb.jibun || '', char: gb.char || null, price: gb.price || null, use: gb.use || [],
      toji: gb.toji || null, bld: gb.bld || null, expos: gb.expos || null,
      hosil: gb.hosil || null, exposM2: gb.exposM2 || null, gongyuM2: gb.gongyuM2 || null
    };
    finish(out);
    return out;
  }

  /* 011 §6-7 — 지도 프록시 주소. autooneclick.com(GitHub Pages)에는 /api 가 없어 Pages 로 부른다(index.html 과 같은 문자열) */
  var API_MAP = /pages\.dev$/.test(location.hostname) ? '/api/map-proxy' : 'https://oneclick-4ex.pages.dev/api/map-proxy';
  function mapProxy(url) { return url ? API_MAP + '?url=' + encodeURIComponent(url) : ''; }

  function finish(o) {
    if (o.lat && o.lon) {
      try {
        o.map = KTS_GB.mapUrl(o.lat, o.lon);
        o.cad = KTS_GB.cadUrl(o.lat, o.lon);
        o.jijukAir = KTS_GB.jijukAirUrl(o.lat, o.lon, 1400, 940, 17);
      } catch (e) { }
    }
    o.mapPx = mapProxy(o.map);                        /* PNG·캔버스용 */
    o.jijukAirPx = mapProxy(o.jijukAir) || o.mapPx;
    o.jiga = (o.char && +o.char.pblntfPclnd) || (o.price && +o.price.pblntfPclnd) || null;
    o.vwOk = !!(o.char && (o.char.lndcgrCodeNm || o.char.lndpclAr));
    if (!o.st || o.st === 'OK' || o.st === 'ERR') o.st = o.vwOk ? 'OK' : (o.lat && o.lon ? 'PARTIAL' : 'ERR');
    return o;
  }

  /* 680 — 집합건물 한 호실의 전유부. 동·호를 조건으로 걸어 그 호실만 받는다(건물 전체를 받지 않는다).
     · 호 표기가 대장마다 「1202호」「1202」「제1202호」로 달라 차례로 물어본다
     · 같은 호가 여러 동에 있는데 동을 모르면 어느 집인지 알 수 없다 → 값을 만들지 않는다(AMBIG) */
  function unitArea(pnu, dong, hos) {
    var V = g.KTS_GOV || {}, k = V.dgKey || '', G2 = g.KTS_GB || {};
    try { k = localStorage.getItem('kts_bc_dg') || k; } catch (e) { }
    if (!pnu || !hos || !hos.length) return Promise.resolve({ st: 'NOHO' });
    var url0 = 'https://apis.data.go.kr/1613000/BldRgstHubService/getBrExposPubuseAreaInfo?serviceKey=' + (k.indexOf('%') >= 0 ? k : encodeURIComponent(k))
      + '&sigunguCd=' + pnu.slice(0, 5) + '&bjdongCd=' + pnu.slice(5, 10) + '&platGbCd=' + (pnu.charAt(10) === '2' ? '1' : '0')
      + '&bun=' + pnu.slice(11, 15) + '&ji=' + pnu.slice(15, 19) + '&_type=json&numOfRows=100&pageNo=';
    var dkey = function (t) { return String(t || '').replace(/\s+/g, '').replace(/^제/, '').replace(/동$/, ''); };
    function page(ho, no, dn, again) {
      var u = url0 + no + '&hoNm=' + encodeURIComponent(ho) + (dn ? '&dongNm=' + encodeURIComponent(dn) : '');
      return fetch(V.dg ? V.dg(u) : u, { headers: { Accept: 'application/json' } }).then(function (r) { return r.json(); }).then(function (j) {
        var b = j && j.response && j.response.body; if (!b || b.totalCount == null) throw new Error('expos');      /* 오류 답을 「다 받았다」로 보지 않는다 */
        return { all: +b.totalCount || 0, it: [].concat((b.items && b.items.item) || []) };
      }).catch(function (e) { if (again) throw e; return page(ho, no, dn, 1); });
    }
    /* 한 번에 100줄 — 대단지는 같은 호수가 동마다 있어 100줄을 넘는다. 동을 알면 그 동만, 모르면 6쪽까지 끝까지 받는다.
       다 못 받으면 합계가 틀리므로 쓰지 않는다 */
    function rows(ho) {
      function rest(no, all, got) {
        if (got.length >= all) return got;
        return no > 6 ? [] : page(ho, no).then(function (r) { return r.it.length ? rest(no + 1, all, got.concat(r.it)) : []; });
      }
      return page(ho, 1).then(function (r) {
        if (r.it.length >= r.all) return r.it;
        var d = dkey(dong), i = 0, names = d ? [d, d + '동'] : [];
        function step() { return i >= names.length ? rest(2, r.all, r.it) : page(ho, 1, names[i++]).then(function (x) { return x.it.length && x.it.length >= x.all ? x.it : step(); }); }
        return step();
      }).catch(function () { return []; });
    }
    function one(ho) {
      var n = String(ho).replace(/[^\dA-Za-z\-]/g, ''), names = [n + '호', n, '제' + n + '호'], i = 0;
      function step() { return i >= names.length ? Promise.resolve([]) : rows(names[i++]).then(function (r) { return r.length ? r : step(); }); }
      return step().then(function (r) {
        var by = {}, ks;
        r.forEach(function (x) {
          var d = dkey(x.dongNm), o = by[d] || (by[d] = { ho: n + '호', juneon: 0, gongyong: 0, purps: '' });
          if (/전유/.test(x.exposPubuseGbCdNm || '')) { o.juneon += +x.area || 0; o.purps = o.purps || x.mainPurpsCdNm || ''; } else o.gongyong += +x.area || 0;
        });
        ks = Object.keys(by);
        if (dong && ks.length && !(ks.length === 1 && !ks[0])) return by[dkey(dong)] || { st: 'EMPTY' };
        return !ks.length ? { st: 'EMPTY' } : ks.length > 1 ? { st: 'AMBIG' } : by[ks[0]];
      });
    }
    return Promise.all(hos.slice(0, 6).map(one)).then(function (a) {
      var bad = a.filter(function (x) { return x.st || !(x.juneon > 0); })[0];
      if (bad || hos.length > 6) return { st: (bad && bad.st) || 'EMPTY' };      /* 하나라도 못 찾으면 합계를 만들지 않는다 */
      var sum = function (k) { return Math.round(a.reduce(function (s, x) { return s + x[k]; }, 0) * 100) / 100; };
      return { st: 'OK', pick: a, juneon: sum('juneon'), gongyong: sum('gongyong') };
    });
  }

  /* opts.unit = {dong, hos:['1202호']} 를 주면 그 호실 전유부(expos·exposM2·gongyuM2)까지 받는다 */
  function lookup(addr, cached, opts) {
    var u = opts && opts.unit;
    return lookupLot(addr, cached, opts).then(function (o) {
      if (!u || !o || !o.pnu || o.exposM2) return o;
      return dead(unitArea(o.pnu, u.dong, u.hos), 9000, { st: 'ERR' }).then(function (ex) {
        o = Object.assign({}, o, { expos: ex });
        if (ex.st === 'OK') { o.exposM2 = ex.juneon; o.gongyuM2 = ex.gongyong; }
        return o;
      });
    });
  }

  function lookupLot(addr, cached, opts) {
    opts = opts || {};
    var key = String(addr || '').replace(/\s+/g, ' ').trim();
    var store = LSR();
    var hit = (!opts.force && store[key] && (Date.now() - (store[key].t || 0) < CACHE_DAYS * 864e5)) ? store[key].gb : null;

    var first;
    if (cached && cached.lat && cached.lon) first = Promise.resolve({ lat: +cached.lat, lon: +cached.lon, pnu: opts.pnu || '', addr: key });
    else {
      first = kakao(key).then(function (k) {
        if (k) return k;
        /* 카카오가 비면 브이월드 지오코더로 한 번 더 */
        if (g.KTS_GB && KTS_GB.geocode) {
          return dead(KTS_GB.geocode(key), 10000, null).then(function (p) {
            return p ? { lat: p.lat, lon: p.lon, pnu: '', addr: p.text || key } : null;
          });
        }
        return null;
      });
    }

    return first.then(function (pt) {
      if (!pt) {
        /* 좌표조차 못 잡음 — 브이월드 통합 호출로 마지막 시도(있으면) */
        if (g.KTS_GB && KTS_GB.lookup) {
          return dead(KTS_GB.lookup(key), 15000, null).then(function (gb) { return gb ? fromGB(gb) : { st: 'NOT_FOUND' }; });
        }
        return { st: 'NOT_FOUND' };
      }
      var pnu = pt.pnu || opts.pnu || '';
      var base = { lat: pt.lat, lon: pt.lon, pnu: pnu, addr: pt.addr || key, jibun: pt.jibun || '' };
      if (!pnu && g.KTS_GB && KTS_GB.lookup) {
        /* PNU 를 못 만들면 브이월드 통합 호출에 맡긴다 */
        return dead(KTS_GB.lookup(key, base), 16000, null).then(function (gb) { return gb ? fromGB(gb) : finish(base); });
      }
      if (!pnu) return finish(base);

      var G2 = g.KTS_GB || {};
      var jobs = [
        dead(Promise.resolve(G2.char ? G2.char(pnu) : null), 9000, null),
        dead(Promise.resolve(G2.use ? G2.use(pnu) : []), 11000, []),
        dead(Promise.resolve(G2.bld ? G2.bld(pnu) : null), 11000, { st: 'ERR' })
      ];
      return Promise.all(jobs).then(function (r) {
        var o = {
          st: 'OK', lat: base.lat, lon: base.lon, pnu: pnu, addr: base.addr, jibun: base.jibun,
          char: r[0] || null, use: r[1] || [], bld: r[2] || null,
          price: (r[0] && r[0].pblntfPclnd) ? { pblntfPclnd: r[0].pblntfPclnd } : null
        };
        if (!o.char && hit) {                    /* 브이월드가 죽었으면 지난번 값으로 채운다 */
          o.char = hit.char || null; o.use = hit.use || []; o.price = hit.price || null;
          o.toji = hit.toji || null; o.cached = 1;
        }
        if (!o.bld || o.bld.st === 'ERR') o.bld = (hit && hit.bld) || o.bld;
        finish(o);
        if (o.char) { try { store[key] = { t: Date.now(), gb: o }; LSW(store); } catch (e) { } }
        return o;
      });
    }).catch(function () {
      return hit ? finish(hit) : { st: 'ERR' };
    });
  }

  g.KTS_GB2 = { lookup: lookup, kakao: kakao, mapProxy: mapProxy, pnuOf: function (q) { return kakao(q).then(function (k) { return k && k.pnu || ''; }); } };
})(window);
