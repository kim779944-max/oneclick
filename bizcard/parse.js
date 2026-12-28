/* ==========================================================================
   문자 → 물건표 파서 (5초 매물장)
   · 붙여넣은 매물 문자에서 종류·소재지·면적·가격·특징·연락처를 뽑는다.
   · 서버 없이 브라우저에서만 동작한다. 못 뽑은 칸은 비워 두고 사람이 고친다.
   ========================================================================== */
(function (g) {
  'use strict';

  var SIDO = ['서울특별시', '서울시', '서울', '부산광역시', '부산시', '부산', '대구광역시', '대구시', '대구',
    '인천광역시', '인천시', '인천', '광주광역시', '광주시', '광주', '대전광역시', '대전시', '대전',
    '울산광역시', '울산시', '울산', '세종특별자치시', '세종시', '세종', '경기도', '경기', '강원특별자치도',
    '강원도', '강원', '충청북도', '충북', '충청남도', '충남', '전북특별자치도', '전라북도', '전북',
    '전라남도', '전남', '경상북도', '경북', '경상남도', '경남', '제주특별자치도', '제주도', '제주'];

  var SIDO_FULL = {
    '서울': '서울특별시', '서울시': '서울특별시', '부산': '부산광역시', '부산시': '부산광역시',
    '대구': '대구광역시', '대구시': '대구광역시', '인천': '인천광역시', '인천시': '인천광역시',
    '광주': '광주광역시', '광주시': '광주광역시', '대전': '대전광역시', '대전시': '대전광역시',
    '울산': '울산광역시', '울산시': '울산광역시', '세종': '세종특별자치시', '세종시': '세종특별자치시',
    '경기': '경기도', '강원': '강원특별자치도', '강원도': '강원특별자치도', '충북': '충청북도',
    '충남': '충청남도', '전북': '전북특별자치도', '전라북도': '전북특별자치도', '전남': '전라남도',
    '경북': '경상북도', '경남': '경상남도', '제주': '제주특별자치도', '제주도': '제주특별자치도'
  };

  /* 지목·종류 — 위에서부터 먼저 맞는 것 하나 */
  var KINDS = [
    [/사우나|찜질방|목욕탕/, '사우나·찜질방'],
    [/임야|산지|산림|林地/, '임야'],
    [/전원주택지|전원주택부지/, '대지'],
    [/과수원/, '과수원'],
    [/답\s*[0-9]|전답|논\b|답지/, '답'],
    [/농지|농림지/, '농지'],
    [/대지(?!지분)|택지|주택지|집터/, '대지'],
    [/공장용지|공장부지|공장/, '공장'],
    [/창고|물류창고/, '창고'],
    [/상가|근린상가|근생|상업용/, '상가'],
    [/오피스텔/, '오피스텔'],
    [/아파트/, '아파트'],
    [/빌라|다세대|연립/, '빌라'],
    [/단독주택|주택/, '주택'],
    [/야적장|적치장/, '야적장'],
    [/토지|땅/, '토지']
  ];

  /* 특징 사전 — 문자에 나온 것만 표시한다(없는 것을 만들지 않는다) */
  var TAGS = [
    ['도로접', /도로\s*접|도로접|접도|도로변|대로변|국도|지방도|접면/],
    ['맹지', /맹지|도로\s*없|진입\s*불가/],
    ['전원주택지', /전원주택/],
    ['계획관리', /계획관리/],
    ['보전관리', /보전관리/],
    ['생산관리', /생산관리/],
    ['자연녹지', /자연녹지/],
    ['농림지역', /농림지역/],
    ['형질변경', /형질\s*변경/],
    ['개발행위', /개발행위|개발허가/],
    ['분할', /분할/],
    ['합필', /합필|합병/],
    ['태양광', /태양광|발전소/],
    ['급매', /급매|급처|시급|특가/],
    ['실입주', /실입주|입주/],
    ['리모델링', /리모델링|리모델/],
    ['역세권', /역세권|역\s*근처/],
    ['평지', /평지|완경사|평탄/],
    ['경사지', /경사|급경사|산비탈/],
    ['계곡', /계곡|냇가|하천/],
    ['직접거래', /직접거래|주인직접|소유자/]
  ];

  /* ---------- 숫자 뽑기 ---------- */
  function cleanNum(s) {
    return String(s == null ? '' : s).replace(/(\d),(?=\d{3})/g, '$1').replace(/[^\d.]/g, '');
  }

  function parseMoney(s) {
    s = String(s || '').replace(/(\d),(?=\d{3})/g, '$1').replace(/\s+/g, ' ');
    var total = 0, hit = false, lastUnit = 0, lastIdx = 0;
    var re = /(\d+(?:\.\d+)?)\s*(억|천만|백만|만|천)/g, m;
    while ((m = re.exec(s))) {
      var v = parseFloat(m[1]), u = m[2];
      if (u === '억') { total += v * 1e8; lastUnit = 1e8; }
      else if (u === '천만') { total += v * 1e7; lastUnit = 1e7; }
      else if (u === '백만') { total += v * 1e6; lastUnit = 1e6; }
      else if (u === '만') { total += v * 1e4; lastUnit = 1e4; }
      else if (u === '천') {
        var unit = lastUnit >= 1e8 ? 1e7 : 1e3;   /* '3억8천' = 3억 8천만 */
        total += v * unit; lastUnit = unit;
      }
      hit = true; lastIdx = re.lastIndex;
    }
    if (!hit) {
      var bare = s.match(/(\d{7,})\s*원?/);
      return bare ? parseInt(bare[1], 10) : null;
    }
    /* '3억5' 처럼 억 뒤 숫자만 붙은 경우 → 5천만 */
    var tail = s.slice(lastIdx).match(/^\s*(\d{1,2})(?=\s|$|원|,)/);
    if (tail && lastUnit === 1e8) total += parseInt(tail[1], 10) * 1e7;
    return total || null;
  }

  function parseArea(text) {
    var out = { m2: null, p: null };
    var a1 = text.match(/([\d,]+(?:\.\d+)?)\s*(?:㎡|m2|m²|제곱미터)/i);
    var a2 = text.match(/([\d,]+(?:\.\d+)?)\s*평/);
    if (a1) { var v = parseFloat(cleanNum(a1[1])); if (isFinite(v) && v > 0) out.m2 = Math.round(v * 10) / 10; }
    if (a2) { var q = parseFloat(cleanNum(a2[1])); if (isFinite(q) && q > 0) out.p = Math.round(q); }
    if (out.m2 == null && out.p != null) out.m2 = Math.round(out.p * 3.305785 * 10) / 10;
    if (out.p == null && out.m2 != null) out.p = Math.round(out.m2 / 3.305785);
    return out;
  }

  /* ---------- 상가·건물 물건 문자 (302수리C · 2026-11-28) ----------------------
     「대205 건266(5층)융자9억3천 /보)1억2천/월800. =매23억」처럼 기호로 붙여 쓴
     상가·건물 매물에서 대지·건물·층수·융자·보증금·월세·매매가를 라벨 단위로 갈라 낸다.
     라벨이 있는 값만 만든다 — 없는 것을 만들지 않는다. */
  var UNIT_FROM_PY = 3.305785;
  function moneyChunk(s) {
    var m = String(s || '').match(/((?:[\d,]+(?:\.\d+)?\s*(?:억|천만|백만|만|천)\s*)+)/);
    if (!m) { m = String(s || '').match(/^\s*([\d,]{1,9})/); if (!m) return null; }
    var v = parseMoney(m[1]);
    /* 680 — 「2천5백만」은 2,500만이다(앞의 「2천」을 2천 원으로 세던 것) */
    if (/^\s*[\d.,]+\s*천\s*\d\s*백\s*만/.test(m[1])) v = wonOf(m[1].match(/^\s*[\d.,]+\s*천\s*\d\s*백\s*만/)[0]);
    /* 349번 — 「보증금5천」처럼 「만」자를 빼고 적은 것은 5천만 원으로 읽는다 */
    if (v && v < 1e6 && /^\s*[\d.,]+\s*천\s*$/.test(m[1])) v = v * 1e4;
    return v;
  }
  /* ---------- 융자 (680번 · 2026-12-28) ----------------------------------------
     「융자 9억3천」 「융자/3억」 「융자금: 300,000,000원」 「은행대출 3억5」 「융자승계 3억」
     「3억 융자」 「융자 70%」 「채권최고액 3억6천」 「무융자」 를 한 곳에서 읽는다.
     · 「대출 5억 가능」·「대출 70%까지 가능」은 앞으로 받을 수 있는 돈이지 지금 있는 융자가 아니다 → 뺀다
     · 「융자승계」처럼 금액이 없으면 값을 만들지 않는다(미확인)
     → {won, pct, max(채권최고액으로 읽음), free(없다고 적힘), at, end} */
  var W_N = '\\d[\\d,]*(?:\\.\\d+)?';
  var W_END = '(?![\\d,.]*\\d|\\s*(?:[/\\-~]\\s*\\d|호|층|평|㎡|m|동|번|필|년|월|일|개|세대|가구|%|프로|퍼|억|천|백))';
  var W_AMT = '(?:' + W_N + '\\s*억(?:\\s*\\d[\\d,]*(?:\\.\\d+)?\\s*천(?:\\s*\\d\\s*백)?(?:\\s*만)?(?!\\s*/\\s*\\d)|\\s*\\d[\\d,]*\\s*(?:백\\s*만|만)|\\d{1,4}' + W_END + '|\\s*(?:\\d,\\d{3}|\\d{4})' + W_END + ')?'
    + '|' + W_N + '\\s*천(?:\\s*\\d\\s*백)?(?:\\s*만)?|' + W_N + '\\s*백\\s*만|' + W_N + '\\s*만|\\d{1,3}(?:,\\d{3}){2,}|\\d{7,}|(?:\\d{1,3},\\d{3}|\\d{4,6})' + W_END + ')';
  /* 금액 한 토막 → 원. 「3억5」=3억5천만 · 「3억 5,000」=3억5천만 · 「2천5백」=2,500만 · 「5000」=5,000만 */
  function wonOf(tok) {
    var t = String(tok || '').replace(/[\s,]/g, '').replace(/원$/, ''), v = 0, m = t.match(/^([\d.]+)억/);
    if (m) { v = parseFloat(m[1]) * 1e8; t = t.slice(m[0].length); }
    var eok = !!m;
    if (!t) return v ? Math.round(v) : null;
    if (/^\d+$/.test(t)) {
      var n = parseInt(t, 10);
      if (eok) return Math.round(v + (t.length === 1 ? n * 1e7 : n * 1e4));
      return n >= 1e7 ? n : n * 1e4;
    }
    m = t.match(/^(?:([\d.]+)천)?(?:([\d.]+)백)?(?:([\d.]+))?만?$/);
    if (!m) return null;
    v += ((parseFloat(m[1]) || 0) * 1000 + (parseFloat(m[2]) || 0) * 100 + (parseFloat(m[3]) || 0)) * 1e4;
    return v > 0 ? Math.round(v) : null;
  }
  var LOAN_BANK = '(?:[가-힣]{0,6}(?:은행|농협|신협|수협|축협|새마을금고|금고|캐피탈)|제?\\s*[12]\\s*금융권?)';
  var LOAN_FILL = '(?:\\s|[-–—:：·,/()\\[\\]=~]|승계|인수|금액|금|액|잔액|원금|총액|총|합계|현재|기존|설정액|설정|비율|있음|있고|약|은|는|이|가|' + LOAN_BANK + '){0,8}?';
  var LOAN_KEY = '(?:융자|근저당권?|저당권?|대출|담보|채무)';
  /* 금액 뒤가 이러면 융자가 아니다 — 받을 수 있는 한도 */
  var LOAN_NOT = /^\s*원?\s*(?:까지|정도|이상|내외|선|한도)?\s*(?:추가|신규)?\s*(?:대출|융자)?\s*(?:이|도)?\s*(?:가능|나옴|나옵|나와|됩니다|예상|받을\s*수)/;
  var LOAN_SALE = /^\s*원?\s*(?:에\s*)?(?:매매|매도|급매|매각|전세)(?!\s*가?\s*[:：]?\s*\d)/;   /* 「융자 있음 / 3억 매매」의 3억은 매매가 */
  var NOLOAN = /(?:융자|대출|근저당|채무|담보)\s*(?:금|액)?\s*[:：\-(]?\s*(?:전혀\s*|일절\s*)?(?:없|無|무(?![가-힣]|\s*이자|\s*조건)|무(?=입니다|임|이며)|0\s*(?:원|만)?(?![\d.,억천만%])|x(?![a-z]))|무\s*(?:융자|대출|담보|근저당)/i;
  function loanOf(text) {
    var s = ' ' + String(text || '').replace(/\u00a0/g, ' ').replace(/[＼／]/g, '/').replace(/％/g, '%').replace(/\r/g, ''), r = { won: null, pct: null, max: false, free: false, at: 0, end: 0 };
    function scan(src, ok) {
      var re = new RegExp(src, 'g'), m;
      while ((m = re.exec(s))) {
        var end = m.index + m[0].length, pre = s.slice(Math.max(0, m.index - 6), m.index + (m[0].length - m[0].replace(/^[\s/,·\n]+/, '').length));
        if (!/무\s*$/.test(pre) && !LOAN_NOT.test(s.slice(end, end + 24)) && !(/[\n/,]|있|승계/.test(m[0].slice(1)) && LOAN_SALE.test(s.slice(end, end + 24))) && (!ok || ok(m, pre, s.slice(end, end + 6)))) return { v: m[1], at: Math.max(0, m.index - 1), end: end - 1 };
        re.lastIndex = m.index + 1;
      }
      return null;
    }
    function won(h, max) { var v = h && wonOf(h.v); if (!v) return false; r.won = v; r.max = !!max; r.at = h.at; r.end = h.end; return true; }
    var pc = function (m) { var v = parseFloat(m[1]); return v >= 10 && v <= 100; };        /* 10% 아래는 금리다 */
    if (!won(scan(LOAN_KEY + LOAN_FILL + '(' + W_AMT + ')'))
      && !won(scan('융\\s*(' + W_N + '\\s*(?:억|천)(?:\\s*' + W_N + '\\s*천)?(?:\\s*만)?)'))
      && !won(scan('(?:^|[\\s/,·])(' + W_AMT + ')\\s*원?\\s*(?:융자|대출)(?=\\s*(?:승계|있|안고|끼고|포함|인수|$|[/,\\n·.)]))', function (m, pre) { return !/(?:매|매가|매매|매매가|급매|보증금|보|가격|분양가)\s*[:：]?\s*$/.test(pre); }))) {
      var h = scan(LOAN_KEY + LOAN_FILL + '(\\d{1,3}(?:\\.\\d+)?)\\s*(?:%|프로|퍼센트)', pc);
      if (h) { r.pct = parseFloat(h.v); r.at = h.at; r.end = h.end; }
      else if (!won(scan('채권\\s*최고\\s*액?' + LOAN_FILL + '(' + W_AMT + ')'), true))
        won(scan(LOAN_BANK + '\\s*[:：]?\\s*(' + W_AMT + ')', function (m, pre, next) { return !/층\s*$|\d\s*호\s*$/.test(pre) && !/^\s*(?:원\s*)?\//.test(next) && !/금융/.test(m[0]); }));
    }
    r.free = !r.won && !r.pct && NOLOAN.test(s);
    return r;
  }

  /* ---------- 호실(집합건물) 면적 (680번) — 전용·공급·계약·대지권을 라벨로만 가른다 ---------- */
  function unitAreas(text) {
    var s = ' ' + String(text || '').replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' '), o = { excl: null, supply: null, contract: null, land: null, any: null, multi: false }, exs = [];
    var U = '\\s*(㎡|m2|m²|제곱미터|평방미터|평방|평(?!당|수|균|방))', V = '([\\d,]+(?:\\.\\d+)?)' + U, SEP = '\\s*[:：=\\-]?\\s*(?:약\\s*)?';
    var EX = '(?:전용|전유|실평수|실면적|실사용)', SU = '(?:공급|총\\s*분양|분양)', LAB = '\\s*(?:면적|평수|부분)?';
    function m2(n, u) { var v = parseFloat(String(n).replace(/,/g, '')); return !(v > 0) ? null : Math.round((/^평(?!방)/.test(u || '') ? v * UNIT_FROM_PY : v) * 100) / 100; }
    function key(w) { return /전|실/.test(w) ? 'excl' : /계약/.test(w) ? 'contract' : 'supply'; }
    function take(k, re, fn) {
      s = s.replace(new RegExp(re, 'gi'), function () { var a = arguments, v = fn ? fn(a) : m2(a[1], a[2]); if (v && k && o[k] == null) o[k] = v; if (v && k === 'excl') exs.push(v); return ' ; '; });
    }
    /* 「공급/전용 112/84㎡」 */
    take('', '(' + SU + '|' + EX + '|계약)' + LAB + '\\s*[/·]\\s*(' + EX + '|' + SU + '|계약)' + LAB + SEP + '([\\d,.]+)' + U + '?\\s*[/·]\\s*' + V, function (a) {
      var u = a[4] || a[6]; [[a[1], a[3], u], [a[2], a[5], a[6]]].forEach(function (x) { var k = key(x[0]); if (o[k] == null) o[k] = m2(x[1], x[2]); }); return null;
    });
    /* 대지권 — 「1234.5분의 23.4」 「23.4/1234.5」 「대지지분 12평」 */
    var LD = '(?:대지권|대지\\s*지분|토지\\s*지분)\\s*(?:면적|비율)?' + SEP;
    take('land', LD + '[\\d,.]+\\s*(?:㎡|m2|m²)?\\s*분의\\s*([\\d,]+(?:\\.\\d+)?)\\s*(㎡|m2|m²)?', function (a) { return m2(a[1], '㎡'); });
    take('land', LD + '([\\d,]+(?:\\.\\d+)?)\\s*(?:㎡|m2|m²)?\\s*/\\s*[\\d,]+(?:\\.\\d+)?\\s*(?:㎡|m2|m²)?', function (a) { return m2(a[1], '㎡'); });
    take('land', LD + V);
    /* 「84.9㎡(전용)」 */
    take('', V + '\\s*\\(\\s*(전용|전유|공급|분양|계약)\\s*(?:면적)?\\s*\\)', function (a) { var k = key(a[3]); if (o[k] == null) o[k] = m2(a[1], a[2]); return null; });
    take('excl', '[^가-힣]' + EX + LAB + SEP + '\\(?' + V);
    take('supply', SU + LAB + SEP + '\\(?' + V);
    take('contract', '계약' + LAB + SEP + '\\(?' + V);
    take('', '(?:공용|공유)' + LAB + SEP + '\\(?' + V, function () { return null; });
    /* 단위를 빼고 쓴 「전용84」「전용 59.97」 — 국민주택 규모·소수 두 자리만 ㎡로 본다 */
    take('excl', '[^가-힣]전용' + LAB + SEP + '(\\d{2,3}\\.\\d{1,2}|49|59|74|84|101|114)(?![\\d.,]|\\s*(?:평|%|억|만|천|세대|호|대))', function (a) { return m2(a[1], '㎡'); });
    /* 라벨 없는 면적 하나 — 대지·토지·건평이 붙은 것은 뺀다 */
    s = s.replace(new RegExp('(?:대지|토지|건평|연면적|부지)' + LAB + SEP + V, 'gi'), ' ');
    var m = s.match(new RegExp(V, 'i')); if (m) o.any = m2(m[1], m[2]);
    o.multi = exs.some(function (v) { return Math.abs(v - exs[0]) > exs[0] * 0.03; });      /* 전용면적이 서로 다른 호실 여럿 */
    return o;
  }

  function areaChunk(num, unit) {
    var v = parseFloat(cleanNum(num));
    if (!isFinite(v) || v <= 0) return null;
    if (unit === '평') return Math.round(v * UNIT_FROM_PY * 10) / 10;
    return Math.round(v * 10) / 10;
  }
  function marked(text) {
    var s = ' ' + String(text || '').replace(/[\u00a0]/g, ' ').replace(/[\r\n]+/g, ' ') + ' ';
    var out = {};
    var m;
    /* 대지 — 「대205」·「대지-65평」·「대지 205㎡」 (임대·지대 같은 낱말 속의 대는 뺀다)
       357 — 「대지714 / 대지714평」처럼 단위 없는 값과 단위 있는 값이 같이 오면 단위 있는 쪽을 쓴다 */
    function pickArea(re) {
      var best = null, mm, reg = new RegExp(re.source, 'g');
      while ((mm = reg.exec(s))) {
        var v = areaChunk(mm[1], mm[2]);
        if (!v) continue;
        if (mm[2]) return v;
        if (best == null) best = v;
      }
      return best;
    }
    var lm2 = pickArea(/(?:^|[^0-9A-Za-z가-힣])(?:대지|대)\s*(?:면적)?\s*[-–—:：·]?\s*([\d,]+(?:\.\d+)?)\s*(㎡|m2|m²|제곱미터|평)?/);
    if (lm2) out.landM2 = lm2;
    /* 건물 — 「건266」·「건물-145평」·「건평 80평」 */
    var bm2 = pickArea(/(?:^|[^0-9A-Za-z가-힣]|층)(?:건물|건평|건축면적|건)\s*[-–—:：·]?\s*([\d,]+(?:\.\d+)?)\s*(㎡|m2|m²|제곱미터|평)?/);
    if (bm2) out.buildM2 = bm2;
    /* 층수 — 「(5층)」·「지상 5층」 — 20층을 넘는 숫자는 연도·금액으로 본다 */
    m = s.match(/(?:지상|지층)?\s*\(?\s*(\d{1,2})\s*층/);
    if (m) { var fl = parseInt(m[1], 10); if (fl > 0 && fl < 100) out.floor = fl; }
    /* 융자 — 680번에서 loanOf() 로 옮겼다(변형 표기·비율·채권최고액·없음) */
    var ln = loanOf(text);
    if (ln.won) out.loan = ln.won;
    /* 보증금 — 「/보)1억2천」·「보증금 3,000만」 */
    m = s.match(/(?:보증금|보증|보)\s*[)\]）]?\s*[-–—:：·]?\s*((?:[\d,]+(?:\.\d+)?\s*(?:억|천만|백만|만|천)\s*)+)/);
    if (m) { var dp = moneyChunk(m[1]); if (dp) out.deposit = dp; }
    /* 월세 — 「/월800.」= 800만 · 「월세 500만」 */
    m = s.match(/(?:월세|월)\s*[-–—:：·]?\s*([\d,]+(?:\.\d+)?)\s*(억|천만|백만|만|천)?/);
    if (m) {
      var mv = parseFloat(cleanNum(m[1])), u2 = m[2];
      if (isFinite(mv) && mv > 0) {
        if (u2 === '억') out.monthly = mv * 1e8;
        else if (u2 === '천만') out.monthly = mv * 1e7;
        else if (u2 === '만') out.monthly = mv * 1e4;
        else if (u2 === '천') out.monthly = mv * 1e3;
        else if (mv < 100000) out.monthly = mv * 1e4;      /* 단위 없이 「월800」 = 800만 */
      }
    }
    /* 이자 — 「이자287만」(357) */
    m = s.match(/이자\s*[-–—:：·]?\s*((?:[\d,]+(?:\.\d+)?\s*(?:억|천만|백만|만|천)\s*)+)/);
    if (m) { var it2 = moneyChunk(m[1]); if (it2) out.interest = it2; }
    /* 매매가 — 「=매23억」·「매매 23억」 (매년·매입 같은 낱말은 뺀다) */
    m = s.match(/(?:^|[\s=\/,])(?:매매가|매매|매가|매)\s*[:：]?\s*((?:[\d,]+(?:\.\d+)?\s*(?:억|천만|백만|만|천)\s*)+)/);
    if (m) { var sl = moneyChunk(m[1]); if (sl) out.sale = sl; }
    return out;
  }


  /* ---------- 층별 임대차 — 표준 파서 (391 · 397) -------------------------------
     bizcard/parse.js 가 원본이고, listing/gold.js · listing/poster.js 가 이 한 벌을
     그대로 불러 쓴다(파서 통일). 금액 단위는 모두 **만원**.
       · 「1층상가 500/30 2」   → 1층상가 1 · 1층상가 2 (보 500 / 월 30)
       · 「201 500/35」         → 201호 (보 500 / 월 35)
       · 「203 6000만원 전세」  → 203호 전세 6,000
       · 「402 500/-」          → 402호 (보 500 / 월 없음)
       · 「지하(옷공장) 보-천만월-100만」 → 지하(옷공장) 보 1,000 / 월 100
       · 「지하 옷공장 보-천만월-100만 1층 식당 보-천만월-110만 … Total-보-5천 월-420만」
         처럼 한 줄에 여러 층·여러 임차인이 붙어 와도 금액 쌍마다 한 줄로 갈라 읽는다
       · 「203호 전세 6,000」 「보증금 500 월세 30」 「1억2천 전세」 */
  var L_NUM = '\\d[\\d,]*(?:\\.\\d+)?';
  var L_AMT = '(?:' + L_NUM + '\\s*(?:억(?:\\s*' + L_NUM + '\\s*천?)?|천만|백만|만|천)?\\s*원?|천만|백만|억)';

  /* 한 토큰 → 만원. 「5천」처럼 「만」을 빠뜨린 표기는 5,000만으로 읽는다. */
  function leaseAmt(tok) {
    var s = String(tok == null ? '' : tok).replace(/[\s,]/g, '');
    if (!s) return null;
    if (/^천만$/.test(s)) return 1000;
    if (/^백만$/.test(s)) return 100;
    if (/^억$/.test(s)) return 10000;
    var won = /원$/.test(s) && !/만원$/.test(s);
    s = s.replace(/원$/, '');
    if (!s) return null;
    var v = 0, m = s.match(/^([\d.]+)억(\d+(?:\.\d+)?)?(천)?(만)?$/);
    if (m) {
      v = parseFloat(m[1]) * 10000;
      if (m[2]) v += parseFloat(m[2]) * (m[3] ? 1000 : 1);
      return Math.round(v * 100) / 100;
    }
    m = s.match(/^([\d.]+)천만$/);
    if (m) return Math.round(parseFloat(m[1]) * 1000);
    m = s.match(/^([\d.]+)백만$/);
    if (m) return Math.round(parseFloat(m[1]) * 100);
    m = s.match(/^([\d.]+)천$/);
    if (m) return Math.round(parseFloat(m[1]) * 5000) / 5;      /* 「5천」 = 5,000만 */
    m = s.match(/^([\d.]+)(만)?$/);
    if (!m) return null;
    v = parseFloat(m[1]);
    if (!isFinite(v)) return null;
    if (won && v >= 1e5) v = v / 1e4;                          /* 「5,000,000원」 = 500만 */
    return Math.round(v * 100) / 100;
  }

  /* 호실 이름 다듬기 — 「제목 1층상가」→「1층상가」, 「201」→「201호」 */
  function leaseRoom(s) {
    var r = String(s == null ? '' : s)
      .replace(/^\s*(?:제\s*목|호실|임대)\s*[:：]?\s*/, '')
      .replace(/^[\s·:：,\-–—•*/]+/, '')
      .replace(/[\s·:：,\-–—*/]+$/, '')
      .replace(/\s*\(/g, '(')
      .replace(/\s+/g, ' ')
      .trim();
    if (!r) return '';
    if (/^\d{2,4}$/.test(r)) r += '호';                       /* 「201」 → 「201호」 */
    return r.slice(0, 24);
  }

  /* 층 표기 — 「지하」 「지하2층」 「B1」 「옥탑」 「1층」 (「2층건평」은 층이 아니다) */
  function leaseFloorOf(label) {
    var t = String(label || '').replace(/^\s*제\s*목\s*[:：]?\s*/, '');
    var m = t.match(/(?:지하\s*\d?\s*층?|B\s?\d{1,2}|옥탑\s*\d?|\d{1,2}\s*층)/);
    if (!m) return { floor: '', use: t.trim() };
    var after = t.slice(m.index + m[0].length, m.index + m[0].length + 6);
    if (/^\s*(?:건평|건물|건축|대지|평|면적|분양)/.test(after)) return { floor: '', use: t.trim() };
    var rest = (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();
    return { floor: m[0].replace(/\s+/g, ''), use: rest };
  }

  /* 한 줄에서 금액 쌍 찾기 — 「보-천만월-100만」 · 「500/35」 · 「500/-」 */
  function leasePairs(s) {
    var out = [], m, r1, r2;
    r1 = new RegExp('(?:보증금|보)\\s*[)\\]]?\\s*[-–—:：·]?\\s*(' + L_AMT + ')\\s*(?:원)?\\s*[-·,/]?\\s*(?:월세|월)\\s*[)\\]]?\\s*[-–—:：·]?\\s*(' + L_AMT + ')', 'g');
    while ((m = r1.exec(s))) {
      out.push({ at: m.index, end: r1.lastIndex, d: leaseAmt(m[1]), r: leaseAmt(m[2]) });
    }
    r2 = new RegExp('(' + L_AMT + ')\\s*/\\s*(?:-|(' + L_AMT + '))', 'g');
    while ((m = r2.exec(s))) {
      var hit = false;
      for (var i = 0; i < out.length; i++) if (m.index < out[i].end && r2.lastIndex > out[i].at) hit = true;
      if (hit) continue;
      out.push({ at: m.index, end: r2.lastIndex, d: leaseAmt(m[1]), r: m[2] ? leaseAmt(m[2]) : 0 });
    }
    out.sort(function (a, b) { return a.at - b.at; });
    return out;
  }

  /* 줄 끝의 「2」 「3실」 — 같은 조건의 실 수 */
  function leaseCount(s, from) {
    var m = String(s).slice(from).match(/^\s*(\d{1,2})\s*(?:실|개|칸|호실)?\s*(?=$|[\s,·])/);
    if (!m) return { n: 1, end: from };
    var n = parseInt(m[1], 10);
    if (!(n >= 2 && n <= 20)) return { n: 1, end: from };
    return { n: n, end: from + m[0].length };
  }

  /* 합계 표기 → {d,m} (만원) */
  function leaseTotal(s) {
    var td = null, tm = null, dm;
    dm = String(s).match(new RegExp('(?:보증금|보)[)\\]]?\\s*[-–—:：·]?\\s*(' + L_AMT + ')'));
    if (dm) td = leaseAmt(dm[1]);
    dm = String(s).match(new RegExp('(?:월세|월)\\s*[-–—:：·]?\\s*(' + L_AMT + ')'));
    if (dm) tm = leaseAmt(dm[1]);
    return (td != null || tm != null) ? { d: td, m: tm } : null;
  }


  /* 여러 줄 → {rows, total, sumDep, sumRent} */
  function leaseTable(txt) {
    var rows = [], total = null, seen = {}, pending = '', lastFloor = '';
    String(txt || '').split(/\r?\n+/).forEach(function (line) {
      var s = String(line == null ? '' : line).replace(/[＼／]/g, '/').replace(/\s+/g, ' ').trim();
      if (!s) return;

      /* 합계 줄 — 「Total-보-5천 월-420만」 「합계 보 5,000 / 월 420」
         한 줄 뒤에 붙어 와도(「3층 …만 Total-보-5천 월-420만」) 갈라서 읽는다 */
      var ti = s.search(/(?:^|\s)(?:total|합계|총계|tot\.?)(?:\s|[-–—:：,]|$)/i);
      if (ti >= 0) {
        var tot = leaseTotal(s.slice(ti));
        if (tot) {
          total = tot; pending = '';
          s = s.slice(0, ti).trim();
          if (!s) return;
        }
      }

      function push(room, dep, rent, jeonse, cnt) {
        room = leaseRoom(room) || pending || '전체';
        var one = { room: room, deposit: dep, rent: rent || 0, jeonse: !!jeonse };
        var n = cnt || 1;
        if (n <= 1) {
          var k = one.room + '|' + one.deposit + '|' + one.rent;
          if (!seen[k]) { seen[k] = 1; rows.push(one); }
        } else {
          for (var i = 1; i <= n; i++) {
            var x = { room: room + ' ' + i, deposit: dep, rent: rent || 0, jeonse: !!jeonse };
            var kk = x.room + '|' + x.deposit + '|' + x.rent;
            if (!seen[kk]) { seen[kk] = 1; rows.push(x); }
          }
        }
      }

      var pairs = leasePairs(s);
      if (pairs.length) {
        var prev = 0;
        lastFloor = '';
        pairs.forEach(function (c) {
          var label = s.slice(prev, c.at);
          var f = leaseFloorOf(label);
          var room = '';
          if (f.floor) { room = (f.floor + (f.use ? ' ' + f.use : '')).trim(); lastFloor = f.floor; }
          else if (f.use) { room = (lastFloor ? lastFloor + ' ' + f.use : f.use).trim(); }
          var cnt = leaseCount(s, c.end);
          if (c.d != null || c.r != null) push(room, c.d, c.r, false, cnt.n);
          prev = cnt.end;
          pending = '';
        });
        var tail = s.slice(prev).trim();
        if (tail && !/^[-–—·,/]+$/.test(tail)) pending = tail;
        return;
      }

      /* 전세 — 숫자가 앞이든 뒤든 마지막 금액이 보증금 */
      if (/전세/.test(s)) {
        var clean = s.replace(/전세/g, ' ').replace(/\s+/g, ' ').trim();
        var re = new RegExp(L_AMT, 'g'), all = [], mm;
        while ((mm = re.exec(clean))) if (mm[0].trim()) all.push({ at: mm.index, tx: mm[0] });
        var last = all[all.length - 1];
        if (last) {
          var label = clean.slice(0, last.at) + ' ' + clean.slice(last.at + last.tx.length);
          var fl = leaseFloorOf(label);
          var rm = fl.floor ? (fl.floor + (fl.use ? ' ' + fl.use : '')).trim() : fl.use;
          var d = leaseAmt(last.tx);
          if (d != null) push(rm, d, 0, true, 1);
          pending = '';
          return;
        }
      }
      /* 금액이 없는 층·호실 줄 → 다음 줄 금액에 붙인다 */
      pending = (pending ? pending + ' ' : '') + leaseRoom(s);
    });

    var sd = 0, sr = 0;
    rows.forEach(function (r) { sd += r.deposit || 0; sr += r.rent || 0; });
    if (!rows.length && total) { sd = total.d || 0; sr = total.m || 0; }
    return { rows: rows, total: total, sumDep: Math.round(sd * 100) / 100, sumRent: Math.round(sr * 100) / 100 };
  }

  /* 매물 문자 전체에서 임대차 줄만 골라낸다(가격·주소·전화 줄은 건너뛴다) */
  function leaseLines(raw) {
    return String(raw || '').split(/\r?\n+/).map(function (x) { return x.trim(); }).filter(function (s) {
      if (!s) return false;
      if (/(매가|매매|대출|융자|급매|연락|☎|010-|면적|평당|준공|지분)/.test(s)) return false;
      if (/^(?:total|합계|총계)(?:\s|[-–—:：,]|$)/i.test(s)) return true;
      if (!/\/|전세|(?:보증금|보)\s*[-–—:：·]?\s*(?:\d|천|억|만)/.test(s)) return false;
      var T = leaseTable(s);
      if (T.total) return true;
      var one = T.rows[0];
      /* 「12/3」 같은 날짜·전화번호는 뺀다 */
      return !!(one && one.deposit != null && (one.deposit >= 50 || one.room !== '전체'));
    });
  }

  /* parse() 가 쓰는 모양 — 예전과 같이 원 단위 */
  function leaseOf(text) {
    var T = leaseTable(text);
    return {
      rows: T.rows.map(function (r) {
        return { floor: r.room, use: '', deposit: r.deposit != null ? Math.round(r.deposit * 1e4) : null, monthly: r.rent ? Math.round(r.rent * 1e4) : null, jeonse: !!r.jeonse };
      }),
      deposit: T.sumDep ? Math.round(T.sumDep * 1e4) : null,
      monthly: T.sumRent ? Math.round(T.sumRent * 1e4) : null,
      total: T.total
    };
  }

  /* ---------- 주소 ---------- */
  function isSido(tok) {
    for (var i = 0; i < SIDO.length; i++) if (tok === SIDO[i]) return true;
    return false;
  }

  function cleanToken(t) {
    var s = String(t || '');
    /* 266번 — ● ○ ★ ◆ ◇ ※ ◎ ☎ ✓ ✔ ▸ ▹ ♣ ♠ ♥ ♦ 같은 장식 기호는 통째로 지운다.
       (기호가 글자에 붙어 와도 「●가평군」→「가평군」처럼 남는다) */
    try {
      s = s.replace(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{20E3}]/gu, '');
    } catch (e) {
      s = s.replace(/[\u2600-\u27BF]/g, '');
    }
    s = s.replace(/[●○◎◯◉★☆✦✧✩✪◆◇◈※☎☏☜☞✓✔✕✖×▸▹▶▷►▻■□▪▫◼◾◻◽♣♠♥♦♤♡♧§¶†‡•‥…「」『』【】〔〕《》〈〉“”‘’"'`^*_=+|\\!?#%&$@]/g, '');
    /* 앞뒤에 남은 괄호·쉼표·마침표만 정리(주소 안의 - 와 번지는 살린다) */
    /* 349번 — 「538-8외 2필지」·「538-8밖1필지」는 번지만 남긴다 */
    s = s.replace(/^(\d{1,5}(?:-\d{1,5})?)\s*(?:외|밖)\s*\d{0,3}\s*필?지?$/, '$1');
    return s.replace(/^[[(<{（]+/, '').replace(/[\](){}）》,.;:!?]+$/, '').trim();
  }

  /* 266번 — 「삼회리599」·「가평군청평면삼회리599」처럼 붙여 쓴 주소를 낱말로 나눈다 */
  function splitGlued(t, depth) {
    depth = depth || 0;
    if (depth > 4 || !t) return [t];
    /* 349번 — 「대전유성구」처럼 시도+시군구를 붙여 쓴 주소 */
    var m0 = t.match(/^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)(.+)$/);
    if (m0) return [m0[1]].concat(splitGlued(m0[2], depth + 1));
    var m = t.match(/^([\uAC00-\uD7A3]{1,10}?(?:읍|면|동|리))(\d{1,5}(?:-\d{1,5})?)$/);
    if (m) return [m[1]].concat(splitGlued(m[2], depth + 1));
    /* 406번 — 「동두천동산46-74」처럼 동·리가 산 지번과 붙어 쓴 경우 「동두천동」 + 「산46-74」로 나눈다 */
    var ms = t.match(/^([\uAC00-\uD7A3]{1,10}?(?:읍|면|동|리))(산)(\d{1,5}(?:-\d{1,5})?)$/);
    if (ms) return [ms[1]].concat(splitGlued(ms[2] + ms[3], depth + 1));
    var m2 = t.match(/^([\uAC00-\uD7A3]{2,8}?(?:시|군))(.+)$/);
    if (m2 && /(읍|면|동|리|\d)/.test(m2[2])) return [m2[1]].concat(splitGlued(m2[2], depth + 1));
    var m3 = t.match(/^([\uAC00-\uD7A3]{1,8}?(?:읍|면))([\uAC00-\uD7A3].*)$/);
    if (m3) return [m3[1]].concat(splitGlued(m3[2], depth + 1));
    return [t];
  }

  /* U-4 — [카톡]·open.kakao.com·www.… 처럼 적어도 열리게 보정 */
  function normUrl(v) {
    var s = String(v == null ? '' : v).trim();
    if (!s) return '';
    s = s.replace(/^[\[【(（]?\s*(카톡|카카오톡|카카오|kakao)\s*[\]】)）]?\s*[:：]?\s*/i, '').trim();
    if (/^https?:\/\//i.test(s)) return s;
    if (/^(open\.kakao\.com|pf\.kakao\.com|talk\.open\.kakao\.com|kakao\.com|www\.)/i.test(s)) return 'https://' + s;
    if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(s)) return 'https://' + s;
    return s;   /* 아이디만 적은 경우는 그대로 */
  }

  /* 머리말 [발신자] · [한빛부동산] — 통째로 괄호에 싸인 맨 앞 토막은 이름표다.
     소재지 부품으로 쓰면 「발신자명 조종면 신하리」처럼 엉뚱한 곳이 주소가 된다.
     단, 문장 중간의 [가평] 같은 지역 표기는 살려 둔다. */
  function isLabelTok(raw) {
    return /^[\[【〔(（][^\]】〕)）]*[\]】〕)）]$/.test(String(raw || ''));
  }

  function tokenize(text) {
    var out = [];
    String(text).split(/[\s\n\r\t,]+/).forEach(function (raw, i) {
      if (!raw) return;
      var t = cleanToken(raw);
      if (!t) return;
      if (isLabelTok(raw) && (i === 0 || NAME_STOP.test(t))) return;
      splitGlued(t).forEach(function (p) { if (p) out.push(p) });
    });
    return out;
  }

  function addrFromTokens(text) {
    var tokens = tokenize(text);
    for (var i = 0; i < tokens.length; i++) {
      if (!isSido(tokens[i])) continue;
      var parts = [SIDO_FULL[tokens[i]] || tokens[i]];
      var j = i + 1, guard = 0;
      var seen = 0;                                  /* 읍면/동리 단계 수 */
      while (j < tokens.length && guard++ < 6) {
        var t = tokens[j];
        if (/^산?\d{1,5}(-\d{1,5})?$/.test(t)) { parts.push(t); break; }      /* 번지 (산46-74 포함) */
        if (/^[가-힣]{1,7}(시|군)$/.test(t) && seen === 0) { parts.push(t); j++; seen = 1; continue; }
        if (/^[가-힣]{1,7}구$/.test(t) && seen <= 1) { parts.push(t); j++; seen = 2; continue; }
        if (/^[가-힣]{1,7}(읍|면)$/.test(t) && seen <= 2) { parts.push(t); j++; seen = 3; continue; }
        if (/^[가-힣]{1,7}(동|리|가)$/.test(t) && seen <= 3) { parts.push(t); j++; seen = 4; continue; }
        if (/^[가-힣]{1,7}(동|리|가)?\d{1,5}(-\d{1,5})?$/.test(t) && seen >= 3) { parts.push(t); break; }
        if (seen >= 2 && /^[가-힣]{1,8}\d{1,5}(-\d{1,5})?$/.test(t)) { parts.push(t); break; }
        break;
      }
      if (parts.length >= 2) return parts.join(' ');
    }
    /* 시도를 빼고 보내는 문자(“가평 북면 목동리 271”) 대비 — 읍면동리 줄기를 찾아 앞의 시군구를 붙인다 */
    var loose = addrLoose(tokens);
    if (loose) return loose;
    /* 띄어쓰기 없이 붙은 주소 대비 */
    var re = /((?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)[가-힣]{1,6}(?:시|군|구)[가-힣0-9]*?(?:\d{1,5}(?:-\d{1,5})?)?)/;
    var m = String(text).match(re);
    return m ? m[1] : '';
  }

  var ADDR_STOP = /^(매매|급매|급처|시급|임야|대지|전답|답|논|밭|농지|상가|주택|빌라|공장|창고|보증금|월세|전세|문의|연락|가격|특가|토지)$/;
  /* 상호·발신자 이름은 소재지 앞머리가 아니다 (부동산·중개사·직함·인사말) */
  var NAME_STOP = /부동산|공인중개|중개|대표|사장|팀장|실장|과장|부장|이사|님$|입니다|드림|문의|연락/;

  function addrLoose(tokens) {
    var bare = '';                    /* 번지 없는 후보 — 번지 붙은 후보가 나오면 그것을 쓴다 */
    for (var i = 0; i < tokens.length; i++) {
      if (!/^[가-힣]{1,7}(읍|면|동|리)$/.test(tokens[i])) continue;
      if (/^[가-힣]{0,3}가$/.test(tokens[i]) && !/\d가$/.test(tokens[i])) continue;
      if (ADDR_STOP.test(tokens[i])) continue;
      var back = [], k = i - 1;
      while (k >= 0 && back.length < 2 && /^[가-힣]{1,7}(시|군|구)$/.test(tokens[k])) { back.unshift(tokens[k]); k--; }
      if (!back.length && k >= 0 && /^[가-힣]{2,6}$/.test(tokens[k])
        && !ADDR_STOP.test(tokens[k]) && !NAME_STOP.test(tokens[k])) {
        back.unshift(tokens[k]);
      }
      if (!back.length) continue;
      var parts = back.slice(), j = i, guard = 0, hasNo = false;
      while (j < tokens.length && guard++ < 4) {
        var t = tokens[j];
        if (/^\d{1,5}(-\d{1,5})?$/.test(t)) { parts.push(t); hasNo = true; break; }
        if (/^산\d{1,5}(-\d{1,5})?$/.test(t)) { parts.push(t); hasNo = true; break; }   /* 406 — 산 지번 */
        if (/^[가-힣0-9]{1,7}(읍|면|동|리|\d가)$/.test(t)) { parts.push(t); j++; continue; }
        if (/^[가-힣]{1,8}\d{1,5}(-\d{1,5})?$/.test(t)) { parts.push(t); hasNo = true; break; }
        break;
      }
      if (parts.length >= 2) {
        if (hasNo) return parts.join(' ');
        if (!bare) bare = parts.join(' ');
      }
    }
    return bare;
  }

  /* 407번 — 「권선구 호매실동」처럼 시를 빼고 구만 적은 주소를 시로 보정한다.
     같은 이름의 구가 여러 시에 있어도, 대표적인 조합만 붙여도 4대 공부 조회가 살아난다. */
  var GU_PARENT = {
    '권선구': '수원시', '장안구': '수원시', '팔달구': '수원시', '영통구': '수원시',
    '분당구': '성남시', '수정구': '성남시', '중원구': '성남시',
    '만안구': '안양시', '동안구': '안양시', '상록구': '안산시', '단원구': '안산시',
    '덕양구': '고양시', '일산동구': '고양시', '일산서구': '고양시',
    '처인구': '용인시', '기흥구': '용인시', '수지구': '용인시',
    '원미구': '부천시', '소사구': '부천시', '오정구': '부천시',
    '상당구': '청주시', '서원구': '청주시', '흥덕구': '청주시', '청원구': '청주시',
    '동남구': '천안시', '서북구': '천안시', '완산구': '전주시', '덕진구': '전주시',
    '남구': '', '북구': '', '동구': '', '서구': '', '중구': ''
  };
  function normAddr(a) {
    if (!a) return '';
    a = String(a).replace(/\s+/g, ' ').trim();
    var first = a.split(' ')[0];
    if (SIDO_FULL[first]) a = a.replace(first, SIDO_FULL[first]);
    var parts = a.split(' ');
    /* 「권선구 …」 → 「수원시 권선구 …」 (앞에 시·도가 없을 때만) */
    if (parts.length > 1 && /구$/.test(parts[0]) && GU_PARENT[parts[0]]) {
      parts.unshift(GU_PARENT[parts[0]]);
      a = parts.join(' ');
    }
    /* 「수원 화성시…」처럼 시·도 없이 시 이름만 있는 경우 대비: 이미 시도가 있으면 그대로 */
    return a;
  }

  /* 407번 — 카드 상단에 보여 줄 「보낸 사람」. [한빛부동산] 같은 머리표 + 번호 */
  function senderOf(text) {
    var s = String(text || '');
    var name = '';
    var m = s.match(/^\s*[\[【〔(（]\s*([가-힣A-Za-z0-9·&\s]{1,20}?)\s*[\]】〕)）]/);
    if (m) name = m[1].trim();
    if (!name) {
      var m2 = s.match(/([가-힣]{2,10}(?:부동산|공인중개사?|공인중개사무소))\s*(?:\d|$)/);
      if (m2) name = m2[1];
    }
    var ph = phoneOf(s);
    return [name, ph].filter(Boolean).join(' ');
  }

  function phoneOf(text) {
    var m = String(text).match(/(0\d{1,2})[-\s.]?(\d{3,4})[-\s.]?(\d{4})/);
    if (!m) return '';
    return m[1] + '-' + m[2] + '-' + m[3];
  }

  function kindOf(text) {
    for (var i = 0; i < KINDS.length; i++) if (KINDS[i][1] && KINDS[i][0].test(text)) return KINDS[i][1];
    return '';
  }

  /* 406번 — 주소 조회(토지이용계획) 전이나 실패 시에도 문자에 적힌 용도지역을 폴백으로 쓴다.
     「도시지역 자연녹지」처럼 대분류만 적혀도 자연녹지지역을 먼저 잡는다. */
  var ZONE_WORDS = ['제1종전용주거지역', '제2종전용주거지역', '제1종일반주거지역', '제2종일반주거지역', '제3종일반주거지역',
    '준주거지역', '중심상업지역', '일반상업지역', '근린상업지역', '유통상업지역', '전용공업지역', '일반공업지역', '준공업지역',
    '보전녹지지역', '생산녹지지역', '자연녹지지역', '보전관리지역', '생산관리지역', '계획관리지역', '농림지역', '자연환경보전지역'];
  function zoneOfText(text) {
    var s = String(text || '');
    for (var i = 0; i < ZONE_WORDS.length; i++) if (s.indexOf(ZONE_WORDS[i]) >= 0) return ZONE_WORDS[i];
    var m = s.match(/자연녹지|보전녹지|생산녹지|계획관리|생산관리|보전관리|자연환경보전|농림지역/);
    if (!m) {
      var m2 = s.match(/도시지역|관리지역/);
      return m2 ? m2[0] : '';
    }
    var w = m[0];
    if (/(녹지)$/.test(w)) return w + '지역';
    return w;
  }

  function tagsOf(text) {
    var out = [];
    for (var i = 0; i < TAGS.length; i++) if (TAGS[i][1].test(text) && out.indexOf(TAGS[i][0]) < 0) out.push(TAGS[i][0]);
    return out;
  }

  /* ---------- 전체 ---------- */
  /* 347번 — 문자에 적힌 호실(309호·310호…)을 뽑는다. 집합건물 전유부 조회에 쓴다 */
  function hoSil(text) {
    var out = [], seen = {}, re = /(\d{1,4})\s*호/g, m;
    while ((m = re.exec(String(text || '')))) { var h = m[1] + '호'; if (!seen[h]) { seen[h] = 1; out.push(h) } }
    return out;
  }
  /* 349번 — 「실투 3억」·「실투자금 3억」처럼 적혔을 때만 실투자금으로 본다(매가는 매매가로 둔다) */
  function investOf(text) {
    var t = String(text || '').replace(/[\d,]+(?:\.\d+)?\s*(?:㎡|m2|m²|제곱미터|평)/gi, ' ');
    var m = t.match(/실\s*투\s*자?\s*금?\s*[:：]?\s*((?:[\d,]+(?:\.\d+)?\s*(?:억|천만|백만|만|천)\s*)+)/);
    return m ? parseMoney(m[1]) : null;
  }

  function parse(raw) {
    var text = String(raw || '');
    var lines = text.split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
    /* 349번 — 「평방」은 ㎡로 읽고, 「309호 49.1m2」 같은 호실별 면적은 대지면적으로 잡지 않는다 */
    var flat = text.replace(/([\d,.]+)\s*평방/g, '$1㎡');
    var noHo = flat.replace(/(\d{1,4})\s*호\s*([\d,.]+)\s*(?:㎡|m2|m²|제곱미터|평)/g, ' ')
      .replace(/호실별[^\n]*/g, ' ');
    var mk = marked(flat), LN = loanOf(text), UA = unitAreas(text);
    /* 680 — 매매가를 고를 때 융자 금액이 섞이지 않게 융자 토막을 뺀 글을 본다(「급매 7억5천 융자 1억8천」→ 7.5억) */
    var noLn = LN.won ? text.slice(0, LN.at) + ' ' + text.slice(LN.end) : text;

    var addrRaw = addrFromTokens(text);
    var addr = normAddr(addrRaw);

    /* 면적·가격에 쓰인 숫자가 서로 섞이지 않게 면적 표현을 먼저 지운다 */
    var noArea = noHo.replace(/[\d,]+(?:\.\d+)?\s*(?:㎡|m2|m²|제곱미터|평)/gi, ' ');
    var area = parseArea(noHo);

    /* 349번 — 집합건물·상가 문자: 건물(전유)·공유·대지지분·총분양면적을 라벨로 집어 낸다 */
    function m2Of(re) { var x = flat.match(re); return x ? Math.round(parseFloat(String(x[1]).replace(/,/g, '')) * 100) / 100 : null; }
    var bldM2 = m2Of(/건물\s*(?:면적)?\s*[:：]?\s*([\d,.]+)\s*(?:㎡|m2|m²)/);
    var gongyuM2 = m2Of(/공유\s*면적\s*[:：]?\s*([\d,.]+)\s*(?:㎡|m2|m²)/);
    var landShareM2 = m2Of(/대지\s*지분\s*[:：]?\s*([\d,.]+)\s*(?:㎡|m2|m²)/);
    var bunyangM2 = m2Of(/총\s*분양\s*면적\s*[약]?\s*([\d,.]+)\s*(?:㎡|m2|m²)/);
    if (bunyangM2 == null) {
      var byp = flat.match(/총\s*분양\s*면적\s*[약]?\s*([\d,.]+)\s*평/);
      if (byp) bunyangM2 = Math.round(parseFloat(String(byp[1]).replace(/,/g, '')) * 3.305785 * 100) / 100;
    }
    /* 호실별 면적이 여러 개 적혔으면 그 합을 전유면적으로 본다(건물 면적 표기가 없을 때만) */
    var hoSum = 0, hoN = 0, reHo = /(\d{1,4})\s*호\s*([\d,.]+)\s*(?:㎡|m2|m²|제곱미터|평)/g, hm;
    while ((hm = reHo.exec(flat))) {
      var a = parseFloat(String(hm[2]).replace(/,/g, ''));
      if (!isFinite(a) || a <= 0) continue;
      if (/평/.test(hm[0])) a = a * 3.305785;
      hoSum += a; hoN++;
    }
    var exposM2 = bldM2 || (hoN >= 2 ? Math.round(hoSum * 100) / 100 : null);
    if (mk.landM2) { area.m2 = mk.landM2; area.p = Math.round(mk.landM2 / UNIT_FROM_PY); }
    /* 349번 — 집합건물(호실) 매물에서 「건물 885평방」을 대지면적으로 쓰지 않는다 */
    if (exposM2 && !mk.landM2 && !/대지\s*[:：]?\s*[\d,.]+\s*(?:㎡|m2|m²|제곱미터|평)/.test(flat)) { area.m2 = null; area.p = null; }

    /* 보증금 / 월세 */
    var dep = null, mon = null;
    var dm = noArea.match(/보증금?\s*([\d,]+(?:\.\d+)?)\s*(?:만)?\s*\/?\s*(?:월세?|월)\s*([\d,]+(?:\.\d+)?)/);
    if (dm) {
      dep = parseMoney(dm[1] + '만'); mon = parseMoney(dm[2] + '만');
    }
    if (mk.deposit) dep = mk.deposit;
    if (mk.monthly) mon = mk.monthly;

    /* 매매가 — 가격 문맥이 있는 줄을 우선 본다. 「=매23억」처럼 매매 표시가 있으면 그것이 매가 */
    var deal = (mk.sale || /매매|매가/.test(noArea)) ? '매매'
      : ((mk.deposit || mk.monthly || /월세/.test(noArea)) ? '월세' : (/전세/.test(noArea) ? '전세' : '매매'));
    var price = null;
    if (mk.sale) price = mk.sale;
    if (deal === '매매' && !price) {
      var lines2 = noLn.split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
      var cand = lines2.filter(function (l) { return /매매|매가|급매|분양|가격|매도/.test(l); });
      if (!cand.length) cand = lines2.filter(function (l) { return /억|만원|천만/.test(l) && !/㎡|평/.test(l); });
      if (!cand.length) cand = [LN.won ? noLn : noArea];
      for (var i = 0; i < cand.length && !price; i++) price = parseMoney(cand[i].replace(/[\d,]+(?:\.\d+)?\s*(?:㎡|m2|m²|평)/gi, ' '));
      if (!price) price = parseMoney(LN.won ? noLn.replace(/[\d,]+(?:\.\d+)?\s*(?:㎡|m2|m²|제곱미터|평)/gi, ' ') : noArea);
      /* 「융자승계 ⏎ 3억5천」처럼 줄이 바뀐 금액 하나뿐이면 그것은 매매가다 */
      if (!price && LN.won && /\n/.test(text.slice(LN.at, LN.end))) { price = LN.won; LN = { won: null, pct: null, max: false, free: false }; }
    }
    if (deal !== '매매' && dep != null) price = dep;
    var loan = LN.won || (LN.pct && price && deal === '매매' ? Math.round(price * LN.pct / 100) : null);

    /* 357 — 층별 임대차 표 + 합계 */
    var lease = leaseOf(text);
    if (lease.deposit) dep = lease.deposit;
    if (lease.monthly) mon = lease.monthly;

    var kind = kindOf(text);
    var tags = tagsOf(text);
    var phone = phoneOf(text);

    /* 지역 이름 — 제목에 쓸 짧은 표기 */
    var region = '';
    if (addr) {
      var parts = addr.split(' ');
      for (var k = parts.length - 1; k >= 0; k--) {
        if (/(읍|면|동|리)$/.test(parts[k])) { region = parts[k]; break; }
      }
      if (!region && parts.length > 1) region = parts[1];
    }

    var titleBits = [];
    if (kind) titleBits.push(kind);
    if (area.p) titleBits.push(area.p.toLocaleString('ko-KR') + '평');
    var title = titleBits.join(' ');
    if (region) title = (title ? title + ' · ' : '') + region;
    /* 349번 — 첫 줄이 「유성 동아온천사우나」처럼 매물 이름이면 그 이름을 제목으로 쓴다 */
    var head0 = (lines[0] || '').trim();
    /* 357 — 주소 없는 요약형 문자: 첫 줄을 그대로 제목으로 (「제목」 머리말은 뺀다) */
    if (!addr) {
      var zt = (text.match(/(제?\d종[가-힣]*지역|계획관리지역|생산관리지역|보전관리지역|자연환경보전지역|농림지역|자연녹지지역|일반상업지역|중심상업지역|근린상업지역|유통상업지역|준주거지역|제?\d종일반주거지역)/) || [])[1] || '';
      var bp = (mk.buildM2 ? Math.round(mk.buildM2 / 3.305785) : null);
      if (area.p || bp) {
        title = [zt, area.p ? '대지 ' + area.p.toLocaleString('ko-KR') + '평' : '', bp ? '건평 ' + bp.toLocaleString('ko-KR') + '평' : '']
          .filter(Boolean).join(' ');
      } else if (head0) {
        var h1 = head0.replace(/^\s*제\s*목\s*[:：]?\s*/, '').replace(/\s*\/\s*$/, '').trim();
        if (h1 && h1.length >= 4 && !/^[\d,.]+$/.test(h1)) title = h1.slice(0, 34);
      }
    }
    if (head0 && head0.length <= 24 && !/매매|급매|가격|매가|만원|억/.test(head0) && /[가-힣]/.test(head0) && /(사우나|빌딩|타워|상가|건물|오피스텔|호텔|모텔|빌라|아파트|센터|프라자|플라자)/.test(head0)) {
      title = head0;
    }
    if (!title) title = lines[0] ? lines[0].slice(0, 26) : '새 매물';

    var missing = [];
    if (!addr) missing.push('소재지');
    if (!area.m2 && !exposM2) missing.push('면적');
    if (!price) missing.push('가격');

    return {
      kind: kind, addr: addr, addrRaw: addrRaw, areaM2: area.m2, areaP: area.p,
      price: price, dealType: deal, deposit: dep, monthly: mon,
      landM2: mk.landM2 || null, buildM2: mk.buildM2 || null, floor: mk.floor || null, loan: loan,
      loanFree: LN.free, loanPct: LN.pct, loanMax: LN.max, unitArea: UA,
      tags: tags, phone: phone, title: title, region: region,
      lease: lease.rows.length ? lease.rows : null, interest: mk.interest || null,
      zone: zoneOfText(text), sender: senderOf(text),
      hosil: hoSil(text), invest: investOf(text),
      exposM2: exposM2, gongyuM2: gongyuM2, landShareM2: landShareM2, bunyangM2: bunyangM2,
      raw: text, missing: missing
    };
  }

  /* 397 — 임대차 표준 파서도 함께 내보낸다. listing/gold.js · poster.js 가 이 한 벌을 쓴다(파서 통일) */
  g.KTS_PARSE = { parse: parse, parseMoney: parseMoney, parseArea: parseArea, normAddr: normAddr, normUrl: normUrl,
    loanOf: loanOf, wonOf: wonOf, unitAreas: unitAreas,
    cleanToken: cleanToken, hosil: hoSil, invest: investOf,
    lease: leaseTable, leaseLines: leaseLines, leaseAmt: leaseAmt, leaseOf: leaseOf };
})(window);
