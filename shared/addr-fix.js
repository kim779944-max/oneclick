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
  function fixWord(t) {
    if (!/^[가-힣0-9]+$/.test(t) || t.length < 2 || ENDS.indexOf(t.slice(-1)) >= 0) return t;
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
  function byAddress(q) { return get('address', q).then(function (d) { return d ? shape(d, q) : null; }); }
  function byKeyword(q) {   /* 지번을 넣었는데 다른 번지가 나오면 쓰지 않는다 */
    return get('keyword', q).then(function (d) {
      if (!d) return null;
      var no = q.match(/\d+(?:-\d+)?/g), last = no && no[no.length - 1], r = shape(d, q);
      return last && (r.addr + ' ' + (d.road_address_name || '')).split(/[^\d-]+/).indexOf(last) < 0 ? null : r;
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

  function geo(q, vw) {
    return vw(q).catch(function (e) {
      var c = cand(q);
      if (e && e.message === 'addr') {
        if (!c) throw e;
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
    cand: cand, geo: geo, links: LINKS,
    down: '브이월드(국토교통부 지도 서버)가 응답하지 않습니다 — 서버 점검 중일 수 있습니다. 잠시 뒤 다시 조회해 주세요.',
    partial: '브이월드(국토교통부 지도 서버)가 점검 중일 수 있습니다. 주소 위치는 확인했지만 지적·경사·공부 자료는 지금 받을 수 없습니다. 잠시 뒤 다시 조회하거나 국토정보플랫폼(map.ngii.go.kr)에서 확인하세요.'
  };
})(window);
