/* 원클릭 주소 정규화 (439·440 · 2026-12-08)
   대표님 문자처럼 공백 없이 붙여 쓴 주소를 읽는다 — realty · listing · gongbu 가 같은 규칙을 쓴다.
     당진시정미면수당리679-3   → 당진시 정미면 수당리 679-3
     강동구길동414-9           → 강동구 길동 414-9
     동두천시 동두천동산46-74  → 동두천시 동두천동 산46-74
     을지로3가 12-3            → 을지로3가 12-3
   「매가12억」「평가」「분양가」의 '가'는 주소로 보지 않는다(숫자+가 만 인정).
   주소가 아닌 문장(「바로근처당진시근린공원지정완료」)은 null — 없는 주소를 지어내지 않는다. */
(function (g) {
  'use strict';
  var DO = '(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주|충청북|충청남|전라북|전라남|경상북|경상남)'
    + '(?:특별시|광역시|특별자치시|특별자치도|도)?';
  var RE = new RegExp(
    '(?:^|[^가-힣])' +
    '(?:' + DO + '\\s*)?' +                         // 1 도·광역시
    '(?:([가-힣]{1,4}(?:시|군))\\s*)?' +             // 2 시·군
    '(?:([가-힣]{1,4}구)\\s*)?' +                    // 3 구
    '(?:([가-힣]{1,4}(?:읍|면))\\s*)?' +             // 4 읍·면
    '([가-힣]{1,4}\\d{1,2}가|[가-힣]{1,5}?(?:리|동))' + // 5 성수동2가·을지로3가 · 리·동
    '\\s*(산\\s*)?' +                                // 6 산
    '(\\d{1,5}(?:-\\d{1,5})?)' +                     // 7 번지
    '(?![\\d가억천만평㎡층호원년월일%])'             // 「성수동2가」의 2를 번지로 읽지 않게
  );
  /* 455 — 「권리2200」「관리비10만」의 권리·관리는 마을(리)이 아니다(시·군·읍·면 없이 홀로 온 경우만 건너뜀) */
  var NOT_RI = /^(?:권리|관리|처리|수리|정리|사거리|삼거리|오거리|네거리)$/;
  function parse(t) {
    var s = String(t || '');
    var re = new RegExp(RE.source, 'g'), m;
    while ((m = re.exec(s))) {
      if (!m[1] && !m[2] && !m[3] && !m[4] && NOT_RI.test(m[5])) continue;
      break;
    }
    if (!m) return null;
    var lead = /^[^가-힣]/.test(m[0]) ? 1 : 0;
    var o = { sido: m[1] || '', sigun: m[2] || '', gu: m[3] || '', eup: m[4] || '', dong: m[5], san: !!m[6], bun: m[7] };
    o.index = m.index + lead;
    o.length = m[0].length - lead;
    o.jibun = o.dong + ' ' + (o.san ? '산' : '') + o.bun;
    o.region = [o.sido, o.sigun, o.gu, o.eup].filter(Boolean).join(' ');
    o.addr = [o.sido, o.sigun, o.gu, o.eup, o.dong].filter(Boolean).join(' ') + ' ' + (o.san ? '산' : '') + o.bun;
    return o;
  }
  /* 4대 공부 입력칸용 — 주소로 읽히면 띄어 쓴 꼴로, 아니면 원문 그대로 */
  function normalize(q) {
    var o = parse(q);
    return o ? o.addr : String(q || '').replace(/\s+/g, ' ').trim();
  }
  g.KTS_ADDR = { parse: parse, normalize: normalize };
})(typeof window !== 'undefined' ? window : globalThis);
