/* =============================================================================
   KTS 원클릭 — 주소 오타 보정 + 백업 주소 조회 (037 · 555 · 2026-12-19)
   /kakao/ · /diag/ 의 K.geo 가 함께 쓴다.
   · cand(q)  : 끝 음절이 읍·면·동과 자모 한 자리만 다른 말을 고친 '후보'. 없으면 null.
                후보일 뿐이다 — 실제 조회로 확인된 것만 화면에 쓴다.
       가평읩→가평읍(종성) · 가평윱→가평읍(중성) · 가평업→가평읍(중성)
       화현먼→화현면(중성) · 화현몐→화현면(중성) · 장안둥→장안동(중성) · 장안돍→장안동(종성)
   · geo(q, vw): 브이월드(vw) 먼저. '못 찾음'(addr)이면 후보로 한 번 더,
                '장애'(그 밖)면 카카오 주소검색으로 원문 → 후보 순서로 한 번 더.
   ============================================================================= */
(function (w) {
  'use strict';
  function jamo(ch) {
    var c = ch.charCodeAt(0) - 0xAC00;
    return c < 0 || c > 11171 ? null : [Math.floor(c / 588), Math.floor(c % 588 / 28), c % 28];
  }
  var ENDS = ['읍', '면', '동'], EJ = ENDS.map(jamo);
  /* 641 — 시·도 머리말(경기도·강원도·충청남도…)은 끝 글자 '도'가 '동'과 자모 한 자리만 달라 경기동·강원동으로 고쳐졌다.
     시·도 이름은 동 오타 보정 대상에서 뺀다(가평읩→가평읍 같은 진짜 오타만 고친다). */
  var SIDO = /^(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주|충청북|충청남|전라북|전라남|경상북|경상남)(?:특별시|광역시|특별자치시|특별자치도|도)?$/;
  function fixWord(t) {
    if (!/^[가-힣0-9]+$/.test(t) || t.length < 2 || ENDS.indexOf(t.slice(-1)) >= 0 || SIDO.test(t)) return t;
    var j = jamo(t.slice(-1)); if (!j) return t;
    for (var i = 0; i < EJ.length; i++) {
      var diff = 0; for (var k = 0; k < 3; k++) if (j[k] !== EJ[i][k]) diff++;
      if (diff === 1) return t.slice(0, -1) + ENDS[i];
    }
    return t;
  }
  function cand(q) {
    var from = [], to = [], out = String(q || '').trim().split(/\s+/).map(function (t) {
      var f = fixWord(t); if (f !== t) { from.push(t); to.push(f); } return f;
    }).join(' ');
    return from.length ? { q: out, from: from.join(' '), to: to.join(' ') } : null;
  }

  /* ---------- 055 — 시·군·읍·면 이름이 틀린 글(요인시·팽창군·마도읍·예산면) ----------
     ① 읍↔면만 바꿔 본다  ② '동·리+번지'만으로 찾되, 나온 주소의 시·군·읍·면이 원문과 한 글자까지만 다를 때만 쓴다.
     하나라도 크게 다르면 이름이 같은 다른 동네이므로 버린다. */
  function swapEM(q) {
    var hit = false, s = String(q || '').trim().split(/\s+/).map(function (t) {
      if (hit || !/^[가-힣]{2,}[읍면]$/.test(t)) return t; hit = true; return t.slice(0, -1) + (t.slice(-1) === '읍' ? '면' : '읍');
    }).join(' ');
    return hit ? s : '';
  }
  function near(a, b) {
    if (a === b) return true; if (a.length !== b.length || a.length < 3) return false;
    var d = 0; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) d++;
    return d === 1 && (a.slice(-1) === b.slice(-1) || /[읍면]$/.test(a) && /[읍면]$/.test(b));
  }
  function bare(q) {
    var t = String(q || '').trim().split(/\s+/), i = -1;
    t.forEach(function (x, k) { if (/^[가-힣0-9]+(?:동|리|가)$/.test(x)) i = k; });
    var head = i > 0 ? t.slice(0, i).filter(function (x) { return x.length > 2 && /[시군구읍면]$/.test(x); }) : [];
    return head.length && i < t.length - 1 ? { q: t.slice(i).join(' '), head: head } : null;
  }
  function wrongName(q, vw) {   /* 못 찾으면 null */
    var s = swapEM(q), b = bare(q), miss = function (e) { if (e && e.message === 'addr') return null; throw e; };
    return (s ? vw(s).then(function (r) { r.fix = { from: '읍·면 이름', to: s }; r.q = s; return r; }, miss) : Promise.resolve(null)).then(function (r) {
      if (r || !b) return r;
      return vw(b.q).then(function (x) {
        var got = String(x.addr || '').split(/\s+/);
        if (!b.head.every(function (h) { return got.some(function (g) { return near(h, g); }); })) return null;
        x.fix = { from: q, to: x.addr }; x.q = x.addr; return x;
      }, miss);
    });
  }

  /* ---------- 카카오 주소검색 — listing/gb2.js 와 같은 호출법 ---------- */
  function pad4(v) { return ('0000' + String(v == null ? '' : v).replace(/\D/g, '')).slice(-4); }
  function get(kind, q) {   /* 실패·4초 초과는 조용히 null */
    var key = (w.KTS_GOV || {}).kakaoKey; if (!key) return Promise.resolve(null);
    var ask = fetch('https://dapi.kakao.com/v2/local/search/' + kind + '.json?size=1&query=' + encodeURIComponent(q), { headers: { Authorization: 'KakaoAK ' + key } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return (j && j.documents && j.documents[0]) || null; })
      .catch(function () { return null; });
    return Promise.race([ask, new Promise(function (ok) { setTimeout(function () { ok(null); }, 4000); })]);
  }
  function shape(d, q) {
    var a = d.address || {};
    return {
      lat: +d.y, lon: +d.x, addr: a.address_name || d.address_name || q, backup: true,
      pnu: a.b_code && a.main_address_no ? a.b_code + (a.mountain_yn === 'Y' ? '2' : '1') + pad4(a.main_address_no) + pad4(a.sub_address_no) : ''
    };
  }
  function byAddress(q) { return get('address', q).then(function (d) { var r = d ? shape(d, q) : null; return r && same(q, r) ? r : null; }); }
  function byKeyword(q) {   /* 지번을 넣었는데 다른 번지가 나오면 쓰지 않는다 */
    return get('keyword', q).then(function (d) {
      if (!d) return null;
      var no = q.match(/\d+(?:-\d+)?/g), last = no && no[no.length - 1], r = shape(d, q);
      return last && (r.addr + ' ' + (d.road_address_name || '')).split(/[^\d-]+/).indexOf(last) < 0 || !same(q, r) ? null : r;
    });
  }
  function mark(r, c) { if (r && c) { r.fix = { from: c.from, to: c.to }; r.q = c.q; } return r; }
  function backup(q, c) {
    return byAddress(q).then(function (r) {
      return r || (c ? byAddress(c.q).then(function (x) { return mark(x, c); }) : null);
    }).then(function (r) {
      return r || byKeyword(c ? c.q : q).then(function (x) { return mark(x, c); });
    });
  }

  /* ---------- 806 — 찾은 땅이 입력한 땅인지 대조 (2027-01-02 대표님 지적) ----------
     브이월드는 없는 번지를 물으면 비슷한 옆 땅을 '찾음'으로 준다: 성수동2가 274 → 성수동1가 274-2.
     지번으로 물었으면 동(리·가)과 산·본번·부번이 모두 같아야 쓴다. 도로명·건물 이름으로 물은 것은 대조하지 않는다.
     행정동으로 적은 것(장안1동·성수2가제1동)은 법정동(장안동·성수동2가)과 같다고 본다 */
  var JB = /(?:^|\s)([가-힣][가-힣0-9·.]*(?:동|리|가|읍|면))\s*(산)?\s*(\d+)(?:\s*-\s*(\d+))?(?![\d-])(?!\s*(?:동|호|층|가|번?길|로)(?![가-힣]))/;
  function want(q) {
    var m = JB.exec(String(q || '').replace(/동\s+(\d)\s*가(?=\s|산|\d)/g, '동$1가').replace(/[－–—~]/g, '-').replace(/번지/g, ' '));
    return m ? { dong: m[1], san: !!m[2], bun: +m[3], ji: +m[4] || 0 } : null;
  }
  function norm(t) { return String(t).replace(/(\d가)(?:제?\d*동)$/, '$1').replace(/제?[\d·.]+동$/, '동').replace(/동(?=\d가$)/, ''); }
  function sameDong(a, b) { a = norm(a); b = norm(b); return a === b || (/동$/.test(a) && new RegExp('^' + a.slice(0, -1) + '\\d가$').test(b)); }   /* '성수동'처럼 가를 안 적은 것은 성수동1가·2가 둘 다 될 수 있다 */
  function textOf(r) { return String((r && (r.addr || r.name)) || ''); }   /* 화면마다 이름이 다르다(경사도는 name) */
  function lotOf(r) {
    var p = String((r && r.pnu) || ''), m; if (/^\d{19}$/.test(p)) return { san: p.charAt(10) === '2', bun: +p.slice(11, 15), ji: +p.slice(15) };
    m = want(textOf(r)); return m;
  }
  function sameNo(w, l) { return !!l && w.san === l.san && w.bun === l.bun && w.ji === l.ji; }
  function same(q, r) {
    var w = want(q); if (!w) return true; if (!r) return false; if (!textOf(r)) return true;   /* 대조할 글이 없으면 판단하지 않는다 */
    return textOf(r).split(/\s+/).some(function (t) { return /(?:동|리|가|읍|면)$/.test(t) && sameDong(w.dong, t); }) && sameNo(w, lotOf(r));
  }
  /* 지도에서 집은 필지(pnu)까지 한 번 더 — 좌표가 옆 필지에 떨어지는 경우 */
  function sameLot(q, c, pnu) {
    var w = want(q), a = String((c && c.pnu) || ''); if (!w) return true;
    return sameNo(w, lotOf({ pnu: pnu })) && (!/^\d{10}/.test(a) || a.slice(0, 10) === String(pnu).slice(0, 10));
  }

  function geo(q, vw0) {
    function vw(x) { return vw0(x).then(function (r) { if (!same(x, r)) throw new Error('addr'); return r; }); }
    return vw(q).catch(function (e) {
      var c = cand(q);
      if (e && e.message === 'addr') {
        if (!c) return wrongName(q, vw).then(function (r) { if (!r) throw e; return r; });
        return vw(c.q).catch(function (e2) {
          if (e2 && e2.message === 'addr') throw e;
          return byAddress(c.q).then(function (r) { if (!r) throw e; return r; });
        }).then(function (r) { return mark(r, c); });
      }
      return backup(q, c).then(function (r) { if (!r) throw e; return r; });
    });
  }

  /* ---------- 점검 안내 ---------- */
  var LINKS = '<a href="https://www.vworld.kr/notice/serviceNotice.html" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;min-height:44px;color:inherit;font-weight:700;text-decoration:underline">브이월드 점검 안내 보기</a>'
    + ' <span style="white-space:nowrap">· 대체: <a href="https://map.ngii.go.kr" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;min-height:44px;color:inherit;font-weight:700;text-decoration:underline">국토정보플랫폼(map.ngii.go.kr)</a></span>';
  w.KTS_ADDR = {
    cand: cand, geo: geo, want: want, same: same, sameLot: sameLot, links: LINKS,
    down: '브이월드(국토교통부 지도 서버)가 응답하지 않습니다 — 서버 점검 중일 수 있습니다. 잠시 뒤 다시 조회해 주세요.',
    partial: '브이월드(국토교통부 지도 서버)가 점검 중일 수 있습니다. 주소 위치는 확인했지만 지적·경사·공부 자료는 지금 받을 수 없습니다. 잠시 뒤 다시 조회하거나 국토정보플랫폼(map.ngii.go.kr)에서 확인하세요.'
  };
})(window);
