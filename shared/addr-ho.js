/* ==========================================================================
   KTS 주소 동·호수 읽기 (035 · 549) — 집합건물(아파트·빌라·오피스텔·상가) 잡아내기
   · full  : 받은 주소 그대로(줄이지 않는다 — 계약서·확인설명서 소재지에 쓴다)
   · base  : 동·호·층 토큰만 뺀 주소(건물 이름은 남는다)
   · baseJibun : 지번(또는 도로명 건물번호)까지만 — 조회용(toQuery)
   · dong / ho : 동 번호·호 번호(지하는 ho 'B1', 표시는 hoRaw '지하1호')
   · 행정동(정자동·대치동·분당구 …)을 동 번호로 읽지 않도록,
     동·호는 '지번 숫자 뒤'에서만 찾는다. 지번을 못 찾으면 숫자·영문 동만 받는다.
   ========================================================================== */
(function (g) {
  'use strict';
  var JIBUN = /(?:^|\s)(산\s*)?(\d{1,5}(?:-\d{1,5})?)(?:\s*번지)?(?=\s|,|$|\()/;
  var HO_B = /(^|[^0-9A-Za-z가-힣]|[가-힣])지하\s*([0-9]{1,3})\s*호(?![가-힣])/;
  var HO_F = /(^|[^0-9A-Za-z])([0-9]{1,2})\s*층\s*([A-Za-z]?[0-9]{1,4})\s*호(?![가-힣])/;
  var HO = /(^|[^0-9A-Za-z])([A-Za-z]?[0-9]{1,4})\s*호(?![가-힣])/;
  var DONG_N = /(^|[^0-9A-Za-z가-힣]|[가-힣])([0-9]{1,4}|[A-Za-z])\s*동(?![가-힣])/;
  var DONG_K = /(^|\s)([가나다라마바사아자차카타파하])\s*동(?![가-힣])/;

  function clean(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').replace(/\s+,/g, ',').trim(); }

  function parse(raw) {
    var full = clean(raw);
    var out = { full: full, dong: '', ho: '', hoRaw: '', floor: '', base: full, baseJibun: '', isUnit: false };
    if (!full) return out;
    /* 1) 지번(또는 건물번호) 자리 — 행정구역 이름 다음 첫 숫자 덩어리 */
    var jm = JIBUN.exec(full), cut = 0;
    if (jm) {
      cut = jm.index + jm[0].length;
      out.baseJibun = clean(full.slice(0, cut));
    }
    var head = full.slice(0, cut), tail = full.slice(cut), m;
    /* 2) 호 — 지하 → 층+호 → 호 */
    if ((m = HO_B.exec(tail))) {
      out.ho = 'B' + (+m[2]); out.hoRaw = '지하' + (+m[2]) + '호';
      tail = tail.slice(0, m.index + m[1].length) + ' ' + tail.slice(m.index + m[0].length);
    } else if ((m = HO_F.exec(tail))) {
      out.floor = String(+m[2]); out.ho = m[3].toUpperCase(); out.hoRaw = m[3].toUpperCase() + '호';
      tail = tail.slice(0, m.index + m[1].length) + ' ' + tail.slice(m.index + m[0].length);
    } else if ((m = HO.exec(tail))) {
      out.ho = m[2].toUpperCase(); out.hoRaw = m[2].toUpperCase() + '호';
      tail = tail.slice(0, m.index + m[1].length) + ' ' + tail.slice(m.index + m[0].length);
    }
    /* 3) 동 — 숫자·영문 한 글자는 언제나, '가·나·다' 같은 한 글자 동은 호가 있을 때만 */
    if ((m = DONG_N.exec(tail))) {
      out.dong = m[2].toUpperCase();
      tail = tail.slice(0, m.index + m[1].length) + ' ' + tail.slice(m.index + m[0].length);
    } else if (out.ho && (m = DONG_K.exec(tail))) {
      out.dong = m[2];
      tail = tail.slice(0, m.index + m[1].length) + ' ' + tail.slice(m.index + m[0].length);
    }
    /* 지번을 못 찾은 주소: 숫자 동·호만 (행정동 오탐을 막기 위해 한글 동은 받지 않는다) */
    out.base = clean(head + ' ' + tail).replace(/[\s,]+$/, '');
    out.isUnit = !!(out.dong || out.ho);
    return out;
  }
  function toQuery(p) {
    if (typeof p === 'string') p = parse(p);
    p = p || {};
    return p.baseJibun || p.base || p.full || '';
  }
  /* 화면·계약서 칸에 쓰는 '101동 302호' */
  function unitLabel(p) {
    if (typeof p === 'string') p = parse(p);
    p = p || {};
    return [p.dong ? p.dong + '동' : '', p.hoRaw || (p.ho ? p.ho + '호' : '')].filter(Boolean).join(' ');
  }
  g.KTS_ADDR = { parse: parse, toQuery: toQuery, unitLabel: unitLabel };
})(window);
