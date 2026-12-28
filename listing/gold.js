/* ==========================================================================
   KTS 골드 물건표 엔진 (383번 · 2026-12-02)
   · 코너스톤 고정 틀: 01 물건 개요 · 02 투자 조건 · 03 층별 임대차 · 04 사진(1~6)
     + 하단 KTS 김태수 명함. 신하리 162-9 시안의 금색 라인 아이콘·색 강약·
     네이비 원형 금색 배지 헤더를 입혔다.
   · 화면(DOM)과 저장(PNG/PDF 캔버스)을 같은 좌표계(plan)로 그린다.
   · 사진은 1~6장 모자이크, 0장이면 지적항공도 + 일반지도/지적도로 마감.
   · 글자는 3단 압축(전체 → 한 줄 → 결론값)으로 넘침·겹침 0.
   ========================================================================== */
(function (g) {
  'use strict';

  var FONT = '"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic","Nanum Gothic",sans-serif';
  var C = {
    navy: '#0b1526', navy2: '#0f1c30', gold: '#d4af37', gold2: '#e5a93c', goldSoft: 'rgba(212,175,55,.28)',
    val: '#133a73', lab: '#64748b', ink: '#1f3350', line: '#e6ebf3', soft: '#f7f8fb',
    org: '#e85d00', white: '#ffffff'
  };
  var LAND = { W: 1920, H: 1080 }, PORT = { W: 1080, H: 1920 };
  /* 389번 — 위치 그림 배율. 브이월드 그림 API는 18이 끝이라, 받은 그림 가운데를 MAG배로 당겨 보여 준다
     (지적·지적항공 17 → 실효 19, 위성 16 → 실효 19). 저장용 지적선 그림(cadVector)은 바로 19로 그린다. */
  var ZOOM = { map: 18, cad: 18, air: 18, vec: 19 }, MAG = 2;
  /* 410 — 가독성 글자 크기 조절(보통 1 / 크게 1.12 / 아주 크게 1.24). 저장본도 같은 배율로 그린다. */
  var TSCALE = 1;
  function setTextScale(z) { z = +z; TSCALE = (isFinite(z) && z >= 0.85 && z <= 1.4) ? z : 1; return TSCALE; }
  function textScale() { return TSCALE; }
  function magOf(src) { return /^https?:\/\/api\.vworld\.kr\/req\/image/.test(String(src || '')) ? MAG : 1; }
  var ICONS = {
    land: ['M4 7l8-4 8 4v10l-8 4-8-4z', 'M4 7l8 4 8-4M12 11v10'],
    zone: ['M12 3l9 5-9 5-9-5z', 'M3 13l9 5 9-5M3 17l9 5 9-5'],
    bldg: ['M4 21V6l7-3v18M11 9h8v12M3 21h18', 'M7 8h1M7 12h1M7 16h1M14 12h2M14 16h2'],
    area: ['M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6'],
    price: ['M4 20h16', 'M6 17v-5M11 17V8M16 17v-7M21 17V5'],
    grid: ['M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z'],
    bank: ['M3 10l9-6 9 6', 'M5 10v9M9.5 10v9M14.5 10v9M19 10v9M3 21h18'],
    wallet: ['M3 7h18v12H3z', 'M3 10h18M16 14h2'],
    cal: ['M4 5h16v16H4z', 'M4 10h16M8 3v4M16 3v4'],
    bal: ['M12 4v16M7 20h10M5 8h14', 'M5 8l-3 5h6zM19 8l-3 5h6z']
  };
  function iconPaths(k) { return ICONS[k] || ICONS.grid; }

  /* ---------------- 글자·돈 ---------------- */
  function num(n, d) {
    if (n == null || n === '' || !isFinite(+n)) return '';
    return (+n).toLocaleString('ko-KR', { maximumFractionDigits: d == null ? 0 : d });
  }
  function eok(n) {
    n = Number(n);
    if (!isFinite(n) || n <= 0) return '';
    if (n >= 1e8) {
      var v = Math.round(n / 1e7) / 10;
      return (v % 1 ? v.toFixed(1) : String(v)) + '억';
    }
    var m = Math.round(n / 1e4);
    return m.toLocaleString('ko-KR') + '만';
  }
  function won(n) {
    n = Number(n);
    if (!isFinite(n) || n <= 0) return '—';
    var eokPart = Math.floor(n / 1e8), man = Math.round((n % 1e8) / 1e4);
    if (eokPart && man) return eokPart + '억 ' + man.toLocaleString('ko-KR') + '만 원';
    if (eokPart) return eokPart + '억 원';
    return man.toLocaleString('ko-KR') + '만 원';
  }
  function parseMoney(s) {
    s = String(s == null ? '' : s).replace(/\s+/g, '');
    if (!s) return null;
    var total = 0, hit = false;
    var m = s.match(/([\d.]+)억/); if (m) { total += parseFloat(m[1]) * 1e8; hit = true; }
    var m2 = s.match(/([\d,]+)만/); if (m2) { total += parseFloat(m2[1].replace(/,/g, '')) * 1e4; hit = true; }
    if (!hit) { var n = parseFloat(s.replace(/[^\d.]/g, '')); if (isFinite(n) && n > 0) { total = n < 1e6 ? n * 1e4 : n; hit = true; } }
    return hit && total > 0 ? Math.round(total) : null;
  }
  var MC = null;
  function mctx() { if (!MC) { MC = document.createElement('canvas'); MC.width = 8; MC.height = 8; } return MC.getContext('2d'); }
  function font(size, weight) { return (weight || 700) + ' ' + Math.round(size) + 'px ' + FONT; }
  function measure(str, f) { var x = mctx(); x.font = f; return x.measureText(String(str == null ? '' : str)).width; }
  function clip(str, f, maxW) {
    var s = String(str == null ? '' : str);
    if (maxW <= 0) return '';
    if (measure(s, f) <= maxW) return s;
    var x = mctx(); x.font = f;
    while (s.length > 1 && x.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    return s + '…';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------------- 공부 값 ---------------- */
  var ZONE = {
    '제1종전용주거지역': [50, 100], '제2종전용주거지역': [50, 150], '제1종일반주거지역': [60, 150],
    '제2종일반주거지역': [60, 200], '제3종일반주거지역': [50, 300], '준주거지역': [70, 400],
    '중심상업지역': [90, 1000], '일반상업지역': [80, 800], '근린상업지역': [70, 600], '유통상업지역': [80, 700],
    '전용공업지역': [70, 300], '일반공업지역': [70, 350], '준공업지역': [70, 400],
    '보전녹지지역': [20, 80], '생산녹지지역': [20, 100], '자연녹지지역': [20, 100],
    '보전관리지역': [20, 80], '생산관리지역': [20, 80], '계획관리지역': [40, 100],
    '농림지역': [20, 80], '자연환경보전지역': [20, 80]
  };
  function useNames(gb) { return ((gb && gb.use) || []).map(function (u) { return u.nm }).filter(Boolean); }
  function zoneOf(gb) {
    var list = useNames(gb);
    for (var i = 0; i < list.length; i++) if (/지역$/.test(list[i]) && ZONE[list[i]]) return list[i];
    for (var j = 0; j < list.length; j++) if (/지역$/.test(list[j])) return list[j];
    return (gb && gb.char && gb.char.prposArea1Nm) || '';
  }
  function jigaOf(gb) {
    if (!gb) return null;
    if (gb.price && +gb.price.pblntfPclnd) return +gb.price.pblntfPclnd;
    if (gb.char && +gb.char.pblntfPclnd) return +gb.char.pblntfPclnd;
    if (gb.jiga) return +gb.jiga;
    return null;
  }

  /* ---------------- 층별 임대차 ---------------- */
  /* 391번 — 한 줄 임대차 읽기. 금액은 모두 만원 단위로 돌려준다.
     · 「201호 500/35」「201 500/35」(호 없음) · 「303호 2,000/20」 · 「402호 500/-」
     · 「203호 전세 6,000」「203 6000만원 전세」(숫자 뒤 전세) · 「203 전세 6천」「1억2천 전세」
     · 「보500 월30」「보증금 500 월세 30」
     · 「제목 1층상가 500/30 2」 → 끝의 작은 수는 같은 조건의 실 수(2실로 펼쳐 합계에 넣는다) */
  var L_AMT = '(\\d[\\d,]*(?:\\.\\d+)?\\s*억(?:\\s*\\d[\\d,]*\\s*천?)?(?:\\s*만)?(?:\\s*원)?|\\d[\\d,]*(?:\\.\\d+)?\\s*천(?:\\s*만)?(?:\\s*원)?|\\d[\\d,]*(?:\\.\\d+)?(?:\\s*만)?(?:\\s*원)?)';
  function leaseAmt(tok) {
    var s = String(tok == null ? '' : tok).replace(/[\s,]/g, '');
    if (!s) return null;
    var won = /원$/.test(s) && !/만원$/.test(s);
    s = s.replace(/원$/, '');
    var v = 0, m = s.match(/^([\d.]+)억(\d+)?(천)?(만)?$/);
    if (m) {
      v = parseFloat(m[1]) * 10000;
      if (m[2]) v += parseFloat(m[2]) * (m[3] ? 1000 : 1);
      return Math.round(v);
    }
    m = s.match(/^([\d.]+)천(만)?$/);
    if (m) return Math.round(parseFloat(m[1]) * 1000);
    m = s.match(/^([\d.]+)(만)?$/);
    if (!m) return null;
    v = parseFloat(m[1]);
    if (!isFinite(v)) return null;
    if (won && v >= 1e5) v = v / 1e4;          /* 「5,000,000원」 = 500만 */
    return Math.round(v * 100) / 100;
  }
  function leaseRoom(s) {
    var r = String(s || '').replace(/^\s*(?:제목|호실|임대)\s*[:：]?\s*/, '').replace(/[·:：,\-–—]+\s*$/, '').replace(/^[·:：,\-–—•\s]+/, '').trim();
    if (/^\d{2,4}$/.test(r)) r += '호';              /* 「201」 → 「201호」 */
    return r;
  }
  function parseLeaseLine(ln) {
    var s = String(ln || '').replace(/\s+/g, ' ').replace(/[＼／]/g, '/').trim();
    if (!s) return null;
    var jeonse = /전세/.test(s);
    var body = s.replace(/전세/g, ' ').replace(/\s+/g, ' ').trim();
    var room = '', dep = null, rent = null, cnt = 1, m;
    /* 1) 보증금/월세 */
    /* 방 이름과 금액 사이는 공백이거나 숫자가 아닌 글자여야 한다(「201500/35」처럼 숫자를 쪼개지 않게) */
    m = body.match(new RegExp('^(.*?)(?:^|\\s|(?=\\D))' + L_AMT + '\\s*\\/\\s*(?:-|' + L_AMT + ')?\\s*(?:\\s(\\d{1,2})\\s*(?:실|개|칸|호실)?)?\\s*$'));
    if (m) {
      room = m[1]; dep = leaseAmt(m[2]); rent = m[3] ? leaseAmt(m[3]) : 0;
      if (m[4]) cnt = Math.max(1, Math.min(20, parseInt(m[4], 10)));
    }
    /* 2) 보 … 월 … */
    if (dep == null) {
      m = body.match(new RegExp('^(.*?)(?:보증금|보)\\s*[-:：]?\\s*' + L_AMT + '\\s*[/·,]?\\s*(?:(?:월세|월)\\s*[-:：]?\\s*' + L_AMT + ')?'));
      if (m) { room = m[1]; dep = leaseAmt(m[2]); rent = m[3] ? leaseAmt(m[3]) : 0; }
    }
    /* 3) 전세 — 숫자가 앞이든 뒤든 마지막 금액을 보증금으로 */
    if (dep == null && jeonse) {
      var re = new RegExp(L_AMT, 'g'), all = [], mm;
      while ((mm = re.exec(body))) { if (mm[0].trim()) all.push({ at: mm.index, tx: mm[0] }); }
      /* 「203 전세」처럼 호실 번호 하나뿐이면 금액이 아니다 — 금액은 언제나 마지막 숫자 */
      var last = all[all.length - 1];
      if (last && !(all.length === 1 && /^\s*\d{2,4}\s*$/.test(last.tx) && last.at === 0)) {
        dep = leaseAmt(last.tx);
        room = body.slice(0, last.at) + ' ' + body.slice(last.at + last.tx.length);
        rent = 0;
      }
    }
    if (dep == null || !isFinite(dep)) return { free: s };
    room = leaseRoom(room) || '—';
    var row = { room: room, deposit: dep, rent: rent || 0, jeonse: jeonse && !(rent > 0) };
    if (cnt <= 1) return row;
    var rows = [];
    for (var i = 1; i <= cnt; i++) rows.push({ room: room + ' ' + i, deposit: dep, rent: rent || 0, jeonse: row.jeonse });
    return rows;
  }
  function parseLeaseText(txt) {
    /* 397 — 표준 파서(parse.js)가 있으면 그 한 벌을 쓴다(파서 통일) */
    var K = window.KTS_PARSE;
    if (K && K.lease) {
      return K.lease(txt).rows.map(function (r) { return { room: r.room, deposit: r.deposit, rent: r.rent, jeonse: !!r.jeonse }; });
    }
    var out = [];
    String(txt || '').split(/\n+/).forEach(function (ln) {
      var r = parseLeaseLine(ln);
      if (!r) return;
      if (Array.isArray(r)) out.push.apply(out, r); else out.push(r);
    });
    return out;
  }
  /* 문자 전체에서 임대차 줄만 골라낸다(가격·주소·전화 줄은 건너뛴다) */
  function leaseLinesOf(raw) {
    var K = window.KTS_PARSE;
    if (K && K.leaseLines) return K.leaseLines(raw);
    return String(raw || '').split(/\r?\n+/).filter(function (ln) {
      var s = ln.trim();
      if (!s || /(매가|매매|대출|융자|급매|연락|☎|010-|면적|평당|준공)/.test(s)) return false;
      if (!/\//.test(s) && !/전세/.test(s) && !/(보증금|보)\s*\d/.test(s)) return false;
      var r = parseLeaseLine(s);
      if (!r) return false;
      var one = Array.isArray(r) ? r[0] : r;
      return one.deposit != null && one.deposit >= 50;   /* 「12/3」 같은 날짜는 뺀다 */
    });
  }
  function leasesOf(it) {
    var rows = [];
    if (Array.isArray(it.leases) && it.leases.length) {
      it.leases.forEach(function (l) {
        var dep = l.deposit != null ? (+l.deposit > 1e6 ? Math.round(+l.deposit / 1e4) : +l.deposit) : null;
        /* 406 수리 — 표준 파서(parse.js)는 monthly(원)로 주는데 여기서는 rent(만원)만 읽어
           35만 원이 350,000만 원으로 1만 배 부풀었다. monthly·rent 둘 다 받고 원→만원으로 맞춘다 */
        var rentRaw = (l.rent != null) ? +l.rent : (l.monthly != null ? +l.monthly : 0);
        var rent = rentRaw > 1e5 ? Math.round(rentRaw / 1e4) : rentRaw;
        rows.push({ room: String(l.room || l.name || '').trim() || '—', deposit: dep || 0, rent: rent || 0, jeonse: /전세/.test(String(l.use || '')) && !rent });
      });
    } else if (it.leaseText) {
      rows = parseLeaseText(it.leaseText).filter(function (r) { return r.deposit != null; });
    }
    /* 397 — leaseText 가 비어 있어도 매물 원문(IT.raw)에 임대차 줄이 있으면 표를 채운다 */
    if (!rows.length && it.raw) {
      var rawL = leaseLinesOf(it.raw);
      if (rawL.length) rows = parseLeaseText(rawL.join('\n')).filter(function (r) { return r.deposit != null; });
    }
    rows = rows.filter(function (r) { return r.room; });
    var sumDep = 0, sumRent = 0;
    rows.forEach(function (r) { sumDep += (r.deposit || 0); sumRent += (r.rent || 0); });
    var has = rows.length > 0;
    if (!has && (it.deposit || it.monthly)) {
      sumDep = it.deposit ? Math.round(it.deposit / 1e4) : 0;
      sumRent = it.monthly ? Math.round(it.monthly / 1e4) : 0;
    }
    return { rows: rows, sumDep: sumDep, sumRent: sumRent, totalOnly: !has && !!(it.deposit || it.monthly), note: it.leaseNote || '' };
  }

  /* ---------------- 사진 모자이크 (1~6장) ---------------- */
  function mosaic(n, box, gap) {
    gap = gap == null ? 10 : gap;
    var x = box.x, y = box.y, w = box.w, h = box.h, out = [];
    function put(k, rx, ry, rw, rh) { out.push({ k: k, x: x + rx, y: y + ry, w: rw, h: rh }); }
    if (n <= 1) { put(0, 0, 0, w, h); return out; }
    if (n === 2) {
      var cw = (w - gap) / 2;
      put(0, 0, 0, cw, h); put(1, cw + gap, 0, cw, h); return out;
    }
    if (n === 3) {
      var bigW = Math.round((w - gap) * 0.6), sw = w - gap - bigW, sh = (h - gap) / 2;
      put(0, 0, 0, bigW, h); put(1, bigW + gap, 0, sw, sh); put(2, bigW + gap, sh + gap, sw, sh); return out;
    }
    if (n === 4) {
      var c2 = (w - gap) / 2, r2 = (h - gap) / 2;
      put(0, 0, 0, c2, r2); put(1, c2 + gap, 0, c2, r2); put(2, 0, r2 + gap, c2, r2); put(3, c2 + gap, r2 + gap, c2, r2); return out;
    }
    if (n === 5) {
      var c3 = (w - gap) / 2, bigH = Math.round((h - gap) * 0.64), bw = Math.round((w - gap) * 0.62), sw2 = w - gap - bw;
      put(0, 0, 0, bw, bigH);
      put(1, bw + gap, 0, sw2, Math.round((bigH - gap) / 2));
      put(2, bw + gap, Math.round((bigH + gap) / 2), sw2, bigH - Math.round((bigH + gap) / 2));
      put(3, 0, bigH + gap, c3, h - bigH - gap);
      put(4, c3 + gap, bigH + gap, w - c3 - gap, h - bigH - gap); return out;
    }
    var cw3 = (w - gap * 2) / 3, rh3 = (h - gap * 2) / 3;
    put(0, 0, 0, cw3 * 2 + gap, rh3 * 2 + gap);
    put(1, cw3 * 2 + gap * 2, 0, cw3, rh3);
    put(2, cw3 * 2 + gap * 2, rh3 + gap, cw3, rh3);
    put(3, cw3 * 2 + gap * 2, rh3 * 2 + gap * 2, cw3, rh3);
    put(4, 0, rh3 * 2 + gap * 2, cw3, rh3);
    put(5, cw3 + gap, rh3 * 2 + gap * 2, cw3, rh3);
    return out;
  }

  /* ---------------- 권리분석 (372 · 397) ----------------
     매매가 대비 (융자 + 보증금) 부채비율 · 실투자금 · 월 순수익(월세 − 추정이자)을
     계산하고, 안전 / 확인 필요 / 주의 배지와 **줄 단위 항목**으로 풀어 쓴다.
     · 이자는 매물 문자에 적힌 값(「이자287만」)을 먼저 쓰고, 없으면 융자 × 연 4.5% 로 추정한다.
     · 매매가나 융자가 비어 있으면 없는 값을 만들지 않고 「확인 필요」로 남긴다. */
  var RATE = 0.045;
  /* 2026-12-23 대표님: 대출을 모르면 0원으로 치지 않는다 → 「미확인」. 글에 「융자 없음」이라고 적혔거나 직접 넣었을 때만 없는 것으로 본다 */
  var NOLOAN = /(?:융자|대출|근저당|채무|담보)\s*(?:금|액)?\s*[:：\-(]?\s*(?:전혀\s*|일절\s*)?(?:없|無|무(?![가-힣]|\s*이자|\s*조건)|무(?=입니다|임|이며)|0\s*(?:원|만)?(?![\d.,억천만%])|x(?![a-z]))|무\s*(?:융자|대출|담보|근저당)/i;
  function noLoanOf(it) { return !!(it.noLoan || it.loan === 0 || NOLOAN.test(String(it.raw || ''))); }
  function rightsOf(it, sale, loan, L) {
    var none = !loan && noLoanOf(it), unk = !loan && !none;
    var dep = L && L.sumDep ? Math.round(L.sumDep * 1e4) : (+it.deposit || 0);
    var rent = L && L.sumRent ? Math.round(L.sumRent * 1e4) : (+it.monthly || 0);
    var intr = it.interest ? +it.interest : (loan ? Math.round(loan * RATE / 12) : (none ? 0 : null));
    var debt = (loan || 0) + dep;
    var ratio = sale ? Math.round(debt / sale * 1000) / 10 : null;
    var invest = sale ? Math.max(0, sale - (loan || 0) - dep) : null;
    var net = (intr != null) ? rent - intr : null;
    var yieldPct = (invest && net != null) ? Math.round(net * 12 / invest * 1000) / 10 : null;
    var depShare = (sale && dep) ? Math.round(dep / sale * 1000) / 10 : null;

    var verdict = 'need', vtext = '확인 필요';
    if (ratio != null) {
      if (ratio >= 90 || (net != null && net < 0)) { verdict = 'warn'; vtext = '주의'; }
      else if (ratio >= 70 || (depShare != null && depShare >= 25)) { verdict = 'need'; vtext = '확인 필요'; }
      else { verdict = 'safe'; vtext = '안전'; }
    }

    if (unk && sale && verdict !== 'warn') { verdict = 'need'; vtext = '미확인'; }

    var lines = [];
    if (unk && sale) {
      lines.push('대출 미확인 — 받은 글에 융자 금액이 없어 부채비율과 실투자금을 계산하지 않았습니다.');
      if (dep) lines.push('보증금 ' + won(dep) + ' — 매매가의 ' + depShare + '%입니다.');
    } else if (ratio != null) {
      lines.push('총부채 ' + (debt ? won(debt) : '0원') + ' — 매매가의 ' + ratio + '%' +
        (ratio >= 100 ? '로 매매가를 넘습니다' : (ratio >= 70 ? '입니다' : '로 안정 범위입니다')) + '.');
    } else {
      lines.push('매매가가 비어 부채비율을 계산하지 못했습니다 — 매매가를 넣어 주세요.');
    }
    if (invest != null && !unk) {
      lines.push('실투자금 ' + won(invest) + ' — 매매가 ' + won(sale) + ' − 융자 ' + (loan ? won(loan) : '0원') + ' − 보증금 ' + (dep ? won(dep) : '0원') + '.');
    }
    if (net != null && (rent || intr)) {
      lines.push('월 순수익 ' + (net < 0 ? '−' : '') + won(Math.abs(net)) + ' — 월세 ' + (rent ? won(rent) : '0원') + ' − 이자 ' + (intr ? won(intr) : '0원') +
        (it.interest ? '(매물 표기)' : intr ? '(연 4.5% 추정)' : '') + '.');
    } else if (!rent) {
      lines.push('월세가 없어 월 순수익을 계산하지 못했습니다 — 임대차를 넣어 주세요.');
    }
    if (yieldPct != null && rent) lines.push('연 수익률 약 ' + yieldPct + '% — 실투자금 대비 단순 수익률입니다.');
    if (depShare != null && depShare >= 20) lines.push('보증금이 매매가의 ' + depShare + '% — 임차인 확정일자·배당 순위를 확인하세요.');
    if (verdict === 'warn') lines.push('주의 — 부채가 매매가의 90%를 넘거나 월 순수익이 적자입니다. 근저당 말소와 보증금 승계 조건을 먼저 확인하세요.');
    else if (verdict === 'need') lines.push(vtext + ' — 등기부 을구의 근저당 채권최고액과 임차인 확정일자를 확인하세요.');
    else lines.push('안전 — 부채비율 70% 미만입니다(매물 표기 기준). 계약 전 등기부를 확인하세요.');

    return {
      unk: unk, dep: dep, rent: rent, interest: intr, debt: debt, ratio: ratio, invest: invest,
      net: net, yieldPct: yieldPct, depShare: depShare,
      verdict: verdict, vtext: vtext, lines: lines.slice(0, 5)
    };
  }

  /* ---------------- 모델 ---------------- */
  function regionOf(addr) {
    var p = String(addr || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    return p.slice(0, 2).join(' ');
  }
  /* 389번 — 저장된 명함이 없으면(이름이 비었거나 예시 이름 「김중계」) 케이티에스 · 대표 김태수 · 010-2002-2899
     한 벌을 통째로 쓴다. 남의 이름에 대표 번호가 섞여 찍히지 않게 칸별로 섞지 않는다. */
  var BROKER0 = { org: '케이티에스', title: '대표', name: '김태수', phone: '010-2002-2899' };
  function brokerOf(me) {
    me = me || {};
    var nm = String(me.name || '').trim();
    var saved = nm && !/^(김중계|홍길동|이름|중개사)$/.test(nm);
    var b = saved ? { org: me.org || '', title: me.title || '', name: nm, phone: me.phone || '' } : {
      org: BROKER0.org, title: BROKER0.title, name: BROKER0.name, phone: BROKER0.phone
    };
    if (!b.org) b.org = b.name;
    if (!b.phone) b.phone = BROKER0.phone;
    b.tagline = '교환급매물.com · KTS 원클릭';
    return b;
  }
  /* ---------------- 집합건물 호실 (680) ----------------
     it.unit = {excl, supply, contract, land, any(구분 없는 면적) — 모두 ㎡, text(직접 적은 면적), src:'대장'|'글', dong} */
  function m2py(v) { return num(v, 2) + '㎡ (' + num(Math.round(v / 3.305785)) + '평)'; }
  function unitBld(items, U, kind) {
    items = (items || []).filter(Boolean);
    if (items.length < 2) return items[0] || null;
    var key = function (t) { return String(t || '').replace(/^제/, '').replace(/동$/, '').trim(); }, d = key(U.dong);
    var hit = d && items.filter(function (x) { return key(x.dongNm) === d; })[0];
    if (hit) return hit;
    /* 동을 모르면 종류가 맞는 동을 고르고, 동마다 층수가 다르면 층수는 비운다 */
    var home = /아파트|빌라|다세대|연립/.test(kind || ''), same = items.filter(function (x) { return !home || /공동주택|다세대|연립|아파트/.test([x.mainPurpsCdNm, x.etcPurps].join(' ')); });
    if (!same.length) return null;
    var o = Object.assign({}, same[0]);
    ['grndFlrCnt', 'ugrndFlrCnt', 'useAprDay', 'strctCdNm', 'mainPurpsCdNm'].forEach(function (k) { if (same.some(function (x) { return x[k] !== o[k]; })) o[k] = ''; });
    return o;
  }
  function unitSpecs(U, sale) {
    var list = [['전유면적', U.excl, '전유 평당 '], ['공급면적', U.supply, '공급 평당 '], ['계약면적', U.contract, '계약 평당 ']].filter(function (x) { return x[1]; });
    var from = U.src === '대장' ? '건축물대장 전유부 기준' : '받은 글 기준', main, rest = list.slice(1), base = list[0];
    if (U.text) { main = { ic: 'land', lab: '면적', val: U.text, note: '호실 기준' }; rest = list; base = null; }
    else if (base) main = { ic: 'land', lab: base[0], val: m2py(base[1]), note: base[0] === '전유면적' ? from : '받은 글 기준' };
    else if (U.any) { main = { ic: 'land', lab: '면적', val: m2py(U.any), note: '전용·공급 구분 확인' }; base = ['', U.any, '평당 ']; }
    else main = { ic: 'land', lab: '전유면적', val: '—', note: '전유면적 확인 필요' };
    if (U.land) rest = rest.concat([['대지권', U.land]]);
    var sub = rest[0] ? { ic: 'area', lab: rest[0][0], val: m2py(rest[0][1]), note: rest[1] ? rest[1][0] + ' ' + num(rest[1][1], 2) + '㎡' : (U.src === '대장' && rest[0][0] === '계약면적' ? '전유+공용(대장)' : '') } : { ic: 'area', lab: '공급면적', val: '—', note: '' };
    return { main: main, sub: sub, py: base && sale ? base[2] + won(Math.round(sale / (base[1] / 3.305785))) : '' };
  }
  function model(it, me) {
    it = it || {};
    me = me || {};
    var gb = it.gb || {};
    var ch = gb.char || {}, b = gb.bld || {};
    var b0 = (b.items && b.items[0]) || {};
    var zone = zoneOf(gb) || it.zone || '';
    /* 392 — 브이월드가 멈춰도 건축물대장의 대지면적(platArea)으로 면적 칸을 채운다 */
    /* 680 — 집합건물 한 호실(it.unit)이면 건물 전체의 대지면적·연면적·공시지가 총액을 이 물건의 값으로 쓰지 않는다.
       건물 표제부에서는 사용승인일·주용도·구조·층수만 가져온다 */
    var U = it.unit || null;
    if (U) b0 = unitBld(b.items, U, it.kind) || {};
    var areaM2 = U ? null : +(it.areaM2 || (it.landM2 || 0) || ch.lndpclAr || b0.platArea || 0) || null;
    var vwDown = (it.gbSt === 'PARTIAL') || (gb.st === 'PARTIAL');
    var gross = U ? null : +(it.buildM2 || b0.totArea || 0) || null;
    var jiga = jigaOf(gb) || (+it.jiga || null);
    var jimok = ch.lndcgrCodeNm || '';
    var L = leasesOf(it);
    var sale = it.price || null;
    var loan = it.loan || null;
    var dep = L.sumDep ? L.sumDep * 1e4 : null;
    var rent = L.sumRent ? L.sumRent * 1e4 : null;
    var realInvest = it.realInvest != null ? it.realInvest : (sale ? Math.max(0, sale - (loan || 0) - (dep || 0)) : null);
    var RIGHTS = rightsOf(it, sale, loan, L), LU = !!(RIGHTS.unk && sale);
    /* 지목(전·답·임야…)은 건축물 이름이 아니다 — 대장에 건물이 없으면 건축물 칸은 비워 둔다 */
    var JIMOK = /^(전|답|대|대지|임야|잡종지|구거|유지|도로|하천|제방|공원|체육용지|유원지|종교용지|사적지|묘지|광천지|염전|학교용지|주차장|주유소용지|창고용지|양어장|목장용지|공장용지)$/;
    var kindAsUse = (it.kind && !JIMOK.test(String(it.kind).trim())) ? it.kind : '';
    var useName = [b0.mainPurpsCdNm, b0.strctCdNm].filter(Boolean).join(' · ') || it.use || kindAsUse;
    var floors = b0.grndFlrCnt ? ('지상 ' + b0.grndFlrCnt + '층' + (b0.ugrndFlrCnt ? ' · 지하 ' + b0.ugrndFlrCnt + '층' : '')) : (it.floor ? '지상 ' + it.floor + '층' : '');
    var builtY = String(b0.useAprDay || b0.built || '').slice(0, 4) || it.built || '';
    var road = ch.roadSideCodeNm || (gb.toji && gb.toji.roadSideCodeNm) || '';

    var specs = [
      { ic: 'land', lab: '대지면적', val: areaM2 ? num(areaM2, 1) + '㎡ (' + num(Math.round(areaM2 / 3.305785)) + '평)' : '—', note: (ch.lndcgrCodeNm ? '지목 ' + ch.lndcgrCodeNm : (jimok ? jimok : (vwDown ? '정부 서버 일시 점검 중' : '토지대장 확인'))) },
      { ic: 'zone', lab: '용도지역', val: zone || '—', note: ZONE[zone] ? '건폐율 ' + ZONE[zone][0] + '% · 용적률 ' + ZONE[zone][1] + '%' : (vwDown ? '정부 서버 일시 점검 중' : '토지이용계획 확인') },
      { ic: 'bldg', lab: '건축물', val: useName || '—', note: floors || '건축물대장 확인' },
      { ic: 'area', lab: '연면적', val: gross ? num(gross, 1) + '㎡ (' + num(Math.round(gross / 3.305785)) + '평)' : '—', note: [builtY ? builtY + '년' : '', road ? '도로 ' + road : ''].filter(Boolean).join(' · ') || '건축물대장 확인' },
      { ic: 'price', lab: '공시지가', val: jiga ? num(jiga) + '원/㎡' : '—', note: jiga && areaM2 ? '약 ' + won(Math.round(jiga * areaM2)) : (vwDown ? '정부 서버 일시 점검 중' : '공시지가 확인') },
      { ic: 'grid', lab: '구성', val: L.rows.length ? '총 ' + L.rows.length + '실' : (it.hosil && it.hosil.length ? '총 ' + it.hosil.length + '실' : ((L.sumDep || L.sumRent) ? '임대 중' : '—')), note: [L.sumDep ? '보증금 ' + eok(L.sumDep * 1e4) : '', L.sumRent ? '월 ' + eok(L.sumRent * 1e4) : ''].filter(Boolean).join(' · ') || '임대차 표 참고' }
    ];

    var UM = U ? unitSpecs(U, sale) : null;
    if (UM) {
      specs[0] = UM.main;
      specs[3] = UM.sub; specs[3].note = [UM.sub.note, builtY ? builtY + '년' : ''].filter(Boolean).join(' · ') || (UM.sub.val === '—' ? '받은 글에 없음' : '호실 기준');
      if (jiga) specs[4].note = '㎡당 토지 단가';
      if (!L.rows.length) specs[5].val = (it.hosil && it.hosil.length > 1 ? it.hosil.length : 1) + '개 호실';
      if (!L.sumDep && !L.sumRent) specs[5].note = '집합건물 호실 기준';
    }

    var metrics = [
      { ic: 'bank', lab: '대출', val: loan ? won(loan) : (RIGHTS.unk ? '미확인' : '없음'), note: loan && it.loanMax ? '채권최고액 기준' + (sale ? ' · ' + Math.round(loan / sale * 100) + '%' : '') : loan && sale ? '매매가 대비 ' + Math.round(loan / sale * 100) + '%' : (RIGHTS.unk ? '등기부 확인 필요' : '융자 없음 표기') },
      { ic: 'wallet', lab: '보증금 합계', val: dep ? won(dep) : '—', note: L.rows.length ? L.rows.length + '실 합계' : '임대차 합계' },
      { ic: 'cal', lab: '월세 합계', val: rent ? '월 ' + won(rent) : '—', note: rent ? '연 ' + won(rent * 12) : '월세 없음' },
      { ic: 'bal', lab: '실투자금', val: (LU && it.realInvest == null) ? '미확인' : (realInvest ? won(realInvest) : '—'), note: (LU && it.realInvest == null) ? '대출 확인 뒤 계산' : (realInvest && rent) ? '단순 수익률 연 약 ' + (Math.round(rent * 12 / realInvest * 1000) / 10) + '%' : '보증금·대출 제외' }
    ];
    var py = areaM2 && sale ? Math.round(sale / (areaM2 / 3.305785)) : null;
    var pyB = gross && sale ? Math.round(sale / (gross / 3.305785)) : null;
    var mkt = [
      py ? '대지 평당 ' + won(py) : '',
      pyB ? '연면적 평당 ' + won(pyB) : '',
      UM ? UM.py : '',
      builtY ? builtY + '년 준공' : '',
      it.mktNote || ''
    ].filter(Boolean).slice(0, 3);

    var photos = (it.photos || []).filter(Boolean).slice(0, 6);
    /* 좌표가 있으면 지도·지적도·지적항공도 주소를 여기서 만든다 — 사진이 없을 때 칸을 비우지 않는다 */
    /* 389번 — 위치 그림은 대상 필지와 앞 도로가 크게 보이도록 예전(위성 16 · 지적 17)보다 2단계 더 당긴다.
       좌표로 만든 그림 주소는 저장돼 있어도 새 배율로 다시 만들고, 손으로 바꾼 그림(data:)만 그대로 둔다. */
    function own(u) { return /^data:/.test(String(u || '')) ? u : ''; }
    var mp = own(it.map), cd2 = own(it.cad), ja = own(it.jijukAir);
    if (it.lat && it.lon) {
      var cen = (+it.lon).toFixed(6) + ',' + (+it.lat).toFixed(6);
      var VW = 'https://api.vworld.kr/req/image?service=image&request=getmap&key=' + ((window.KTS_GOV||{}).vwKey||'') + '&domain=autooneclick.com&format=png&crs=EPSG:4326&center=' + cen;
      try {
        if (!mp) mp = window.KTS_GB ? KTS_GB.mapUrl(it.lat, it.lon, 1000, 700, ZOOM.map) : VW + '&basemap=PHOTO_HYBRID&zoom=' + ZOOM.map + '&size=1000,700';
        if (!cd2) cd2 = window.KTS_GB ? KTS_GB.cadUrl(it.lat, it.lon, 1000, 700, ZOOM.cad) : VW + '&basemap=GRAPHIC_WHITE&layers=lp_pa_cbnd_bonbun,lp_pa_cbnd_bubun&zoom=' + ZOOM.cad + '&size=1000,700';
        if (!ja) ja = window.KTS_GB ? KTS_GB.jijukAirUrl(it.lat, it.lon, 1024, 1024, ZOOM.air) : VW + '&basemap=PHOTO_HYBRID&layers=lp_pa_cbnd_bonbun,lp_pa_cbnd_bubun&zoom=' + ZOOM.air + '&size=1024,1024';
      } catch (e) { }
    } else {
      mp = mp || it.map || ''; cd2 = cd2 || it.cad || ''; ja = ja || it.jijukAir || '';
    }
    var sub = it.subtitle || [
      builtY ? builtY + '년 준공' : '',
      b0.strctCdNm || '',
      floors,
      L.rows.length ? '총 ' + L.rows.length + '실 임대중' : (it.kind || '')
    ].filter(Boolean).join(' · ');

    return {
      id: it.id || '', raw: it,
      title: it.title || [regionOf(it.addr), it.kind].filter(Boolean).join(' ') || '물건 브리핑',
      eyebrow: [it.addr || '', zone || ''].filter(Boolean).join(' · ') || '주소를 넣어 주세요',
      addr: it.addr || '주소 미입력',
      sub: sub || '4대 공부로 자동 채워집니다',
      point: it.point || (it.tags || []).slice(0, 2).join(' · ') || zone || '핵심 조건 자동 정리',
      specs: specs, money: {
        sale: sale, loan: loan, dep: dep, rent: rent, realInvest: realInvest,
        label: '매매가', value: sale ? won(sale) : (realInvest ? won(realInvest) : '—'),
        note: '부가세 · 취득세 별도', metrics: metrics
      },
      mkt: mkt, leases: L, rights: RIGHTS,
      photos: photos,
      map: mp, cad: cd2, jijukAir: ja,
      lat: it.lat || null, lon: it.lon || null,
      broker: brokerOf(me)
    };
  }

  /* ---------------- 글자 맞춤 (400) ----------------
     기본은 큰 글자(max). 칸을 넘칠 때만 줄을 바꾸고, 그래도 넘치면 1px씩 줄인다. */
  function wrap(s, f, w) {
    var out = [], cur = '';
    String(s == null ? '' : s).split(/\s+/).filter(Boolean).forEach(function (word) {
      var next = cur ? cur + ' ' + word : word;
      if (measure(next, f) <= w) { cur = next; return; }
      if (cur) out.push(cur);
      cur = word;
      while (cur.length > 1 && measure(cur, f) > w) {          /* 띄어쓰기 없는 긴 글은 글자 단위로 끊는다 */
        var n = cur.length - 1;
        while (n > 1 && measure(cur.slice(0, n), f) > w) n--;
        out.push(cur.slice(0, n)); cur = cur.slice(n);
      }
    });
    if (cur || !out.length) out.push(cur);
    return out;
  }
  function fitBox(s, w, h, max, min, weight, maxLines) {
    if (TSCALE !== 1) { max = max * TSCALE; min = min * TSCALE; }   /* 410 — 글자 크기 배율 */
    var size = Math.round(max), lines, lh, f;
    min = Math.min(size, min);
    w *= 0.97;                                                 /* 화면 글자는 캔버스 측정값보다 2~3% 넓게 그려진다 */
    for (; ; size--) {
      f = font(size, weight); lh = Math.round(size * 1.24);
      lines = wrap(s, f, w);
      if (lines.length === 1 || (lines.length <= maxLines && lines.length * lh <= h)) return { size: size, lh: lh, lines: lines };
      if (size <= min) break;
    }
    var room = Math.max(1, Math.min(maxLines, Math.floor(h / lh)));
    if (lines.length > room) lines = lines.slice(0, room - 1).concat(clip(lines.slice(room - 1).join(' '), f, w));
    return { size: size, lh: lh, lines: lines };
  }

  /* ---------------- 배치도 ---------------- */
  var PGAP = 3;                                                /* 399 — 사진 사이 구분선만 남긴다 */
  function leaseShape(L, cap) {
    var rows = L.rows || [], over = rows.length > cap;
    var show = over ? rows.slice(0, cap - 1) : rows;
    var half = Math.ceil(show.length / 2);
    return {
      tables: show.length <= 3 ? [show] : [show.slice(0, half), show.slice(half)],
      rowsN: show.length <= 3 ? show.length : half,
      note: L.note || (over ? '나머지 ' + (rows.length - show.length) + '실은 합계에 포함했습니다.' : '')
    };
  }
  function plan(m, o) {
    var land = o !== 'port';
    var W = land ? LAND.W : PORT.W, H = land ? LAND.H : PORT.H, pad = land ? 32 : 24;
    var P = { W: W, H: H, land: land, pad: pad, cards: [], leaseCap: 12, top: { x: 0, y: 0, w: W, h: 64 } };
    var c1, c2, c3, c4, w = land ? 1180 : W - pad * 2;
    P.head = { x: pad, y: 74, w: w, h: land ? 124 : 154 };
    if (land) {
      c1 = { k: 'c1', x: pad, y: 208, w: w, h: 212 };
      c2 = { k: 'c2', x: pad, y: 432, w: w, h: 222 };
      c3 = { k: 'c3', x: pad, y: 666, w: w, h: 326 };
      P.media = { x: 1232, y: 108, w: 656, h: 504 };
      c4 = { k: 'c4', x: 1232, y: 624, w: 656, h: 368 };
      P.foot = { x: 0, y: 1004, w: W, h: 76 };
    } else {
      P.media = { x: pad, y: 264, w: w, h: 380 };
      c1 = { k: 'c1', x: pad, y: 656, w: w, h: 212 };
      c2 = { k: 'c2', x: pad, y: 880, w: w, h: 222 };
      c3 = { k: 'c3', x: pad, y: 1114, w: w, h: 330 };
      c4 = { k: 'c4', x: pad, y: 1456, w: w, h: 372 };
      P.foot = { x: 0, y: 1840, w: W, h: 80 };
    }
    P.cards = [c1, c2, c3, c4];
    /* 389번 — 임대차가 적으면 03 칸을 내용 높이로 줄이고, 남는 높이를
       가로 = 01·02 칸에, 세로 = 사진·01·02 칸에 나눠 줘서 흰 여백이 남지 않게 한다 */
    var L = m && m.leases;
    if (L) {
      var S = leaseShape(L, P.leaseCap);
      var need = !L.rows.length ? (L.totalOnly ? 150 : 112) : 56 + 32 + S.rowsN * 40 + 36 + (S.note ? 30 : 10);
      var extra = c3.h - need;
      if (extra > 0) {
        c3.h = need;
        var e0 = land ? 0 : Math.round(extra * 0.5), e1 = Math.round((extra - e0) / 2);
        P.media.h += e0;
        c1.y += e0; c1.h += e1;
        c2.y = c1.y + c1.h + 12; c2.h += extra - e0 - e1;
        c3.y = c2.y + c2.h + 12;
      }
    }
    return P;
  }

  /* ---------------- 그릴 것 목록 ----------------
     화면(DOM)과 저장(캔버스)이 이 목록 하나를 같이 쓴다 — 보이는 그대로 저장된다. */
  function verdictCols(v) {
    if (v === 'safe') return { fg: '#0f7a4a', bg: '#e8f7ef', bd: '#a9d9c0' };
    if (v === 'warn') return { fg: '#b3261e', bg: '#fdecea', bd: '#eab4b0' };
    return { fg: '#a16207', bg: '#fef3c7', bd: '#e3c98f' };
  }
  function build(m, P) {
    var O = [], land = P.land, SUB = '#5b6b80', LN = '#e6ebf3';
    function box(x, y, w, h, fill, r, stroke, shadow) { O.push({ t: 'box', x: x, y: y, w: w, h: h, fill: fill, r: r || 0, stroke: stroke, shadow: shadow }); }
    function ico(k, x, y, size) { O.push({ t: 'ico', k: k, x: x, y: y, size: size }); }
    /* op: n 최대 줄 수 · al 정렬 · ed 수정 키 */
    function txt(s, x, y, w, h, max, min, weight, color, op) {
      op = op || {};
      var f = fitBox(s, w, h, max, min, weight, op.n || 1);
      O.push({ t: 'txt', x: x, y: y, w: w, h: h, f: f, weight: weight, color: color, al: op.al || 'left', ed: op.ed });
    }
    function badge(no, x, y, size) {
      box(x, y, size, size, C.navy, size / 2, C.gold);
      txt(no, x, y, size, size, size * 0.46, 8, 900, C.gold2, { al: 'center' });
    }
    function head(cd, no, title, cap) {
      badge(no, cd.x + 16, cd.y + 10, 34);
      txt(title, cd.x + 60, cd.y + 10, cd.w * 0.52 - 60, 34, 25, 16, 900, C.navy);
      if (cap) txt(cap, cd.x + cd.w * 0.52, cd.y + 10, cd.w * 0.48 - 20, 34, 19, 13, 700, SUB, { al: 'right' });
      box(cd.x + 16, cd.y + 51, cd.w - 32, 1, C.goldSoft);
    }
    /* 이름표 + 곁들임 한 줄, 그 아래 큰 값 */
    function cell(c, x, y, w, h, vMax, key, vColor) {
      var ls = Math.max(17, Math.min(23, Math.round(h * 0.24))), lh = Math.round(ls * 1.4), off = 0;
      /* 410 — 아이콘은 글자보다 조금 크게(1.26배) 그리고 획도 두껍게 해서 또렷하게 */
      if (c.ic) { var isz = Math.round(ls * 1.26); ico(c.ic, x, y + (lh - isz) / 2, isz); off = isz + 7; }
      var lw = Math.min(w - off, Math.ceil(measure(c.lab, font(ls, 800)) * 1.04) + 1);
      txt(c.lab, x + off, y, lw, lh, ls, 12, 800, C.lab);
      var nx = off + lw + 10;
      if (c.note && w - nx > 40) txt(c.note, x + nx, y, w - nx, lh, ls - 1, 12, 600, SUB);
      txt(c.val, x, y + lh, w, h - lh, Math.min(vMax, Math.round((h - lh) * 0.78)), 15, 900, vColor || C.val, { n: 2, ed: key });
    }

    /* 상단 띠 */
    var T = P.top, bx = P.pad, cy = T.h / 2;
    box(0, T.h - 1, P.W, 1, 'rgba(212,175,55,.24)');
    box(bx, cy - 17, 58, 34, '#f2700a', 8);
    txt('KTS', bx, cy - 17, 58, 34, 18, 10, 900, '#fff', { al: 'center' });
    txt('KTS 원클릭', bx + 70, cy - 17, 130, 34, 22, 12, 900, '#fff');
    txt('교환급매물.com', bx + 208, cy - 17, 200, 34, 19, 12, 600, '#9fb0c8');
    var right = P.W - bx;
    function chip(s, fill, stroke, color) {
      var w = Math.ceil(measure(s, font(18, 800))) + 30;
      right -= w;
      box(right, cy - 18, w, 36, fill, 18, stroke);
      txt(s, right, cy - 18, w, 36, 18, 12, 800, color, { al: 'center' });
      right -= 8;
    }
    chip('교환 · 매매 가능', '#ff7a00', '', '#fff');
    if (land) [m.specs[5].val, m.specs[2].val].forEach(function (v) {
      if (v && v !== '—') chip(clip(v, font(18, 800), 260), 'rgba(255,255,255,.04)', 'rgba(255,255,255,.2)', '#d5dfec');
    });

    /* 제목 */
    var Hd = P.head;
    txt(m.title, Hd.x, Hd.y, Hd.w, 62, 50, 24, 900, '#e6eefb', { n: 2, ed: 'title' });
    txt('📍 ' + m.addr, Hd.x, Hd.y + 62, Hd.w, 34, 25, 15, 700, '#b9c7db', { ed: 'addr' });
    txt(m.sub, Hd.x, Hd.y + 96, Hd.w, 28, 20, 13, 600, '#9fb0c8');
    if (!land) txt('◆ ' + m.point, Hd.x, Hd.y + 124, Hd.w, 30, 21, 13, 800, C.gold2, { ed: 'point' });

    /* 사진 이름표 */
    var M = P.media;
    badge('05', M.x, M.y - 34, 30);
    txt('사진', M.x + 40, M.y - 34, 80, 30, 22, 14, 900, '#fff');
    txt(m.photos.length ? '현장 실사 ' + m.photos.length + '컷' : '지적항공도 · 지도 자동 마감', M.x + M.w * 0.62, M.y - 34, M.w * 0.38, 30, 18, 12, 600, '#9fb0c8', { al: 'right' });

    P.cards.forEach(function (cd) {
      box(cd.x, cd.y, cd.w, cd.h, '#fff', 14, '', true);
      ({ c1: c1, c2: c2, c3: c3, c4: c4 })[cd.k](cd);
    });

    function c1(cd) {
      head(cd, '01', '물건 개요', '4대 공부 + 건물 스펙');
      var cw = (cd.w - 32) / 3, rh = (cd.h - 58) / 2;
      m.specs.slice(0, 6).forEach(function (s, i) {
        var c = i % 3, r = Math.floor(i / 3), x = cd.x + 16 + c * cw, y = cd.y + 54 + r * rh;
        if (c) box(x, y + 8, 1, rh - 14, LN);
        if (r) box(x + 8, y, cw - 16, 1, LN);
        cell(s, x + (c ? 14 : 2), y + 6, cw - (c ? 22 : 10), rh - 8, 40);
      });
    }
    function c2(cd) {
      head(cd, '02', '투자 조건 · 시세 분석', '단순 수익률 기준');
      var tip = m.money.sale ? m.mkt.join('   ·   ') : '매매가·임대차를 넣으면 부채비율 · 실투자금 · 월 순수익이 자동 계산됩니다';
      var y = cd.y + 58, bh = cd.h - 58 - (tip ? 50 : 10), pw = land ? 390 : 360;
      txt(m.money.label, cd.x + 20, y, pw, 26, 20, 14, 800, C.lab);
      txt(m.money.value, cd.x + 20, y + 26, pw - 10, bh - 50, 64, 24, 900, C.org, { n: 2, ed: 'price' });
      txt(m.money.note, cd.x + 20, y + bh - 24, pw, 22, 17, 12, 600, SUB);
      var mx = cd.x + 20 + pw, cw = (cd.x + cd.w - 12 - mx) / 2, ch = bh / 2;
      var keys = ['loan', 'deposit', 'monthly', 'invest'];
      m.money.metrics.forEach(function (k, i) {
        var x = mx + (i % 2) * cw, yy = y + Math.floor(i / 2) * ch;
        box(x, yy + 4, 1, ch - 8, LN);
        cell(k, x + 14, yy, cw - 20, ch, 36, keys[i]);
      });
      if (tip) {
        box(cd.x + 16, cd.y + cd.h - 46, cd.w - 32, 36, C.soft, 9, 'rgba(212,175,55,.35)');
        txt(tip, cd.x + 30, cd.y + cd.h - 46, cd.w - 60, 36, 19, 12, 700, '#43546b');
      }
    }
    function c3(cd) {
      var L = m.leases, sums = '보증금 ' + (eok(L.sumDep * 1e4) || '0') + ' · 월 ' + (eok(L.sumRent * 1e4) || '0');
      head(cd, '03', '임대차 현황', L.rows.length ? '총 ' + L.rows.length + '실 · ' + sums : (L.totalOnly ? sums : '임대차 자료 없음'));
      if (!L.rows.length) {
        if (L.totalOnly) {
          txt('보증금 ' + won(L.sumDep * 1e4) + ' · 월세 ' + won(L.sumRent * 1e4), cd.x + 20, cd.y + 56, cd.w - 40, 54, 36, 18, 900, C.val, { ed: 'lease' });
          txt('층별 내역은 [⋯] → 「임대차 직접 입력」에서 줄마다 넣으면 표로 채워집니다.', cd.x + 20, cd.y + 110, cd.w - 40, 28, 18, 12, 600, SUB);
        } else txt('임대차 자료가 없습니다 — [⋯] → 「임대차 직접 입력」', cd.x + 20, cd.y + 56, cd.w - 40, 48, 23, 14, 800, SUB);
        return;
      }
      var S = leaseShape(L, P.leaseCap), two = S.tables.length > 1;
      var tw = two ? (cd.w - 32 - 20) / 2 : cd.w - 32, hh = 32, sh = 36, top = cd.y + 56;
      var rh = Math.min(42, Math.floor((cd.h - 56 - hh - sh - (S.note ? 30 : 8)) / Math.max(1, S.rowsN)));
      function line(x, y, h, a, b, c, size, weight, col, colN, key) {
        txt(a, x + 10, y, tw * 0.44 - 10, h, size, 12, weight, col, { ed: key });
        txt(b, x + tw * 0.44, y, tw * 0.3, h, size, 12, 800, colN, { al: 'right', ed: key });
        txt(c, x + tw * 0.74, y, tw * 0.26 - 10, h, size, 12, 800, colN, { al: 'right', ed: key });
      }
      S.tables.forEach(function (list, ti) {
        var x = cd.x + 16 + ti * (tw + 20);
        box(x, top, tw, hh, '#f1f4f9');
        line(x, top, hh, '호실', '보증금', '월세', 18, 800, C.lab, C.lab);
        list.forEach(function (r, i) {
          var y = top + hh + i * rh;
          box(x, y + rh - 1, tw, 1, LN);
          line(x, y, rh, r.room + (r.jeonse ? ' (전세)' : ''), r.deposit ? num(r.deposit) + '만' : '-', r.rent ? num(r.rent) + '만' : '-',
            Math.min(24, Math.round(rh * 0.64)), 700, C.val, C.val, 'lease');
        });
      });
      var sy = top + hh + S.rowsN * rh;
      box(cd.x + 16, sy, cd.w - 32, sh, '#fdf7ea');
      box(cd.x + 16, sy, cd.w - 32, 1.5, 'rgba(212,175,55,.55)');
      txt('합계 ' + L.rows.length + '실', cd.x + 26, sy, cd.w * 0.25, sh, 21, 13, 900, C.navy);
      txt('보증금 ' + num(L.sumDep) + '만  ·  월세 ' + num(L.sumRent) + '만', cd.x + cd.w * 0.28, sy, cd.w * 0.72 - 26, sh, 21, 13, 900, '#c2410c', { al: 'right' });
      if (S.note) txt(S.note, cd.x + 26, sy + sh + 1, cd.w - 52, 26, 17, 12, 600, SUB);
    }
    function c4(cd) {
      var R = m.rights, vc = verdictCols(R.verdict);
      head(cd, '04', '권리분석', '');
      box(cd.x + cd.w - 156, cd.y + 9, 140, 36, vc.bg, 18, vc.bd);
      txt('● ' + R.vtext, cd.x + cd.w - 150, cd.y + 9, 128, 36, 19, 12, 900, vc.fg, { al: 'center' });
      var cw = (cd.w - 32) / 3;
      [
        { lab: '부채비율', val: (R.unk && R.ratio != null) ? '미확인' : R.ratio != null ? R.ratio + '%' : '—', sub: (R.unk && R.ratio != null) ? '대출을 확인해 주세요' : R.ratio != null ? '융자+보증금 ÷ 매매가' : '매매가를 넣어 주세요' },
        { lab: '실투자금', val: (R.unk && R.invest != null) ? '미확인' : R.invest != null ? won(R.invest) : '—', sub: '매매가 − 융자 − 보증금' },
        { lab: '월 순수익', val: R.net != null ? (R.net < 0 ? '−' : '') + won(Math.abs(R.net)) : '—', sub: R.interest != null ? '월세 − 이자' : '월세 − 추정이자' }
      ].forEach(function (c, i) {
        var x = cd.x + 16 + i * cw + (i ? 14 : 4), w = cw - (i ? 18 : 10);
        if (i) box(x - 14, cd.y + 62, 1, 78, LN);
        txt(c.lab, x, cd.y + 58, w, 24, 18, 12, 800, C.lab);
        txt(c.val, x, cd.y + 82, w, 42, 34, 15, 900, i ? C.val : C.org);
        txt(c.sub, x, cd.y + 124, w, 22, 16, 11, 600, SUB);
      });
      var lines = R.lines || [], y0 = cd.y + 152, lh = Math.min(60, (cd.h - 152 - 8) / Math.max(1, lines.length));
      lines.forEach(function (s, i) {
        var y = y0 + i * lh;
        box(cd.x + 20, y + lh / 2 - 3, 6, 6, C.gold2, 3);
        txt(s, cd.x + 36, y, cd.w - 54, lh, 21, 12, 600, '#26384f', { n: 2 });
      });
    }

    /* 하단 명함 */
    var F = P.foot, b = m.broker, fy = F.y + F.h / 2;
    box(0, F.y, P.W, F.h, '#08111f');
    box(0, F.y, P.W, 1, 'rgba(212,175,55,.28)');
    box(bx, fy - 25, 50, 50, '#f2700a', 10);
    txt('KTS', bx, fy - 25, 50, 50, 17, 10, 900, '#fff', { al: 'center' });
    txt(b.org, bx + 64, fy - 28, 220, 30, 23, 13, 900, '#fff');
    txt((b.title ? b.title + ' ' : '') + b.name, bx + 64, fy + 2, 220, 26, 19, 12, 600, '#b3c0d3');
    box(bx + 298, fy - 22, 1, 44, 'rgba(255,255,255,.16)');
    txt('대표 직통', bx + 314, fy - 30, 280, 22, 16, 11, 700, '#9fb0c8');
    txt(b.phone, bx + 314, fy - 9, 300, 40, 32, 16, 900, C.gold2, { ed: 'phone' });
    txt('교환급매물.com · KTS 원클릭', P.W - bx - 350, fy - 20, 350, 40, land ? 23 : 21, 13, 900, '#fff', { al: 'right' });
    return O;
  }

  /* ---------------- DOM ---------------- */
  function abs(x, y, w, h) { return 'position:absolute;left:' + Math.round(x) + 'px;top:' + Math.round(y) + 'px;width:' + Math.round(w) + 'px;height:' + Math.round(h) + 'px;'; }
  function opHtml(p) {
    if (p.t === 'box') return '<div style="' + abs(p.x, p.y, p.w, Math.max(1, p.h)) + 'box-sizing:border-box;background:' + p.fill + ';'
      + (p.r ? 'border-radius:' + p.r + 'px;' : '') + (p.stroke ? 'border:1.5px solid ' + p.stroke + ';' : '')
      + (p.shadow ? 'box-shadow:0 12px 30px rgba(3,10,22,.32);' : '') + '"></div>';
    if (p.t === 'ico') return '<svg viewBox="0 0 24 24" fill="none" stroke="#b8860b" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" style="' + abs(p.x, p.y, p.size, p.size) + 'filter:drop-shadow(0 1px 0 rgba(255,255,255,.85))">'
      + iconPaths(p.k).map(function (d) { return '<path d="' + d + '"/>'; }).join('') + '</svg>';
    var f = p.f, pt = Math.max(0, Math.round((p.h - f.lines.length * f.lh) / 2));
    return '<div' + (p.ed ? ' class="edt" data-edit="' + p.ed + '"' : '') + ' style="' + abs(p.x, p.y, p.w, p.h) + 'box-sizing:border-box;padding-top:' + pt + 'px;font-size:' + f.size
      + 'px;line-height:' + f.lh + 'px;font-weight:' + p.weight + ';color:' + p.color + ';text-align:' + p.al + ';white-space:pre">' + f.lines.map(esc).join('<br>') + '</div>';
  }
  function dom(m, o) {
    var P = plan(m, o);
    return '<div class="kts-poster" style="position:relative;width:' + P.W + 'px;height:' + P.H + 'px;background:' + C.navy + ';font-family:' + FONT.replace(/"/g, "'") + ';color:' + C.ink + ';overflow:hidden">'
      + '<div style="position:absolute;inset:0;background:radial-gradient(1200px 620px at 88% -8%,rgba(212,175,55,.10),rgba(212,175,55,0) 60%),linear-gradient(180deg,#0d1a2c 0%,#0b1526 55%,#0a1220 100%)"></div>'
      + mediaDom(m, P) + build(m, P).map(opHtml).join('') + '</div>';
  }

  /* 사진 칸 좌표 — 1~6장을 4:3에 가까운 칸으로 나누고, 사진은 칸을 꽉 채운다(399).
     남는 자리는 지도/지적도 칸으로 채워 빈 구멍을 남기지 않는다. */
  function mediaRects(m, M, gap, land) {
    var n = m.photos.length;
    if (!n) return {
      photos: [], map: null,
      locs: land ? [
        { k: 'jijukair', x: M.x, y: M.y, w: M.w, h: M.h / 2 - gap / 2 },
        { k: 'cad', x: M.x, y: M.y + M.h / 2 + gap / 2, w: M.w, h: M.h / 2 - gap / 2 }
      ] : [
        { k: 'jijukair', x: M.x, y: M.y, w: M.w / 2 - gap / 2, h: M.h },
        { k: 'cad', x: M.x + M.w / 2 + gap / 2, y: M.y, w: M.w / 2 - gap / 2, h: M.h }
      ]
    };
    /* 389번 — bizcard/premium.js 의 1~5장 배치 원칙을 그대로 따른다:
         1장 전면 · 2장 1+1 · 3장 1+2 · 4장 1+3 · 5장 1+4 (큰 대표 1장 + 작은 N장)
       6장은 2×3 고르게. 칸은 사진 영역을 남김없이 나눠 쓰므로 빈 검은 칸이 생기지 않는다.
       가로(오른쪽 세로 기둥) = 대표 위 / 작은 사진 아래 줄, 세로(가로로 넓은 띠) = 대표 왼쪽 / 작은 사진 오른쪽. */
    var photos = [];
    function cell(k, x, y, w, h) { photos.push({ k: k, x: x, y: y, w: w, h: h }); }
    function grid(k0, cnt, x, y, w, h, cols) {
      var rows = Math.ceil(cnt / cols);
      for (var r = 0, k = k0; r < rows; r++) {
        var inRow = Math.min(cols, k0 + cnt - k);          /* 마지막 줄이 덜 차면 그 줄만 넓게 나눈다 */
        var cw = (w - gap * (inRow - 1)) / inRow, rh = (h - gap * (rows - 1)) / rows;
        for (var c = 0; c < inRow; c++, k++) cell(k, x + c * (cw + gap), y + r * (rh + gap), cw, rh);
      }
    }
    if (n === 1) { cell(0, M.x, M.y, M.w, M.h); return { photos: photos, map: null }; }
    if (n >= 6) { grid(0, 6, M.x, M.y, M.w, M.h, land ? 2 : 3); return { photos: photos, map: null }; }
    var small = n - 1;
    if (land) {
      var bigH = Math.round((M.h - gap) * (small === 1 ? 0.6 : 0.64));
      cell(0, M.x, M.y, M.w, bigH);
      grid(1, small, M.x, M.y + bigH + gap, M.w, M.h - bigH - gap, small === 4 ? 2 : small);
    } else {
      var bigW = Math.round((M.w - gap) * (small === 1 ? 0.56 : 0.6));
      cell(0, M.x, M.y, bigW, M.h);
      var sx = M.x + bigW + gap, sw = M.w - bigW - gap;
      grid(1, small, sx, M.y, sw, M.h, small >= 3 ? 2 : 1);
    }
    return { photos: photos, map: null };
  }

  function mediaDom(m, P) {
    var R = mediaRects(m, P.media, PGAP, P.land), h = '';
    (R.locs || []).forEach(function (b, bi) {
      var lbl = ['지적항공도 · 참고', '일반지도 · 지적도'][bi];
      var src = b.k === 'jijukair' ? (m.jijukAir || m.cad || m.map) : (m.cad || m.map);
      h += '<div class="pb-slot" data-slot="' + b.k + '" style="' + abs(b.x, b.y, b.w, b.h) + 'overflow:hidden;background:#eef3f9">';
      if (src) h += '<img src="' + esc(src) + '" alt="' + lbl + '" style="width:100%;height:100%;object-fit:cover;display:block;transform:scale(' + magOf(src) + ');transform-origin:50% 50%" onerror="this.style.display=\'none\';var p=this.parentNode.querySelector(\'.pb-off\');if(p)p.style.display=\'grid\'">';
      h += '<div class="pb-off" style="position:absolute;inset:0;display:' + (src ? 'none' : 'grid') + ';place-items:center;color:#a8571c;background:#fdf3e6;font-size:24px;font-weight:900;text-align:center;line-height:1.5;padding:10px">' + (src ? '정부 서버<br>일시 점검 중' : ('주소를 넣으면<br>' + (bi ? '지도' : '지적항공도') + '가 자동으로 붙습니다')) + '</div>';
      h += '<span style="position:absolute;left:12px;bottom:12px;font-size:18px;font-weight:900;color:#ffd9b3;background:rgba(11,21,38,.84);padding:4px 10px;border-radius:7px">' + lbl + '</span></div>';
    });
    /* 399 — 사진은 칸을 꽉 채운다(넘치는 가장자리만 잘린다) */
    R.photos.forEach(function (r) {
      h += '<div class="pb-slot" data-slot="photo:' + r.k + '" style="' + abs(r.x, r.y, r.w, r.h) + 'overflow:hidden;background:#0f1b2d">'
        + '<img src="' + esc(m.photos[r.k]) + '" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block"></div>';
    });
    return h;
  }

  /* ---------------- 캔버스 ---------------- */
  function rr(x, px, py, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    x.beginPath();
    x.moveTo(px + r, py);
    x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r);
    x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath();
  }
  function cover(x, img, dx, dy, dw, dh, radius, mag) {
    if (!img || !((img.naturalWidth || 0) + (img.width || 0))) return false;
    x.save();
    if (radius) { rr(x, dx, dy, dw, dh, radius); x.clip(); } else { x.beginPath(); x.rect(dx, dy, dw, dh); x.clip(); }
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    var s = Math.max(dw / iw, dh / ih) * (mag || 1), w = iw * s, h = ih * s;
    x.drawImage(img, dx + (dw - w) / 2, dy + (dh - h) / 2, w, h);
    x.restore();
    return true;
  }
  function t(x, str, px, py, size, weight, color, align, maxW) {
    var f = font(size, weight);
    var s = maxW ? clip(str, f, maxW) : String(str == null ? '' : str);
    x.font = f; x.fillStyle = color; x.textAlign = align || 'left'; x.textBaseline = 'alphabetic';
    x.fillText(s, px, py);
    x.textAlign = 'left';
  }
  function icon(x, k, px, py, size, color) {
    var ps = iconPaths(k);
    x.save();
    x.translate(px, py); x.scale(size / 24, size / 24);
    x.strokeStyle = color || '#b8860b'; x.lineWidth = 2.05; x.lineCap = 'round'; x.lineJoin = 'round';
    ps.forEach(function (d) { try { x.stroke(new Path2D(d)); } catch (e) { } });
    x.restore();
  }
  function drawOp(x, p) {
    if (p.t === 'ico') return icon(x, p.k, p.x, p.y, p.size);
    if (p.t === 'box') {
      x.save();
      if (p.shadow) { x.shadowColor = 'rgba(3,10,22,.30)'; x.shadowBlur = 26; x.shadowOffsetY = 10; }
      x.fillStyle = p.fill; rr(x, p.x, p.y, p.w, p.h, p.r); x.fill();
      x.restore();
      if (p.stroke) { x.strokeStyle = p.stroke; x.lineWidth = 1.5; rr(x, p.x + .75, p.y + .75, p.w - 1.5, p.h - 1.5, p.r); x.stroke(); }
      return;
    }
    var f = p.f, y0 = p.y + Math.max(0, (p.h - f.lines.length * f.lh) / 2);
    var px = p.al === 'right' ? p.x + p.w : (p.al === 'center' ? p.x + p.w / 2 : p.x);
    f.lines.forEach(function (s, i) { t(x, s, px, y0 + i * f.lh + f.lh / 2 + f.size * 0.35, f.size, p.weight, p.color, p.al); });
  }
  function draw(x, m, o, imgs) {
    var P = plan(m, o), M = P.media, R = mediaRects(m, M, PGAP, P.land);
    x.save();
    x.fillStyle = C.navy; x.fillRect(0, 0, P.W, P.H);
    var grd = x.createLinearGradient(0, 0, 0, P.H);
    grd.addColorStop(0, '#0d1a2c'); grd.addColorStop(0.55, '#0b1526'); grd.addColorStop(1, '#0a1220');
    x.fillStyle = grd; x.fillRect(0, 0, P.W, P.H);
    var rg = x.createRadialGradient(P.W * 0.88, 0, 40, P.W * 0.88, 0, P.W * 0.62);
    rg.addColorStop(0, 'rgba(212,175,55,.12)'); rg.addColorStop(1, 'rgba(212,175,55,0)');
    x.fillStyle = rg; x.fillRect(0, 0, P.W, P.H * 0.6);

    if (!m.photos.length) {
      var at = !!(m.lat && m.lon);
      drawLoc(x, R.locs[0], imgs.air ? '지적항공도 · 참고' : '지적도 · 참고', imgs.air || imgs.cad || imgs.map, at);
      drawLoc(x, R.locs[1], '일반지도 · 지적도', imgs.cad || imgs.map, at);
    }
    R.photos.forEach(function (r) {
      x.fillStyle = '#0f1b2d'; x.fillRect(r.x, r.y, r.w, r.h);
      cover(x, imgs.photos && imgs.photos[r.k], r.x, r.y, r.w, r.h, 0);
    });
    build(m, P).forEach(function (p) { drawOp(x, p); });
    x.restore();
    return P;
  }

  function drawLoc(x, b, lbl, im, offline) {
    x.save(); x.fillStyle = '#eef3f9'; rr(x, b.x, b.y, b.w, b.h, 0); x.fill();
    rr(x, b.x, b.y, b.w, b.h, 0); x.clip();
    /* 지적선 그림(캔버스)은 이미 19로 그렸고, 브이월드 그림(18)만 MAG배 당긴다 */
    if (im) cover(x, im, b.x, b.y, b.w, b.h, 0, (im.tagName === 'IMG' && magOf(im.src) > 1) ? MAG : 1);
    else {
      x.strokeStyle = '#dbe3ee'; x.lineWidth = 1.5;
      for (var gx = 0; gx < b.w; gx += 44) { x.beginPath(); x.moveTo(b.x + gx, b.y); x.lineTo(b.x + gx, b.y + b.h); x.stroke(); }
      for (var gy = 0; gy < b.h; gy += 44) { x.beginPath(); x.moveTo(b.x, b.y + gy); x.lineTo(b.x + b.w, b.y + gy); x.stroke(); }
      t(x, offline ? '정부 서버 일시 점검 중' : ('주소를 넣으면 ' + lbl.split(' ')[0] + '가 자동으로 붙습니다'), b.x + b.w / 2, b.y + b.h / 2, 24, 800, offline ? '#a8571c' : '#8296ad', 'center', b.w - 40);
    }
    x.restore();
    x.fillStyle = 'rgba(11,21,38,.84)'; rr(x, b.x + 12, b.y + b.h - 42, measure(lbl, font(18, 900)) + 20, 32, 7); x.fill();
    t(x, lbl, b.x + 22, b.y + b.h - 19, 18, 900, '#ffd9b3');
  }

  /* ---------------- 그림 불러오기 · 저장 ---------------- */
  function loadImg(src, cors) {
    return new Promise(function (res) {
      if (!src) return res(null);
      var im = new Image(), done = false;
      function fin(v) { if (done) return; done = true; res(v); }
      if (cors) im.crossOrigin = 'anonymous';
      im.onload = function () { fin((im.naturalWidth || im.width) ? im : null); };
      im.onerror = function () { fin(null); };
      im.src = src;
      setTimeout(function () { fin(null); }, 9000);
    });
  }
  function renderCanvas(m, o, k) {
    k = k || 2;
    var P = plan(m, o);
    return new Promise(function (res) {
      /* 브이월드 그림 API는 CORS 머리글을 주지 않아 캔버스에 못 들어간다(콘솔 오류만 남는다) —
         그 주소는 아예 부르지 않고 지적선 그림(cadVector)으로 그린다. 사진이 있으면 위치 그림은 쓰지 않는다. */
      function loc(u) { return (!m.photos.length && u && magOf(u) === 1) ? loadImg(u, !/^data:/.test(u)) : Promise.resolve(null); }
      var jobs = m.photos.map(function (s) { return loadImg(s, !/^data:/.test(String(s))); })
        .concat([loc(m.map), loc(m.cad), loc(m.jijukAir)]);
      Promise.all(jobs).then(function (imgs) {
        var air = imgs[imgs.length - 1], cad = imgs[imgs.length - 2], map = imgs[imgs.length - 3];
        var photos = imgs.slice(0, imgs.length - 3);
        var vecJob = (!m.photos.length && m.lat && m.lon && g.KTS_BRIEF && KTS_BRIEF.cadVector)
          ? KTS_BRIEF.cadVector(m.lat, m.lon, 1000, 700, ZOOM.vec) : Promise.resolve(null);
        vecJob.then(function (vcv) {
          var cv = document.createElement('canvas');
          cv.width = Math.round(P.W * k); cv.height = Math.round(P.H * k);
          var ctx = cv.getContext('2d');
          ctx.scale(k, k);
          draw(ctx, m, o, { photos: photos, map: map, cad: vcv || cad, air: air || vcv });
          res(cv);
        }).catch(function () {
          var cv = document.createElement('canvas');
          cv.width = Math.round(P.W * k); cv.height = Math.round(P.H * k);
          var ctx = cv.getContext('2d'); ctx.scale(k, k);
          draw(ctx, m, o, { photos: photos, map: map, cad: cad, air: air });
          res(cv);
        });
      });
    });
  }

  g.KTS_GOLD = {
    model: model, plan: plan, dom: dom, draw: draw, renderCanvas: renderCanvas,
    mosaic: mosaic, eok: eok, won: won, num: num, parseMoney: parseMoney, leasesOf: leasesOf,
    setTextScale: setTextScale, textScale: textScale,
    parseLeaseText: parseLeaseText, parseLeaseLine: parseLeaseLine, leaseLinesOf: leaseLinesOf, clip: clip, measure: measure, font: font, esc: esc, C: C, FONT: FONT
  };
})(window);
