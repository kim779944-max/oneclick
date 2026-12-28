// 자동 생성 — tools/sync-rules.mjs 가 shared/addr.js + shared/realty-rules.js 를 복사했다. 손으로 고치지 마세요.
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

/* shared/realty-rules.js — KTS 매물 문자 규칙 단일 원천 (462 · 2026-12-09)
   웹(/realty/) · 폰 앱(assets 주입) · 서버(functions/api/_realty-rules.mjs, tools/sync-rules.mjs가 복사) 공용.
   realty/index.html 안에 있던 규칙(455·439·438 검수 통과분)을 그대로 옮기고, 462·463 규칙을 아래에 덧붙였다.
   원칙: 숫자는 원문 그대로 — 계산이 다르면 warn 줄만 붙이고 값을 바꾸지 않는다. */
(function(root){
  "use strict";
  var window = root;   /* addrOf()가 window.KTS_ADDR 를 본다 — 서버에서는 globalThis */
  // ── 규칙 (수집기 앱과 동일) ──────────────────────────────────
  var DEAL = ["교환","급매","매매","임대","잔가","차액","월세","전세"];
  // 추출 게이트: 이 중 하나가 반드시 있어야 매물로 인정한다(숫자+단위만으로는 매물이 아니다)
  var DEAL_GATE = ["교환","급매","매매","임대","잔가","차액","월세","전세","권리금","분양","경매","공매"];
  var KINDS = ["풀빌라","펜션","상가주택","상가건물","오피스텔","아파트","다가구","원룸","빌라",
    "토지","임야","대지","농지","상가","공장","창고","건물","주택","모텔","리조트","사무실","숙박","상권","근린",
    "호텔","주유소","콘도","고시원","다세대","연립","전원주택","수익형","꼬마빌딩","빌딩"];
  var HARD_NO = ["인증번호","인증코드","verification code","택배","운송장","배송완료","배송출발","배송 예정",
    "주문번호","주문취소","반품","카드결제","카드 승인","카드승인","결제금액","결제되었","결제 완료","승인번호",
    "카드대금","청구금액","요금안내","요금청구","출금","입금","이체","잔액",
    "대출승인","대출한도","신용대출","대출금리","대환대출","대출 실행","대출 안내","대출 문의",
    "보험료","보험청구","보험 만기","보험 안내","주식","펀드","비트코인",
    "관리비 부과","관리비 청구","관리비 납부","관리비가 부과","이번 달 관리비",
    "당첨","쿠폰","할인코드","이벤트","광고성 정보","무료수신거부","수신거부",
    "비밀번호","포인트 소멸","적립금 소멸"];
  var WORDS = ["매매","교환","급매","임대","월세","전세","토지","상가","건물","공장","빌라","풀빌라","펜션",
    "억원","지목","용도","수익률","매물","아파트","다가구","원룸","임야","대지","상권","권리금","보증금","오피스텔","재개발"];

  var RE_PYEONG = /\d+\s*평/;
  var RE_AMOUNT_UNIT = /\d[\d,\.]*\s*(억|천만|만원|만|원|평|㎡|m2|m²|제곱미터)/;
  var RE_PRICE1 = /([0-9][0-9,\.]*)\s*억(?:\s*([0-9][0-9,\.]*)\s*(천|만))?/;
  var RE_PRICE2 = /([0-9][0-9,\.]{0,8})\s*만\s*원?/;
  var RE_AREA = /([0-9][0-9,\.]*)\s*(평|㎡|m²|m2|제곱미터)/;
  var RE_MOBILE = /(01[016789])[-.\s]?(\d{3,4})[-.\s]?(\d{4})/;
  var RE_TEL = /(0[2-6][0-9]?)[-.\s]?(\d{3,4})[-.\s]?(\d{4})/;
  var RE_DO = /(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)/;
  var RE_SIGUN = /([가-힣]{2,5}?(?:시|군|구))/;
  var RE_EUP = /([가-힣]{1,5}?(?:읍|면|동))/;
  var RE_RI = /(?:^|\s)([가-힣]{2,3}리)(?![조])/;

  /* ── 302수리C (2026-11-28) — 상가·건물 문자를 라벨 단위로 갈라낸다 ──────────
     대표님 실제 문자:
       남양주시 호평동23-46 대205 건266(5층)융자9억3천
       /보)1억2천/월800. =매23억
     → 지번 · 대지 205 · 건물 266 · 5층 · 융자 9억3천 · 보 1억2천 · 월 800만 · 매 23억 */
  var B_ = '(?:^|[\\s\\/,.()\\[\\]{}（）【】])';
  var RE_B_LAND = new RegExp(B_ + '(?:대지|대)\\s*(?:면적)?\\s*[:：]?\\s*([\\d,]+(?:\\.\\d+)?)\\s*(㎡|m2|m²|제곱미터|평)?');
  var RE_B_BUILD = new RegExp(B_ + '(?:건물|건평|건축면적|건)\\s*[:：]?\\s*([\\d,]+(?:\\.\\d+)?)\\s*(㎡|m2|m²|제곱미터|평)?');
  var RE_B_FLOOR = /(?:지상)?\s*\(?\s*(\d{1,2})\s*층/;
  var RE_B_LOAN = /(?:융자금|융자|근저당|저당|대출금|대출)\s*(?:승계|금액|잔액)?\s*[:：=]?\s*((?:[\d,]+(?:\.\d+)?\s*(?:억|천만|백만|만|천)\s*)+)/;
  var RE_B_DEP = /(?:보증금|보증|보)\s*[)\]）]?\s*[:：]?\s*((?:[\d,]+(?:\.\d+)?\s*(?:억|천만|백만|만|천)\s*)+)/;
  var RE_B_MON = /(?:월세|월)\s*[:：]?\s*([\d,]+(?:\.\d+)?)\s*(억|천만|백만|만|천)?/;
  var RE_B_SALE = /(?:^|[\s=\/,.()\[\]{}（）【】])(?:매매가|매매|매가|매)\s*[:：=]?\s*((?:[\d,]+(?:\.\d+)?\s*(?:억|천만|백만|만|천)\s*)+)/;
  /* 439 — 「매가12억」의 '매가'를 지번으로 읽던 '가' 대안을 「숫자+가」(을지로3가)로 좁힌다 */
  var RE_JIBUN = /([가-힣]{1,10}(?:읍|면|동|리)|[가-힣]{1,8}\d{1,2}가)\s*(\d{1,5}(?:-\d{1,5})?)/;
  /* 455 — 「권리5천」「관리비10만」의 권리·관리는 마을(리)이 아니다 → 그 뒤에서 다음 후보를 본다 */
  var RE_LABELS = /(?:^|[\s(\[])(?:제목|금액|면적|용도|연락처?|출처|수신|발신)\s*[:：)\]]?(?=\s|$)/g;
  var NOT_RI = /^(?:권리|관리|처리|수리|정리|사거리|삼거리|오거리|네거리)$/;
  function jibunMatch(t){
    t = String(t || '');
    var off = 0, m = t.match(RE_JIBUN);
    while(m && NOT_RI.test(m[1])){
      off += m.index + m[0].length;
      m = t.slice(off).match(RE_JIBUN);
      if(m) m.index += off;
    }
    return m;
  }
  /* 439 — 붙여 쓴 주소(당진시정미면수당리679-3)는 공통 규칙(shared/addr.js)으로 먼저 읽는다 */
  function addrOf(t){ return (typeof window !== 'undefined' && window.KTS_ADDR && window.KTS_ADDR.parse(t)) || null; }

  function wonNum(s){
    var re = /([\d,.]+)\s*(억|천만|백만|만|천)/g, m, total = 0, last = 0, hit = false;
    /* 007 — "12억1.600만" 같은 천 단위 마침표 오타를 1,600만으로 읽는다(1.6만 아님) */
    s = String(s || '').replace(/(\d+)[.](\d{3})(?=\s*만)/g, function(_, a, b){ return a + b; });
    while((m = re.exec(s))){
      var v = parseFloat(String(m[1]).replace(/,/g, ''));
      if(!isFinite(v)) continue;
      var u = m[2];
      /* 455 — 「융자 5억 12억」: 앞 금액보다 같거나 큰 단위가 다시 나오면 다음 금액이다(더하지 않는다) */
      var uv = u === '억' ? 1e8 : u === '천만' ? 1e7 : u === '백만' ? 1e6 : u === '만' ? 1e4 : (last >= 1e8 ? 1e7 : 1e3);
      if(hit && uv >= last) break;
      if(u === '억'){ total += v * 1e8; last = 1e8; }
      else if(u === '천만'){ total += v * 1e7; last = 1e7; }
      else if(u === '백만'){ total += v * 1e6; last = 1e6; }
      else if(u === '만'){ total += v * 1e4; last = 1e4; }
      else if(u === '천'){ var un = last >= 1e8 ? 1e7 : 1e3; total += v * un; last = un; }
      hit = true;
    }
    return hit ? Math.round(total) : null;
  }
  /* 금액 표기 — 9억3천은 「9억 3천」, 1억2천은 「1억 2천」, 800만은 「800만」 */
  function wonText(v){
    v = Math.round(v || 0);
    if(!v) return '';
    var eok = Math.floor(v / 1e8), man = Math.round((v % 1e8) / 1e4);
    if(!eok) return (man >= 1000 && man % 1000 === 0) ? (man / 1000) + '천만' : man.toLocaleString('ko-KR') + '만';
    var s = eok + '억';
    /* 487 — 12억1,600만처럼 네 자리 만 단위도 쉼표로 읽히게 */
    if(man) s += ' ' + ((man % 1000 === 0 && man < 10000) ? (man / 1000) + '천' : man.toLocaleString('ko-KR') + '만');
    return s;
  }
  function areaVal(num, unit){
    var v = parseFloat(String(num).replace(/,/g, ''));
    if(!isFinite(v) || v <= 0) return null;
    return unit === '평' ? Math.round(v * 3.305785 * 10) / 10 : Math.round(v * 10) / 10;
  }
  function briefOf(t){
    var s = ' ' + String(t || '') + ' ', m, o = {};
    m = s.match(RE_B_LAND); if(m){ o.landM2 = areaVal(m[1], m[2]); }
    m = s.match(RE_B_BUILD); if(m){ o.buildM2 = areaVal(m[1], m[2]); }
    m = s.match(RE_B_FLOOR); if(m){ var f = parseInt(m[1], 10); if(f > 0 && f < 100) o.floor = f; }
    m = s.match(RE_B_LOAN); if(m){ var l = wonNum(m[1]); if(l) o.loan = l; }
    m = s.match(RE_B_DEP); if(m){ var d = wonNum(m[1]); if(d) o.deposit = d; }
    m = s.match(RE_B_MON);
    if(m){
      var mv = parseFloat(String(m[1]).replace(/,/g, '')), u = m[2];
      if(isFinite(mv) && mv > 0){
        if(u === '억') o.monthly = mv * 1e8;
        else if(u === '천만') o.monthly = mv * 1e7;
        else if(u === '만') o.monthly = mv * 1e4;
        else if(u === '천') o.monthly = mv * 1e3;
        else if(mv < 100000) o.monthly = mv * 1e4;      /* 단위 없이 「월800」 = 800만 */
      }
    }
    m = s.match(RE_B_SALE); if(m){ var sl = wonNum(m[1]); if(sl) o.sale = sl; }
    /* 455 — 「보증금 1억/800」「보증금 2500/100」: 슬래시 뒤 단위 없는 숫자는 월세(만 원). 보증금도 단위가 없으면 만 원 */
    if(o.monthly == null){
      m = s.match(/(?:보증금|보증|보)\s*[)\]）]?\s*[:：]?\s*((?:[\d,]+(?:\.\d+)?\s*(?:억|천만|백만|만|천)?\s*)+)\/\s*([\d,]{1,6})(?![\d,.]|\s*(?:억|평|㎡|층|호))/);
      if(m){
        var mo = parseFloat(String(m[2]).replace(/,/g, ''));
        if(isFinite(mo) && mo > 0) o.monthly = mo * 1e4;
        if(o.deposit == null){
          var dv = /[억천만백]/.test(m[1]) ? wonNum(m[1]) : parseFloat(String(m[1]).replace(/,/g, '')) * 1e4;
          if(dv) o.deposit = dv;
        }
      }
    }
    return o;
  }

  /* ── 438 (2026-12-08) — 다필지 토지·주택형 / 상가·빌딩 분양·수익형 문자 ─────────
     당진시 정미면 수당리 679-3 대275평 건30평 679-4 679-13 … 산54-2 총9필지 23573평 … 전1500평개간 … 매가12억 하자무 교환가능
     강동구 길동414-9거산유팰리스스2차 지상1층.지하1.2.3층 분양900평 건평705평 대지지분179평 … 임대현황 보증금2억5천/월2100만원
       지상1층지하1층공실 모두세놓을시6-7억/월5400만원가능함. 분양가185억(신고) 급!!!입금77억 수수료 무
     분양가(신고)와 매매가(입금·매가)는 절대 섞지 않는다. */
  var AMT_ = '((?:[\\d,]+(?:\\.\\d+)?\\s*(?:억|천만|백만|만|천)\\s*)+)';
  var RE_X_BUNYANG_P = new RegExp('(?:분양가|분양\\s*금액|신고가)\\s*[:：]?\\s*' + AMT_ + '(\\s*\\(?\\s*신고\\s*\\)?)?');
  var RE_X_SALE_IN = new RegExp('(?:급\\s*[!！]*\\s*)?(?:급입금|입금가?|실매매가?|실거래가?)\\s*[:：]?\\s*' + AMT_);
  var RE_X_BUNYANG_A = /분양\s*(?:면적)?\s*([\d,]+(?:\.\d+)?)\s*평/;
  var RE_X_SHARE = /대지\s*지분\s*([\d,]+(?:\.\d+)?)\s*평/;
  var RE_X_GROSS = /(?:건평|연면적|연건평)\s*([\d,]+(?:\.\d+)?)\s*평/;
  var RE_X_HOUSE = /(?:^|[\s\/,.(])(?:주택|건물|건)\s*([\d,]+(?:\.\d+)?)\s*평/;
  var RE_X_LANDP = /(?:^|[\s\/,.(])(?:대지|대)\s*([\d,]+(?:\.\d+)?)\s*평/;
  var RE_X_FARM = /(?:^|[\s\/,.(])(?:전|답|과수원|개간지?)\s*([\d,]+(?:\.\d+)?)\s*평\s*(개간)?/;
  var RE_X_COUNT = /총\s*(\d{1,3})\s*필지/;
  var RE_X_TOTAL = /(?:총\s*\d{1,3}\s*필지\s*[,·]?\s*|전체\s*면적\s*[:：]?\s*|총\s*면적\s*[:：]?\s*)([\d,]+(?:\.\d+)?)\s*평/;
  var RE_X_UNDER = /지하\s*(\d{1,2}(?:\s*[.,·~\-]\s*\d{1,2})*)\s*층/;
  var RE_X_ABOVE = /지상\s*(\d{1,2})\s*층/;
  var RE_X_FULL = /(?:모두\s*세\s*놓을\s*시|모두\s*임대\s*시|만실\s*(?:시|예상|기준)?|풀\s*임대\s*시?)\s*(?:보증금)?\s*([\d.,]+(?:\s*[-~]\s*[\d.,]+)?\s*(?:억|천만|만)(?:\s*\d+\s*천)?)\s*\/?\s*월\s*([\d,]+(?:\.\d+)?)\s*(만원|만)?/;
  /* 439 — 「공실 지상1층 지하1층」처럼 공실이 층보다 앞에 오는 표기 */
  var RE_X_VAC2 = /공실\s*[:：]?\s*((?:(?:지상|지하)\s*\d{1,2}(?:\s*[.,·]\s*\d{1,2})*\s*층\s*[.,·]?\s*)+)/;
  var RE_X_VAC =/((?:(?:지상|지하)?\s*\d{1,2}(?:\s*[.,·]\s*\d{1,2})*\s*층\s*[.,·]?\s*)+)\s*(?:전체\s*)?공실/;
  var SPECIALS = [[/수수료\s*무|수수료\s*없/, '수수료 무'], [/하자\s*무|하자\s*없/, '하자무'], [/주인\s*거주/, '주인거주'],
    [/교환\s*가능|교환\s*가/, '교환가능'], [/즉시\s*입주/, '즉시입주'], [/명도\s*가능|명도\s*조건/, '명도가능'], [/대출\s*승계/, '대출승계']];
  var BLD_SUFFIX = /(?:\d+차|빌딩|타워|팰리스|프라자|플라자|센터|스퀘어|타운|맨션|하이츠|캐슬|오피스텔|아파트|상가|빌|몰|시티|파크)$/;
  function pyNum(s){ var v = parseFloat(String(s).replace(/,/g, '')); return isFinite(v) && v > 0 ? v : null; }
  function pyText(py){ return py == null ? '' : py.toLocaleString('ko-KR') + '평(' + Math.round(py * 3.305785).toLocaleString('ko-KR') + '㎡)'; }
  function floorList(s){
    var a = String(s).split(/\s*[.,·]\s*/).map(function(v){ return parseInt(v, 10); }).filter(function(v){ return v > 0; });
    var rg = String(s).match(/(\d+)\s*[~\-]\s*(\d+)/);
    if(rg){ a = []; for(var i = +rg[1]; i <= +rg[2]; i++) a.push(i); }
    return a;
  }
  function floorSpan(a){
    if(!a.length) return '';
    var run = a.every(function(v, i){ return !i || v === a[i - 1] + 1; });
    return (run && a.length > 1) ? a[0] + '~' + a[a.length - 1] + '층' : a.join('·') + '층';
  }
  function hardTextOf(t){
    /* 「급!!!입금77억」은 은행 입금 알림이 아니라 실매매가 표기 — 스팸 걸러내기에서 빼고 본다 */
    /* 462 — 「대출금 27억」의 '출금'은 은행 출금 알림이 아니다 */
    return String(t || '')
      .replace(/(?:급\s*[!！]*\s*)?입금\s*[\d,.]+\s*(?:억|천만)/g, ' ')
      /* 487 — 「입금33프로」·「입금 33%」는 분양 조건(계약금률)이지 은행 입금 알림이 아니다 */
      .replace(/입금\s*[:：]?\s*[\d.]+\s*(?:%|프로|퍼센트)/g, '계약조건 ')
      .replace(/대출금|융자금/g, '대출');
  }
  function extraOf(t){
    var s = ' ' + String(t || '') + ' ', m, x = {};
    /* 지번 — 리/동 + 번지가 대표지번, 뒤따르는 679-4·산54-2 는 부속 필지 */
    var ad = addrOf(s);
    m = ad ? null : jibunMatch(s);
    if(ad || m){
      x.jibun = ad ? ad.jibun : m[1] + ' ' + m[2];
      if(ad) x.addrInfo = ad;
      var after = ad ? s.slice(ad.index + ad.length) : s.slice(m.index + m[0].length);
      var parcels = [x.jibun], re = /(?:^|[\s,·\/])(산\s*\d{1,5}(?:-\d{1,5})?|\d{1,5}-\d{1,5})(?=[\s,·\/.]|$)/g, pm;
      while((pm = re.exec(after)) && parcels.length < 30){ var pv = pm[1].replace(/\s+/g, ''); if(parcels.indexOf(pv) < 0) parcels.push(pv); }
      if(parcels.length > 1) x.parcels = parcels;
      /* 건물명 — 지번 바로 뒤에 붙은 이름(「414-9거산유팰리스스2차」) 또는 「…차·빌딩·타워」로 끝나는 말 */
      var bm = after.match(/^(\s*)([가-힣A-Za-z][가-힣A-Za-z0-9]{1,24})/);
      if(bm && !/평|억|만원|층|필지|㎡/.test(bm[2]) && !/^번지/.test(bm[2]) && !/^(?:대지?|건평?|전|답|임야|주택|총|지상|지하|매가?|매매|분양|교환|급매|임대)/.test(bm[2])
        && (!bm[1] || BLD_SUFFIX.test(bm[2])) && KINDS.indexOf(bm[2]) < 0) x.buildingName = bm[2];
    }
    m = s.match(RE_X_COUNT); if(m) x.parcelCount = +m[1];
    else if(x.parcels && x.parcels.length > 1) x.parcelCount = x.parcels.length;
    m = s.match(RE_X_TOTAL); if(m) x.totalPyeong = pyNum(m[1]);
    m = s.match(RE_X_LANDP); if(m) x.landPyeong = pyNum(m[1]);
    m = s.match(RE_X_HOUSE); if(m) x.buildPyeong = pyNum(m[1]);
    m = s.match(RE_X_FARM); if(m) x.farmPyeong = pyNum(m[1]);
    m = s.match(RE_X_BUNYANG_A); if(m) x.bunyangPyeong = pyNum(m[1]);
    m = s.match(RE_X_GROSS); if(m){ x.grossPyeong = pyNum(m[1]); if(!x.buildPyeong) x.buildPyeong = x.grossPyeong; }
    m = s.match(RE_X_SHARE); if(m) x.siteSharePyeong = pyNum(m[1]);
    /* 층 — 지상 1층 / 지하 1~3층 */
    var fa = s.match(RE_X_ABOVE), fu = s.match(RE_X_UNDER), ft = [];
    if(fa) ft.push('지상 ' + fa[1] + '층');
    if(fu) ft.push('지하 ' + floorSpan(floorList(fu[1])));
    if(ft.length && (fu || /지상/.test(s))) x.floorsText = ft.join(' / ');
    /* 금액 — 분양가(신고) ≠ 매매가(입금·매가) */
    m = s.match(RE_X_BUNYANG_P); if(m){ var bp = wonNum(m[1]); if(bp){ x.bunyangPrice = bp; x.bunyangReported = !!m[2] || /신고/.test(m[0]); } }
    m = s.match(RE_X_SALE_IN); if(m){ var sp = wonNum(m[1]); if(sp) x.salePrice = sp; }
    if(/급\s*[!！]|급매|급처/.test(s)) x.urgent = true;
    /* 임대 — 현재(보증금/월) · 만실 예상(모두 세놓을 시 …) 분리 */
    var full = s.match(RE_X_FULL), sNow = full ? s.slice(0, full.index) + ' ' + s.slice(full.index + full[0].length) : s;
    var dm = sNow.match(RE_B_DEP), mm = sNow.match(/(?:보증금|보증|보)\s*[)\]）]?\s*[\d,.억천만백\s]+?\s*\/?\s*월\s*([\d,]+(?:\.\d+)?)\s*(만원|만)?/);
    if(dm && mm){ var dv = wonNum(dm[1]); if(dv) x.leaseNow = { deposit: Math.round(dv / 1e4), rent: pyNum(mm[1]) }; }
    if(full){
      x.fullLease = { sale: full[1].replace(/\s+/g, '').replace(/-/g, '~'), rent: pyNum(full[2]) };
      var fr = full[1].match(/([\d.]+)\s*[-~]\s*([\d.]+)\s*억/); if(fr){ x.fullLease.min = Math.round(+fr[1] * 1e4); x.fullLease.max = Math.round(+fr[2] * 1e4); }
    }
    m = s.match(RE_X_VAC) || s.match(RE_X_VAC2);
    if(m){
      var vs = [], vr = /(지상|지하)?\s*(\d{1,2}(?:\s*[.,·]\s*\d{1,2})*)\s*층/g, vm, lastSide = '지상';
      while((vm = vr.exec(m[1]))){ lastSide = vm[1] || lastSide; floorList(vm[2]).forEach(function(n){ vs.push(lastSide + ' ' + n + '층'); }); }
      if(vs.length) x.vacancy = vs;
    }
    var sp2 = []; SPECIALS.forEach(function(r){ if(r[0].test(s) && sp2.indexOf(r[1]) < 0) sp2.push(r[1]); });
    if(sp2.length) x.special = sp2;
    return x;
  }

  function clean(raw){
    var t = String(raw || "").replace(/\r/g," ").replace(/\n/g," ");
    t = t.replace(/\[Web발신\]/g," ").replace(/\(광고\)/g," ");
    t = t.replace(/무료\s*수신거부[^.]*$/," ");
    /* 049 — 면적 표기 정규화: 쉼표 소수(57,5평→57.5평) · 만 단위(6만7,000평→67,000평) · 오타 폄→평 */
    t = t.replace(/(\d)\s*폄/g, "$1평");
    /* 031 — 「3만평」「15만㎡」「1만5천평」 · 「4억7,000」 · 「750,000,000원」 */
    t = t.replace(/(\d+(?:\.\d+)?)\s*만\s*(?:(\d)\s*천\s*)?(?=(?:여\s*)?(?:평(?!\s*당)|㎡|m2|m²|제곱미터))/g, function(_, a, b){ return Math.round(parseFloat(a) * 10000 + (b ? +b * 1000 : 0)).toLocaleString('en-US'); });
    t = t.replace(/(\d)\s*억\s*(\d),(\d{3})(?![\d,]|\s*(?:만|천|백|억|평|㎡|m))/g, "$1억$2$3만");
    t = t.replace(/(^|[^\d,.])(\d{1,3}(?:,\d{3}){2,3}|\d{8,12})\s*원/g, function(m, p, n){ var v = +n.replace(/,/g, ''); if(!(v >= 1e6 && v % 1e4 === 0)) return m; var e = Math.floor(v / 1e8), k = (v % 1e8) / 1e4; return p + (e ? e + '억' : '') + (k ? k + '만' : '') + '원'; });
    t = t.replace(/(\d+)\s*만\s*(\d[\d,]*)\s*(평|㎡|m2|m²|제곱미터|평형)/g, function(_, a, b, u){ return (parseInt(a, 10) * 10000 + parseInt(b.replace(/,/g, ''), 10)).toLocaleString('ko-KR') + u; });
    t = t.replace(/(^|[^\d.])(\d{1,3}),(\d{1,2})(?=\s*(?:평|㎡|m2|m²|제곱미터|평형))(?![,\d])/g, "$1$2.$3");
    /* 455 — 「매가 7억5000」처럼 억 뒤에 단위 없이 붙인 1~4자리 숫자는 만 원(7억 5천만). 평·㎡·층 같은 단위가 붙으면 건드리지 않는다 */
    t = t.replace(/(\d)\s*억\s*(\d{1,4})(?![\d,.]|[가-힣]|\s*(?:만|천|백|억|평|㎡|m|%|층|호|년|개|세대|원|대(?=\s*\d)|필지|칸))/g, "$1억$2만");
    /* 462 — 「1.424평」은 소수가 아니라 천 단위(1,424평). 점 뒤가 정확히 3자리일 때만(46.33·60.2는 그대로) */
    t = t.replace(/(^|[^\d.,])(\d{1,3})\.(\d{3})(?=\s*(?:평|㎡|m2|m²|제곱미터)(?![\d]))/g, "$1$2,$3");
    /* 487 — 금액의 천 단위 마침표: 「12억1.600만원」→「12억1,600만원」. 만·억·천·원이 뒤에 올 때만(41.50평 같은 소수는 그대로) */
    t = t.replace(/(^|[^\d.,])(\d{1,3})\.(\d{3})(?=\s*(?:만|억|천|원))/g, "$1$2,$3");
    return t.replace(/\s+/g," ").trim();
  }
  function isRealty(raw){
    if(!raw) return false;
    var t = clean(raw);
    if(t.length < 6) return false;
    var low = hardTextOf(t).toLowerCase();
    for(var i=0;i<HARD_NO.length;i++){ if(low.indexOf(HARD_NO[i].toLowerCase()) > -1) return false; }
    if(!hasDealWord(t)) return false;                 // ① 거래어 필수
    return RE_AMOUNT_UNIT.test(t) || hasKindNoun(t);  // ② 숫자+단위 또는 ③ 물건 명사
  }
  function hasDealWord(t){
    for(var i=0;i<DEAL_GATE.length;i++){ if(t.indexOf(DEAL_GATE[i]) > -1) return true; }
    /* 455 — 「매가 7억5천」「매매가 12억」은 그 자체가 매매 표시(물건 명사가 없어도 매물) */
    if(/(?:매매가|매가)\s*[:：]?\s*[\d,]+(?:\.\d+)?\s*억/.test(t)) return true;
    /* 302수리C — DEAL_GATE 낱말이 없어도 「=매23억」 같은 매 표시 + 물건 명사면 매물 */
    if(/(?:^|[\s=\/])매\s*[\d,]/.test(t) && hasKindNoun(t)) return true;
    /* 「융자9억3천 … /보)1억2천/월800」처럼 임대 조건을 붙여 보낸 상가·건물 문자 */
    if(/(?:융자|근저당)\s*[\d,]/.test(t) && /(?:보\)|보증금)\s*[\d,]/.test(t) && hasKindNoun(t)) return true;
    return false;
  }
  function hasKindNoun(t){
    for(var i=0;i<KINDS.length;i++){ if(t.indexOf(KINDS[i]) > -1) return true; }
    return false;
  }
  function hasRealtyWord(s){
    for(var i=0;i<WORDS.length;i++){ if(s.indexOf(WORDS[i])>-1) return true; }
    for(var j=0;j<KINDS.length;j++){ if(s.indexOf(KINDS[j])>-1) return true; }
    return false;
  }
  function dealType(t){ for(var i=0;i<DEAL.length;i++){ if(t.indexOf(DEAL[i])>-1) return DEAL[i]; } return ""; }
  function kindOf(t){
    t = String(t || '').replace(/근린\s*(?:공원|생활\s*시설)/g, ' ');   /* 439 — 근린공원은 물건 종류가 아니다 */
    for(var i=0;i<KINDS.length;i++){ if(t.indexOf(KINDS[i])>-1) return KINDS[i]; }
    if(t.indexOf("다세대")>-1 || t.indexOf("연립")>-1 || t.indexOf("전원주택")>-1) return "주택";
    return "";
  }
  function isNoiseRegion(v){
    var noise = ["매매시","교환시","임대시","전세시","월세시","급매시","부동산","문의","가능","완료","진행"];
    for(var i=0;i<noise.length;i++){ if(v === noise[i] || v.indexOf(noise[i]) === 0) return true; }
    return false;
  }
  function jibunOf(t){
    var ad = addrOf(t);
    if(ad) return [ad.sigun, ad.gu, ad.eup].filter(Boolean).join(' ') + (ad.sigun || ad.gu || ad.eup ? ' ' : '') + ad.jibun;
    var m = jibunMatch(t);
    if(!m) return '';
    var head = String(t).slice(0, m.index + m[0].length);
    var pre = head.match(/([가-힣]{2,6}(?:시|군|구))/);
    return (pre ? pre[1] + ' ' : '') + m[1] + ' ' + m[2];
  }
  function regionOf(t){
    var out = [], m;
    t = String(t || '').replace(RE_LABELS, ' ');     /* 462 — 「제목」「금액」 같은 라벨은 지역 후보에서 뺀다 */
    m = RE_DO.exec(t); if(m) out.push(m[1]);
    var reS = new RegExp(RE_SIGUN.source, "g");
    while((m = reS.exec(t))){
      if(isNoiseRegion(m[1])) continue;
      /* 439 — 낱말 한가운데서 자른 조각(「바로근처당진시」의 「로근처당진시」)은 지역이 아니다 */
      if(m.index > 0 && /[가-힣]/.test(t.charAt(m.index - 1))) continue;
      out.push(m[1]); break;
    }
    var reE = new RegExp(RE_EUP.source, "g");
    while((m = reE.exec(t))){
      if(isNoiseRegion(m[1])) continue;
      // '가평 북면'처럼 시·군 표기 없이 앞말만 있는 경우도 지역으로 본다
      var before = t.slice(0, m.index).trim().split(/\s+/).pop() || "";
      before = before.replace(/[^가-힣]/g, "");
      if(before.length >= 2 && before.length <= 4 && !isNoiseRegion(before) && !hasRealtyWord(before) && out.indexOf(before) < 0) out.push(before);
      if(out.indexOf(m[1]) < 0) out.push(m[1]);
      break;
    }
    m = RE_RI.exec(t);
    if(m && out.indexOf(m[1]) < 0){
      var rs = m.index + m[0].indexOf(m[1]);
      var prev = t.slice(0, rs).trim().split(/\s+/).pop() || "";
      prev = prev.replace(/[^가-힣]/g, "");
      if(prev.length >= 2 && prev.length <= 4 && !isNoiseRegion(prev) && !hasRealtyWord(prev) && out.indexOf(prev) < 0) out.push(prev);
      out.push(m[1]);
    }
    // '하남 풀빌라'처럼 표기가 하나도 없으면 물건종류 바로 앞말을 지역으로 본다
    if(!out.length){
      for(var ki=0; ki<KINDS.length; ki++){
        var idx = t.indexOf(KINDS[ki]);
        if(idx <= 0) continue;
        if(/[가-힣]/.test(t.charAt(idx - 1))) continue;   /* 011 — 「사돈토지」처럼 붙어 있는 앞말은 지역이 아니다 */
        var pv = t.slice(0, idx).trim().split(/\s+/).pop() || "";
        pv = pv.replace(/[^가-힣]/g, "");
        if(pv.length >= 2 && pv.length <= 4 && !isNoiseRegion(pv) && !hasRealtyWord(pv)){ out.push(pv); break; }
      }
    }
    out = out.filter(function(v,i,a){ return a.indexOf(v) === i; }).slice(0,3);
    var res = out.join(" ");
    return res.length > 24 ? res.slice(0,24) : res;
  }
  function priceOf(t){
    /* 011 — 「주변평당1억-1억3,000만」「입금평당7,500만」 같은 평당가는 총액이 아니다 → 먼저 지운다 */
    t = String(t || '').replace(RE_PY_ANY, ' ');
    /* 455 — 관리비·권리금·융자·보증금 금액은 물건 가격이 아니다 */
    t = t.replace(/(?:관리비|권리금|권리|융자금|융자|대출금|대출|보증금|보증|월세|공시지가|감정가|감정|실투자금|인수금|월이자|이자|잔금|차액)\s*[:：)=]?\s*[\d,]+(?:\.\d+)?\s*(?:억(?:\s*[\d,]+(?:\.\d+)?\s*(?:천만|백만|만|천))?|천만|백만|만|천)?(?:\s*\/\s*[\d,]+)?/g, ' ');
    /* 462 — 「9500만/월615만」「1억/300만」처럼 슬래시로 월세가 붙은 금액은 임대 조건이지 가격이 아니다 */
    t = t.replace(/[\d,.]+\s*(?:억(?:\s*[\d,]+\s*(?:천만|천|만))?|천만|만)\s*원?\s*\/\s*(?:월\s*)?[\d,.]+/g, ' ');
    var m = RE_PRICE1.exec(t);
    if(m){ return m[1] + "억" + (m[2] ? " " + m[2] + (m[3] === "천" ? "천만" : "만") : ""); }
    m = RE_PRICE2.exec(t);
    if(m) return m[1] + "만";
    return "";
  }
  function areaOf(t){
    var m = RE_AREA.exec(t);
    if(!m) return "";
    var u = m[2];
    if(u === "m2" || u === "m²" || u === "제곱미터") u = "㎡";
    return m[1] + u;
  }
  function phoneOf(t){
    var m = RE_MOBILE.exec(t);
    if(m) return m[1] + "-" + m[2] + "-" + m[3];
    m = RE_TEL.exec(t);
    if(m) return m[1] + "-" + m[2] + "-" + m[3];
    return "";
  }
  function summaryOf(t){
    var s = t;
    var p = phoneOf(t);
    if(p){ s = s.replace(RE_MOBILE," ").replace(RE_TEL," "); }
    s = s.replace(/\s+/g," ").replace(/^[,·\-\s]+/,"").trim();
    return s.length > 70 ? s.slice(0,70) + "…" : s;
  }
  function keyOf(text){
    var n = String(text||"").replace(/\s+/g,"").replace(/[^가-힣0-9]/g,"");
    var h1 = 0x811c9dc5, h2 = 0x1000193;
    for(var i=0;i<n.length;i++){
      var c = n.charCodeAt(i);
      h1 = (h1 ^ c) * 16777619 >>> 0;
      h2 = (h2 + c * (i+7)) >>> 0;
    }
    return ("0000000" + h1.toString(16)).slice(-8) + ("0000000" + h2.toString(16)).slice(-8);
  }
  function stripChatPrefix(line){
    var v = line;
    v = v.replace(/^\d{4}년\s*\d{1,2}월\s*\d{1,2}일\s*(오전|오후)\s*\d{1,2}:\d{2}(:\d{2})?,\s*/,"");
    /* 앞 대괄호는 카톡·문자 앱 꼬리표일 수도 있지만, [매매]·[전세]·[급매]처럼
       거래 종류를 달고 온 경우에는 그 말을 살려야 줄이 매물로 인식됩니다 */
    v = v.replace(/^\[([^\]]{1,20})\]\s*/, function(m0, inner){ return hasRealtyWord(inner) ? inner + ' ' : ''; });
    v = v.replace(/^\[?(오전|오후)\s*\d{1,2}:\d{2}\]?\s*/,"");
    var m = /^([^:：]{1,20})\s*[:：]\s*/.exec(v);
    if(m && !hasRealtyWord(m[1])) v = v.slice(m[0].length);
    return v.trim();
  }
  /* ── 487 (2026-12-11) — 도로명·건물명·호수 · 분양/전용 평 · 융자 무 · 입금 % ──
     대표님 실제 문자:
       경기도 화성시 삼성1로5길5  알엔디스테이션   203호 분양81평  전용41.50평  분양가 12억1.600만원  융자 무  삼성연구소앞 상권최고 / 입금33프로 */
  var NOT_NAME487 = /^(?:분양|전용|매매|매가|교환|급매|임대|융자|대출|근저당|입금|상권|최고|호|평|층|지상|지하|대지|건물|토지|임야|상가|주택|아파트|빌라|오피스텔|원룸)$/;
  /* 058 — 「차로 10분」「도보로 5분」은 길 이름이 아니라 걸리는 시간·거리 */
  function notRoad058(name, after){
    return /^(?:(?:자동|승용|왕복)?차로|도보로|버스로|지하철로|전철로)/.test(name) || /^\s*(?:분|시간|초|킬로|km|KM)/.test(after || '');
  }
  function ord487(t){
    var s = ' ' + String(t || '') + ' ', o = {};
    var rm = null, rre = /([가-힣]{1,6}\d*(?:로|길)\s*\d+(?:-\d+)?(?:\s*길\s*\d+)?)/g, rmm;
    while((rmm = rre.exec(s))){    /* 049 — 도로·용도로·대로·종로5가 같은 말은 거른다 */
      var rname = rmm[1];
      if(/^(?:도로|용도로|대로|도로변|대로변)/.test(rname)) continue;
      if(notRoad058(rname, s.slice(rmm.index + rmm[0].length))) continue;
      if(s.charAt(rmm.index + rmm[0].length) === '가') continue;
      rm = rmm; break;
    }
    if(rm){ o.road = rm[1].replace(/\s+/g, ''); s = s.replace(rm[0], ' '); }
    var hm = /(?:^|\s)(\d{1,4})\s*호/.exec(s);
    if(hm) o.ho = hm[1] + '호';
    if(o.road){
      /* 도로명 바로 뒤에 붙은 이름(알엔디스테이션 · ○○타워 · ○○빌딩 등) */
      var T = String(t || ''), at = T.indexOf(rm[1]);
      var after = at >= 0 ? T.slice(at + rm[1].length) : '';
      var tm = /([가-힣A-Za-z][가-힣A-Za-z0-9]{2,19})/.exec(after), guard = 0;
      while(tm && (NOT_NAME487.test(tm[1]) || KINDS.some(function(k){ return tm[1] === k; })) && guard++ < 8){
        after = after.slice(tm.index + tm[1].length);
        tm = /([가-힣A-Za-z][가-힣A-Za-z0-9]{2,19})/.exec(after);
      }
      if(tm && !NOT_NAME487.test(tm[1]) && !KINDS.some(function(k){ return tm[1].indexOf(k) > -1; })) o.building = tm[1];
    }
    var jm = /전용\s*(?:면적)?\s*[:：]?\s*([\d,]+(?:\.\d+)?)\s*평/.exec(s);
    if(jm) o.jeonyongPyeong = pyNum(jm[1]);
    if(/(?:융자|근저당|대출)\s*[:：]?\s*(?:무|없|0(?![\d.]))/.test(s)) o.loanFree = true;
    var dm = /입금\s*[:：]?\s*([\d.]+)\s*(?:%|프로|퍼센트)/.exec(String(t || ''));
    if(dm) o.depositPct = +(dm[1].replace(/[^\d.]/g, '')) || 0;
    return o;
  }

  /* ══ 011 (2026-12-11) — 평당가×대지평수 = 매매가 · 주변평당은 시세 · 무보증/깔세는 임대차 · 용도지역·상권·현황 ══ */
  var PY_AMT = '[\\d,]+(?:\\.\\d+)?\\s*(?:억(?:\\s*[\\d,]+\\s*(?:천만|천|만))?|천만|만)';
  var RE_PY_ANY = new RegExp('(?:주변|시세|인근|감정|옆|근처)?\\s*평당\\s*[:：]?\\s*' + PY_AMT + '(?:\\s*[-~]\\s*' + PY_AMT + ')?', 'g');
  var RE_PY_ONE = new RegExp('(입금|매매|매가|실매매)?\\s*평당\\s*[:：]?\\s*(' + PY_AMT + ')(?:\\s*[-~]\\s*(' + PY_AMT + '))?', 'g');
  var RE_ZONE = /(제?\s*\d\s*종\s*(?:전용|일반)?\s*주거지역|준주거지역|(?:중심|일반|근린|유통)상업지역|(?:전용|일반|준)공업지역|(?:보전|생산|자연)녹지지역|(?:보전|생산|계획)관리지역|농림지역|자연환경보전지역|개발제한구역)/;
  var SPECIALS_011 = [[/지인\s*(?:사돈)?\s*토지/, '지인 사돈토지'], [/투자가치\s*최고|투자\s*가치/, '투자가치최고'], [/현\s*유료\s*주차장/, '현 유료주차장']];
  function pyeongOf(t){
    var o = {}, m; RE_PY_ONE.lastIndex = 0;
    while((m = RE_PY_ONE.exec(t))){
      var pIdx = m.index + m[0].indexOf('평당'), before = t.slice(Math.max(0, pIdx - 6), pIdx);
      var mw = before.match(/(주변시세|주변|시세|인근|감정|옆|근처)\s*$/) || (!m[1] && before.match(/(주변시세|주변|시세|인근|감정|옆|근처)/));
      if(mw && !m[1]){
        if(o.marketPyeong) continue;
        var mn = wonNum(m[2]), mx = m[3] ? wonNum(m[3]) : mn;
        if(mn){ o.marketPyeong = { min: Math.min(mn, mx || mn), max: Math.max(mn, mx || mn) };
          o.marketText = (/\s*$/.test(before) && before.match(/(주변시세|주변|시세|인근|감정|옆|근처)\s*$/) ? before.match(/(주변시세|주변|시세|인근|감정|옆|근처)\s*$/)[1] : '') + t.slice(pIdx, m.index + m[0].length).trim(); }
      } else if(o.pyeongPrice == null){
        var pv = wonNum(m[2]);
        if(pv){ o.pyeongPrice = pv; o.pyeongSource = m[1] ? (m[1] === '실매매' ? '매매' : m[1]) : '평당'; }
      }
    }
    return o;
  }
  function apply011(t, l){
    var py = pyeongOf(t);
    if(py.marketPyeong){ l.marketPyeong = py.marketPyeong; l.marketText = py.marketText; }
    if(py.pyeongPrice){
      l.pyeongPrice = py.pyeongPrice; l.pyeongSource = py.pyeongSource;
      var lp = l.landPyeong || (l.landM2 ? Math.round(l.landM2 / 3.305785) : 0);
      if(lp){
        l.landPyeong = lp;
        var calc = Math.round(py.pyeongPrice * lp);
        if(l.sale){
          var df = Math.abs(calc - l.sale) / l.sale;
          if(df >= 0.05){ (l.warn = l.warn || []).push('평당가 계산 ' + wonText(calc) + ' ↔ 표기 매매가 ' + wonText(l.sale) + '(차이 ' + (Math.round(df * 1000) / 10) + '%) — 확인 필요'); }
        } else { l.sale = calc; l.salePrice = calc; l.saleFromPyeong = true; l.price = wonText(calc); }
      }
    }
    /* 매매가(직접·평당 계산)가 있으면 거래구분은 매매 — 교환·급매·잔가·차액·분양은 그대로 */
    if(l.sale != null && l.sale > 0 && !/교환|급매|잔가|차액|분양/.test(l.type || '')) l.type = '매매';
    /* 무보증·깔세 = 보증금 0 */
    if(/(무보증|깔세|보증금\s*(?:없|무))/.test(t)){ l.deposit = 0; l.depositFree = true; }
    if(l.monthly == null){ var mm = t.match(/월세?\s*([\d,]+)\s*(?:만원|만)?\s*받/); if(mm){ var mv = parseFloat(mm[1].replace(/,/g, '')); if(mv > 0) l.monthly = mv * 1e4; } }
    var zm = t.match(RE_ZONE);
    if(zm){ var z = zm[1].replace(/\s+/g, ''); if(/^\d/.test(z)) z = '제' + z; l.zone = z; }
    var bh = [], st = t.match(/[가-힣]{2,8}(?:역|항)\s*(?:세권)?\s*(?:도보\s*)?\d+\s*분(?:거리)?/);
    if(st) bh.push(st[0].replace(/\s*(?:도보\s*)?(\d+)\s*분(?:거리)?$/, ' 도보 $1분'));
    var sg = t.match(/먹자골목|유동인구|중심상가|학원가|상권/); if(sg) bh.push(sg[0]);
    if(bh.length) l.behind = bh.join(' · ');
    var cu = t.match(/(?:현|현재)\s*([가-힣]{0,8}(?:주차장|임대|영업|운영))/) || t.match(/(유료주차장|무인주차장)/);
    if(cu) l.currentUse = cu[1];
    var sp = (l.special || []).slice();
    SPECIALS_011.forEach(function(r){ if(r[0].test(t) && sp.indexOf(r[1]) < 0) sp.push(r[1]); });
    if(sp.length) l.special = sp.slice(0, 8);
    /* 임대차 표가 없고 무보증 + 월세만 있으면 현황 한 줄 */
    if(l.depositFree && l.monthly && !(l.leases && l.leases.length)){
      l.leases = [{ room: '현황', use: l.currentUse || '임차인', deposit: 0, rent: Math.round(l.monthly / 1e4 * 10) / 10, mgmt: null }];
    }
    return l;
  }

  function parseOne(text, src, from, when){
    var t = clean(text);
    var b = briefOf(t);
    var areaTxt = areaOf(t) || (b.landM2 ? b.landM2.toLocaleString('ko-KR') + '㎡' : '');
    var priceTxt = (b.sale != null) ? wonText(b.sale) : priceOf(t);
    /* 455 — 매매가 없이 보증금만 있으면(「보증금 1억/800 권리5천」) 첫 금액은 매매가가 아니라 임대 조건이다 */
    if(b.sale == null && b.deposit && (!priceTxt || wonNum(priceTxt) === b.deposit)){
      priceTxt = '보 ' + wonText(b.deposit) + (b.monthly ? ' / 월 ' + wonText(b.monthly) : '');
    }
    var l = {
      key: keyOf(String(text||"")), src: src || "문자", from: from || "", time: when || "",
      type: dealType(t) || (b.sale ? '매매' : ''), kind: kindOf(t), region: regionOf(t), price: priceTxt,
      area: areaTxt, phone: phoneOf(t), summary: summaryOf(t), text: String(text||"").trim(),
      addr: jibunOf(t), landM2: b.landM2 || null, buildM2: b.buildM2 || null, floor: b.floor || null,
      loan: b.loan || null, deposit: b.deposit != null ? b.deposit : null, monthly: b.monthly != null ? b.monthly : null, sale: b.sale || null
    };
    if(!l.type && !l.kind && !l.price && !l.area) l.type = "";
    /* 438 — 다필지·수익형 필드(추가만, 기존 필드는 그대로) */
    var x = extraOf(t);
    ['jibun','parcels','parcelCount','totalPyeong','landPyeong','buildPyeong','farmPyeong','buildingName','floorsText',
     'bunyangPyeong','grossPyeong','siteSharePyeong','leaseNow','vacancy','fullLease','bunyangPrice','bunyangReported','salePrice','special','urgent']
      .forEach(function(f){ if(x[f] != null) l[f] = x[f]; });
    /* 439 — 붙여 쓴 주소에서 읽은 시·군·구 + 읍·면을 지역으로(문장 조각을 지역으로 삼지 않는다) */
    var ai = x.addrInfo;
    if(ai){
      l.addr = ai.addr;
      if(ai.eup || (ai.sigun || ai.gu) && String(l.region || '').indexOf(ai.sigun || ai.gu) < 0) l.region = ai.region;
    }
    delete l.addrInfo;
    /* 487 — 도로명·건물명·호수·전용평·융자 무·입금 % */
    var q7 = ord487(t);
    if(q7.road) l.road = q7.road;
    if(q7.building) l.building = q7.building;
    else if(l.buildingName) l.building = l.buildingName;
    if(q7.ho) l.ho = q7.ho;
    if(q7.jeonyongPyeong) l.jeonyongPyeong = q7.jeonyongPyeong;
    if(q7.loanFree){ l.loanFree = true; if(l.loan == null) l.loan = 0; l.loanText = '무'; }
    if(q7.depositPct) l.depositPct = q7.depositPct;
    /* 주소 한 줄: 도로명 + 건물명 + 호수 (지번이 없어도 남긴다) */
    if(l.road){ l.addrFull = [l.road, l.building || '', l.ho || ''].filter(Boolean).join(' '); if(!l.addr) l.addr = l.addrFull; }
    /* 지역은 시·군·구 + 읍·면까지 — 대표지번의 리·동은 지번 칸으로 */
    if(l.jibun){
      var jr = l.jibun.split(' ')[0];
      var rg0 = String(l.region || '').split(' ');
      var rg = rg0.filter(function(v){ return v && !(/리$/.test(jr) && (v === jr || jr.indexOf(v) === 0))
        && !rg0.some(function(w){ return w !== v && w.indexOf(v) === 0; }); });   /* 「강동구 강동」의 강동 같은 겹침 제거 */
      if(rg.length) l.region = rg.join(' ');
    }
    /* 매매가 = 입금·매가 · 분양가는 따로(절대 섞지 않음) */
    if(l.salePrice){ l.sale = l.salePrice; l.price = wonText(l.salePrice); }
    else if(l.sale) l.salePrice = l.sale;
    if(l.bunyangPrice && !l.salePrice && l.sale === l.bunyangPrice){ l.sale = null; }
    if(l.leaseNow){ l.deposit = l.leaseNow.deposit * 1e4; if(l.leaseNow.rent) l.monthly = l.leaseNow.rent * 1e4; }
    if(l.special && l.special.indexOf('교환가능') > -1) l.type = '교환';
    else if(l.salePrice && (l.type === '임대' || l.type === '' || l.bunyangPrice)) l.type = '매매';
    /* 457 — 매매가 없이 보증금·월세만 있으면 「매매 문의」 같은 말이 있어도 임대 매물 */
    if(l.type === '매매' && !l.salePrice && !l.sale && !l.bunyangPrice && l.deposit && l.monthly) l.type = '임대';
    if((!l.kind || (l.kind === '대지' && l.siteSharePyeong)) && (l.buildingName || l.bunyangPyeong || l.floorsText)) l.kind = '상가건물';
    /* 439 — 여러 필지·전체면적이 있는 땅 문자는 「토지」(주택·근린은 그 위 부속) */
    if((l.parcelCount > 1 || l.totalPyeong) && (l.landPyeong || l.farmPyeong) && (!l.kind || /^(?:주택|근린|전원주택)$/.test(l.kind))) l.kind = '토지';   /* 049 — 대지는 그대로 둔다 */
    if(l.landPyeong && !l.landM2) l.landM2 = areaVal(l.landPyeong, '평');
    if(l.buildPyeong) l.buildM2 = areaVal(l.buildPyeong, '평');
    if(l.totalPyeong) l.area = pyText(l.totalPyeong);
    else if(l.bunyangPyeong && l.jeonyongPyeong) l.area = '분양 ' + pyText(l.bunyangPyeong) + ' · 전용 ' + pyText(l.jeonyongPyeong);   /* 487 — 분양·전용을 함께 */
    else if(l.bunyangPyeong) l.area = '분양 ' + pyText(l.bunyangPyeong);
    else if(l.jeonyongPyeong) l.area = '전용 ' + pyText(l.jeonyongPyeong);
    if(l.floorsText) l.floor = null;
    if(l.bunyangPrice || l.fullLease || (l.salePrice && l.parcels)){
      var sm = [];
      if(l.bunyangPrice) sm.push('분양가 ' + wonText(l.bunyangPrice) + (l.bunyangReported ? ' 신고' : ''));
      if(l.salePrice) sm.push('매매 ' + wonText(l.salePrice));
      if(l.leaseNow) sm.push('현재 임대 보 ' + wonText(l.leaseNow.deposit * 1e4) + ' / 월 ' + l.leaseNow.rent.toLocaleString('ko-KR') + '만');
      if(l.fullLease) sm.push('만실 예상 ' + l.fullLease.sale + ' / 월 ' + (l.fullLease.rent || 0).toLocaleString('ko-KR') + '만');
      if(l.special) sm.push(l.special.join('·'));
      l.summary = sm.join(' / ');
    }
    /* 487 — 융자 무·입금 %는 분양가·매매가가 없어도 요약에 남긴다 */
    if(!l.type && l.bunyangPrice) l.type = '분양';
    if(l.loanFree || l.depositPct){
      var add = [];
      if(l.loanFree) add.push('융자 무');
      if(l.depositPct) add.push('입금 ' + l.depositPct + '%');
      l.summary = [l.summary, add.join(' · ')].filter(Boolean).join(' / ');
    }
    if(l.road) l.title = [l.region, l.building || '', l.area, l.price].filter(Boolean).join(' · ');
    apply011(t, l);
    return l;
  }
  /* ══ 462 · 463 (2026-12-09) — 덧붙인 규칙. 위 규칙의 결과(455 회귀 10건)는 바꾸지 않는다 ══════════════ */

  /* 전화 — 010 5628 7779 · 010-5628-7779 · 01056287779 → 010-5628-7779 */
  function normPhone(s){
    var d = String(s || '').replace(/[^\d]/g, '');
    if(/^01[016789]\d{7,8}$/.test(d)) return d.slice(0, 3) + '-' + d.slice(3, d.length - 4) + '-' + d.slice(-4);
    if(/^0[2-6]\d{7,9}$/.test(d)){ var a = d.indexOf('02') === 0 ? 2 : 3; return d.slice(0, a) + '-' + d.slice(a, d.length - 4) + '-' + d.slice(-4); }
    return '';
  }
  function maskPhone(p){ p = normPhone(p) || String(p || ''); return p.replace(/^(\d{2,3})-(\d{3,4})-(\d{4})$/, '$1-****-$3'); }

  /* 첨부파일명 — =?UTF-8?B?…?= · =?EUC-KR?B?…?= · =?UTF-8?Q?…?=. 못 풀면 「사진 1장 (jpg)」 — 깨진 글자를 보여 주지 않는다 */
  function b64bytes(b){
    b = String(b).replace(/[^A-Za-z0-9+\/=]/g, '');
    var bin = (typeof atob === 'function') ? atob(b) : Buffer.from(b, 'base64').toString('binary');
    var a = new Uint8Array(bin.length); for(var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a;
  }
  function qbytes(q){
    q = String(q).replace(/_/g, ' '); var out = [];
    for(var i = 0; i < q.length; i++){
      if(q[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(q.substr(i + 1, 2))){ out.push(parseInt(q.substr(i + 1, 2), 16)); i += 2; }
      else out.push(q.charCodeAt(i) & 255);
    }
    return new Uint8Array(out);
  }
  function decodeMime(name){
    var s = String(name || '');
    if(!/=\?[^?]+\?[BbQq]\?/.test(s) && !/=_UTF-|=_EUC-/i.test(s)) return s;
    var ok = true;
    var out = s.replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g, function(m0, cs, enc, data){
      try{
        var bytes = /b/i.test(enc) ? b64bytes(data) : qbytes(data);
        return new TextDecoder(/euc-?kr|ks_c_5601|cp949/i.test(cs) ? 'euc-kr' : cs.toLowerCase()).decode(bytes);
      }catch(e){ ok = false; return ''; }
    }).replace(/\?=\s+=\?/g, '');
    if(ok && !/=\?|=_UTF-|=_EUC-|\uFFFD/i.test(out) && out.trim()) return out.trim();
    var ext = (s.match(/\.([A-Za-z0-9]{2,5})(?:\?=)?\s*$/) || [])[1] || (/jpe?g|png|heic/i.test(s) ? 'jpg' : '');
    return ext ? '사진 1장 (' + ext.toLowerCase() + ')' : '첨부 1개';
  }

  /* 15·16 — 층·호실 임대표와 부수 수익(중계기·주차·광고탑). 괄호 금액은 관리비. 원문 숫자 그대로 */
  var RE_LEASE = /^\s*(?:(지하\s*\d{1,2}|\d{1,2})\s*층\s*)?(\d{2,4})\s*호?\s+([^\d\/()]{1,20}?)\s*\(?\s*([\d,.]+\s*(?:억|천만|만)?(?:\s*[\d,]+\s*(?:천|만))?)\s*\/\s*([\d,.]+)\s*(?:만원|만)?\s*\)?\s*(?:\(\s*(?:관리비?\s*)?([\d,.]+)\s*(?:만원|만)?\s*\))?\s*$/;
  var RE_INCOME = /^\s*(옥상|주차장?|광고탑|옥외|부수\s*수익)\s*(.*?)\s*(?:월\s*)?([\d,.]+)\s*(원|만원|만)\s*$/;
  function manOf(v){
    v = String(v || '').trim(); if(!v) return null;
    if(/[억천만]/.test(v)){ var w = wonNum(v); return w == null ? null : w / 1e4; }
    var n = parseFloat(v.replace(/,/g, '')); return isFinite(n) ? n : null;
  }
  function leasesOf(raw){
    var lines = String(raw || '').split(/\r?\n/), out = [];
    lines.forEach(function(line){
      var m = line.match(RE_LEASE);
      if(m){
        out.push({ floor: m[1] ? m[1].replace(/\s+/g, '') : (m[2].length >= 3 ? m[2].slice(0, m[2].length - 2) : ''), room: m[2],
          use: m[3].trim(), deposit: manOf(m[4]), rent: manOf(m[5]), mgmt: m[6] != null ? manOf(m[6]) : null });
        return;
      }
      var g = line.match(RE_INCOME);
      if(g){
        var amt = parseFloat(g[3].replace(/,/g, '')); if(!isFinite(amt)) return;
        var man = g[4] === '원' ? amt / 1e4 : amt;
        out.push({ floor: g[1], room: g[1], use: g[2].replace(/\s*월\s*$/, '').trim() || g[1], deposit: null, rent: Math.round(man * 100) / 100, mgmt: null, income: true });
      }
    });
    return out;
  }
  function sumOf(a, k){ return Math.round(a.reduce(function(s, x){ return s + (x[k] || 0); }, 0) * 100) / 100; }
  function leaseTotals(leases){
    var rooms = leases.filter(function(x){ return !x.income; }), inc = leases.filter(function(x){ return x.income; });
    var t = { deposit: sumOf(rooms, 'deposit'), rent: sumOf(rooms, 'rent'), income: sumOf(inc, 'rent'), mgmt: sumOf(rooms, 'mgmt') };
    t.month = Math.round((t.rent + t.income) * 100) / 100;
    return t;
  }
  function manStated(re, s){ var m = s.match(re); return m ? manOf(m[1]) : null; }
  function fmtMan(v){ return v == null ? '' : (Math.round(v * 100) / 100).toLocaleString('ko-KR'); }

  /* 제목 — 시·군 + 읍·면 + 리 + 지번(겹침 없이) · 핵심 요약(종류·주요 면적·교환 조건) */
  var RE_PART_AREA = /(공장|사무동|사무실|창고|관리동|숙소동|기숙사|주택|건물|건평|연면적|대지|토지|임야|전|답)\s*([\d,]+(?:\.\d+)?)\s*평/g;
  function partsOf(t){
    var out = [], m, seen = {}; RE_PART_AREA.lastIndex = 0;
    while((m = RE_PART_AREA.exec(t)) && out.length < 4){
      if(m.index > 0 && /[가-힣]/.test(t.charAt(m.index - 1)) && !/^(?:사무동|공장|창고)$/.test(m[1])) continue;
      var k = m[1] + ' ' + m[2] + '평'; if(!seen[k]){ seen[k] = 1; out.push(k); }
    }
    return out;
  }
  function termsOf(t){
    var m = t.match(/현금\s*([\d,.]+\s*억(?:\s*[\d,]+\s*(?:천만|천|만))?)\s*[+＋]\s*교환/);
    if(m) return '현금 ' + m[1].replace(/\s+/g, '') + '+교환';
    m = t.match(/교환\s*희망\s*[:：]?\s*([가-힣·,\s]{2,16})/); if(m) return '교환 희망 ' + m[1].trim();
    return '';
  }
  function titleOf(l){
    var head = [];
    String(l.region || '').split(/\s+/).forEach(function(v){ if(v && head.indexOf(v) < 0 && !head.some(function(h){ return h.indexOf(v) > -1 || v.indexOf(h) > -1; })) head.push(v); });
    var jb = String(l.jibun || '').trim();
    if(jb){ jb.split(/\s+/).forEach(function(v){ if(head.indexOf(v) < 0) head.push(v); }); }
    var tail = [];
    if(l.parts && l.parts.length) tail.push(l.parts.slice(0, 2).join('·'));
    else if(l.kind) tail.push(l.kind + (l.area ? ' ' + l.area : ''));
    if(l.terms) tail.push(l.terms);
    else if(l.price) tail.push(l.price);
    return (head.join(' ') + (tail.length ? (head.length ? ' · ' : '') + tail.join(' · ') : '')).replace(RE_LABELS, ' ').replace(/\s+/g, ' ').trim();
  }

  /* 463 §2-2 — 매물 판별 3단(listing ≥50 · hold 25~49 · noise <25). 버리지 않는다 */
  var NOISE_WORDS = ['(광고)','수신거부','무료수신거부','080','주식','리딩','종목','코인','선물','대출한도','카드대출','보험','적금','금리',
    '인증번호','OTP','배송','택배','운송장','출금','입금','잔액','승인','결제','청첩장','부고','성인','도박','오늘의운세','이벤트 당첨'];
  var DEAL_WORDS = ['매매','매가','급매','교환','임대','전세','월세','분양','실투자금'];
  var KIND_WORDS = ['아파트','빌라','상가','근생','오피스텔','토지','공장','대지','건물','호실'];
  var BROKER_WORDS = ['주인','임차인','권리','승계','수수료','현장','임장'];
  function countIn(t, arr){ var n = 0; arr.forEach(function(w){ if(t.indexOf(w) > -1) n++; }); return n; }
  function verdict(text){
    var raw = String(text || ''), t = hardTextOf(clean(raw)), why = [], score = 0;
    if(/(?:[가-힣]{1,10}(?:리|동|읍|면)|산)\s*\d{1,5}-\d{1,5}/.test(t) || jibunMatch(t)){ score += 30; why.push('지번'); }
    else if(/[가-힣○]{1,8}(?:리|읍|면)(?=[\s,]|$)|[가-힣]{2,5}(?:시|군)\s/.test(t)){ score += 10; why.push('지역'); }
    if(/\d[\d,.]*\s*(?:평|㎡|m2|m²|평형)/.test(t)){ score += 20; why.push('면적'); }
    if(/\d[\d,.]*\s*(?:억|만원|천만|만)/.test(t)){ score += 20; why.push('금액'); }
    var dn = countIn(t, DEAL_WORDS); if(dn){ score += 15; why.push('매물어휘'); }
    if(countIn(t, KIND_WORDS) || hasKindNoun(t)){ score += 10; why.push('종류'); }
    if(countIn(t, BROKER_WORDS)){ score += 5; why.push('중개어휘'); }
    var hx = hardTextOf(raw).replace(/대출금|융자금/g, '대출');   /* 「대출금 27억」의 '출금'은 은행 알림이 아니다 */
    var noise = NOISE_WORDS.filter(function(w){ return (w === '(광고)' || w === '080' ? raw : hx).indexOf(w) > -1 && !(w === '080' && !/080[-\s]?\d{3}/.test(raw)); });
    if(noise.length && dn < 2) return { kind: 'noise', score: score, why: ['제외: ' + noise.slice(0, 2).join('·')] };
    var kind = score >= 50 ? 'listing' : score >= 25 ? 'hold' : 'noise';
    return { kind: kind, score: score, why: why, ad: noise.length ? true : undefined };
  }

  /* ══ 042 (2026-12-20) — 현업 은어 → 금액 칸 · 산식 게이트 · 사람 말 요약. 뜻의 정본은 listing/data/jargon-ko.json ══ */
  var AMT42 = '((?:[\\d,]+(?:\\.\\d+)?\\s*(?:억|천만|백만|만|천)\\s*)+)';
  function won42(s){      /* 「보증금 5천」「마피 3천」의 천은 천만 원이다(3,000원 아님) */
    s = String(s || ''); var m;
    if(!/[억만]/.test(s) && (m = s.match(/([\d,.]+)\s*천/))) return Math.round(parseFloat(m[1].replace(/,/g, '')) * 1e7);
    return wonNum(s);
  }
  function amt42(re, t){ var m = t.match(re); return m ? won42(m[1]) : null; }
  function re42(a, b){ return new RegExp(a + AMT42 + (b || '')); }
  function simpleLeases(raw){      /* 「201 500/35」「203 6000만원 전세」 — 만 원 단위 */
    var out = [];
    String(raw || '').split(/\r?\n/).forEach(function(v){
      var m = v.match(/^\s*(\d{3,4})\s*호?\s+([\d,]+)\s*\/\s*([\d,]+)\s*(?:만원|만)?\s*$/), n = function(x){ return +String(x).replace(/,/g, ''); };
      if(m){ out.push({ room: m[1] + '호', use: '', deposit: n(m[2]), rent: n(m[3]), mgmt: null }); return; }
      m = v.match(/^\s*(\d{3,4})\s*호?\s+(?:전세\s*)?([\d,.]+\s*(?:억(?:\s*[\d,]+\s*(?:천만|천|만))?|천만|천|만))\s*원?\s*(?:전세)?\s*$/);
      if(m && /전세/.test(v)) out.push({ room: m[1] + '호', use: '전세', deposit: Math.round(won42(m[2]) / 1e4), rent: 0, mgmt: null });
    });
    return out;
  }
  function slang042(raw, t, l, warn){
    var v, m, sp = (l.special || []).slice(), add = function(x){ if(sp.indexOf(x) < 0) sp.push(x); };
    /* 단위가 「천」 하나뿐인 보증금·융자·월세 */
    if(l.deposit > 0 && l.deposit < 1e6 && /(?:보증금|보증|보\))\s*[:：=]?\s*[\d,.]+\s*천/.test(t)) l.deposit *= 1e4;
    if(l.loan > 0 && l.loan < 1e6 && /(?:융자|대출|근저당)(?:금)?\s*[:：=]?\s*[\d,.]+\s*천/.test(t)) l.loan *= 1e4;
    if(l.monthly > 0 && l.monthly < 1e5 && /월(?:세)?\s*[:：=]?\s*[\d,.]+\s*천/.test(t)) l.monthly *= 1e4;
    if(/^보 /.test(l.price || '') && l.deposit) l.price = '보 ' + wonText(l.deposit) + (l.monthly ? ' / 월 ' + wonText(l.monthly) : '');
    /* 호실만 적은 임대 줄 */
    if(!l.leases){
      var sl = simpleLeases(raw);
      if(sl.length >= 2){
        l.leases = sl; l.leaseSum = leaseTotals(sl);
        l.deposit = sl.reduce(function(a, r){ return a + r.deposit; }, 0) * 1e4; l.monthly = sl.reduce(function(a, r){ return a + r.rent; }, 0) * 1e4;
        if(!l.sale){ l.price = '보 ' + wonText(l.deposit) + (l.monthly ? ' / 월 ' + wonText(l.monthly) : ''); if(/^(?:전세|월세)$/.test(l.type)) l.type = ''; }
      }
    }
    if(!l.zone && (m = t.match(/(자연녹지|생산녹지|보전녹지|계획관리|생산관리|보전관리)(?!지역)/))) l.zone = m[1] + '지역';
    /* 실투 · 갭 */
    var inv = l.invest || {};
    v = amt42(re42('(?:실\\s*투자금|실투금|실투|인수금)\\s*(?:은|는)?\\s*[:：=]?\\s*(?:약\\s*)?'), t);
    if(v == null) v = amt42(re42('(?:^|\\s)갭\\s*(?:투자)?\\s*(?:금액?|은|는)?\\s*[:：=]?\\s*'), t);
    if(v) inv.equity = v;
    if(Object.keys(inv).length) l.invest = inv;
    /* 안고 — 앞말이 융자·보증금이면 그 칸으로, 아니면 채우지 않고 확인 필요 */
    m = t.match(re42('(융자|대출|근저당|전세|보증금)?\\s*금?\\s*', '원?\\s*(?:을|를)?\\s*안고')) || t.match(re42('()안고\\s*'));
    if(m){
      var cv = won42(m[2]), ck = /융자|대출|근저당/.test(m[1] || '') ? '융자' : /전세|보증금/.test(m[1] || '') ? '보증금' : '미확인';
      l.carry = { won: cv, kind: ck };
      if(ck === '융자' && !l.loan) l.loan = cv;
      if(ck === '보증금' && !l.deposit) l.deposit = cv;
      if(ck === '미확인'){
        if(l.loan === cv) l.carry.kind = '융자'; else if(l.deposit === cv) l.carry.kind = '보증금';
        else warn.push('안고 ' + wonText(cv) + ' — 융자인지 전세·보증금인지 확인 필요');
        if(wonNum(l.price) === cv && !(l.sale && l.sale !== cv)){ l.price = ''; l.sale = null; l.salePrice = null; }
      }
    }
    /* 마피 · 무피 · 플피 — 분양가에서 빼거나 더한다 */
    v = amt42(re42('(?:마이너스\\s*(?:프리미엄|피)|마피)\\s*[:：=]?\\s*'), t); if(v == null) v = amt42(new RegExp(AMT42 + '마피'), t);
    if(v) l.premium = -v;
    else if(/무피/.test(t)) l.premium = 0;
    else if((v = amt42(re42('(?:플러스\\s*피|플피|프리미엄)\\s*[:：=]?\\s*'), t))) l.premium = v;
    else if(/마피/.test(t)) warn.push('마피 금액 확인 필요');
    if(l.premium != null && l.bunyangPrice && !l.sale){
      l.calcSale = l.bunyangPrice + l.premium; l.price = wonText(l.calcSale) + '(분양가' + (l.premium < 0 ? '−마피' : l.premium ? '+프리미엄' : '·무피') + ')';
      warn.push('매매가는 계산값(분양가 ' + wonText(l.bunyangPrice) + (l.premium ? (l.premium < 0 ? ' − 마피 ' : ' + 프리미엄 ') + wonText(Math.abs(l.premium)) : ' · 무피') + ') — 확인 필요');
    }
    /* 통매각 */
    if(/통\s*(?:매각|매매|건물\s*매)/.test(t)){
      add('통매각'); v = amt42(re42('통\\s*(?:매각|매매|건물\\s*매매?)\\s*[:：=]?\\s*'), t) || (l.price && !/^보 /.test(l.price) ? wonNum(l.price) : null);
      if(v && !l.sale){ l.sale = l.salePrice = v; l.price = wonText(v); }
      if(l.sale && !l.type) l.type = '매매';
    }
    /* 권리금 · 무권리 */
    if(/무\s*권리|권리금?\s*(?:없|무|0(?![\d.]))/.test(t)){ l.keyMoney = 0; add('무권리'); }
    else if((v = amt42(re42('(?:권리금|권리)\\s*[:：=]?\\s*'), t))) l.keyMoney = v;
    /* 임차권 · 전대 · 대물 */
    if((m = t.match(/임차권\s*(승계|양도|매매)?/)) && !/임차권\s*등기/.test(t)){ l.leaseTransfer = true; add('임차권 ' + (m[1] || '승계')); if(!l.sale && !l.type) l.type = '임대'; }
    if(/전대차|전대\s*(?:가능|조건|매물|합니다)/.test(t)){ add('전대'); warn.push('전대 — 임대인 동의 확인 필요'); }
    if((m = t.match(/(?:^|[^가-힣])(대물)(?!림)\s*(변제|조건|가능|교환)?/))){ l.exchange = ('대물 ' + (m[2] || '')).trim(); add(l.exchange); }
    if(sp.length) l.special = sp.slice(0, 8);
    if(/급매/.test(t)) l.urgent = true;
    /* 누가 쓴 글인가 — 「매수자·임차인 구함」은 파는(세놓는) 쪽 글이다 */
    var s = t.replace(/(?:매수자|매수인|매수\s*손님|임차인|세입자)\s*(?:을|를)?\s*(?:구|찾|모)[가-힣]*/g, ' ');
    if(/매수\s*(?:합니다|희망|원합|의뢰|구함)|삽니다|구합니다|구함|구해요|찾습니다|찾고\s*있/.test(s)){ l.dealSide = '매수'; if(!l.type) l.type = '매매'; warn.push('매수 글 — 적힌 금액은 매물 가격이 아니라 찾는 조건'); }
    else l.dealSide = (l.sale || l.bunyangPrice || l.carry || /매매|급매|교환|분양|매도/.test(l.type + t)) && !l.leaseTransfer ? '매도' : '';
  }
  function dep42(l){ return l.deposit != null ? l.deposit : (l.leaseSum && l.leaseSum.deposit != null ? l.leaseSum.deposit * 1e4 : null); }
  /* 산식 게이트 — 총매매가 ≈ 실투자금 + 융자 + 보증금 (허용 1% 또는 100만 원 중 큰 값). 칸 값은 고치지 않는다 */
  function gate042(l){
    var inv = l.invest || {}, sale = l.sale || l.calcSale || inv.reported || null, eq = inv.equity || null, loan = l.loan != null ? l.loan : null, dep = dep42(l), c = { saleOk: null, sale: sale, sum: null, why: '' }, w = '';
    if(!eq || !sale) c.why = eq ? '매매가 미확인 — 검산 보류' : '실투자금 표기 없음 — 검산 보류';
    else {
      var known = (loan || 0) + (dep || 0), calc = sale - known, tol = Math.max(sale * 0.01, 1e6), gap = calc - eq;
      c.sum = eq + known; c.calcEquity = calc;
      if(Math.abs(gap) <= tol){ c.saleOk = true; c.why = '매매가 = 실투자금 + 융자 + 보증금'; }
      else if(gap > 0 && (loan == null || dep == null)){ c.why = (loan == null && dep == null ? '융자·보증금' : loan == null ? '융자' : '보증금') + ' 미확인'; w = '실투자금 확인 필요: 표기 ' + wonText(eq) + ' · 매매가에서 확인된 금액을 빼면 ' + wonText(calc) + ' — ' + c.why; }
      else { c.saleOk = false; c.why = '실투자금 불일치: 표기 ' + wonText(eq) + ' ↔ 계산 ' + (calc < 0 ? '−' : '') + (wonText(Math.abs(calc)) || '0') + '(매매가−융자−보증금)'; w = c.why; }
    }
    l.checks = c;
    var ws = (l.warn || []).filter(function(x){ return !/^실투자금 (?:표기|불일치|확인 필요)/.test(x); }); if(w) ws.push(w);
    if(ws.length) l.warn = ws; else delete l.warn;
    return c;
  }
  function josa(w, a, b){ var ch = String(w).replace(/\([^)]*\)\s*$/, '').slice(-1), c = ch.charCodeAt(0) - 0xAC00; return w + (c >= 0 && c < 11172 ? (c % 28 ? a : b) : /[013678]/.test(ch) ? a : b); }
  /* 사람 말 요약 2~3문장 — 숫자는 전부 칸 값에서만 만든다 */
  function story042(l){
    var inv = l.invest || {}, dep = dep42(l), c = gate042(l), W = wonText, jr = String(l.jibun || '').split(' '), rg = String(l.region || ''), kind = l.kind || (l.road || l.jibun ? '부동산' : '매물'), where = [rg, l.jibun && rg.indexOf(l.jibun) < 0 ? (jr.length > 1 && rg.split(' ').pop() === jr[0] ? jr.slice(1).join(' ') : l.jibun) : '', l.building].filter(Boolean).join(' '), what = (where ? where + ' ' : '위치가 적혀 있지 않은 ') + kind, sale = l.sale || null, s = [], part = [];
    if(l.dealSide === '매수') return josa(what, '을', '를') + ' 찾는 매수 글입니다. ' + (l.price && !/^보 /.test(l.price) ? '찾는 금액은 ' + l.price.replace(/\s*\(.*$/, '') + '으로 적혀 있습니다.' : '찾는 금액은 미확인입니다.');
    var rent = /임대|월세|전세/.test(l.type || '');
    s.push(l.leaseTransfer ? what + '의 임차권을 넘기는 글입니다.' : /교환/.test(l.type || '') ? josa(what, '을', '를') + ' 교환하려는 글입니다.' : rent ? josa(what, '을', '를') + ' 세놓는 글입니다.'
      : l.dealSide === '매도' || sale ? josa(what, '을', '를') + ' ' + ((l.special || []).indexOf('통매각') >= 0 ? '통째로 ' : '') + (l.urgent ? '급매로 내놓은' : '파는') + ' 글입니다.' : what + ' 매물 글이고, 거래 종류는 미확인입니다.');
    if(l.calcSale && !sale) s.push('분양가 ' + W(l.bunyangPrice) + (l.premium ? (l.premium < 0 ? '에서 마피 ' + josa(W(-l.premium), '을', '를') + ' 빼면 ' : '에 프리미엄 ' + josa(W(l.premium), '을', '를') + ' 더하면 ') + W(l.calcSale) + '입니다(계산값).' : '에 웃돈 없이 나왔습니다.'));
    else if(rent || l.leaseTransfer){
      part = ['보증금 ' + (l.depositFree || dep === 0 ? '없음' : dep ? W(dep) : '미확인'), '월세 ' + (l.monthly ? W(l.monthly) : /전세/.test(l.type) ? '없음' : '미확인')]; if(l.keyMoney) part.push('권리금 ' + W(l.keyMoney));
      s.push('조건은 ' + part.join(', ') + '입니다.');
    } else {
      if(l.loan) part.push('융자 ' + W(l.loan)); if(dep) part.push('보증금 ' + W(dep));
      var head = sale ? '매매가 ' + W(sale) : l.bunyangPrice ? '분양가 ' + W(l.bunyangPrice) : '';
      if(sale && part.length && inv.equity && c.saleOk) s.push(head + '에 ' + josa(part.join('과 '), '을', '를') + ' 안으면 실제 들어가는 돈은 ' + W(inv.equity) + '입니다.');
      else {
        s.push(head ? head + (part.length ? '에 ' + josa(part.join(', '), '이', '가') + ' 있습니다.' : '에 나왔습니다.') : '매매가는 미확인입니다' + (part.length ? '(' + part.join(', ') + ').' : '.'));
        if(inv.equity) s.push('실투자금은 ' + W(inv.equity) + '으로 적혀 있으나 ' + (c.saleOk === false ? '계산과 달라 확인이 필요합니다.' : '검산할 금액이 빠져 확인이 필요합니다.'));
      }
      if(l.monthly && s.length < 3) s.push('월세는 ' + W(l.monthly) + (l.leases && l.leases.length > 1 ? ' 들어옵니다(' + l.leases.filter(function(r){ return !r.income; }).length + '개 호실 합계).' : ' 들어옵니다.'));
    }
    var ex = (l.special || []).filter(function(x){ return /무권리|대물|전대|교환가능|융자 무|명도|즉시|대출승계/.test(x); }).slice(0, 3);
    if(ex.length && s.length < 3) s.push('원문에 적힌 조건은 ' + ex.join('·') + '입니다.');
    return s.slice(0, 3).join(' ');
  }
  function short042(l){
    var dep = dep42(l), inv = l.invest || {}, a = [l.region, l.kind, l.dealSide === '매수' ? '매수 희망' : l.leaseTransfer ? '임차권' : l.type].filter(Boolean).join(' '), p = [];
    if(l.sale) p.push(wonText(l.sale)); else if(l.calcSale) p.push(wonText(l.calcSale) + '(계산)');
    if(l.loan) p.push('융자 ' + wonText(l.loan)); if(dep) p.push('보 ' + wonText(dep)); if(l.monthly) p.push('월 ' + wonText(l.monthly)); if(inv.equity) p.push('실투 ' + wonText(inv.equity));
    var o = a; p.forEach(function(x){ if((o + ' · ' + x).length <= 60) o += (o ? ' · ' : '') + x; }); return o.slice(0, 60);
  }
  /* 요약 글에 칸에 없는 금액이 있으면 그 금액들을 돌려준다(없으면 빈 배열) */
  function sumCheck042(text, l){
    var inv = l.invest || {}, mp = l.marketPyeong || {}, ok = [l.sale, l.salePrice, l.calcSale, l.loan, dep42(l), l.deposit, l.monthly, l.keyMoney, l.premium, l.bunyangPrice, l.pyeongPrice, l.mgmt, l.carry && l.carry.won, inv.equity, inv.appraisal, inv.reported, inv.monthlyInterest, mp.min, mp.max, l.price ? wonNum(l.price) : null].concat(l.leaseNow ? [l.leaseNow.deposit * 1e4, l.leaseNow.rent * 1e4] : []);
    (l.leases || []).forEach(function(r){ ok.push(r.deposit * 1e4, r.rent * 1e4, (r.mgmt || 0) * 1e4); });
    ok = ok.filter(function(v){ return v != null && isFinite(v); }).map(function(v){ return Math.round(Math.abs(v) / 1e4); });
    return (String(text || '').match(/[\d,]+(?:\.\d+)?\s*억(?:\s*[\d,]+(?:\.\d+)?\s*(?:천만|백만|천|만))?|[\d,]+(?:\.\d+)?\s*(?:천만|백만|천|만)/g) || []).filter(function(x){ return ok.indexOf(Math.round(won42(x) / 1e4)) < 0; });
  }
  /* 마지막 손질 — 규칙 정리와 AI 정리가 같은 문을 지난다. AI 요약에 칸과 다른 금액이 있으면 칸 값으로 만든 문장으로 바꾼다 */
  function finish042(l, aiText){
    gate042(l); var own = story042(l), bad = aiText ? sumCheck042(aiText, l) : [];
    l.summaryText = aiText && !bad.length && l.checks.saleOk !== false ? String(aiText).trim() : own;   /* 숫자가 안 맞는 매물은 AI 문장이 단정하지 못하게 한다 */ l.summaryShort = short042(l);
    if(bad.length){ (l.warn = l.warn || []).push('요약 금액 확인 필요: ' + bad.join(', ') + ' — 칸에 없는 금액이라 칸 값으로 다시 썼습니다'); l.checks.summaryOk = false; } else l.checks.summaryOk = true;
    return l;
  }
  /* 매물장 자료(만 원) → 같은 문장 */
  function fromListing042(x, calc){
    var p = x.price || {}, w = function(v){ return v === null || v === undefined || v === '' || !isFinite(v) ? null : Math.round(Number(v) * 1e4); }, dep = calc && calc.dep != null ? calc.dep : p.deposit, rent = calc && calc.month != null ? calc.month : p.rent;
    return { region: String(x.address || '').replace(/\s*\([^)]*\)/g, '').trim(), building: /빌딩|타워|상가|프라자|플라자|센터|스테이션/.test(x.title || '') && String(x.title).length <= 14 && String(x.address || '').indexOf(x.title) < 0 ? x.title : '', kind: x.type || '', type: x.deal || '', dealSide: x.dealSide || (/매매|교환|분양/.test(x.deal || '') ? '매도' : ''),
      sale: /임대|월세|전세/.test(x.deal || '') ? null : w(p.sale), loan: w(p.loanAmount), deposit: w(dep), monthly: w(rent), invest: p.realInvest ? { equity: w(p.realInvest) } : {}, leases: x.leases, price: '' };
  }

  var parseOne0 = parseOne;
  parseOne = function(text, src, from, when){
    var l = parseOne0(text, src, from, when), raw = String(text || ''), t = clean(raw), warn = [];
    /* 11 — 본문에 번호가 없으면 출처 줄·괄호 안 번호로 연락 칸을 채운다(출처 이름은 그대로) */
    if(!l.phone){ var fp = normPhone((String(from || '').match(/\(?\s*(0\d[\d\s-]{7,12}\d)\s*\)?/) || [])[1]); if(fp) l.phone = fp; }
    else l.phone = normPhone(l.phone) || l.phone;
    /* 17 — 「506-47·46·33」 붙여쓰기 다필지 */
    if(!l.parcels && l.jibun){
      var pm = t.match(/(\d{1,5})-(\d{1,5})((?:\s*·\s*\d{1,5}){1,20})/);
      if(pm){ var pp = [pm[1] + '-' + pm[2]]; pm[3].split('·').forEach(function(v){ v = v.trim(); if(v) pp.push(pm[1] + '-' + v); });
        if(pp.length > 1){ l.parcels = pp; if(!l.parcelCount) l.parcelCount = pp.length; } }
    }
    var parts = partsOf(t); if(parts.length) l.parts = parts;
    var terms = termsOf(t); if(terms) l.terms = terms;
    /* 15·16 — 호실 임대표 + 부수 수익 + 합계(원문 표기와 다르면 경고 줄만) */
    var ls = leasesOf(raw);
    if(ls.filter(function(x){ return !x.income; }).length >= 2){
      l.leases = ls; var tot = leaseTotals(ls); l.leaseSum = tot;
      var st = { deposit: manStated(/보증금\s*(?:합계|총)?\s*[:：]?\s*([\d,.]+\s*(?:억|천만|만)?(?:\s*[\d,]+\s*(?:천|만))?)\s*(?:만원|원)?/, t),
                 rent: manStated(/월세\s*(?:합계|총)?\s*[:：]?\s*([\d,.]+)\s*만/, t), mgmt: manStated(/관리비\s*(?:합계|총)?\s*[:：]?\s*([\d,.]+)\s*만/, t) };
      l.leaseStated = st;
      if(st.deposit != null && st.deposit !== tot.deposit) warn.push('보증금 표기 ' + fmtMan(st.deposit) + ' ↔ 계산 ' + fmtMan(tot.deposit));
      if(st.rent != null && st.rent !== tot.month) warn.push('월세 표기 ' + fmtMan(st.rent) + ' ↔ 계산 ' + fmtMan(tot.month) + (tot.income ? '(부수 수익 ' + fmtMan(tot.income) + ' 포함)' : ''));
      if(st.mgmt != null && st.mgmt !== tot.mgmt) warn.push('관리비 표기 ' + fmtMan(st.mgmt) + ' ↔ 계산 ' + fmtMan(tot.mgmt));
      if(st.mgmt != null) l.mgmt = st.mgmt * 1e4;
    }
    /* 건물 사실 */
    var f = {}, m;
    if((m = t.match(/승강기\s*(\d{1,2})\s*대/))) f.lift = +m[1];
    if((m = t.match(/주차\s*(\d{1,4})\s*대/))) f.parking = +m[1];
    if((m = t.match(/(19|20)(\d{2})\s*[.\-년]\s*(\d{1,2})\s*월?\s*준공/))) f.built = m[1] + m[2] + '-' + ('0' + m[3]).slice(-2);
    if((m = t.match(/(철골철근콘크리트|철근콘크리트|철골조|철골|조적조|목조|경량철골)/))) f.structure = m[1];
    if((m = t.match(/공시지가\s*[:：]?\s*([\d,.]+\s*억(?:\s*[\d,]+\s*(?:천만|천|만))?)/))) f.officialPrice = wonNum(m[1]);
    if(Object.keys(f).length) l.facts = f;
    /* 투자 숫자 — 원문 그대로 두고, 계산과 다르면 경고 줄 */
    var inv = {};
    if((m = t.match(/(?:신고가?|신고)\s*[:：]?\s*([\d,.]+\s*억(?:\s*[\d,]+\s*(?:천만|천|만))?)/))) inv.reported = wonNum(m[1]);
    if((m = t.match(/감정가?\s*[:：]?\s*([\d,.]+\s*억(?:\s*[\d,]+\s*(?:천만|천|만))?)/))) inv.appraisal = wonNum(m[1]);
    if((m = t.match(/(?:실투자금|인수금)\s*[:：]?\s*([\d,.]+\s*억(?:\s*[\d,]+\s*(?:천만|천|만))?)/))) inv.equity = wonNum(m[1]);
    if((m = t.match(/월\s*이자\s*[:：]?\s*([\d,.]+)\s*만/))) inv.monthlyInterest = manOf(m[1]) * 1e4;
    if((m = t.match(/(?:대출금?|융자금?)\s*[\d,.억천만\s]+\(\s*(?:[가-힣]*\s*)?([\d.]+)\s*%/))) inv.rate = parseFloat(m[1]);
    if(Object.keys(inv).length){
      l.invest = inv;
      var base = l.sale || inv.reported;
      if(inv.monthlyInterest && inv.rate && l.loan){ var mi = Math.round(l.loan * inv.rate / 100 / 12); if(Math.abs(mi - inv.monthlyInterest) >= 1e5) warn.push('월이자 표기 ' + wonText(inv.monthlyInterest) + ' ↔ 계산(' + inv.rate + '%) ' + wonText(mi)); }
      if(!l.price && inv.reported){ l.price = wonText(inv.reported); }
    }
    if((m = t.match(/(대산항|[가-힣]{2,8}역|[가-힣]{2,8}항)\s*인접[^\n]{0,80}/)) && /배후|밀집|인접/.test(m[0])) l.behind = m[0].trim();
    /* 18 — 매매가 라벨 뒤에 금액이 바로 붙지 않으면(12자 넘게 떨어짐) 엮지 않고 확인 필요 */
    if(/(?:매매가|매가)\s*[:：=]?/.test(t) && !l.salePrice && !l.sale && !/(?:매매가|매가)\s*[:：=]?\s*.{0,12}?\d[\d,.]*\s*억/.test(t)) warn.push('매매가 확인 필요(라벨과 금액이 떨어져 있음)');
    if(l.warn && l.warn.length) warn = l.warn.concat(warn);   /* 042 — 앞 단계(평당가) 경고를 덮어쓰지 않는다 */
    slang042(raw, t, l, warn);
    if(warn.length) l.warn = warn;
    finish042(l);
    l.title = titleOf(l);
    /* 19 — 가격·지역·종류 중 2칸 이상 비면 버리지 않고 보류 */
    var empty = [l.price, l.region, l.kind].filter(function(v){ return !v; }).length;
    l.status = empty >= 2 ? 'hold' : 'ok';
    return l;
  };

  /* ══ 049 (2026-12-21) — listing2 149건 재처리: 주소·지역·가격·면적·지목·링크·제목 ══════════════
     · addr/jibun : '동/리 + 번지'(산 포함). 공백·구두점·붙여쓰기·ㅡ/_ 를 살펴 읽는다.
     · region     : 시도 + 시군구 + 읍면 + 동리. 문장 조각·다른 물건의 지역을 섞지 않는다.
     · price      : 매매가/매가/급매가/호가/교환가 등 '파는 값'을 우선. 융자·보증금·월세·공시지가·감정가·시세는 뺀다.
     · area       : 원문 첫 면적 표기 그대로(만·쉼표소수 정규화). 없으면 빈칸.
     · kind       : 원문의 지목·종류(지목 과수원, 임39347평→임야 등) 우선, 추측 금지.
     · url        : 원문 첫 http(s) 주소.
     원칙: 원문에 없는 값은 빈칸 — 지어내지 않는다. */
  var SIDO049 = { '서울특별시':'서울','부산광역시':'부산','대구광역시':'대구','인천광역시':'인천','광주광역시':'광주','대전광역시':'대전','울산광역시':'울산','세종특별자치시':'세종',
    '경기도':'경기','강원특별자치도':'강원','강원도':'강원','충청북도':'충북','충청남도':'충남','전북특별자치도':'전북','전라북도':'전북','전라남도':'전남','경상북도':'경북','경상남도':'경남','제주특별자치도':'제주','제주도':'제주',
    '서울시':'서울','부산시':'부산','대구시':'대구','인천시':'인천','대전시':'대전','울산시':'울산','세종시':'세종' };
  var SIDO_KEYS049 = Object.keys(SIDO049).sort(function(a, b){ return b.length - a.length; });
  var SIDO_ALT049 = '서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주';
  var LEX_CITY049 = ['수원','성남','용인','안산','고양','화성','평택','파주','김포','하남','양주','포천','오산','시흥','이천','안성','의정부','남양주','구리','군포','과천','여주','동두천',
    '춘천','원주','강릉','속초','동해','삼척','태백','청주','충주','제천','천안','공주','아산','서산','당진','논산','계룡',
    '전주','군산','익산','정읍','남원','김제','목포','여수','순천','나주','광양','포항','경주','김천','안동','구미','영주','상주','문경','제주','서귀포',
    '홍천','횡성','평창','정선','철원','화천','양구','인제','양양','가평','양평','연천','영월',
    '태안','예산','홍성','보령','서천','부여','청양','금산','옥천','영동','보은','증평','진천','음성','괴산','단양',
    '완주','진안','무주','장수','임실','순창','고창','부안','장성','담양','곡성','구례','고흥','보성','화순','장흥','강진','해남','영암','무안','함평','영광','완도','진도','신안',
    '의성','청송','영양','영덕','청도','고령','성주','칠곡','예천','봉화','울진','울릉',
    '함안','창녕','남해','하동','산청','함양','거창','합천','의령','창원','진주','사천','통영','거제','밀양','양산','김해'];
  var LEX_CITY049_SET = {}; LEX_CITY049.forEach(function(n){ LEX_CITY049_SET[n] = 1; });

  var BAD_DONG049 = /^(?:자동|행동|운동|노동|공동|부동|활동|작동|진동|감동|제동|대동|소동|파동|유동|변동|반동|출동|충동|시동|고동|신동|초급매부동|어떠부동|매부동)$/;
  var BAD_RI049 = /^(?:관리|계획관리|생산관리|보전관리|일반관리|자연관리|처리|정리|수리|유리|거리|자리|마트할자리|사리|대리|요리|물리|심리|논리|권리|승리|조리|머리|허리|고리|꼬리|미리|우리|저리|그리|도리|나리|노리|무리|연리|분리|법리|원리|금리|서리|마무리|지리|드리|내리|들어|자리)$/;
  var BAD_GU049 = /^(?:건물구|임대구|토지구|번출구|출구|입구|연구|전구|도구|창구|기구|지구|학구|본구|말구|화구|사구|상구|하구)$/;
  var BAD_EUP_SUFFIX049 = /(?:시면|하면|되면|으면|이면|다면|라면|면서|나면|려면|때면|거면|오면|어면|주시면|봐주시면|주신다면|한다면|보시면|드시면|사시면|가시면|오시면|있으시면|없으시면|화면|측면|전면|후면|단면|표면|계면|절면|주면|도면)$/;
  var BAD_SIGUN_SUFFIX049 = /(?:있으시|없으시|하시|되시|보시|오시|가시|나시|내시|드리시|받으시|으시|영업시|오폐시|용현시|주택시|빠른시|롯데시|도시|시시|리시)$/;
  var BAD_SIGUN_EXACT049 = /^(?:도시|회사|주시|보내주시|확인해보시|안내드리|헤리|노인시|즉시|제시|항시|임시|수시|상시|일시|잠시|당시|평시|비상시|수도시)$/;

  function scanNorm049(t){
    var s = String(t || '').replace(/\r/g, ' ').replace(/\n/g, ' ');
    SIDO_KEYS049.forEach(function(k){ s = s.split(k).join(SIDO049[k]); });
    s = s.replace(/(동|리|읍|면|가)\s*[ㅡ—–_]\s*(?=\d)/g, '$1 ');
    s = s.replace(/(\d)\s*[ㅡ—–_~]\s*(?=\d)/g, '$1-');
    s = s.replace(/([가-힣])\s*-\s*(?=\d)/g, '$1 ');
    s = s.replace(/(동|리)\s*(산\s*\d)/g, '$1 $2');
    s = s.replace(/(동|리|가|읍|면)[.,:;·•※●○()\[\]{}]+(?=\s*(?:산\s*)?\d)/g, '$1 ');
    s = s.replace(/(시|군|구|읍|면)\s*[.,·]\s*(?=[가-힣]{1,5}(?:동|리|읍|면|시|군|구))/g, '$1 ');
    return s.replace(/\s+/g, ' ').trim();
  }
  function okSigun049(tok){
    if(!tok || tok.length < 2) return false;
    if(!/(?:시|군)$/.test(tok)) return false;
    if(BAD_SIGUN_EXACT049.test(tok) || BAD_SIGUN_SUFFIX049.test(tok)) return false;
    if(/^[가-힣]{1,4}$/.test(tok.replace(/(?:시|군)$/, '')) === false) return false;
    return true;
  }
  function okGu049(tok){
    if(!tok || tok.length < 2) return false;
    if(!/구$/.test(tok)) return false;
    if(BAD_GU049.test(tok)) return false;
    if(/(?:가구|세대)$/.test(tok)) return false;   /* 여가구·세대구 */
    return true;
  }
  function splitEup049(tok){
    if(!tok) return null;
    if(tok.length > 4 && /(?:읍|면)$/.test(tok)){
      var m = tok.match(/^([가-힣]{2,3}?)([가-힣]{1,3}(?:읍|면))$/);
      if(m && LEX_CITY049_SET[m[1]]) return { prefix: m[1], eup: m[2] };
    }
    return { prefix: '', eup: tok };
  }
  function okEup049(tok){
    if(!tok || tok.length < 2) return false;
    if(!/(?:읍|면)$/.test(tok)) return false;
    if(BAD_EUP_SUFFIX049.test(tok)) return false;
    return true;
  }
  function splitDong049(tok){
    if(!tok) return { dong:'', prefix:'' };
    if(/\d가$/.test(tok)) return { dong: tok, prefix: '' };
    if(tok.length > 4){
      var m = tok.match(/^([가-힣]{2,3}?)(?:외|및|과|와|,)([가-힣]{1,3}(?:동|리))$/);
      if(m) return { dong: m[2], prefix: m[1] };
    }
    return { dong: tok, prefix: '' };
  }
  function okDong049(tok){
    if(!tok || tok.length < 2) return false;
    if(BAD_DONG049.test(tok)) return false;
    if(BAD_RI049.test(tok)) return false;
    if(/리$/.test(tok) && /(?:거리|자리)$/.test(tok) && tok.length > 2) return false;
    if(!/(?:동|리)$|\d가$/.test(tok)) return false;
    return true;
  }
  var AFTER_TOK_OK049 = /^(?:$|[^가-힣]|도|는|은|이|가|에|의|을|를|만|과|와|쪽|앞|뒤|옆|역|시|읍|면|동|리|토지|아파트|오피스텔|빌라|상가|주택|건물|빌딩|땅|대|외|및|에는|에도|에서|부터|까지|입니다|이요|요|ㅋ|에다|한다|한다는|이라는|라고)/;
  function tokTailOk049(s, endIdx, isEup){
    var rest = s.slice(endIdx);
    if(!rest) return true;
    if(/^\d/.test(rest)){
      if(/^\d{1,2}(?:\.\d{1,2})?\s*(?:층|호|실|세대|평)/.test(rest)) return false;   /* 사무동1.2층 */
      return true;
    }
    if(/^로|^길/.test(rest)) return false;   /* 무수동로 같은 도로명 */
    if(/^[가-힣]/.test(rest)){
      if(isEup && /^(?:토지|아파트|오피스텔|빌라|상가|주택|건물|빌딩|땅)/.test(rest)) return true;
      return AFTER_TOK_OK049.test(rest);
    }
    return true;
  }
  function escRe049(v){ return String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  var SEP049 = '[\\s.,:;·•※●○■▶▷\\[\\]{}<>]*';
  var RE_ADDR049 = new RegExp(
    '(?:^|[^가-힣])' +
    '(?:(' + SIDO_ALT049 + ')\\s*)?' +
    '(?:([가-힣]{1,4}(?:시|군))\\s*)?' +
    '(?:([가-힣]{1,4}구)\\s*)?' +
    '(?:([가-힣]{1,4}(?:읍|면))\\s*)?' +
    '([가-힣]{1,5}\\d{1,2}가|[가-힣]{1,5}?(?:동|리))' +
    SEP049 + '\\s*' +
    '(?:(?:임야|대지|잡종지|과수원|창고용지|공장용지|임|전|답|대|잡|과|창|공|묘|유|천|구거|철|학교|주차장|공원|하천|제방|농지)\\s+)?' +
    '(산\\s*)?' +
    '(\\d{1,5}(?:\\s*-\\s*\\d{1,5})?)' +
    '(?:\\s*(번지|번))?'
  , 'g');
  var FORBID_AFTER049 = /^,\d{3}\s*(?:평|㎡|m2|m²|제곱)|^(?:\.\d+)?\s*(?:억|천만|만원?(?![가-힣])|필지|필(?![가-힣])|세대|가구|개(?![가-힣])|대(?![가-힣])|명(?![가-힣])|분(?![가-힣])|층|호|평|㎡|m2|m²|제곱미터|%|년(?![가-힣])|월(?![가-힣])|일(?![가-힣])|원(?![가-힣])|억|천(?![가-힣])|배(?![가-힣])|차(?![가-힣])|회(?![가-힣])|칸|실(?![가-힣])|룸|번째|프로|퍼센트|~|∼)/;
  var DONE_BEFORE049 = /(?:매매|거래|계약)\s*완료[.:]?\s*$/;

  function collectAddr049(s){
    var out = [], m, re = new RegExp(RE_ADDR049.source, 'g');
    while((m = re.exec(s))){
      var lead = m.index === 0 ? 0 : 1;
      var core = m[0].slice(lead), coreIdx = m.index + lead;
      var sido = m[1] || '', sigun = m[2] || '', gu = m[3] || '', eup = m[4] || '', dongRaw = m[5] || '', san = !!m[6], bun = (m[7] || '').replace(/\s+/g, '').replace(/~/g, '-'), suf = m[8] || '';
      if(sigun && !okSigun049(sigun)) continue;
      if(gu && !okGu049(gu)) continue;
      var epre = '';
      if(eup){ if(!okEup049(eup)) continue; var se = splitEup049(eup); epre = se.prefix; eup = se.eup; }
      var sd = splitDong049(dongRaw); dongRaw = sd.dong; var dpre = sd.prefix;
      if(!okDong049(dongRaw)) continue;
      var after = s.slice(coreIdx + core.length);
      if(FORBID_AFTER049.test(after)) continue;
      if(/^\.\d{1,2}(?:층|호|실|세대|평)/.test(after)) continue;
      if(suf && /^번지(?:공인|중개|부동산|네트워크|카페)/.test(after)) continue;   /* 「1번지공인중개사」 같은 상호 */
      var prev = s.slice(Math.max(0, coreIdx - 14), coreIdx);
      if(DONE_BEFORE049.test(prev)) continue;
      var commaFollow = /^\s*[,·]\s*\d|^\.\d/.test(after);
      var score = 0;
      if(suf) score += 5;
      if(/-/.test(bun)) score += 3;
      if(san) score += 1;
      if(commaFollow) score += 3;
      if(sido || sigun || gu || eup) score += 2;
      if(dpre) score += 1;
      if(coreIdx < 140) score += 2; else if(coreIdx < 280) score += 1;
      out.push({ idx: coreIdx, end: coreIdx + core.length, core: core, sido: sido, sigun: sigun, gu: gu, eup: eup, epre: epre,
        dong: dongRaw, dprefix: dpre, san: san, bun: bun, suf: suf, score: score, after: after });
    }
    return out;
  }
  function parcels049(s, c){
    var tail = s.slice(c.end, c.end + 90), out = [c.bun];
    var base = c.bun.indexOf('-') > 0 ? c.bun.split('-')[0] + '-' : null;
    var rest = tail.replace(/^\s*(?:번지|번)?\s*/, ''), pos = 0, guard = 0;
    while(guard++ < 40){
      var chunk = rest.slice(pos);
      var m2 = chunk.match(/^([,·.]\s*|\s+[,·.]\s*)?(\d{1,5}(?:-\d{1,5})?)/);
      if(!m2) break;
      if(!/[,·.]/.test(m2[1] || '')) break;
      var v = m2[2];
      pos += m2[0].length;
      var nxt = rest.slice(pos, pos + 3);
      if(/^\s*호/.test(nxt)) break;
      if(/^\d{3,4}$/.test(v) && /^호/.test(nxt)) continue;
      if(/^\d{1,5}$/.test(v) && base) v = base + v;
      if(out.indexOf(v) < 0) out.push(v);
      if(out.length >= 30) break;
    }
    return out;
  }
  function lookbackRegion049(c, s){
    /* 같은 동 이름이 본문 앞쪽에서 시군구와 붙어 있으면 그 행정구역을 쓴다(예: *공주시 검상동 … 검상동82-1) */
    if(c.sigun || c.gu || c.eup) return null;
    var pre = s.slice(0, c.idx);
    var rx = new RegExp('(?:^|[^가-힣])' + '(?:(' + SIDO_ALT049 + ')\\s*)?' + '(?:([가-힣]{1,4}(?:시|군))\\s*)?' + '(?:([가-힣]{1,4}구)\\s*)?' + escRe049(c.dong) + '(?![가-힣])', 'g');
    var mm, last = null;
    while((mm = rx.exec(pre))){ if(mm[1] || mm[2] || mm[3]) last = mm; }
    if(last) return { sido: last[1] || '', sigun: last[2] || '', gu: last[3] || '' };
    return null;
  }
  function regionFromCand049(c, s){
    var before = s.slice(Math.max(0, c.idx - 26), c.idx);
    var toks = before.split(/[\s,;:·•\/()\[\]{}<>]+/).filter(Boolean);
    var sido = c.sido || '', sigun = c.sigun || '', gu = c.gu || '', eup = c.eup || '', dong = c.dong || '', dpre = c.dprefix || '', epre = c.epre || '';
    var ctx = toks;
    if(!sido){
      for(var i = toks.length - 1; i >= 0; i--){
        if(new RegExp('^(' + SIDO_ALT049 + ')$').test(toks[i])){ sido = toks[i]; ctx = toks.slice(i + 1); break; }
        if(/^\d/.test(toks[i])) break;
      }
    }
    if(epre){ if(!sigun) sigun = epre; }
    var ctxPrev = ctx.length ? ctx[ctx.length - 1].replace(/[^가-힣]/g, '') : '';
    var cityPrev = (ctxPrev.length >= 2 && ctxPrev.length <= 4 && ctxPrev !== sido && LEX_CITY049_SET[ctxPrev]) ? ctxPrev : '';
    if(cityPrev && !sigun && eup) sigun = cityPrev;
    if(!sigun && !gu && !eup){
      var lb = lookbackRegion049(c, s);
      if(lb){ if(!sido && lb.sido) sido = lb.sido; if(lb.sigun) sigun = lb.sigun; if(lb.gu) gu = lb.gu; }
    }
    if(cityPrev && !sigun && !eup) sigun = cityPrev;
    if(!sigun && !gu && !eup && !dpre && !cityPrev && ctxPrev && ctxPrev !== sido && ctxPrev.length <= 4 && !hasRealtyWord(ctxPrev) && !BAD_EUP_SUFFIX049.test(ctxPrev)) sigun = '';
    var GU_SHORT049 = /^(?:강서|강남|강동|강북|서초|송파|노원|마포|용산|성동|광진|동대문|중랑|성북|도봉|은평|서대문|관악|구로|금천|영등포|동작|양천|종로|중구|미추홀|남동|부평|계양|연수|수영|사상|사하|해운대|기장|금정|동래|북구|달서|유성|대덕|수성|달성|일산|분당|덕양|권선|영통|팔달|장안|처인|기흥|수지|상록|단원)$/;
    var out = [sido, sigun, gu, eup].filter(Boolean);
    if(dpre && out.indexOf(dpre) < 0 && dpre !== sido && dpre !== sigun) out.push(GU_SHORT049.test(dpre) ? dpre + '구' : dpre);
    out.push(dong);
    return out.join(' ').replace(/\s+/g, ' ').trim();
  }
  var RE_REGION049 = new RegExp(
    '(?:^|[^가-힣])' +
    '(?:(' + SIDO_ALT049 + ')\\s*)?' +
    '(?:([가-힣]{1,4}(?:시|군))\\s*)?' +
    '(?:([가-힣]{1,4}구)\\s*)?' +
    '(?:' +
      '(?:([가-힣]{1,4}(?:읍|면))(?:\\s*([가-힣]{1,5}\\d{1,2}가|[가-힣]{1,5}?(?:동|리)))?)' +
      '|' +
      '([가-힣]{1,5}\\d{1,2}가|[가-힣]{1,5}?(?:동|리))' +
    ')'
  , 'g');
  function lexCity049(s){
    var best = null;
    for(var i = 0; i < LEX_CITY049.length; i++){
      var n = LEX_CITY049[i];
      var rx = new RegExp('(?:^|[^가-힣])' + n + '(?=[^가-힣]|$|토지|아파트|오피스텔|빌라|상가|주택|건물|빌딩|역|읍|면|동|리|시|군|구|\\d)');
      var mm = rx.exec(s);
      if(mm && mm.index < 160){
        var afterLex = s.slice(mm.index + mm[0].length, mm.index + mm[0].length + 6);
        if(/^\s*[:：]/.test(afterLex)) continue;   /* 「매수 예산: 100억」 */
        if(!best || mm.index < best.index) best = { name: n, index: mm.index };
      }
    }
    return best;
  }
  function regionOnlyInfo049(s){
    var re = new RegExp(RE_REGION049.source, 'g'), m;
    while((m = re.exec(s))){
      var lead = m.index === 0 ? 0 : 1, coreIdx = m.index + lead;
      var sido = m[1] || '', sigun = m[2] || '', gu = m[3] || '', eup = m[4] || '', dongRaw = m[5] || m[6] || '';
      if(sigun && !okSigun049(sigun)) continue;
      if(gu && !okGu049(gu)) continue;
      var epre = '';
      if(eup){
        if(!okEup049(eup)) continue;
        var se = splitEup049(eup); epre = se.prefix; eup = se.eup;
      }
      var sd = splitDong049(dongRaw); dongRaw = sd.dong;
      if(dongRaw && !okDong049(dongRaw)) continue;
      var coreLen = m[0].length - lead, restAfter = s.slice(coreIdx + coreLen);
      if(dongRaw){
        if(!sido && !sigun && !gu && !eup && /리$/.test(dongRaw) && dongRaw.length > 3) continue;
        if(!tokTailOk049(s, coreIdx + coreLen, false)) continue;
      }
      if(eup){
        var posE = coreLen - restAfter.length; /* not used */
        var afterEup = '';
        var idxE = m[0].slice(lead).indexOf(eup);
        if(idxE >= 0) afterEup = m[0].slice(lead).slice(idxE + eup.length) + restAfter;
        if(afterEup && /^[가-힣]/.test(afterEup) && !/^(?:토지|아파트|오피스텔|빌라|상가|주택|건물|빌딩|땅)/.test(afterEup)) continue;
      }
      if(!dongRaw && !eup && !gu) continue;
      var c = { idx: coreIdx, sido: sido, sigun: sigun, gu: gu, eup: eup, dong: dongRaw, dprefix: sd.prefix, epre: epre };
      var rn = regionFromCand049(c, s);
      var lx = lexCity049(s);
      if(lx && lx.index < coreIdx - 2 && rn.indexOf(lx.name) < 0 && !sido && !sigun && !gu && !eup) return { name: lx.name, idx: lx.index };
      return { name: rn, idx: coreIdx };
    }
    /* 동리 없이 시군구만 남는 경우(도로명 주소: 경기 용인시 수지구 죽전로 176) */
    var re2 = new RegExp('(?:^|[^가-힣])' + '(?:(' + SIDO_ALT049 + ')\\s*)?' + '(?:([가-힣]{1,4}(?:시|군))\\s*)?' + '([가-힣]{1,4}구)(?![가-힣])', 'g'), m2;
    while((m2 = re2.exec(s))){
      var s2 = m2[1] || '', g2 = m2[3] || '', sgs = m2[2] || '';
      if(sgs && !okSigun049(sgs)) continue;
      if(g2 && !okGu049(g2)) continue;
      if(!s2 && !sgs) continue;
      var parts = [s2, sgs, g2].filter(Boolean);
      return { name: parts.join(' ').trim(), idx: m2.index };
    }
    var re3 = new RegExp('(?:^|[^가-힣])' + '(?:(' + SIDO_ALT049 + ')\\s*)?' + '([가-힣]{1,4}(?:시|군))(?![가-힣])', 'g'), m3;
    while((m3 = re3.exec(s))){
      var s3 = m3[1] || '', sg3 = m3[2] || '';
      if(!okSigun049(sg3)) continue;
      return { name: [s3, sg3].filter(Boolean).join(' '), idx: m3.index };
    }
    return { name: '', idx: 1e9 };
  }
  function regionOnly049(s){ return regionOnlyInfo049(s).name; }
  function regionLoose049(s){
    /* 구 이름만 있는 경우(강남구, 중구 …) */
    var regu = new RegExp('(?:^|[^가-힣])([가-힣]{1,4}구)(?![가-힣])', 'g'), mg;
    while((mg = regu.exec(s))){ if(okGu049(mg[1])) return mg[1]; }
    var re = new RegExp('(?:^|[^가-힣])(' + SIDO_ALT049 + ')(?=[^가-힣]|$|지역|권|시내|전역|근처|쪽|내)', 'g');
    var m = re.exec(s);
    var sido = m ? m[1] : '', sidoIdx = m ? m.index : 1e9;
    var best = lexCity049(s);
    var out = [];
    if(sido && (!best || sidoIdx <= best.index + 60) && sidoIdx < 260) out.push(sido);
    if(best && best.name !== sido) out.push(best.name);
    return out.filter(Boolean).join(' ').trim();
  }
  function overlapRegion049(a, b){
    if(!a || !b) return true;
    var ta = a.split(/\s+/), tb = b.split(/\s+/), n = 0;
    ta.forEach(function(x){ if(tb.indexOf(x) >= 0 || tb.some(function(y){ return y.indexOf(x) >= 0 || x.indexOf(y) >= 0; })) n++; });
    return n > 0;
  }
  function pickAddr049(raw, t){
    var s = scanNorm049(raw);
    var r0 = regionOnly049(s);
    var loose = r0 ? '' : regionLoose049(s);
    var cands = collectAddr049(s);
    if(cands.length){
      cands.forEach(function(c){
        var rg = regionFromCand049(c, s);
        c.region = rg;
        if(r0 && overlapRegion049(r0, rg)) c.score += 3; else if(r0 && !overlapRegion049(r0, rg)) c.score -= 2;
      });
      cands.sort(function(a, b){ return b.score - a.score || a.idx - b.idx; });
      var c = cands[0];
      if(c.score >= 2 && overlapRegion049(r0, c.region)){
        var jibun = c.dong + ' ' + (c.san ? '산' : '') + c.bun;
        var pl = parcels049(s, c);
        return { jibun: jibun, addr: jibun, region: c.region || r0 || loose, parcels: pl.length > 1 ? pl : null, cand: c, s: s, r0: r0 };
      }
    }
    return { jibun: '', addr: '', region: r0 || loose, parcels: null, cand: null, s: s, r0: r0 };
  }

  /* ── 금액 ─────────────────────────────────────────────── */
  var KR_DIG049 = { '일':1,'이':2,'삼':3,'사':4,'오':5,'육':6,'칠':7,'팔':8,'구':9 };
  var KR_SMALL049 = { '십':10,'백':100,'천':1000 };
  function krNum049(str){
    var s = String(str || ''), total = 0, section = 0, num = 0, has = false;
    for(var i = 0; i < s.length; i++){
      var ch = s.charAt(i);
      if(KR_DIG049[ch] != null){ num = KR_DIG049[ch]; has = true; }
      else if(KR_SMALL049[ch] != null){ section += (num || 1) * KR_SMALL049[ch]; num = 0; has = true; }
      else if(ch === '만'){ section += num; total += (section || 1) * 1e4; section = 0; num = 0; has = true; }
      else if(ch === '억'){ section += num; total += (section || 1) * 1e8; section = 0; num = 0; has = true; }
      else return null;
    }
    if(!has) return null;
    return total + section + num;
  }
  function evalMoney049(cluster){
    var s = String(cluster || ''), re = /([0-9][0-9,]*(?:\.[0-9]+)?|[일이삼사오육칠팔구십백]+)\s*(억|천만|백만|만원|만|천|백)/g, m, total = 0, hit = false;
    while((m = re.exec(s))){
      var v = /^[0-9]/.test(m[1]) ? parseFloat(m[1].replace(/,/g, '')) : krNum049(m[1]);
      if(!isFinite(v)) continue;
      var u = m[2], mul = u === '억' ? 1e8 : u === '천만' ? 1e7 : u === '백만' ? 1e6 : u === '만원' || u === '만' ? 1e4 : u === '천' ? 1e7 : u === '백' ? 1e6 : 0;
      total += v * mul; hit = true;
    }
    return hit ? Math.round(total) : null;
  }
  var RE_MONEY049 = /((?:[0-9][0-9,]*(?:\.[0-9]+)?|[일이삼사오육칠팔구십백]+)\s*(?:억|천만|백만|만원|만|천|백)(?:\s*(?:[0-9][0-9,]*(?:\.[0-9]+)?|[일이삼사오육칠팔구십백]+)\s*(?:천만|백만|만|천|백)){0,2})/g;
  function wonText049(v){
    v = Math.ceil(Math.round(v || 0) / 1e4) * 1e4;   /* 만 원 아래는 버린다 */
    if(!v) return '';
    var eok = Math.floor(v / 1e8), man = Math.round((v % 1e8) / 1e4);
    if(!eok){
      if(man >= 10000) return Math.floor(man / 10000) + '억' + ((man % 10000) ? ' ' + wonText049((man % 10000) * 1e4) : '');
      return (man >= 1000 && man % 1000 === 0) ? (man / 1000) + '천만' : man.toLocaleString('ko-KR') + '만';
    }
    var s = eok.toLocaleString('ko-KR') + '억';
    if(man) s += ' ' + ((man % 1000 === 0 && man < 10000) ? (man / 1000) + '천만' : man.toLocaleString('ko-KR') + '만');
    return s;
  }
  var KW_SALE049 = ['매매(신고)금액','매매(신고)금','매매(신고)가','매매신고금액','매매신고금','매매신고가','매매가','매매금액','매매금','매도가','매매가격','매각가','매각','급매가','초급매가','초매가','초급매','급매','호가','가격','매가','교환가','교환','매매','매도','토지대금'];   /* 675 — 토지대금 = 땅값(매매 대금) */
  var KW_BUNYANG049 = ['분양가격','분양금액','분양가','분양'];
  var KW_REF049 = ['공시지가 가격','공시지가가격','공시지가','감정가격','감정가','감정','탁상','담보감정','매매시세','매매가시세','시세','신고가','신고금','신고','매입가격','매입가','매입','실거래가','실거래','기준시가'];
  var KW_DEBT049 = ['시설권리금','권리금','융자금','대출금','근저당','융자','대출','은행','농협','수협','새마을','신협','보증금','보증','월세','권리','관리비','이자','월이자','실투자금','실투자','인수금','잔금','잔가','차액','웃돈','프리미엄','마피','수수료','명도비','비용','수입','연체','지급','매출','예치','대환','설비','시설','작업비','인테리어','주방기기','계약금','계약서','상품권','지원금','할인','면책금','증정','입주금','보','월'];
  var KW_ALL049 = KW_SALE049.concat(KW_BUNYANG049, KW_REF049, KW_DEBT049).sort(function(a, b){ return b.length - a.length; });
  var KW_RE049 = new RegExp('(' + KW_ALL049.map(escRe049).join('|') + ')', 'g');
  function kwCat049(kw){
    if(KW_REF049.indexOf(kw) >= 0) return 'REF';
    if(KW_DEBT049.indexOf(kw) >= 0) return 'DEBT';
    if(KW_BUNYANG049.indexOf(kw) >= 0) return 'BUNYANG';
    if(KW_SALE049.indexOf(kw) >= 0) return 'SALE';
    return '';
  }
  function classifyMoney049(before, after, whole){
    var b = String(before || ''), a = String(after || '').slice(0, 16);
    /* 055 — 「평당 85만 급매」의 85만은 평당가다. 총액(매매가)으로 읽지 않는다 */
    if(/(?:평\s*당|평당가)\s*[:：=~]?\s*(?:약\s*)?$/.test(b)) return 'PYEONG';
    /* 030 — 「융자 30억 교환 가능」의 30억은 융자다. 바로 앞 이름표가 뒷말보다 먼저다 */
    if(/(?:융자금?|대출금?|근저당|보증금|권리금|전세금?)\s*[:：;.]?\s*(?:약\s*)?$/.test(b)) return 'DEBT';
    /* ① 금액 뒤에 붙는 확실한 표기: 「18억원 (급매) 매매 금액」 「12억 교환」 */
    if(/^\s*(?:원)?\s*[(\[]?\s*급매\s*[)\]]?\s*(?:매매|매가)/.test(a)) return 'SALE';
    if(/^\s*(?:원|에)?\s*(?:교환|매매|매도|호가)\s*(?:확인|가능|원함|문의|합니다|입니다|희망|하려|예정|함|임|중|$|[^가-힣\d])/.test(a)) return 'SALE';
    if(/^\s*(?:원)?\s*(?:매가|급매|교환가|분양가)\s*(?![\s:：=~\/;,]*(?:\d|[가-힣]))/.test(a)) return 'SALE';
    /* ② 「… 매 1억6000」처럼 한 글자 '매' 라벨 */
    if(/(?:^|\s)매\s*[:：=~\/]?\s*$/.test(b)) return 'SALE';
    /* ③ 금액 앞: 가장 가까운(마지막) 라벨 낱말 */
    /* 030 — 구월동·애월읍·보정동의 '월·보'는 월세·보증금이 아니라 동네 이름이다 */
    b = b.replace(/[가-힣]{0,3}[월보][가-힣]{0,3}(?:동|읍|면|리|역|구|시|군)(?![가-힣])/g, function(x){ return new Array(x.length + 1).join(' '); });
    var seg = b.slice(-18), mm, last = null, re = new RegExp(KW_RE049.source, 'g');
    while((mm = re.exec(seg))){
      if(!last || mm.index > last.index || (mm.index === last.index && mm[1].length > last.kw.length)) last = { index: mm.index, kw: mm[1] };
    }
    if(last && kwCat049(last.kw)) return kwCat049(last.kw);
    /* ④ 금액 뒤 표기: 「7억5000 매입」 */
    if(/^\s*(?:원)?\s*(?:매입|신고|시세|감정)(?!가?[\s:：=~\/;,\-]*\d)/.test(a)) return 'REF';
    if(/^\s*(?:원)?\s*(?:분양가|분양)\s*(?![\s:：=~\/;,]*\d)(?![가-힣])/.test(a)) return 'BUNYANG';
    return '';
  }
  function lease049(t){
    var s = String(t || ''), out = { deposit: null, monthly: null };
    var m, re, guard;
    var NUM = '(?:[0-9][0-9,]*(?:\\.[0-9]+)?|[일이삼사오육칠팔구십백천]+)';
    var UNIT = '(?:억|천만|백만|만원|만|천|백)';
    var AMT = '(' + NUM + '\\s*' + UNIT + '?(?:\\s*' + NUM + '\\s*(?:천만|백만|만|천|백)){0,2})';
    function toWon(str, bareIsMan){
      if(/[억만천백]/.test(str)){ var v = evalMoney049(str); if(v) return Math.round(v); }
      var n = parseFloat(String(str).replace(/,/g, ''));
      if(!isFinite(n) || n <= 0) return null;
      if(n >= 100000) return Math.round(n);
      return bareIsMan ? Math.round(n * 1e4) : null;
    }
    /* 보증금: 보증금 43,000만원 · 보증금,6,500 · 보3백50만 · 보6,000-5만 · 보증금1억/800 */
    re = new RegExp('(?:보증금|보증|보)\\s*[:：=,]?\\s*' + AMT, 'g');
    guard = 0;
    while((m = re.exec(s)) && guard++ < 30){
      var pre = s.charAt(m.index - 1);
      if(/[가-힣0-9]/.test(pre) && !/보증금?$/.test(s.slice(Math.max(0, m.index - 3), m.index + 2))){ /* 도보1분 같은 말 */ if(pre !== '') { var head = s.slice(m.index, m.index + 3); if(!/^보(?:증금?)?\s*[0-9일이삼사오육칠팔구십백천]/.test(head)) continue; } }
      if(/^\s*[%％]/.test(s.slice(m.index + m[0].length, m.index + m[0].length + 2))) continue;
      var dval = toWon(m[1], true);
      if(dval && dval >= 1e5){
        if(out.deposit == null) out.deposit = dval;
        var tail = s.slice(m.index + m[0].length, m.index + m[0].length + 14);
        var mm = tail.match(/^\s*(?:만\s*원?\s*)?(?:[-–\/]|에)\s*(?:월\s*(?:세)?\s*)?([0-9][0-9,]*(?:\.[0-9]+)?)\s*(만원|만)?/);
        if(mm && out.monthly == null && !/^[,.]/.test(tail)){
          var rn = parseFloat(mm[1].replace(/,/g, ''));
          if(isFinite(rn) && rn > 0) out.monthly = Math.round(mm[2] ? rn * 1e4 : (rn >= 100000 ? rn : rn * 1e4));
        }
        break;
      }
    }
    if(out.monthly == null){
      re = new RegExp('(?:월세|월)\\s*[:：=,]?\\s*' + AMT, 'g');
      guard = 0;
      while((m = re.exec(s)) && guard++ < 40){
        var headM = s.slice(m.index, m.index + 2);
        if(headM.charAt(0) === '월' && m.index > 0 && /[가-힣0-9]/.test(s.charAt(m.index - 1))) continue;   /* 3월·매월·10월 */
        var after = s.charAt(m.index + m[0].length);
        if(/^[일월년호층세대]/.test(after)) continue;
        if(/^\s*[%％]/.test(s.slice(m.index + m[0].length, m.index + m[0].length + 2))) continue;
        /* 030 — 「보3000 월350」: 보증금이 있는 글의 단위 없는 월세는 만 원 */
        var mval = toWon(m[1], out.deposit != null && /^\d{2,5}$/.test(m[1].replace(/,/g, '').trim()) && !/^\s*(?:일|월|년|호|층|세대|평|개)/.test(s.slice(m.index + m[0].length, m.index + m[0].length + 4)));
        if(mval && mval >= 1e4){ out.monthly = mval; break; }
      }
    }
    if(out.deposit == null){
      re = new RegExp('(?:임대|보증금|보증|보)\\s*[:：=,]?\\s*' + AMT + '\\s*\\/\\s*([0-9][0-9,]*)\\s*(만원|만)?', 'g');
      guard = 0;
      while((m = re.exec(s)) && guard++ < 10){
        if(m.index > 0 && /[가-힣0-9]/.test(s.charAt(m.index - 1)) && !/^[임보]/.test(s.slice(m.index, m.index + 1))) continue;
        var sd = toWon(m[1], true), sr = parseFloat(m[2].replace(/,/g, ''));
        if(sd && sd >= 100000 && isFinite(sr) && sr > 0 && sr < 100000){
          out.deposit = sd;
          out.monthly = Math.round(m[3] ? sr * 1e4 : (sr >= 1000 ? sr * 1e4 : sr * 1e4));
          break;
        }
      }
    }
    if(out.deposit == null && out.monthly == null){
      /* 「3,500/300」 처럼 보/월만 적은 임대 조건(만원 단위) */
      re = /(?:^|\s|[,:])([0-9][0-9,]{2,})\s*\/\s*([0-9][0-9,]{1,5})\s*(?:만원|만)?(?=\s|$)/g;
      guard = 0;
      while((m = re.exec(s)) && guard++ < 10){
        if(!/(?:임대|월세|보증금|보)/.test(s)) continue;
        var dv = parseFloat(m[1].replace(/,/g, '')), rv = parseFloat(m[2].replace(/,/g, ''));
        if(isFinite(dv) && dv >= 100 && isFinite(rv) && rv >= 10){
          out.deposit = Math.round(dv >= 100000 ? dv : dv * 1e4);
          out.monthly = Math.round(rv >= 100000 ? rv : rv * 1e4);
          break;
        }
      }
    }
    return out;
  }
  function moneyList049(t){
    var seg = String(t || '');
    var cutm = seg.match(/(?:매매|거래|계약)\s*완료/);
    var cutIdx = (cutm && cutm.index > 15) ? cutm.index : -1;   /* 「매매완료」 뒤는 이미 팔린 다른 물건 */
    var list = [], m, re = new RegExp(RE_MONEY049.source, 'g'), prevEnd = 0;
    while((m = re.exec(seg))){
      if(cutIdx >= 0 && m.index >= cutIdx) break;
      var cluster = m[1];
      /* 058 — 「이천시」「사천 사남면」의 이천·사천은 돈이 아니라 지역 이름. 「융자 이천」「매매가 이천만」은 돈 */
      if(/^[이사]천/.test(cluster) && !/^[이사]천만/.test(cluster)){
        var aft058 = seg.slice(m.index + 2, m.index + 14), bef058 = seg.slice(Math.max(0, m.index - 8), m.index);
        if(/^(?:시|\s*[가-힣]{1,4}\d?(?:읍|면|동|리)(?![가-힣]))/.test(aft058) || !/(?:억|가|금|보|융자|대출|월세|전세|프리미엄|피|에)\s*[:：]?\s*$/.test(bef058)){ re.lastIndex = m.index + 2; continue; }
      }
      if(/^[일이삼사오육칠팔구십백만억\s]+$/.test(cluster)){
        var w = seg.slice(Math.max(0, m.index - 8), m.index + cluster.length + 8);
        if(!/(?:매가|매매|교환|융자|대출|보증금|월세|권리금|잔금|잔가|억|만원|원|프리미엄|마피|호가|분양가|가격|매입|예산)/.test(w)) continue;
      }
      var val = evalMoney049(cluster);
      if(!val || val < 1e5) continue;
      var before = seg.slice(Math.max(prevEnd, m.index - 22), m.index);
      var after = seg.slice(m.index + cluster.length, m.index + cluster.length + 16);
      prevEnd = m.index + cluster.length;
      if(/^\s*(?:\([^)]*\)\s*)?(?:매매|거래|계약)?\s*완료/.test(after) || /(?:^|매매|거래|계약|교환|임대)\s*완료[.:]?\s*$/.test(seg.slice(Math.max(0, m.index - 10), m.index))) continue;   /* 이미 팔린 물건의 값 */
      var cat = classifyMoney049(before, after, cluster);
      list.push({ idx: m.index, raw: cluster, val: val, cat: cat, before: before.slice(-14), after: after.slice(0, 12), end: m.index + cluster.length });
    }
    return list;
  }
  /* 049d (581③②) — 「매가 75억에서 급매 70억」처럼 뒤에서 가격을 낮춘 문구면 뒤의 최종가를 쓴다 */
  function finalPrice049(list, seg, pick){
    if(!pick) return pick;
    for(var i = 0; i < list.length; i++){
      if(list[i].idx !== pick.idx) continue;
      var nx = list[i + 1]; if(!nx) break;
      var gap = String(seg.slice(list[i].end, nx.idx));
      if(gap.length <= 14 && /^\s*(?:에서|→|->|~|⇒)?\s*(?:초?급매|급매|매매|조정가?|조정|인하|최종가?|최종|네고|할인)?\s*(?:가|금액|가격)?\s*[:：]?\s*$/.test(gap) && /(?:에서|→|->|~|⇒|급매|조정|인하|최종|네고|할인)/.test(gap + '')) {
        pick = nx; i = -1;   /* 최종가로 바꾸고 그다음 인하 문구가 또 있나 다시 본다 */
      }
    }
    return pick;
  }
  function price049(raw, t, l){
    var res = { price:'', sale:null, salePrice:null, bunyang:null, cat:'', value:null };
    var seg = String(t || '');
    var cutm = seg.match(/(?:매매|거래|계약)\s*완료/);
    if(cutm && cutm.index > 15) seg = seg.slice(0, cutm.index);
    var list = moneyList049(t);
    var pick = null, i;
    for(i = 0; i < list.length; i++){ if(list[i].cat === 'SALE'){ pick = list[i]; break; } }
    if(!pick){ for(i = 0; i < list.length; i++){ if(list[i].cat === 'BUNYANG'){ pick = list[i]; break; } } }
    if(!pick){
      var bare030 = list.filter(function(x){ return !x.cat && x.val >= 1e7 && !/(?:현금|수익|차익|최대|최소|필요|투자|예산|전세|월세|임대)\s*[:：]?\s*$/.test(x.before) && /^\s*(?:원)?\s*[,(\/]?\s*(?:신고|$)/.test(x.after); });
      if(bare030.length === 1 && !/전세|임대|월세|구합|구해|찾습/.test(seg)){ pick = { idx: bare030[0].idx, val: bare030[0].val, cat: 'SALE' }; res.guess = true; }
      for(i = 0; !pick && i < list.length; i++){
        if(list[i].cat !== 'REF') continue;
        var preRef = seg.slice(Math.max(0, list[i].idx - 10), list[i].idx);
        if(/(?:매매\s*시세|신고가|신고금|신고)\s*[:：;,]?\s*$/.test(preRef)){ pick = list[i]; res.ref030 = true; break; }
      }
    }
    if(!pick && l && l.dealSide === '매수'){
      for(i = 0; i < list.length; i++){ if(list[i].cat !== 'DEBT' && list[i].cat !== 'REF'){ pick = list[i]; break; } }
      if(!pick && list.length) pick = list[0];
    }
    if(!pick && /교환/.test(seg)){ var si031 = list.filter(function(x){ return x.cat === 'REF' && /시세\s*[:：]?\s*(?:약\s*)?$/.test(seg.slice(Math.max(0, x.idx - 8), x.idx)); }); if(si031.length === 1){ pick = { idx: si031[0].idx, val: si031[0].val, cat: 'SALE' }; res.guess = true; } }
    if(pick) pick = finalPrice049(list, seg, pick);
    /* 055 — 「전 800평 7억5천 대출 1억8천」처럼 이름표 없는 억 단위 금액이 딱 하나면 매매가로 본다(확인 표시를 남긴다) */
    if(!pick && !(l && (l.monthly || l.type === '임대' || l.type === '월세' || l.type === '전세')) && !/전세|임대|월세|구합|구해|찾습|찾는|예산/.test(seg)){
      var bare = list.filter(function(x){ return !x.cat && x.val >= 1e8 && !/(?:현금|수익|차익|입금\s*가?|최대|최소|필요|투자)\s*[:：]?\s*$/.test(x.before) && !/^\s*(?:원)?\s*(?:이상|이하|이내|미만|대\s|현금|필요|수익(?!\s*률)|투자|가능|대출|융자|[-~])(?!\s*[\d])/.test(x.after); });
      if(bare.length === 1){ pick = { idx: bare[0].idx, val: bare[0].val, cat: 'SALE' }; res.guess = true; }
    }
    if(pick){
      if(res.ref030 && pick.cat === 'REF') pick = { idx: pick.idx, val: pick.val, cat: 'SALE' };   /* 030 — 신고금만 적힌 분양상가·매매 글. 임대로 뒤집히지 않게 */
      res.cat = pick.cat; res.value = pick.val; res.price = wonText049(pick.val);
      if(pick.cat === 'SALE'){ res.sale = pick.val; res.salePrice = pick.val; }
      else if(pick.cat === 'BUNYANG'){ res.bunyang = pick.val; }
      return res;
    }
    var js030 = seg.match(/전세(?:금|가)?\s*[:：]?\s*((?:[\d,]+(?:\.\d+)?\s*(?:억|천만|만|천)\s*)+)|((?:[\d,]+(?:\.\d+)?\s*(?:억|천만|만|천)\s*)+)\s*(?:원\s*)?전세(?![\d가-힣])/);
    /* 「상가 40평 5억 월세 200 받는중」 — 세를 받고 있는 물건을 파는 글 */
    var rent030 = /(?:월세|월)\s*[\d,]+\s*만?\s*원?\s*(?:받는|받고|나옴|나와|나오|수입|들어)|임대\s*중/.test(seg) ? list.filter(function(x){ return !x.cat && x.val >= 1e8; }) : [];
    if(!rent030.length && l && l.deposit && l.monthly && !/임대\s*(?:합니다|놓|중\s*상가\s*임대)|세\s*놓/.test(seg)){
      /* 031 — 「다가구 9억 5천 보 2억1천 월 420」: 보증금 앞에 따로 적힌 큰 금액은 파는 값이다 */
      var di031 = seg.search(/(?:보증금|보증|보)\s*[:：]?\s*\d/); rent030 = list.filter(function(x){ return !x.cat && x.val >= 1e8 && di031 > x.idx && x.val > l.deposit; });
    }
    if(rent030.length === 1 && !/구합|구해|찾습/.test(seg)){ res.guess = true; res.cat = 'SALE'; res.value = res.sale = res.salePrice = rent030[0].val; res.price = wonText049(rent030[0].val); return res; }
    if(js030 && !(l && l.monthly) && !/매매|매가|교환|세\s*안고|끼고/.test(seg)){ var jv030 = evalMoney049(js030[1] || js030[2]); if(jv030 >= 5e6){ res.cat = 'LEASE'; res.price = '전세 ' + wonText049(jv030); return res; } }
    if(l && (l.deposit || l.monthly)){
      res.cat = 'LEASE';
      res.price = (l.deposit != null ? '보 ' + wonText049(l.deposit) : '') + (l.monthly != null ? (l.deposit != null ? ' / ' : '') + '월 ' + wonText049(l.monthly) : '');
    }
    return res;
  }

  /* ── 면적 ─────────────────────────────────────────────── */
  function area049(raw, t){
    var m = RE_AREA.exec(String(t || ''));
    if(!m) return '';
    var num = m[1], u = m[2];
    if(u === 'm2' || u === 'm²' || u === '제곱미터') u = '㎡';
    return num + u;
  }

  /* ── 지목·종류 ────────────────────────────────────────── */
  /* 049d (2026-12-21 · 581③①) — 같은 글에 호·층·빌딩·상가주택이 있으면 「대지·토지」보다 건물·상가를 먼저 본다.
     예: 「대지 60.2평 … 1층상가 … 1.5룸 6개」→ 상가건물, 「OPUS407 빌딩 … 지상 15층」→ 빌딩, 「대지286평 건물741평 … 201호」→ 상가건물.
     「1호선」처럼 지하철 노선 번호는 호로 보지 않는다. */
  function bldgKind049(t){
    if(!t) return '';
    var hasB = /빌딩|상가\s*주택/.test(t) || /(?:지하\s*\d{1,2}\s*층|지상\s*\d{1,3}\s*층|\d{1,3}\s*층)/.test(t) || /\d{2,4}\s*호(?!\s*선)/.test(t);
    if(!hasB) return '';
    if(/상가\s*주택/.test(t)) return '상가주택';
    if(/빌딩/.test(t)) return '빌딩';
    if(/(?:무인텔|모텔)/.test(t)) return '모텔';
    if(/호텔/.test(t)) return '숙박';
    if(/공장/.test(t)) return '공장';
    if(/(?:상가|근생|근린|사무실|상업|프라자)/.test(t) || /\d{2,4}\s*호(?!\s*선)/.test(t)) return '상가건물';
    return '건물';
  }
  /* 675 — 「오피스텔 신축시 대박예정」은 앞으로의 전망이지 지금 파는 물건의 종류가 아니다 */
  var PLAN675 = /(?:오피스텔|아파트|빌라|상가(?:주택|건물)?|주택|빌딩|호텔|모텔|공장|창고)\s*(?:을|를|로|으로)?\s*신축\s*(?:시(?:에|엔)?(?![가-힣])|하면|할\s*경우)/g;
  /* 675 — 「대지 3,900평 토지대금 1,400억」은 땅을 파는 글이다. 짓는 계획의 '아파트'를 종류로 읽지 않는다 */
  function landSale675(t){ return /토지\s*대금\s*[:：=]?\s*(?:약\s*)?\d/.test(t) && /(?:대지|토지)\s*(?:면적)?\s*[:：=;]?\s*(?:약\s*)?[\d,.]+\s*(?:평|㎡|m2|m²)/.test(t) && !areas030(t).build; }
  function kind049(t, l){
    t = String(t || '').replace(PLAN675, ' ');
    if(landSale675(t)) return '토지';
    var m = String(t || '').match(/지목\s*[:：;.,]?\s*(과수원|대지|임야|잡종지|전|답|공장용지|창고용지|농지|주차장|도로|하천|구거|묘지|학교용지|유원지|체육용지|대)(?![가-힣])/);
    if(m){ var k = m[1]; if(k === '대') k = '대지'; var bk0 = /^(?:대지|전|답)?$/.test(k) ? bldgKind049(t) : ''; return (/^(?:대지)$/.test(k) && bk0) ? bk0 : k; }
    /* 058 — 「양지면 전 350평」처럼 동네 바로 뒤에 온 지목 */
    var j058 = String(t || '').match(/(?:읍|면|동|리)\s+(전|답)\s+[\d,.]+\s*(?:평|㎡|m2|제곱)/);
    if(j058 && !kindOf(t) && !bldgKind049(t)) return j058[1];
    if(/임\s*\d[\d,]*\s*평/.test(t) && !/임야/.test(t) && !bldgKind049(t)) return '임야';
    if(/타운\s*하우스/.test(t)) return '타운하우스';
    var kkBase = kindOf(t);
    var mm = String(t || '').match(/단독\s*주택/);
    if(mm && mm.index < 30 && (!kkBase || kkBase === '빌라' || kkBase === '주택' || kkBase === '대지')) return '단독주택';
    if(!kkBase && /\d{2,4}\s*호/.test(t) && /(?:공실|근린|상가|사무실)/.test(t)) return '상가건물';
    /* ① 대지·토지로 잡혔는데 건물 단서(호·층·빌딩·상가주택)가 있으면 건물·상가 우선 */
    if(/^(?:대지|토지|임야)$/.test(kkBase || '')){ var bk = bldgKind049(t); if(bk) return bk; }
    return kkBase;
  }

  /* ── 링크 ─────────────────────────────────────────────── */
  function url049(raw){
    var m = String(raw || '').match(/https?:\/\/[^\s<>"')\]}]+/);
    if(!m) return '';
    return m[0].replace(/[.,;:]+$/, '').slice(0, 400);
  }

  /* ── listing2 매핑 ─────────────────────────────────────── */
  var TYPE_MAP049 = { '아파트':'아파트','오피스텔':'오피스텔','빌라':'빌라','다세대':'빌라','연립':'빌라','원룸':'빌라','다가구':'빌라',
    '주택':'단독·전원주택','단독주택':'단독·전원주택','전원주택':'단독·전원주택','타운하우스':'단독·전원주택',
    '토지':'토지','대지':'토지','임야':'토지','농지':'토지','전':'토지','답':'토지','과수원':'토지','잡종지':'토지','공장용지':'공장·창고','창고용지':'공장·창고',
    '상가':'상가','상가건물':'상가','상가주택':'상가','사무실':'상가','건물':'상가','근린':'상가','상권':'상가','빌딩':'상가','꼬마빌딩':'상가','수익형':'상가',
    '공장':'공장·창고','창고':'공장·창고','모텔':'기타','펜션':'기타','풀빌라':'기타','리조트':'기타','숙박':'기타','호텔':'기타','주유소':'기타','콘도':'기타','고시원':'기타' };
  function type049(kind){
    if(!kind) return '';
    return TYPE_MAP049[kind] || '기타';
  }
  function deal049(l, cat, t){
    var d = l && l.type ? String(l.type) : '';
    if(d === '급매' || d === '잔가' || d === '차액') d = '매매';
    /* 675 — 땅값만 적히고 판다는 말이 없으면 거래 칸은 비워 둔다 */
    if(!d && cat === 'SALE' && /토지\s*대금/.test(t) && !/매매|매도|매각|급매|초매|팝니다|팔아|매가|호가|분양|교환/.test(t)) return '';
    if(cat === 'BUNYANG' && !/교환/.test(t)) d = '분양';
    /* 049d (581③③) — 매매 가격(매도가·매가·팝니다)을 잡았는데 임대현황 숫자 때문에 임대로 읽히면 매매로 바로잡는다 */
    if(cat === 'SALE' && /^(?:임대|월세|전세)$/.test(d) && !/교환/.test(t)) d = '매매';
    if(!d){
      if(cat === 'BUNYANG') d = '분양';
      else if(cat === 'SALE') d = '매매';
      else if(l && (l.deposit != null || l.monthly != null)) d = l.monthly != null ? '월세' : '임대';
    }
    if(d === '교환') return '교환';
    if(cat === 'SALE' && (!d || d === '분양')) d = /교환/.test(t) ? '교환' : '매매';
    return d;
  }
  function dealTitle049(deal, cat){
    if(deal === '교환') return '교환';
    if(deal === '매매') return '매매';
    if(deal === '분양' || cat === 'BUNYANG') return '분양';
    if(/^(?:임대|월세|전세)$/.test(deal || '')) return '임대';
    if(deal) return deal;
    if(cat === 'SALE') return '매매';
    return '';
  }
  function listingTitle049(l, f){
    var a030 = String(f.area || '').replace(/^대지 (.+?), 건물 (.+)$/, /토지|대지|임야|^전$|^답$/.test(f.kind || '') ? '$1' : '건평 $2');   /* 제목에는 물건에 맞는 면적 하나만 */
    return [f.region || '', f.kind || f.type || '', a030, f.dealTitle || ''].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim().slice(0, 120);
  }
  function listingFields049(l, raw0){
    var raw = l && l.text030 != null ? l.text030 : raw0;   /* 030 — parseOne049 가 손질한 글과 같은 글을 본다 */
    var t = clean(raw);
    var kind = l.kind || '';
    var cat = l.priceCat049 || (l.leasePrice049 ? 'LEASE' : '');
    var deal = l.deal049v || deal049(l, cat, t);
    var f = { region: l.region || '', addr: l.addr || '', kind: kind, type: type049(kind), deal: deal,
      price: l.price || '', area: l.area030 || area049(raw, t), url: url049(raw), dealTitle: dealTitle049(deal, !deal && cat === 'SALE' ? '' : cat), want: l.want030 || '', hold: !!l.hold030 };
    f.title = listingTitle049(l, f);
    return f;
  }

  /* ══ 049c (2026-12-21) — 비매물 문맥 판별 ═══════════════════════════════════════════════════
     listing2 매물장에 들어온 문자가 '실제 부동산 매물'인지 문맥부터 본다. 비매물이면 이유 문자열,
     매물이면 ''을 돌려준다. parseOne049 맨 앞에서 이 값이 있으면 null을 돌려 목록에서 뺀다.
      ① 금융 입출금 알림([신한은행] 지급 …원)            ② 월세 독촉·채권 추심·소송 안내
      ③ (광고)·수신거부가 붙은 대량 광고                   ④ 계약 취소·불가 안내
      ⑤ 물건을 사거나 빌리려는 구함 글(매수합니다·구합니다·찾습니다·인맥 모집)
      ⑥ 문의·질문·답장 조각                              ⑦ 인사·안부만 있는 글
      ⑧ 물건 단서(주소·면적·지목·지역·호수·링크)가 없는 글
     반대로 매도·임대·교환 의사(팝니다·매각·급매·매가/매매가/교환가·분양·교환가능 …)와 물건 단서가
     함께 있으면 인사·구함 문구가 섞여 있어도 매물로 남긴다(예: 날씨 인사 + 공장 팝니다 → 매물). */
  function nonListing049(raw){
    var s = String(raw == null ? '' : raw).replace(/\r/g, ' ').replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
    if(!s) return '빈문자';
    var t = clean(raw);
    /* ① 금융 입출금 알림 */
    if(/(?:\[[^\]]{0,14}(?:은행|뱅크)[^\]]{0,6}\]|(?:신한|국민|우리|하나|기업|농협|IBK|카카오뱅크|토스뱅크)\s*은행)/.test(s)
       && /(?:지급|입금|출금|이체|송금)\s*[\d,]{4,}\s*원/.test(s)) return '은행알림';
    /* ①-2 카드사 문자(승인·청구·명세서). 가맹점·관리비의 '아파트' 때문에 매물로 들어오던 것.
       카드사 이름 + 카드 용어가 함께 있고, 파는 글 단서(매매·임대·평수·억 단위)가 하나도 없을 때만 뺀다 */
    if(/(?:KB|국민|신한|삼성|현대|롯데|하나|우리|BC|비씨|농협|NH|씨티|IBK|기업|카카오|토스)[가-힣A-Za-z]{0,4}\s*카드/i.test(s)
       && /승인|일시불|할부|결제|누적|청구|이용\s*(?:대금|금액|내역|한도)|명세서|자동\s*(?:이체|납부)|포인트|관리비|카드\s*(?:발급|신청|배송)/.test(s)
       && !/매매|매도|매각|급매|팝니다|임대|전세|월세|보증금|분양|교환|매가|[\d.]\s*평|㎡|\d\s*억/.test(s)) return '카드알림';
    /* ② 월세 독촉·채권 추심·소송 안내 */
    if(/월세가?\s*(?:안\s*들|밀|연체|미납)|월세\s*(?:독촉|미납|연체)|연체(?:된|금액|중|상황|금)|밀린\s*임대료|밀린임대료|채권\s*확보|독촉장|소송비|월세\s*보내/.test(s)) return '월세독촉';
    /* ③ (광고)·수신거부가 붙은 대량 광고 */
    if(/\(광고\)|\[\s*광고\s*\]|무료\s*수신\s*거부|수신\s*거부\s*[:：]/.test(s)) return '광고';
    /* ④ 계약 취소·불가 안내 */
    if(/(?:계약|교환|매매|분양|거래)\s*(?:이행|진행|체결)이?\s*(?:어렵|불가|무산|취소)|이행이\s*어려|진행이\s*어려|부득이\s*하게|양해\s*(?:부탁|구)|답이\s*나오지\s*않/.test(s)) return '안내';

    /* 물건 단서 */
    var pa = pickAddr049(raw, t);
    var hasAddr = !!(pa && pa.cand);
    var hasRoad = false, rrm = /([가-힣]{1,6}(?:로|길))\s*(\d+(?:-\d+)?)/g, rmat;
    while((rmat = rrm.exec(t))){
      if(/^(?:도로|대로|용도로|도로변|대로변)/.test(rmat[1])) continue;
      if(notRoad058(rmat[1], t.slice(rmat.index + rmat[0].length))) continue;
      hasRoad = true; break;
    }
    var hasArea = !!area049(raw, t);
    var hasUrl = !!url049(raw);
    var kk = kind049(t, null) || '';
    var ls = lease049(t);
    var ml = moneyList049(t) || [];
    var hasPrice = ml.length > 0 || ls.deposit != null || ls.monthly != null;
    var hasUnit = /\d{2,4}\s*호|\d+\s*동(?:\s|,|$)|(?:\d{2,4}\s*,\s*){2,}\d{2,4}/.test(t);
    var hasRegion = !!(pa && (pa.region || pa.r0));
    var concrete = hasAddr || hasRoad || hasArea || hasPrice || hasUrl || hasUnit;
    var propCue = hasAddr || hasArea || !!kk || hasRegion || hasUnit || hasUrl;

    /* 매도·임대·교환 의사 */
    var hardSell = /팝니다|팔아요|매각(?!\s*희망가)|급매매|초급매|급매(?!물)|매매\s*(?:합니다|하려고|해요|하실|문의|가능)|(?:^|[^매])매가\s*[:;~,\/.·]*\s*[\d억천백만]|분양\s*(?:합니다|중)|교환\s*가능|교환가\s*[\d억천백만]|교환\s*[\d억천백만]|교환\s*희망|매매\s*[:;]\s*[\d]|매\s*[\d,]+\s*억|임대\s*(?:합니다|중|내놓)/;
    var exchConfirm = /교환\s*확인/;
    var softSell = /매매가\s*[:;~,\/]*\s*[\d억천백만]|매매\s*금액|매매\s*금(?!액)|매매시세|매매가능|매매\s*[\d억천백만]/;
    /* 구함·문의·인사 */
    var req = /(?:찾는|구하는|찾으시는|구하시는|원하는)\s*(?:손님|분|고객|매수자|사람)\s*(?:이|께서|도)?\s*(?:있|계)|손님\s*(?:대기|있습니다)|구합니다|구함|급구|매수\s*합니다|매입\s*합니다|매수합니다|매입합니다|찾습니다|찾고\s*있|인맥|같이\s*일해|수익을\s*나누|작업된\s*거\s*주세요|싸게\s*작업|주세요\s*\^/;
    var inq = /가능(?:합니까|한가요|할까요)|할\s*수\s*있(?:읍니까|나요|을까요)|있읍니까\s*\?|있나요\s*\?|없나요\s*\?|되나요\s*\?|어떠부동산|찾읍니까|찾아봐|찾아\s*주|알아봐|확인\s*바랍니다|확인해서|연락\s*바랍니다|내용\s*보내|보내주신다면서요|보내신거예요|제대로\s*보내|어떻게\s*해야|얼마에\s*하|얼망에|몇\s*채\s*가능|진행할\s*순\s*없나요|하니까요\s*\?|주시겠어요|시겠어요|하시겠어요|알려\s*주|보내\s*주|올려\s*주/;
    var greet = /^(?:좋은\s*아침|안녕하세요|안녕하세유|날씨|죙일|오늘은|불금|주말)|감기\s*조심|우산\s*챙기|비\s*온답니다/;
    var neg = /매매(?:가|도)?\s*안\s*되|매매\s*안\s*되|안\s*팔린|매매가\s*안\s*됨/;
    var fileDoc = /^파일\s*:/.test(s) && /매매|분양|임대|매물|급매|교환|투자|분석|브리핑/.test(s);

    var hSell = hardSell.test(t), sSell = softSell.test(t), exCh = exchConfirm.test(t);
    var rq = req.test(t), iq = inq.test(t), gr = greet.test(s), ng = neg.test(t);

    if(!propCue && !hSell && !rq && !iq && !gr) return '물건단서없음';
    if(rq && !(hSell && concrete)) return '구함';
    /* 675 — 「아파트 16평 매매 가능한가요?」: 금액 없이 묻기만 하는 짧은 글은 파는 글이 아니다 */
    if(!hasPrice && s.length < 80 && /(?:매매|교환|임대)\s*가능\s*(?:한가요|합니까|할까요|한지요)/.test(t)) return '문의';
    if(hSell && concrete) return '';
    if(exCh && concrete) return '';
    /* 030 — 번지·면적·매매 금액이 다 적힌 글은 「명함 보내주시면」 같은 말이 있어도 매물이다 */
    if(sSell && hasAddr && hasArea && hasPrice) return '';
    if(iq) return '문의';
    /* 655 (2026-12-26) — 물건 단서(주소·지역·종류·면적·호수·링크) 없이 '급매' 같은 말만 있는 짧은 조각은 매물로 보지 않는다.
       ('급매 정보 좀 주세요' 가 제목 '매매' 뿐인 빈 매물로 들어오던 것) 단서가 있거나 30자 이상이면 지금처럼 매물로 남긴다 */
    if(hSell) return (concrete || propCue || s.length >= 30) ? '' : '짧은조각';
    if(gr) return '인사';
    if(ng) return '부정답장';
    if(sSell && concrete) return '';
    if(fileDoc) return '';
    if(!concrete && s.length < 30) return '짧은조각';
    return '';
  }

  /* ══ 030 (2026-12-28) — 읽기 전에 글을 한 번 손질한다. 원문(raw)은 건드리지 않고 읽는 쪽 글만 바꾼다 ══
     ① 「매매완료.○○동 1-2」처럼 이미 팔린 물건의 번지를 걷어 낸다
     ② 업자 줄임말: 매12 · 융5 · 보1.5 · 월420 · 보3000 월350 · 평당 120 · 매가 4.950
     ③ 「○○와 교환」「교환: ○○」의 ○○는 받고 싶은 물건이라 want 로 따로 뺀다 */
  var KW030 = '(?:오피스텔|아파트|빌라|상가(?:주택|건물)?|원룸|다가구|단독\\s*주택|전원\\s*주택|생활\\s*주택|주택|토지|땅|임야|농지|대지|농막|공장|창고|모텔|펜션|건물|빌딩|수익형(?:\\s*(?:건물|부동산))?)';
  var LIST030 = KW030 + '(?:\\s*(?:부지|등|들|몇\\s*채|한\\s*채))*(?:\\s*(?:[,.\\/·+]|이?나|및|또는|와|과|\\s)\\s*' + KW030 + '(?:\\s*(?:부지|등|들))*)*';
  function tidy030(raw){
    var s = String(raw == null ? '' : raw), want = '';
    s = s.replace(/(?:매매|거래|계약)\s*완료\s*[.:]\s*[^\n.]{2,40}/g, ' ');
    var J = /[가-힣\d]/;
    s = s.replace(/(^|[\s,\/.;])(매|융|보|월)\s?(\d+(?:\.\d+)?)(?=\s|$|[,\/;])/g, function(m, p, k, n, off, all){
      var v = parseFloat(n), ctx = all.slice(Math.max(0, off - 40), off + 60);
      /* 짝이 되는 줄임말이 둘 이상일 때만 줄임말로 본다 — 「월 3」「보 2」 하나로는 모른다 */
      var kinds = {}, mm, re = /(?:^|[\s,\/.;])(매|융|보|월)\s?\d+(?:\.\d+)?(?=\s|$|[,\/;])/g;
      while((mm = re.exec(ctx))) kinds[mm[1]] = 1;
      if(Object.keys(kinds).length < 2 || !(v > 0)) return m;
      if(k === '월') return v >= 10 ? p + '월세 ' + n + '만' : m;
      if(v >= 100 && k !== '매') return p + (k === '보' ? '보증금 ' : '융자 ') + n + '만';
      return p + (k === '매' ? '매매가 ' : k === '융' ? '융자 ' : '보증금 ') + n + '억';
    });
    s = s.replace(/(^|\s)@\s*(\d{1,4}(?:\.\d+)?)\s*만?(?=\s|$|원|[,.)])/g, '$1평당 $2만');
    s = s.replace(/(평|㎡)\s+평\s*(?=\d+\s*만)/g, '$1 평당 ');
    s = s.replace(/평\s*당\s*[:：]?\s*(\d{1,3}(?:,\d{3})?)(?=\s|$|[.\/)]|에)(?!\s*(?:만|억|천|백|원|평))/g, function(m, n){ return parseFloat(n.replace(/,/g, '')) >= 5 ? '평당 ' + n + '만' : m; });
    s = s.replace(/((?:급?매가|매매가|급매가)\s*[:：]?\s*)(\d{1,2})[.,](\d{3})(?!\s*(?:만|억|천|원|평|\d))/g, '$1$2,$3만');
    s = s.replace(/((?:^|[\s,.])대(?:지)?\s?)(\d{2,5})(\s*[,.\/]?\s*(?:건평|건물|건)\s?)(\d{2,5})(?=\s|$|[,.])(?!\s*(?:평|㎡|만|억|천|호|층))/g, '$1$2평$3$4평');
    var W1 = new RegExp('(?:\\d+\\s*채?\\s*)?(' + LIST030 + ')\\s*(?:와|과|하고|로|으로|랑)\\s*(?:도\\s*)?(?:맞)?교환', 'g');
    var W3 = new RegExp('(' + LIST030 + ')\\s*등\\s*(?:과|으로|과의)?\\s*(?:맞)?교환|\\/\\s*((?:[가-힣]{2,3}\\s?)?' + KW030 + ')\\s*(?:맞)?교환', 'g');
    var W2 = new RegExp('((?:맞)?교환\\s*(?:가능|대상|원함|희망|물건)?\\s*[:：.(]\\s*)(' + LIST030 + ')', 'g');
    var W4 = new RegExp('(교환\\s*)((?:[가-힣]{2,4}\\s)?' + LIST030 + ')\\s*(?:원함|희망|구함|원합니다|찾음)', 'g');
    s = s.replace(W4, function(m, h, w){ want = want || w; return h; });
    s = s.replace(W1, function(m, w){ want = want || w; return ' 교환'; });
    s = s.replace(W3, function(m, w, w2){ want = want || w || w2; return ' 교환'; });
    s = s.replace(W2, function(m, h, w){ want = want || w; return '교환가능 '; });
    /* 「의정부 오피스텔 교환 가능합니까」 — 앞에 번지가 따로 있으면 그 뒤 물건은 바꾸고 싶은 것 */
    if(!want) s = s.replace(new RegExp('((?:동|리|가)\\s*(?:산\\s*)?\\d+(?:-\\d+)?\\s*(?:번지)?\\s*(?:교환가?\\s*[\\d억천만가-하\\s]{0,20})?(?:융자\\s*[가-힣\\d]{1,8}\\s*)?)((?:서울|인천|부천|의정부|용인|천안|수원|안산|일산|분당|대전|청주)\\s*' + KW030 + ')(?=\\s*(?:확인|교환|몇))', 'g'), function(m, h, w){ want = w; return h + ' '; });
    return { text: s, want: String(want).replace(/\s+/g, ' ').trim() };
  }
  /* 땅 면적과 건물 면적을 따로 — 「대지218평 건평28평」「토지면적 = 1,424평 공장 = 150평」 */
  function areas030(t){
    var s = ' ' + String(t || '') + ' ', N = '\\s*(?:면적)?\\s*[:：=;]?\\s*(?:약\\s*)?([\\d,]+(?:\\.\\d+)?)\\s*(평|㎡|m2|m²|제곱미터)', o = {}, m, b, first, rest, U = function(u){ return u === '평' ? '평' : '㎡'; };
    m = s.match(new RegExp('[\\s,.(\\/](?:대지|토지|대|땅|임야|임|전|답)' + N)); if(!m) return o;
    /* 글의 첫 면적이 땅이고, 건물 면적이 바로 이어질 때만 한 물건으로 본다. 한 글에 물건이 여럿이면 다른 물건 것을 붙이면 안 된다 */
    first = s.match(RE_AREA); if(!first || first.index < m.index || first.index > m.index + m[0].length) return o;
    rest = s.slice(m.index + m[0].length, m.index + m[0].length + 60);
    b = rest.match(new RegExp('[\\s,.(\\/](?:건평|연면적|연건평|건물|건|공장|창고|주택)' + N)); if(!b || /문의|매매가|매가|급매가/.test(rest.slice(0, b.index))) return o;
    o.land = m[1] + U(m[2]); o.build = b[1] + U(b[2]);
    return o;
  }
  /* 「1305평 … 평당 65만」 — 평당가 바로 앞 면적과 셈한다. 시세·매입가 평당은 빼고, 뒤에 매매가가 붙어 있으면 그것을 쓴다 */
  function pyeong030(t){
    var s = String(t || ''), m = s.match(/평\s*당\s*[:：]?\s*((?:[\d,.]+\s*(?:억|만)\s*)(?:\d+\s*천)?)/); if(!m) return 0;
    var bef = s.slice(Math.max(0, m.index - 90), m.index), aft = s.slice(m.index + m[0].length, m.index + m[0].length + 40);
    if(/(?:시세|주변|입금|매입|공시지가|분양|신규|월세|임대)[^\d]{0,8}$/.test(bef) || /^\s*원?\s*(?:에\s*)?(?:매입|시세|정도\s*시세)/.test(aft) || /(?:매매가|매가|급매가?|매매금?|총)\s*[:：]?\s*\d/.test(aft)) return 0;
    var a = bef.match(/([\d,]+(?:\.\d+)?)\s*평(?!\s*당)/g); if(!a || a.length !== 1 || moneyList049(s.slice(0, m.index)).some(function(x){ return x.cat === 'SALE'; })) return 0;
    var p = parseFloat(a[0].replace(/[^\d.]/g, '')), v = 0, pm = m[1].match(/([\d,.]+)\s*(억|만)\s*(?:(\d+)\s*천)?/); if(pm) v = parseFloat(pm[1].replace(/,/g, '')) * (pm[2] === '억' ? 1e8 : 1e4) + (pm[3] ? +pm[3] * (pm[2] === '억' ? 1e7 : 1e3) : 0);
    /* 「220억 (평당 268만)」 — 적어 둔 총액이 셈과 거의 같으면 적은 값이 맞다 */
    var tot = moneyList049(s).filter(function(x){ return x.val >= 1e7 && Math.abs(x.val - p * v) <= p * v * 0.05; }); if(tot.length) return tot[0].val;
    return p > 0 && v > 0 ? Math.round(p * v) : 0;
  }
  /* 매물이 아닌 글을 더 거른다. 파는 글을 잘못 버리지 않게, 물건 단서와 함께 볼 때만 뺀다 */
  function nonListing030(raw){
    var s = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim();
    if(/(?:^|[^가-힣])부고(?:장|를|입|\s|$)|\[[^\]]*부고\]|訃告|故\s*[가-힣]{2,4}|빈소\s*[:：안는]|(?:^|[^가-힣])발인\s*[:：일은]|장례식장/.test(s) && !/매매|매가|급매|임대|교환|토지|상가|공장|창고|아파트|주택|[\d.]\s*평/.test(s)) return '부고';
    if(/^\[?\s*(?:Web발신\]?\s*)?\[?(?:토스|카카오페이|네이버페이|삼성페이|쿠팡|배달의민족|당근)\]?/.test(s) && !/매매|매가|급매|임대|교환|[\d.]\s*평/.test(s)) return '앱알림';
    if(/(?:\d+\s*억|\d+\s*천만?|\d+\s*만)\s*당\s*(?:월|두\s*달|한\s*달|\d+\s*달|하루|일)|급전|잔고\s*(?:증명|안내)|일수\s*(?:대출|가능)|지방세\.?\s*미납도/.test(s) && !/[\d.]\s*평|㎡|번지/.test(s)) return '대출광고';
    if([/자금\s*계획/, /대출\s*한도/, /채무/, /매도인\s*설득/, /리스크/, /인수자|현금화/].filter(function(x){ return x.test(s); }).length >= 3 && !/팝니다|급매|매물\s*(?:번호|안내)/.test(s)) return '자금계획';
    if(/경매|공매/.test(s) && /최저가|유찰|사건\s*번호|타경|입찰|낙찰|경매\s*물건|공매\s*물건|온비드/.test(s) && !/경매\s*(?:아님|취하|전)|낙찰\s*받(?:은|아)/.test(s)) return '경매';
    if(/^https?:\/\/\S+$/.test(s) && /youtu|instagram|threads|tiktok|facebook|blog\.naver|obituary/.test(s)) return '링크만';
    return '';
  }
  /* 「계약완료 ○○동 토지」처럼 글 첫머리가 완료면 새 물건이 아니라 끝났다는 소식이다 */
  function isDone030(raw){ return /^\s*(?:제목\s*)?[\[(【★●■♦️\s]*(?:계약|거래|매매|교환|임대)\s*완료(?!\s*(?:시|후|되면|전))/.test(String(raw || '').slice(0, 40))
    || (String(raw || '').length < 160 && /(?:계약|거래|매매|교환|임대)\s*(?:완료|성사)?\s*(?:되었|됐|했|하였)(?:습니다|어요|음|네요|다)?\s*[.!~]*\s*$/.test(String(raw || '').trim()))
    || (String(raw || '').length < 60 && /(?:계약|거래|매매|교환)\s*(?:완료|끝|종료)(?:입니다|요|됨)?\s*[.!~]*\s*$/.test(String(raw || '').trim())); }
  /* 「다른 데 돌리지 마세요」 — 준 사람이 돌리지 말라고 한 글 */
function isHold030(raw){
    var t = String(raw || '').replace(/\s+/g, ' ');
    return /(?:돌리|뿌리|흘리|퍼뜨리|퍼트리|유포하|노출하|오픈하|공유하|전달하|배포하|유출하|소문\s*내|내돌리|올리|알리|넘기)지\s*(?:는\s*)?(?:마|말|않|좀\s*마)|돌리마|뿌리마|올리마(?=세|시|십)|(?:공유|유출|전달|배포|유포|오픈|노출|공개|외부\s*유출|재전송|돌리기|뿌리기)\s*(?:은|는|를|을)?\s*(?:절대\s*)?(?:금지|금물|불가|하지\s*(?:마|말)|사절|x(?![a-z])|X(?![A-Za-z])|×|❌|🚫|노노|안\s*(?:됨|돼|됩))|광고\s*(?:금지(?!\s*(?:구역|지역))|하지\s*(?:마|말)|x(?![a-z])|X(?![A-Za-z])|×)|비공개\s*(?:물건|매물|요망|부탁|입니다)|(?:비밀|보안)\s*(?:유지|엄수|부탁|요망|지켜)|혼자만\s*(?:보|아|알)|(?:본인|사장님)만\s*(?:보|아|알)|다른\s*(?:데|곳|분|부동산|사람)(?:에|에게|한테|께)?(?:는|도)?\s*(?:절대\s*)?(?:주지|보내지|말하지|얘기하지|이야기하지)\s*(?:마|말)|대외비/.test(t);
  }
  /* 031 — 동·호수. 같은 번지라도 호수가 다르면 다른 물건이다 */
  function unitOf031(raw){
    var t = String(raw || '').replace(/\s+/g, ' '), d = t.match(/(?:^|[^\d,.])(\d{1,4})\s*동(?!\s*(?:산|\d+-))(?=\s|,|\d|$)/), o = [], m, re = /(?:^|[^\d,.\-])(\d{2,4})(?:\s*,\s*(?=\d{2,4}))?\s*호(?!\s*선)/g;
    while((m = re.exec(t)) && o.length < 6) o.push(m[1]);
    return (d ? d[1] + '동' : '') + (o.length ? o.sort().join(',') + '호' : '');
  }
  /* 글에 적힌 번지 숫자들(12-3 · 산24). 전화번호·평수는 뺀다 */
  function lotNums031(raw){
    var t = String(raw || '').replace(/0\d{1,2}[-.\s]\d{3,4}[-.\s]\d{4}/g, ' '), o = [], m, re = /(?:^|[^\d\-.,])(산\s*\d{1,4}(?:-\d{1,4})?|\d{1,4}-\d{1,4})(?![\d\-.,]*\s*(?:평|㎡|억|만|천|층|호|세대|m))(?![\d\-])/g;
    while((m = re.exec(t)) && o.length < 20) o.push(m[1].replace(/\s+/g, ''));
    return o;
  }
  /* 031 — 한 글에 든 물건 여러 개를 나눈다. 빈 줄 → 번호 매김 → 줄 순서로 해 보고,
     토막마다 지역·가격이 다 읽힐 때만 나눈다. 인사말·연락처 줄은 버려도 되지만 금액·면적이 든 줄이 남으면 나누지 않는다 */
  function split031(raw){
    var t = String(raw || '').replace(/\r\n?/g, '\n'), tries = [t.split(/\n\s*\n+/), t.split(/(?:^|\n|\s)(?=(?:[①-⑳]|\(?\d{1,2}[.)](?!\d)|\d{1,2}번\s*[:.)]|[■●▶◆★]\s?)\s*[가-힣])/), t.split(/\n+/)];
    for(var i = 0; i < tries.length; i++){
      var c = tries[i].map(function(x){ return x.trim(); }).filter(Boolean); if(c.length < 2 || c.length > 30) continue;
      var good = [], bad = false;
      for(var k = 0; k < c.length; k++){
        var body = c[k].replace(/^(?:[①-⑳]|\(?\d{1,2}[.)](?!\d)|\d{1,2}번\s*[:.)]|[■●▶◆★])\s*/, ''), l = null, f = null;
        if(isDone030(body) && body.length > 7){ good.push(body); continue; }
        try{ l = parseOne049(body); f = l && listingFields049(l, body); }catch(e){}
        if(f && f.price && f.region && (f.addr || f.area || f.kind) && (f.area || f.kind)){ good.push(body); continue; }
        if(/\d\s*(?:억|천만|만\s*원|평|㎡)|(?:동|리)\s*(?:산\s*)?\d+-\d+/.test(body)){ bad = true; break; }
      }
      if(bad && i === 2) break;
      if(!bad && good.length > 1) return isHold030(t) ? good.map(function(x){ return isHold030(x) ? x : x + '\n(돌리지 마세요)'; }) : good;
    }
    /* 「물건 줄 + 융자·임대 줄」이 되풀이되는 글: 지역과 종류(또는 면적)가 새로 나오는 줄에서 끊는다 */
    var ln = t.split(/\n+/).map(function(x){ return x.trim(); }).filter(Boolean), g = [];
    if(ln.length > 2 && ln.length < 60){
      ln.forEach(function(x){ var l = null, f = null; try{ l = parseOne049(x); f = l && listingFields049(l, x); }catch(e){}
        if(f && f.region && (f.area || f.kind)) g.push([x]); else if(g.length) g[g.length - 1].push(x); });
      g = g.map(function(x){ return x.join('\n'); });
      if(g.length > 1 && g.every(function(x){ var l = parseOne049(x), f = l && listingFields049(l, x); return f && f.price && f.region; })) return isHold030(t) ? g.map(function(x){ return isHold030(x) ? x : x + '\n(돌리지 마세요)'; }) : g;
    }
    return [];
  }

  var parseOne049base = parseOne;
  /* 049 — listing2 재처리 전용. 기존 parseOne(/realty·/listing·/api/intake)은 그대로 둔다(455 회귀 보존). */
  function parseOne049(text0, src, from, when){
    var td030 = tidy030(text0), text = td030.text;
    if(nonListing030(text0) || nonListing049(text)) return null;   /* 049c — 비매물(입금 알림·독촉·광고·구함·문의·인사…)은 매물장에 넣지 않는다 */
    var l = parseOne049base(text, src, from, when);
    var raw = String(text || ''), t = clean(raw);
    /* 주소·지역 */
    var ad = pickAddr049(raw, t);
    if(ad.cand){
      l.addr = ad.addr; l.jibun = ad.jibun;
      if(ad.region) l.region = ad.region;
      if(ad.parcels){ l.parcels = ad.parcels; l.parcelCount = ad.parcels.length; }
    } else {
      l.addr = ''; l.jibun = '';
      l.region = ad.region || ad.r0 || '';
      if(l.road){
        var rm = String(l.road).match(/^([가-힣]{1,6}(?:로|길))\s*(\d+(?:-\d+)?(?:\s*길\s*\d+)?)$/);
        if(rm) l.addr = rm[1] + ' ' + rm[2];
      }
    }
    /* 부동산 이름이 '번지'로 잡힌 것 정리 */
    if(l.buildingName && /^번지/.test(l.buildingName)){ delete l.buildingName; if(l.building && /^번지/.test(l.building)) delete l.building; }
    /* 면적 */
    var ar = area049(raw, t);
    if(ar) l.area = ar;
    /* 지목 */
    var kd = kind049(t, l);
    if(kd || t.search(PLAN675) >= 0) l.kind = kd;
    /* 임대 조건 — 049 규칙이 찾은 값만 쓴다(「10월 1일」 같은 날짜를 월세로 읽지 않게) */
    var ls = lease049(t);
    l.deposit = ls.deposit;
    l.monthly = ls.monthly;
    /* 거래 가격 */
    /* 055 — 평당가 × 평수로 셈한 매매가(입금 평당은 하한선이라 빼고, 이름표 붙은 매매가가 없을 때만 쓴다)
       641 — 지목(kind)이 비어 있는 글도 면적 1건 + 평당가면 셈한다(「충남 당진시 석문면 난지도리 290평 평당 50만」 → 1억 4,500만) */
    var fromPy = l.saleFromPyeong && l.pyeongSource !== '입금' && l.sale ? l.sale : 0;
    if(!fromPy && l.pyeongPrice && l.pyeongSource !== '입금' && (!l.kind || /토지|임야|대지|농지|과수원|잡종지|^전$|^답$/.test(l.kind || '') || /나대지|대지|토지|임야|부지|전답|농지/.test(t))){
      var pys = (t.match(/[\d,]+(?:\.\d+)?\s*평(?!\s*당|형)/g) || []).map(function(x){ return parseFloat(x.replace(/[^\d.]/g, '')); }).filter(function(x, i, v){ return x > 0 && v.indexOf(x) === i; });
      if(pys.length === 1) fromPy = Math.round(l.pyeongPrice * pys[0]);
    }
    var py030 = pyeong030(t), forcePy030 = false; if(py030){ fromPy = py030; forcePy030 = true; }
    var pr = price049(raw, t, l);
    if(fromPy && (!pr.cat || pr.guess || forcePy030)) pr = { price: wonText049(fromPy), sale: fromPy, salePrice: fromPy, bunyang: null, cat: 'SALE', value: fromPy };
    else if(pr.ref030) (l.warn = l.warn || []).push('신고가를 매매가로 봄 — 확인 필요');
    else if(pr.guess) (l.warn = l.warn || []).push('이름표 없는 금액을 매매가로 봄 — 확인 필요');
    l.priceCat049 = pr.cat;
    if(pr.cat === 'SALE'){
      l.sale = pr.sale; l.salePrice = pr.salePrice; l.price = pr.price;
      if(l.bunyangPrice && l.sale === l.bunyangPrice) l.bunyangPrice = null;
    } else if(pr.cat === 'BUNYANG'){
      l.sale = null; l.salePrice = null; l.bunyangPrice = pr.bunyang; l.price = pr.price;
    } else if(pr.cat === 'LEASE'){
      l.sale = null; l.salePrice = null; l.price = pr.price; l.leasePrice049 = true;
    } else if(pr.price){
      l.price = pr.price;
    } else {
      l.price = '';
    }
    /* 거래 구분 */
    var dl = deal049(l, pr.cat, t);
    l.deal049v = dl;
    if(dl) l.type = dl;
    /* 링크 */
    l.url = url049(raw);
    /* 요약·제목 다시 계산 */
    if(typeof finish042 === 'function') finish042(l);
    l.title = titleOf(l);
    /* 030 — 바꾸고 싶은 물건 · 땅/건물 면적 · 돌리지 말라는 글 */
    if(!l.kind){ var kx030 = (t.match(/과수원|나대지|잡종지|(?:^|\s)땅(?=\s|\d|$)/) || [])[0]; if(!kx030 && /(?:^|[\s,.])대\s*[\d,.]+\s*(?:평|㎡|m2)/.test(t)) kx030 = '나대지';
      if(kx030) l.kind = /땅/.test(kx030) ? '토지' : kx030 === '나대지' ? '대지' : kx030; }
    if(!l.region){ var is030 = t.match(/(?:^|\s)((?:대부|영종|강화|영흥|안면|거제|완|진|울릉|제주|선유|무의|석모|교동)도)(?=\s|$)/); if(is030) l.region = is030[1]; }
    if(/^(?:대지|토지|건물|)$/.test(l.kind || '')){
      var k030 = (t.match(/생활형\s*숙박|단란주점|노래방/) || [])[0];
      if(k030) l.kind = /숙박/.test(k030) ? '숙박' : '상가';
      else if(l.kind === '건물' && /주택/.test(t.replace(/공동\s*주택|주택\s*(?:가능|부지)/g, ''))) l.kind = '주택';
      else if(/^(?:대지|토지)$/.test(l.kind || '') && areas030(t).build){ var kb030 = (t.match(/공장|창고|단독주택|전원주택|주택|상가|빌딩|건물/) || [])[0]; if(kb030) l.kind = kb030; }
    }
    if(/^(?:토지|대지)$/.test(l.kind || '') && /생활형\s*숙박/.test(t)) l.kind = '숙박';
    if(l.kind === '창고' && /매장|음식점|체인점/.test(t)) l.kind = '상가';
    /* 031 — 「공장 대지 800평」의 대지는 땅 면적 이름표다. 건물 낱말이 따로 있으면 그쪽이 종류다 */
    if(/^(?:토지|대지)$/.test(l.kind || '') && /(?:대지|토지)\s*(?:면적)?\s*[:：=;]?\s*(?:약\s*)?[\d,.]+\s*(?:평|㎡|m2|m²|제곱)/.test(t) && !/(?:공장|창고|주택|펜션|상가|물류|모텔|호텔)\s*(?:부지|용지|허가|가능|신축|터)|(?:부지|나대지|건축\s*가능)/.test(t)){
      var kn031 = (t.match(/(공장|창고|주유소|호텔|모텔|풀빌라|펜션|고시원|요양원|상가주택|상가|빌딩|단독주택|전원주택|다가구|주택)[^가-힣]{0,6}(?:대지|토지)\s*(?:면적)?\s*[:：=;]?\s*(?:약\s*)?[\d,.]+\s*(?:평|㎡|m2|m²|제곱)/) || [])[1]; if(kn031) l.kind = kn031;
    }
    l.want030 = td030.want; l.text030 = text;
    var ar030 = areas030(t);
    if(ar030.land && ar030.build){ l.area = '대지 ' + ar030.land + ', 건물 ' + ar030.build; l.area030 = l.area; }
    l.hold030 = isHold030(text0);
    return l;
  }

  root.KTS_REALTY = {
    DEAL: DEAL, DEAL_GATE: DEAL_GATE, KINDS: KINDS, HARD_NO: HARD_NO, WORDS: WORDS,
    clean: clean, isRealty: isRealty, parseOne: parseOne, parseText: parseOne, parseOne049: parseOne049,
    wonNum: wonNum, wonText: wonText, pyText: pyText, addrOf: addrOf, hardTextOf: hardTextOf,
    summaryOf: summaryOf, keyOf: keyOf, stripChatPrefix: stripChatPrefix,
    priceOf: priceOf, regionOf: regionOf, phoneOf: phoneOf, kindOf: kindOf, areaOf: areaOf,
    normPhone: normPhone, maskPhone: maskPhone, decodeMime: decodeMime, verdict: verdict,
    titleOf: titleOf, leasesOf: leasesOf, leaseTotals: leaseTotals,
    finish: finish042, story: story042, gate: gate042, sumCheck: sumCheck042, fromListing: fromListing042, won: won42,
    listingFields: listingFields049, area049: area049, url049: url049, kind049: kind049, deal049: deal049, scanNorm: scanNorm049, addrDebug: function(raw){ return { s: scanNorm049(raw), cands: collectAddr049(scanNorm049(raw)), regionOnly: regionOnly049(scanNorm049(raw)), loose: regionLoose049(scanNorm049(raw)) }; }, leaseDebug: lease049, moneyDebug: moneyList049, nonListing049: function(raw){ return nonListing030(raw) || nonListing049(tidy030(raw).text); }, isDone: isDone030, isHold: isHold030, unitOf: unitOf031, lotNums: lotNums031, splitMany: split031, tidy030: tidy030, version: '20261228c'
  };
})(typeof window !== "undefined" ? window : globalThis);

export const KTS_REALTY = globalThis.KTS_REALTY;
export const KTS_JARGON = [
 "실투/실투금/실투자금/인수금 → 실투자금 (실투자금 = 매매가 − 융자 − 보증금) · 승계하는 융자·보증금이 적혀 있지 않으면 확인 필요로 표시.",
 "안고 → 융자 또는 보증금 (매매가 = 실투자금 + 안고 가는 금액) · 앞에 융자·대출·전세·보증금이라는 말이 없으면 어느 쪽인지 확인 필요.",
 "승계 → 융자 또는 보증금 · 대출 승계는 금융기관 심사로 안 될 수 있어 현장 확인 필요.",
 "마피/마이너스피/마이너스 프리미엄 → 매매가 (매매가 = 분양가 − 마피) · 분양가가 없으면 매매가를 계산하지 않고 확인 필요. 옵션·확장비 포함 여부는 현장 확인 필요.",
 "무피 → 매매가 (매매가 = 분양가) · 옵션·확장비 포함 여부는 현장 확인 필요.",
 "대물/대물변제 → 교환조건 · 대금 전부인지 일부인지, 물건 값을 얼마로 치는지 현장 확인 필요.",
 "통매각/통매매 → 매매가 · 토지·부속 건물 포함 범위는 현장 확인 필요.",
 "무권리 → 권리금 (권리금 = 0) · 시설비를 따로 받는 경우가 있어 현장 확인 필요.",
 "권리금/권리 → 권리금 · '권리'만 있으면 권리관계를 말하는지 금액을 말하는지 확인 필요.",
 "임차권 → 보증금·월세 · 양도에는 임대인 동의가 필요해 확인 필요. '임차권 등기'는 다른 뜻(보증금 미반환 때의 등기).",
 "깔세 → 월세 (선납액 = 월세 × 개월 수) · 적힌 금액이 한 달 치인지 전체 기간 치인지 확인 필요.",
 "무보증 → 보증금 (보증금 = 0) · 월세 선납 조건이 붙는지 현장 확인 필요.",
 "평당 → 매매가 (매매가 = 평당가 × 평수) · 대지 평인지 건물(연면적) 평인지 확인 필요. '주변 평당'은 시세이지 매매가가 아님.",
 "분양가 → 분양가 · 부가세 포함 여부와 실제 매매가는 확인 필요.",
 "입금/입금가 → 매매가 · '입금 33%'는 계약금 비율인지 매매 비율인지 현장 확인 필요.",
 "교환 → 교환조건 (정산금 = 내 물건 순가치 − 상대 물건 순가치) · 원하는 물건·지역·융자 정리 방식은 확인 필요.",
 "갭/갭투자 → 실투자금 (갭 = 매매가 − 전세보증금) · 융자가 함께 있으면 실투자금과 달라지므로 확인 필요.",
 "전대/전대차 → 월세 · 집주인(임대인) 동의가 있는지 반드시 확인 필요."
];
