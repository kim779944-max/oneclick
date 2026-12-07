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
  function fit(str, maxW, sizes, weight) {
    var s = String(str == null ? '' : str);
    for (var i = 0; i < sizes.length; i++) {
      if (measure(s, font(sizes[i], weight)) <= maxW) return { size: sizes[i], text: s, cut: false };
    }
    var last = sizes[sizes.length - 1];
    return { size: last, text: clip(s, font(last, weight), maxW), cut: true };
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
        var rent = l.rent != null ? (+l.rent > 1e5 ? Math.round(+l.rent / 1e4) : +l.rent) : (l.monthly != null ? +l.monthly : 0);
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
  function rightsOf(it, sale, loan, L) {
    var dep = L && L.sumDep ? Math.round(L.sumDep * 1e4) : (+it.deposit || 0);
    var rent = L && L.sumRent ? Math.round(L.sumRent * 1e4) : (+it.monthly || 0);
    var intr = it.interest ? +it.interest : (loan ? Math.round(loan * RATE / 12) : null);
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

    var lines = [];
    if (ratio != null) {
      lines.push('총부채 ' + won(debt) + ' — 매매가의 ' + ratio + '%' +
        (ratio >= 100 ? '로 매매가를 넘습니다' : (ratio >= 70 ? '입니다' : '로 안정 범위입니다')) + '.');
    } else {
      lines.push('매매가가 비어 부채비율을 계산하지 못했습니다 — 매매가를 넣어 주세요.');
    }
    if (invest != null) {
      lines.push('실투자금 ' + won(invest) + ' — 매매가 ' + won(sale) + ' − 융자 ' + (loan ? won(loan) : '0원') + ' − 보증금 ' + (dep ? won(dep) : '0원') + '.');
    }
    if (net != null) {
      lines.push('월 순수익 ' + won(net) + ' — 월세 ' + won(rent) + ' − 이자 ' + won(intr) +
        (it.interest ? '(매물 표기)' : '(연 4.5% 추정)') + '.');
    } else if (!rent) {
      lines.push('월세가 없어 월 순수익을 계산하지 못했습니다 — 임대차를 넣어 주세요.');
    }
    if (yieldPct != null) lines.push('연 수익률 약 ' + yieldPct + '% — 실투자금 대비 단순 수익률입니다.');
    if (depShare != null && depShare >= 20) lines.push('보증금이 매매가의 ' + depShare + '% — 임차인 확정일자·배당 순위를 확인했습니다.');
    if (verdict === 'warn') lines.push('주의 — 부채가 매매가의 90%를 넘거나 월 순수익이 적자입니다. 근저당 말소와 보증금 승계 조건을 먼저 확인하세요.');
    else if (verdict === 'need') lines.push('확인 필요 — 등기부 을구의 근저당 채권최고액과 임차인 확정일자를 확인하세요.');
    else lines.push('안전 — 부채비율 70% 미만이고 월세가 이자를 덮습니다.');

    return {
      dep: dep, rent: rent, interest: intr, debt: debt, ratio: ratio, invest: invest,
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
  function model(it, me) {
    it = it || {};
    me = me || {};
    var gb = it.gb || {};
    var ch = gb.char || {}, b = gb.bld || {};
    var b0 = (b.items && b.items[0]) || {};
    var zone = zoneOf(gb) || it.zone || '';
    /* 392 — 브이월드가 멈춰도 건축물대장의 대지면적(platArea)으로 면적 칸을 채운다 */
    var areaM2 = +(it.areaM2 || (it.landM2 || 0) || ch.lndpclAr || b0.platArea || 0) || null;
    var vwDown = (it.gbSt === 'PARTIAL') || (gb.st === 'PARTIAL');
    var gross = +(it.buildM2 || b0.totArea || 0) || null;
    var jiga = jigaOf(gb) || (+it.jiga || null);
    var jimok = ch.lndcgrCodeNm || '';
    var L = leasesOf(it);
    var sale = it.price || null;
    var loan = it.loan || null;
    var dep = L.sumDep ? L.sumDep * 1e4 : null;
    var rent = L.sumRent ? L.sumRent * 1e4 : null;
    var realInvest = it.realInvest != null ? it.realInvest : (sale ? Math.max(0, sale - (loan || 0) - (dep || 0)) : null);
    var RIGHTS = rightsOf(it, sale, loan, L);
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

    var metrics = [
      { ic: 'bank', lab: '대출', val: loan ? won(loan) : '—', note: loan && sale ? '매매가 대비 ' + Math.round(loan / sale * 100) + '%' : '융자 승계' },
      { ic: 'wallet', lab: '보증금 합계', val: dep ? won(dep) : '—', note: L.rows.length ? L.rows.length + '실 합계' : '임대차 합계' },
      { ic: 'cal', lab: '월세 합계', val: rent ? '월 ' + won(rent) : '—', note: rent ? '연 ' + won(rent * 12) : '월세 없음' },
      { ic: 'bal', lab: '실투자금', val: realInvest ? won(realInvest) : '—', note: (realInvest && rent) ? '단순 수익률 연 약 ' + (Math.round(rent * 12 / realInvest * 1000) / 10) + '%' : '보증금·대출 제외' }
    ];
    var py = areaM2 && sale ? Math.round(sale / (areaM2 / 3.305785)) : null;
    var pyB = gross && sale ? Math.round(sale / (gross / 3.305785)) : null;
    var mkt = [
      py ? '대지 평당 ' + won(py) : '',
      pyB ? '연면적 평당 ' + won(pyB) : '',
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
      var VW = 'https://api.vworld.kr/req/image?service=image&request=getmap&key=0C4AD93D-75D2-447B-B533-C5ADDD4A5B2F&domain=autooneclick.com&format=png&crs=EPSG:4326&center=' + cen;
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

  /* ---------------- 배치도 ---------------- */
  function plan(m, o) {
    var land = o !== 'port';
    var W = land ? LAND.W : PORT.W, H = land ? LAND.H : PORT.H, pad = land ? 40 : 36;
    var P = { W: W, H: H, land: land, pad: pad, cards: [], media: null, head: null, foot: null, top: null };
    if (land) {
      P.top = { x: 0, y: 0, w: W, h: 72 };
      P.head = { x: pad, y: 100, w: 1172, h: 118 };
      P.cards.push({ k: 'c1', x: pad, y: 230, w: 1172, h: 206 });
      P.cards.push({ k: 'c2', x: pad, y: 448, w: 1172, h: 214 });
      P.cards.push({ k: 'c3', x: pad, y: 674, w: 1172, h: 310 });
      P.media = { x: 1240, y: 100, w: 640, h: 520 };
      P.cards.push({ k: 'c4', x: 1240, y: 632, w: 640, h: 352 });
      P.foot = { x: 0, y: 984, w: W, h: 96 };
      P.leaseCap = 12;
    } else {
      P.top = { x: 0, y: 0, w: W, h: 84 };
      P.head = { x: pad, y: 96, w: W - pad * 2, h: 150 };
      P.media = { x: pad, y: 272, w: W - pad * 2, h: 370 };
      P.cards.push({ k: 'c1', x: pad, y: 654, w: W - pad * 2, h: 250 });
      P.cards.push({ k: 'c2', x: pad, y: 916, w: W - pad * 2, h: 228 });
      P.cards.push({ k: 'c3', x: pad, y: 1156, w: W - pad * 2, h: 320 });
      P.cards.push({ k: 'c4', x: pad, y: 1488, w: W - pad * 2, h: 342 });
      P.foot = { x: 0, y: 1830, w: W, h: 90 };
      P.leaseCap = 12;
    }
    /* 389번 — 층별 임대차가 없거나 적으면 03 칸을 내용 높이로 줄이고 남는 높이를
       가로 = 01·02 카드에, 세로 = 04 권리분석 카드에 나눠 줘서 흰 여백이 남지 않게 한다 */
    var L = m && m.leases, c3 = P.cards[2], need = 0;
    if (L) {
      var nRow = L.rows ? L.rows.length : 0;
      if (!nRow) need = L.totalOnly ? 150 : 112;
      else {
        var shownN = Math.min(nRow, P.leaseCap);
        need = Math.min(c3.h, 58 + 26 + Math.ceil(shownN / 2) * 30 + 28 + 22);
      }
    }
    if (need && need < c3.h) {
      var c1 = P.cards[0], c2 = P.cards[1], c4 = P.cards[3];
      var extra = c3.h - need;
      if (land) {
        var e1 = Math.round(extra * 0.7);
        c1.h += e1;
        c2.y = c1.y + c1.h + 12; c2.h += extra - e1;
        c3.y = c2.y + c2.h + 12; c3.h = need;
      } else {
        c3.h = need;
        c4.y = c3.y + c3.h + 12; c4.h = P.foot.y - 12 - c4.y;
      }
    }
    return P;
  }

  /* ---------------- DOM ---------------- */
  function abs(x, y, w, h) { return 'position:absolute;left:' + Math.round(x) + 'px;top:' + Math.round(y) + 'px;width:' + Math.round(w) + 'px;height:' + Math.round(h) + 'px;'; }
  function ed(k) { return ' data-edit="' + k + '"'; }
  function svgIc(k, size, color) {
    var ps = iconPaths(k);
    return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="' + (color || '#c9a24a') + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="flex:0 0 auto;vertical-align:-2px">'
      + ps.map(function (d) { return '<path d="' + d + '"/>'; }).join('') + '</svg>';
  }
  function badge(n, x, y, size) {
    return '<div style="position:absolute;left:' + x + 'px;top:' + y + 'px;width:' + size + 'px;height:' + size + 'px;border-radius:50%;background:' + C.navy + ';border:1.6px solid ' + C.gold + ';color:' + C.gold2 + ';font-size:' + Math.round(size * 0.42) + 'px;line-height:' + (size - 3) + 'px;font-weight:900;text-align:center;box-sizing:border-box">' + n + '</div>';
  }
  function cardHead(cd, num2, title, cap, land) {
    var h = '';
    h += badge(num2, 20, 14, 28);
    h += '<div style="' + abs(20 + 38, 18, cd.w - 58 - 260, 24) + 'font-size:' + (land ? 20 : 19) + 'px;line-height:24px;font-weight:900;color:' + C.navy + ';white-space:nowrap;overflow:hidden">' + esc(title) + '</div>';
    if (cap) h += '<div style="' + abs(cd.w - 20 - 400, 20, 400, 20) + 'font-size:11.5px;line-height:20px;font-weight:700;color:#94a3b8;text-align:right;white-space:nowrap;overflow:hidden">' + esc(cap) + '</div>';
    h += '<div style="' + abs(20, 49, cd.w - 40, 1) + 'background:' + C.goldSoft + '"></div>';
    return h;
  }

  function dom(m, o) {
    var P = plan(m, o), land = o !== 'port';
    var h = '<div class="kts-poster" style="position:relative;width:' + P.W + 'px;height:' + P.H + 'px;background:' + C.navy + ';font-family:' + FONT + ';color:' + C.ink + ';overflow:hidden">';
    h += '<div style="position:absolute;inset:0;background:radial-gradient(1200px 620px at 88% -8%,rgba(212,175,55,.10),rgba(212,175,55,0) 60%),linear-gradient(180deg,#0d1a2c 0%,#0b1526 55%,#0a1220 100%)"></div>';

    var T = P.top;
    h += '<div style="' + abs(0, 0, P.W, T.h) + 'display:flex;align-items:center;justify-content:space-between;padding:0 ' + (land ? 36 : 30) + 'px;border-bottom:1px solid rgba(212,175,55,.24);box-sizing:border-box">';
    h += '<div style="display:flex;align-items:center;gap:10px"><span style="display:inline-block;padding:6px 9px;border-radius:8px;background:linear-gradient(145deg,#ff8f1f,#f26a00);color:#fff;font-size:12px;font-weight:900">KTS</span>'
      + '<span style="color:#fff;font-size:15px;font-weight:900">KTS 원클릭</span><span style="width:1px;height:14px;background:rgba(255,255,255,.18)"></span>'
      + '<span style="color:#8b9bb3;font-size:12.5px">교환급매물.com</span></div>';
    h += '<div style="display:flex;gap:8px;align-items:center">';
    if (land) {
      if (m.specs[2].val && m.specs[2].val !== '—') h += '<span style="padding:5px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.18);color:#c6d2e2;font-size:11.5px">' + esc(clip(m.specs[2].val, font(11.5, 600), 200)) + '</span>';
      if (m.specs[5].val && m.specs[5].val !== '—') h += '<span style="padding:5px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.18);color:#c6d2e2;font-size:11.5px">' + esc(clip(m.specs[5].val, font(11.5, 600), 120)) + '</span>';
    }
    h += '<span style="padding:5px 12px;border-radius:999px;background:#ff7a00;color:#fff;font-size:11.5px;font-weight:800">교환 · 매매 가능</span></div></div>';

    var Hd = P.head;
    var tSize = land ? 46 : 42;
    var t = fit(m.title, Hd.w, [tSize, 42, 38, 34, 30], 900);
    h += '<div style="' + abs(Hd.x, Hd.y, Hd.w, 20) + 'display:flex;align-items:center;gap:7px;color:#e9b45a;font-size:' + (land ? 13.5 : 13) + 'px;font-weight:700"><i style="width:6px;height:6px;border-radius:50%;background:' + C.gold2 + ';display:inline-block"></i>' + esc(clip(m.eyebrow, font(13, 700), Hd.w - 20)) + '</div>';
    h += '<div class="edt" ' + ed('title') + ' style="' + abs(Hd.x, Hd.y + (land ? 22 : 20), Hd.w, Math.round(t.size * 1.22)) + 'font-size:' + t.size + 'px;line-height:' + Math.round(t.size * 1.22) + 'px;font-weight:900;color:#dbe6f4;white-space:nowrap;overflow:hidden">' + esc(t.text) + '</div>';
    h += '<div class="edt" ' + ed('addr') + ' style="' + abs(Hd.x, Hd.y + (land ? 80 : 74), Hd.w, 20) + 'font-size:' + (land ? 16 : 14.5) + 'px;line-height:20px;color:#9fb0c8;font-weight:600;white-space:nowrap;overflow:hidden">' + esc(clip('📍 ' + m.addr, font(land ? 16 : 14.5, 600), Hd.w)) + '</div>';
    h += '<div style="' + abs(Hd.x, Hd.y + (land ? 102 : 98), Hd.w, 18) + 'font-size:12.5px;line-height:18px;color:#8b9bb3;white-space:nowrap;overflow:hidden">' + esc(clip(m.sub, font(12.5, 500), Hd.w)) + '</div>';
    if (!land) h += '<div class="edt" ' + ed('point') + ' style="' + abs(Hd.x, Hd.y + 118, Hd.w, 24) + 'font-size:13px;line-height:24px;font-weight:800;color:' + C.gold2 + ';white-space:nowrap;overflow:hidden">' + esc(clip('◆ ' + m.point, font(13, 800), Hd.w)) + '</div>';

    h += mediaDom(m, P);
    h += '<div style="' + abs(P.media.x, P.media.y - 26, P.media.w, 22) + '">' + badge('05', 0, 0, 24) + '<span style="position:absolute;left:32px;top:1px;font-size:' + (land ? 16 : 15) + 'px;font-weight:900;color:#fff">사진</span><span style="position:absolute;right:0;top:2px;font-size:11.5px;color:#8b9bb3">' + (m.photos.length ? '현장 실사 ' + m.photos.length + '컷' : '지적항공도 · 지도 자동 마감') + '</span></div>';

    P.cards.forEach(function (cd) {
      h += '<div style="' + abs(cd.x, cd.y, cd.w, cd.h) + 'background:#fff;border-radius:14px;box-shadow:0 12px 30px rgba(3,10,22,.32);overflow:hidden">';
      if (cd.k === 'c1') h += cardC1(m, cd, land);
      else if (cd.k === 'c2') h += cardC2(m, cd, land);
      else if (cd.k === 'c4') h += cardC4(m, cd, land);
      else h += cardC3(m, cd, land, P);
      h += '</div>';
    });

    h += footDom(m, P);
    h += '</div>';
    return h;
  }

  /* 사진 칸 좌표 — 1~6장을 원본 비율(잘라내지 않음)로 담기 좋게 4:3에 가까운 칸으로 나눈다.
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
    var M = P.media, gap = 10, h = '';
    var n = m.photos.length;
    if (!n) {
      var R0 = mediaRects(m, M, gap, P.land);
      var lbls = ['지적항공도 · 참고', '일반지도 · 지적도'];
      R0.locs.forEach(function (b, bi) {
        var src = b.k === 'jijukair' ? (m.jijukAir || m.cad || m.map) : (m.cad || m.map);
        h += '<div class="pb-slot" data-slot="' + b.k + '" style="' + abs(b.x, b.y, b.w, b.h) + 'border-radius:12px;overflow:hidden;background:#eef3f9">';
        if (src) h += '<img src="' + esc(src) + '" alt="' + lbls[bi] + '" style="width:100%;height:100%;object-fit:cover;display:block;transform:scale(' + magOf(src) + ');transform-origin:50% 50%" onerror="this.style.display=\'none\';var p=this.parentNode.querySelector(\'.pb-off\');if(p)p.style.display=\'grid\'">';
        h += '<div class="pb-off" style="position:absolute;inset:0;display:' + (src ? 'none' : 'grid') + ';place-items:center;color:#a8571c;background:#fdf3e6;font-size:19px;font-weight:900;text-align:center;line-height:1.5;padding:10px">' + (src ? '정부 서버<br>일시 점검 중' : ('주소를 넣으면<br>' + (bi ? '지도' : '지적항공도') + '가 자동으로 붙습니다')) + '</div>';
        h += '<span style="position:absolute;left:12px;bottom:12px;font-size:14px;font-weight:900;color:#ffd9b3;background:rgba(11,21,38,.84);padding:4px 10px;border-radius:7px">' + lbls[bi] + '</span>';
        h += '</div>';
      });
      return h;
    }
    var R = mediaRects(m, M, gap, P.land);
    R.photos.forEach(function (r, i) {
      var src = m.photos[r.k] || '';
      h += '<div class="pb-slot" data-slot="photo:' + r.k + '" style="' + abs(r.x, r.y, r.w, r.h) + 'border-radius:12px;overflow:hidden;background:#0f1b2d;box-shadow:0 8px 20px rgba(3,10,22,.35)">';
      if (src) h += '<img src="' + esc(src) + '" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block">';
      h += (i === 0 ? '<span style="position:absolute;left:10px;top:10px;font-size:12px;font-weight:800;color:#fff;background:rgba(6,14,26,.72);padding:5px 9px;border-radius:6px">' + esc(clip(m.title, font(12, 800), Math.max(120, r.w - 30))) + '</span>' : '');
      h += '</div>';
    });
    if (R.map) {
      var msrc = m.cad || m.map;
      h += '<div class="pb-slot" data-slot="cad" style="' + abs(R.map.x, R.map.y, R.map.w, R.map.h) + 'border-radius:12px;overflow:hidden;background:#eef3f9">';
      h += '<div style="position:absolute;inset:0;display:grid;place-items:center;color:#8296ad;font-size:16px;font-weight:800">지적도 · 참고</div>';
      if (msrc) h += '<img src="' + esc(msrc) + '" alt="지적도" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;transform:scale(' + magOf(msrc) + ');transform-origin:50% 50%" onerror="this.style.display=\'none\';var p=this.parentNode.querySelector(\'.pb-off\');if(p)p.style.display=\'grid\'">';
      h += '<div class="pb-off" style="position:absolute;inset:0;display:' + (msrc ? 'none' : 'grid') + ';place-items:center;color:#a8571c;background:#fdf3e6;font-size:17px;font-weight:900;text-align:center;padding:8px">' + (msrc ? '정부 서버<br>일시 점검 중' : '지적도') + '</div>';
      h += '<span style="position:absolute;left:12px;bottom:12px;font-size:13px;font-weight:900;color:#ffd9b3;background:rgba(11,21,38,.84);padding:4px 10px;border-radius:7px">지적도 · 참고</span></div>';
    }
    return h;
  }

  function cardC1(m, cd, land) {
    var h = cardHead(cd, '01', '물건 개요', '4대 공부 + 건물 스펙', land);
    var cols = land ? 3 : 2, rows = land ? 2 : 3;
    var gx = 20, gy = 58, gw = cd.w - gx * 2, gh = cd.h - gy - 10;
    var cw = gw / cols, rh = gh / rows;
    m.specs.slice(0, cols * rows).forEach(function (s, i) {
      var cx = gx + (i % cols) * cw, cy = gy + Math.floor(i / cols) * rh;
      h += '<div style="' + abs(cx, cy, cw, rh) + 'padding:' + (land ? '6px 16px' : '5px 14px') + ';box-sizing:border-box;' + (i % cols ? 'border-left:1px solid #edf1f6;' : '') + (Math.floor(i / cols) ? 'border-top:1px solid #edf1f6;' : '') + '">';
      h += '<div style="display:flex;align-items:center;font-size:' + (land ? 11.5 : 11) + 'px;line-height:15px;color:' + C.lab + ';font-weight:700">' + svgIc(s.ic, 13) + '<span style="margin-left:5px;white-space:nowrap;overflow:hidden">' + esc(s.lab) + '</span></div>';
      var v = fit(s.val, cw - 30, land ? [17.5, 16, 15, 14, 13] : [16.5, 15.5, 14.5, 13.5], 800);
      h += '<div style="margin-top:2px;font-size:' + v.size + 'px;line-height:' + Math.round(v.size * 1.28) + 'px;font-weight:800;color:' + C.val + ';white-space:nowrap;overflow:hidden;letter-spacing:-.2px">' + esc(v.text) + '</div>';
      h += '<div style="margin-top:2px;font-size:10.5px;line-height:14px;color:#7d8b9d;white-space:nowrap;overflow:hidden">' + esc(clip(s.note, font(10.5, 600), cw - 30)) + '</div>';
      h += '</div>';
    });
    return h;
  }

  function cardC2(m, cd, land) {
    var h = cardHead(cd, '02', '투자 조건 · 감정/시세 분석', '단순 수익률 기준', land);
    var top = 58;
    var priceW = land ? 360 : 330;
    h += '<div style="' + abs(20, top, priceW, land ? 96 : 94) + '">';
    h += '<div style="font-size:12px;line-height:16px;color:' + C.lab + ';font-weight:800;letter-spacing:.04em">' + m.money.label + '</div>';
    var amt = fit(m.money.value, priceW - 8, land ? [50, 46, 42, 38, 34, 30] : [46, 42, 38, 34, 30], 900);
    var amtHtml = esc(amt.text).replace(/( 원)$/, '<span style="font-size:' + Math.round(amt.size * 0.42) + 'px;font-weight:800;color:#e8912a"> $1</span>');
    h += '<div class="edt" ' + ed('price') + ' style="margin-top:2px;font-size:' + amt.size + 'px;line-height:' + Math.round(amt.size * 1.1) + 'px;font-weight:900;letter-spacing:-.03em;white-space:nowrap;overflow:hidden;color:#e85d00">' + amtHtml + '</div>';
    h += '<div style="margin-top:4px;font-size:11px;line-height:14px;color:#7d8b9d;font-weight:600">' + esc(m.money.note) + '</div>';
    h += '</div>';
    var mx = land ? 400 : 360, my = top;
    var mw = land ? cd.w - 420 : cd.w - 380, cols = 4, rows = 1;
    var cellW = mw / cols, cellH = land ? 88 : 84;
    m.money.metrics.forEach(function (k, i) {
      var x = mx + (i % cols) * cellW, y = my + Math.floor(i / cols) * cellH;
      h += '<div style="' + abs(x, y, cellW, cellH) + 'padding-left:14px;box-sizing:border-box;' + (i % cols ? 'border-left:1px solid #edf1f6;' : '') + '">';
      h += '<div style="display:flex;align-items:center;font-size:10.5px;line-height:14px;color:' + C.lab + ';font-weight:700">' + svgIc(k.ic, 12) + '<span style="margin-left:4px;white-space:nowrap;overflow:hidden">' + esc(k.lab) + '</span></div>';
      var v = fit(k.val, cellW - 26, [16, 15, 14, 13, 12], 800);
      h += '<div class="edt" ' + ed(k.lab === '보증금 합계' ? 'deposit' : (k.lab === '월세 합계' ? 'monthly' : (k.lab === '대출' ? 'loan' : 'invest'))) + ' style="margin-top:2px;font-size:' + v.size + 'px;line-height:' + Math.round(v.size * 1.3) + 'px;font-weight:800;color:' + C.val + ';white-space:nowrap;overflow:hidden">' + esc(v.text) + '</div>';
      h += '<div style="margin-top:1px;font-size:10px;line-height:13px;color:#7d8b9d;white-space:nowrap;overflow:hidden">' + esc(clip(k.note, font(10, 600), cellW - 26)) + '</div>';
      h += '</div>';
    });
    if (!m.money.sale) {
      var hy = top + (land ? 108 : 112), hh = Math.max(40, Math.min(cd.h - (top + 108) - 56, 96));
      h += '<div style="' + abs(20, hy, cd.w - 40, hh) + 'border-radius:10px;background:' + C.soft + ';border:1px dashed rgba(212,175,55,.45);display:flex;flex-direction:column;justify-content:center;gap:5px;padding:0 16px;box-sizing:border-box">'
        + '<div style="font-size:12px;font-weight:900;color:#8a6a22">매매가·임대차를 넣으면 이 칸이 채워집니다</div>'
        + '<div style="font-size:11px;color:#7d8b9d;white-space:nowrap;overflow:hidden">부채비율 · 실투자금 · 월 순수익 · 권리분석 배지가 자동 계산됩니다 — [⋯] → 「가격 · 융자 · 이자」</div>'
        + '</div>';
    }
    if (m.mkt.length) {
      var sy = cd.h - 46;
      h += '<div style="' + abs(20, sy, cd.w - 40, 32) + 'border-radius:9px;background:' + C.soft + ';border:1px solid rgba(212,175,55,.22);display:flex;align-items:center;gap:14px;padding:0 14px;box-sizing:border-box;font-size:11px;color:#4f5f75;font-weight:700;white-space:nowrap;overflow:hidden">';
      m.mkt.forEach(function (tx) { h += '<span style="display:flex;align-items:center;gap:6px"><i style="width:5px;height:5px;border-radius:50%;background:' + C.gold2 + ';display:inline-block"></i>' + esc(clip(tx, font(11, 700), land ? 240 : 250)) + '</span>'; });
      h += '</div>';
    }
    return h;
  }

  /* 04 권리분석 — 배지 + 숫자 3칸 + 줄 단위 항목 (화면) */
  function verdictCols(v) {
    if (v === 'safe') return { fg: '#0f7a4a', bg: '#e8f7ef' };
    if (v === 'warn') return { fg: '#b3261e', bg: '#fdecea' };
    return { fg: '#a16207', bg: '#fef3c7' };
  }
  function cardC4(m, cd, land) {
    var R = m.rights, h = '';
    h += cardHead(cd, '04', '권리분석', '', land);
    var vc = verdictCols(R.verdict), vw = 112;
    h += '<div style="' + abs(cd.w - 20 - vw, 12, vw, 30) + 'border-radius:999px;background:' + vc.bg + ';border:1px solid ' + vc.fg + '55;color:' + vc.fg + ';font-size:12.5px;font-weight:900;display:flex;align-items:center;justify-content:center;gap:5px">'
      + '<i style="width:7px;height:7px;border-radius:50%;background:' + vc.fg + ';display:inline-block"></i>' + esc(R.vtext) + '</div>';

    var top = 58, cols = 3, cw = (cd.w - 40) / cols;
    var cells = [
      { lab: '부채비율', val: R.ratio != null ? R.ratio + '%' : '—', note: R.ratio != null ? '융자+보증금 ÷ 매매가' : '매매가를 넣어 주세요', size: land ? [34, 30, 26, 22, 18] : [32, 28, 24, 20] },
      { lab: '실투자금', val: R.invest != null ? won(R.invest) : '—', note: '매매가 − 융자 − 보증금', size: land ? [22, 20, 18, 16, 14] : [21, 19, 17, 15] },
      { lab: '월 순수익', val: R.net != null ? (R.net < 0 ? '−' : '') + won(Math.abs(R.net)) : '—', note: R.interest != null ? '월세 − 이자' : '월세 − 추정이자', size: land ? [22, 20, 18, 16, 14] : [21, 19, 17, 15] }
    ];
    cells.forEach(function (c, i) {
      var x = 20 + i * cw;
      h += '<div style="' + abs(x, top + 4, cw, 96) + 'padding:' + (i ? '0 0 0 14px;border-left:1px solid #edf1f6;' : '') + 'box-sizing:border-box">';
      h += '<div style="font-size:10.5px;line-height:14px;color:' + C.lab + ';font-weight:800">' + esc(c.lab) + '</div>';
      var v = fit(c.val, cw - 24, c.size, 900);
      h += '<div style="margin-top:2px;font-size:' + v.size + 'px;line-height:' + Math.round(v.size * 1.22) + 'px;font-weight:900;color:' + (c.lab === '부채비율' ? C.org : C.val) + ';white-space:nowrap;overflow:hidden;letter-spacing:-.4px">' + esc(v.text) + '</div>';
      h += '<div style="margin-top:3px;font-size:9.5px;line-height:13px;color:#8b97a8;white-space:nowrap;overflow:hidden">' + esc(clip(c.note, font(9.5, 600), cw - 22)) + '</div>';
      h += '</div>';
    });

    var lines = R.lines || [];
    var room0 = cd.h - (top + 112) - 12;
    var lh = Math.max(18, Math.min(land ? 26 : 30, room0 / Math.max(1, lines.length)));
    var ly0 = top + 112 + Math.max(0, Math.min(26, (room0 - lines.length * lh) / 3));
    lines.forEach(function (tx, i) {
      var y = ly0 + i * lh;
      h += '<div style="' + abs(22, y, cd.w - 44, lh) + 'display:flex;align-items:center;font-size:' + (land ? 12 : 12.5) + 'px;line-height:' + lh + 'px;color:#33465f;font-weight:600;white-space:nowrap;overflow:hidden">'
        + '<i style="flex:0 0 auto;width:5px;height:5px;border-radius:50%;background:' + C.gold2 + ';margin-right:7px;display:inline-block"></i>'
        + esc(clip(tx, font(land ? 12 : 12.5, 600), cd.w - 64)) + '</div>';
    });
    return h;
  }

  function cardC3(m, cd, land, P) {
    var L = m.leases;
    var cap = P.leaseCap;
    var h = cardHead(cd, '03', '임대차 현황', L.rows.length ? '총 ' + L.rows.length + '실 · 보증금 ' + eok(L.sumDep * 1e4) + ' · 월 ' + eok(L.sumRent * 1e4) : (L.totalOnly ? '보증금 ' + eok(L.sumDep * 1e4) + ' · 월 ' + eok(L.sumRent * 1e4) : '임대차 자료 없음'), land);
    if (!L.rows.length) {
      if (L.totalOnly) {
        var ty0 = 62;
        h += '<div class="edt" ' + ed('lease') + ' style="' + abs(24, ty0, cd.w - 48, 44) + 'font-size:30px;line-height:44px;font-weight:900;color:' + C.val + ';white-space:nowrap;overflow:hidden">보증금 ' + esc(won(L.sumDep * 1e4)) + ' · 월세 ' + esc(won(L.sumRent * 1e4)) + '</div>';
        h += '<div style="' + abs(24, ty0 + 54, cd.w - 48, 22) + 'font-size:12px;line-height:22px;color:#7d8b9d">층별 내역은 [⋯] → 「임대차 직접 입력」에서 줄마다 넣으면 표로 채워집니다.</div>';
      } else {
        h += '<div style="' + abs(24, 66, cd.w - 48, 32) + 'font-size:18px;font-weight:800;line-height:32px;color:#7d8b9d">임대차 자료가 없습니다 — [⋯] → 「임대차 직접 입력」</div>';
      }
      return h;
    }
    var rows = L.rows;
    var over = rows.length > cap;
    var show = over ? rows.slice(0, cap - 1) : rows.slice(0, cap);
    var note = L.note || (over ? '나머지 ' + (rows.length - show.length) + '실은 합계에 포함했습니다.' : '');
    var tables = show.length <= 3 ? [show] : [show.slice(0, Math.ceil(show.length / 2)), show.slice(Math.ceil(show.length / 2))];
    var tw = tables.length > 1 ? (cd.w - 40 - 22) / 2 : cd.w - 40;
    var rowsN = Math.max(1, Math.ceil(show.length / tables.length));
    var rh = Math.max(17, Math.min(land ? 30 : 34, Math.floor((cd.h - 58 - 26 - 28 - 16) / rowsN)));
    var top = 58, headH = 26, sumH = 28;
    tables.forEach(function (list, ti) {
      if (!list.length) return;
      var x = 20 + ti * (tw + 22);
      h += '<div style="' + abs(x, top, tw, headH) + 'background:#f4f6fa;border-bottom:1px solid rgba(212,175,55,.35);display:flex;align-items:center;font-size:11px;font-weight:800;color:#64748b">';
      h += '<span style="flex:0 0 46%;padding-left:10px;box-sizing:border-box">호실</span><span style="flex:0 0 27%;text-align:right">보증금</span><span style="flex:0 0 27%;text-align:right;padding-right:10px;box-sizing:border-box">월세</span></div>';
      list.forEach(function (r, i) {
        var y = top + headH + i * rh;
        h += '<div class="edt" ' + ed('lease') + ' style="' + abs(x, y, tw, rh) + 'display:flex;align-items:center;font-size:11.5px;color:' + C.val + ';border-bottom:1px solid #eef2f7;box-sizing:border-box">';
        h += '<span style="flex:0 0 46%;padding-left:10px;white-space:nowrap;overflow:hidden">' + esc(clip(r.room, font(11.5, 600), tw * 0.42)) + (r.jeonse ? '<i style="font-style:normal;margin-left:4px;font-size:9px;font-weight:800;color:#a9741a;background:#fdf3dc;border-radius:4px;padding:0 4px">전세</i>' : '') + '</span>';
        h += '<span style="flex:0 0 27%;text-align:right;font-weight:800;white-space:nowrap">' + (r.deposit ? num(r.deposit) + '만' : '-') + '</span>';
        h += '<span style="flex:0 0 27%;text-align:right;font-weight:800;padding-right:10px;white-space:nowrap">' + (r.rent ? num(r.rent) + '만' : '-') + '</span>';
        h += '</div>';
      });
      var sy = top + headH + list.length * rh;
      h += '<div style="' + abs(x, sy, tw, sumH) + 'background:#fdf7ea;border-top:1.5px solid rgba(212,175,55,.55);display:flex;align-items:center;font-size:11.5px;font-weight:900;color:' + C.navy + '">';
      h += '<span style="flex:0 0 46%;padding-left:10px">' + (ti === 0 ? '합계 ' + L.rows.length + '실' : '') + '</span><span style="flex:0 0 27%;text-align:right;color:#c2410c">' + (ti === 0 ? num(L.sumDep) + '만' : '') + '</span><span style="flex:0 0 27%;text-align:right;color:#c2410c;padding-right:10px">' + (ti === 0 ? num(L.sumRent) + '만' : '') + '</span></div>';
    });
    var noteY = top + headH + rowsN * rh + sumH + 8;
    if (note) h += '<div style="' + abs(22, noteY, cd.w - 44, 18) + 'font-size:11px;line-height:18px;color:#8e9aab;white-space:nowrap;overflow:hidden"><i style="display:inline-block;width:4px;height:4px;border-radius:50%;background:#ffb066;margin-right:6px;vertical-align:2px"></i>' + esc(clip(note, font(11, 600), cd.w - 60)) + '</div>';
    return h;
  }

  function footDom(m, P) {
    var F = P.foot, b = m.broker, land = P.land;
    var h = '<div style="' + abs(0, F.y, P.W, F.h) + 'background:#08111f;border-top:1px solid rgba(212,175,55,.28);display:flex;align-items:center;justify-content:space-between;padding:0 ' + (land ? 36 : 30) + 'px;box-sizing:border-box">';
    h += '<div style="display:flex;align-items:center;gap:13px">'
      + '<span style="display:grid;place-items:center;width:' + (land ? 40 : 36) + 'px;height:' + (land ? 40 : 36) + 'px;border-radius:9px;background:linear-gradient(145deg,#ff8f1f,#f26a00);color:#fff;font-size:12px;font-weight:900">KTS</span>'
      + '<div style="display:flex;flex-direction:column;line-height:1.25"><b style="color:#fff;font-size:' + (land ? 16 : 15) + 'px;font-weight:900">' + esc(b.org) + '</b><span style="color:#96a5bb;font-size:11.5px">' + esc(((b.title ? b.title + ' ' : '') + b.name)) + '</span></div>'
      + '<span style="width:1px;height:32px;background:rgba(255,255,255,.14);margin:0 6px"></span>'
      + '<div style="display:flex;flex-direction:column;line-height:1.15"><span style="color:#7f8fa6;font-size:9px;font-weight:700;letter-spacing:.06em">대표 직통</span><b class="edt" ' + ed('phone') + ' style="color:' + C.gold2 + ';font-size:' + (land ? 19 : 17) + 'px;font-weight:900">' + esc(b.phone) + '</b></div></div>';
    h += '<div style="display:flex;align-items:center;gap:10px;color:#fff;font-size:' + (land ? 14 : 12.5) + 'px"><b style="font-weight:900">교환급매물.com</b><span style="color:#5b6b83">·</span><b style="color:' + C.gold2 + ';font-weight:900">KTS 원클릭</b></div>';
    h += '</div>';
    return h;
  }

  /* ---------------- 캔버스 ---------------- */
  function rr(x, px, py, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    x.beginPath();
    x.moveTo(px + r, py); x.lineTo(px + w - r, py); x.quadraticCurveTo(px + w, py, px + w, py + r);
    x.lineTo(px + w, py + h - r); x.quadraticCurveTo(px + w, py + h, px + w - r, py + h);
    x.lineTo(px + r, py + h); x.quadraticCurveTo(px, py + h, px, py + h - r);
    x.lineTo(px, py + r); x.quadraticCurveTo(px, py, px + r, py); x.closePath();
  }
  function contain(x, img, dx, dy, dw, dh, radius) {
    if (!img || !((img.naturalWidth || 0) + (img.width || 0))) return false;
    x.save();
    if (radius) { rr(x, dx, dy, dw, dh, radius); x.clip(); } else { x.beginPath(); x.rect(dx, dy, dw, dh); x.clip(); }
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    var s = Math.min(dw / iw, dh / ih), w = iw * s, h = ih * s;
    x.drawImage(img, dx + (dw - w) / 2, dy + (dh - h) / 2, w, h);
    x.restore();
    return true;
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
    x.strokeStyle = color || '#c9a24a'; x.lineWidth = 1.7; x.lineCap = 'round'; x.lineJoin = 'round';
    ps.forEach(function (d) { try { x.stroke(new Path2D(d)); } catch (e) { } });
    x.restore();
  }
  function drawBadge(x, num2, px, py, size) {
    x.beginPath(); x.arc(px + size / 2, py + size / 2, size / 2, 0, Math.PI * 2);
    x.fillStyle = C.navy; x.fill();
    x.strokeStyle = C.gold; x.lineWidth = 1.6; x.stroke();
    t(x, num2, px + size / 2, py + size / 2 + size * 0.16, size * 0.44, 900, C.gold2, 'center');
  }
  function drawHeadBand(x, cd, num2, title, cap, land) {
    drawBadge(x, num2, cd.x + 20, cd.y + 14, 28);
    t(x, title, cd.x + 58, cd.y + 37, land ? 20 : 19, 900, C.navy, 'left', cd.w - 58 - 270);
    if (cap) t(x, cap, cd.x + cd.w - 20, cd.y + 35, 11.5, 700, '#94a3b8', 'right', 400);
    x.fillStyle = C.goldSoft; x.fillRect(cd.x + 20, cd.y + 49, cd.w - 40, 1);
  }

  function draw(ctx, m, o, imgs) {
    var P = plan(m, o), land = o !== 'port';
    var x = ctx;
    x.save();
    x.fillStyle = C.navy; x.fillRect(0, 0, P.W, P.H);
    var grd = x.createLinearGradient(0, 0, P.W * 0.4, P.H);
    grd.addColorStop(0, '#0d1a2c'); grd.addColorStop(0.55, '#0b1526'); grd.addColorStop(1, '#0a1220');
    x.fillStyle = grd; x.fillRect(0, 0, P.W, P.H);
    var rg = x.createRadialGradient(P.W * 0.88, 0, 40, P.W * 0.88, 0, P.W * 0.62);
    rg.addColorStop(0, 'rgba(212,175,55,.12)'); rg.addColorStop(1, 'rgba(212,175,55,0)');
    x.fillStyle = rg; x.fillRect(0, 0, P.W, P.H * 0.6);

    var T = P.top;
    x.fillStyle = 'rgba(212,175,55,.24)'; x.fillRect(0, T.h - 1, P.W, 1);
    var bx = land ? 36 : 30;
    x.fillStyle = '#f2700a'; rr(x, bx, T.h / 2 - 15, 46, 30, 7); x.fill();
    t(x, 'KTS', bx + 23, T.h / 2 + 5, 12, 900, '#fff', 'center');
    t(x, 'KTS 원클릭', bx + 56, T.h / 2 + 5, 15, 900, '#fff');
    var wx = measure('KTS 원클릭', font(15, 900)) + bx + 66;
    x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(wx, T.h / 2 - 7, 1, 14);
    t(x, '교환급매물.com', wx + 10, T.h / 2 + 4, 12.5, 500, '#8b9bb3');
    var chips = [];
    if (land) {
      if (m.specs[2].val && m.specs[2].val !== '—') chips.push(clip(m.specs[2].val, font(11.5, 600), 200));
      if (m.specs[5].val && m.specs[5].val !== '—') chips.push(clip(m.specs[5].val, font(11.5, 600), 110));
    }
    var chipRight = P.W - bx;
    var cw0 = measure('교환 · 매매 가능', font(11.5, 800)) + 24;
    x.fillStyle = '#ff7a00'; rr(x, chipRight - cw0, T.h / 2 - 13, cw0, 26, 13); x.fill();
    t(x, '교환 · 매매 가능', chipRight - cw0 / 2, T.h / 2 + 4, 11.5, 800, '#fff', 'center');
    chipRight -= cw0 + 8;
    for (var ci = chips.length - 1; ci >= 0; ci--) {
      var cwid = measure(chips[ci], font(11.5, 600)) + 24;
      x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = 1;
      rr(x, chipRight - cwid, T.h / 2 - 13, cwid, 26, 13); x.stroke();
      t(x, chips[ci], chipRight - cwid / 2, T.h / 2 + 4, 11.5, 600, '#c6d2e2', 'center');
      chipRight -= cwid + 8;
    }

    var Hd = P.head;
    var tS = land ? [46, 42, 38, 34, 30] : [42, 38, 34, 30, 27];
    var tFit = fit(m.title, Hd.w, tS, 900);
    x.fillStyle = C.gold2; x.beginPath(); x.arc(Hd.x + 3, Hd.y + 10, 3, 0, Math.PI * 2); x.fill();
    t(x, m.eyebrow, Hd.x + 14, Hd.y + 14, land ? 13.5 : 13, 700, '#e9b45a', 'left', Hd.w - 20);
    t(x, tFit.text, Hd.x, Hd.y + (land ? 22 : 20) + tFit.size * 0.92, tFit.size, 900, '#dbe6f4');
    t(x, '📍 ' + m.addr, Hd.x, Hd.y + (land ? 100 : 94), land ? 16 : 14.5, 600, '#9fb0c8', 'left', Hd.w);
    t(x, m.sub, Hd.x, Hd.y + (land ? 116 : 112), 12.5, 500, '#8b9bb3', 'left', Hd.w);
    if (!land) t(x, '◆ ' + m.point, Hd.x, Hd.y + 140, 13, 800, C.gold2, 'left', Hd.w);

    var M = P.media;
    drawBadge(x, '05', M.x, M.y - 26, 24);
    t(x, '사진', M.x + 32, M.y - 10, land ? 16 : 15, 900, '#fff');
    t(x, m.photos.length ? '현장 실사 ' + m.photos.length + '컷' : '지적항공도 · 지도 자동 마감', M.x + M.w, M.y - 10, 11.5, 600, '#8b9bb3', 'right');
    if (!m.photos.length) {
      var R0 = mediaRects(m, M, 10, land);
      var hasAir = !!(imgs && imgs.air);
      drawLoc(x, R0.locs[0], hasAir ? '지적항공도 · 참고' : '지적도 · 참고', imgs && (imgs.air || imgs.cad || imgs.map), !!(m.lat && m.lon));
      drawLoc(x, R0.locs[1], '일반지도 · 지적도', imgs && (imgs.cad || imgs.map), !!(m.lat && m.lon));
    } else {
      var R2 = mediaRects(m, M, 10, land);
      R2.photos.forEach(function (r, i) {
        var dx = r.x, dy = r.y, img = imgs && imgs.photos ? imgs.photos[r.k] : null;
        x.save(); rr(x, dx, dy, r.w, r.h, 12); x.clip();
        x.fillStyle = '#0f1b2d'; x.fillRect(dx, dy, r.w, r.h);
        if (img) contain(x, img, dx, dy, r.w, r.h, 0);
        x.restore();
        if (i === 0) {
          var lb = clip(m.title, font(12, 800), r.w - 26);
          x.fillStyle = 'rgba(6,14,26,.72)'; rr(x, dx + 10, dy + 10, measure(lb, font(12, 800)) + 18, 26, 6); x.fill();
          t(x, lb, dx + 19, dy + 28, 12, 800, '#fff');
        }
      });
      if (R2.map) drawLoc(x, R2.map, '지적도 · 참고', imgs && (imgs.cad || imgs.map), !!(m.lat && m.lon));
    }

    P.cards.forEach(function (cd) {
      x.save();
      x.shadowColor = 'rgba(3,10,22,.30)'; x.shadowBlur = 26; x.shadowOffsetY = 10;
      x.fillStyle = '#fff'; rr(x, cd.x, cd.y, cd.w, cd.h, 14); x.fill();
      x.restore();
      x.save(); rr(x, cd.x, cd.y, cd.w, cd.h, 14); x.clip();
      if (cd.k === 'c1') drawC1(x, m, cd, land);
      else if (cd.k === 'c2') drawC2(x, m, cd, land);
      else if (cd.k === 'c4') drawC4(x, m, cd, land);
      else drawC3(x, m, cd, land, P);
      x.restore();
    });

    drawFoot(x, m, P);
    x.restore();
    return P;
  }

  function drawLoc(x, b, lbl, im, offline) {
    x.save(); x.fillStyle = '#eef3f9'; rr(x, b.x, b.y, b.w, b.h, 12); x.fill();
    rr(x, b.x, b.y, b.w, b.h, 12); x.clip();
    /* 지적선 그림(캔버스)은 이미 19로 그렸고, 브이월드 그림(18)만 MAG배 당긴다 */
    if (im) cover(x, im, b.x, b.y, b.w, b.h, 0, (im.tagName === 'IMG' && magOf(im.src) > 1) ? MAG : 1);
    else {
      x.strokeStyle = '#dbe3ee'; x.lineWidth = 1.5;
      for (var gx = 0; gx < b.w; gx += 44) { x.beginPath(); x.moveTo(b.x + gx, b.y); x.lineTo(b.x + gx, b.y + b.h); x.stroke(); }
      for (var gy = 0; gy < b.h; gy += 44) { x.beginPath(); x.moveTo(b.x, b.y + gy); x.lineTo(b.x + b.w, b.y + gy); x.stroke(); }
      t(x, offline ? '정부 서버 일시 점검 중' : ('주소를 넣으면 ' + lbl.split(' ')[0] + '가 자동으로 붙습니다'), b.x + b.w / 2, b.y + b.h / 2, 17, 800, offline ? '#a8571c' : '#8296ad', 'center', b.w - 40);
    }
    x.restore();
    x.fillStyle = 'rgba(11,21,38,.84)'; rr(x, b.x + 12, b.y + b.h - 40, measure(lbl, font(14, 900)) + 20, 28, 7); x.fill();
    t(x, lbl, b.x + 22, b.y + b.h - 20, 14, 900, '#ffd9b3');
  }

  function drawC1(x, m, cd, land) {
    drawHeadBand(x, cd, '01', '물건 개요', '4대 공부 + 건물 스펙', land);
    var cols = land ? 3 : 2, rows = land ? 2 : 3;
    var gx = 20, gy = 58, gw = cd.w - gx * 2, gh = cd.h - gy - 10;
    var cw = gw / cols, rh = gh / rows;
    m.specs.slice(0, cols * rows).forEach(function (s, i) {
      var cx = cd.x + gx + (i % cols) * cw, cy = cd.y + gy + Math.floor(i / cols) * rh;
      if (i % cols) { x.fillStyle = '#edf1f6'; x.fillRect(cx, cy + 6, 1, rh - 12); }
      if (Math.floor(i / cols)) { x.fillStyle = '#edf1f6'; x.fillRect(cx + 6, cy, cw - 12, 1); }
      icon(x, s.ic, cx + 16, cy + (land ? 10 : 9), 13);
      t(x, s.lab, cx + 34, cy + (land ? 21 : 20), land ? 11.5 : 11, 700, C.lab, 'left', cw - 44);
      var v = fit(s.val, cw - 30, land ? [17.5, 16, 15, 14, 13] : [16.5, 15.5, 14.5, 13.5], 800);
      t(x, v.text, cx + 16, cy + (land ? 21 : 20) + v.size * 1.32 + 2, v.size, 800, C.val, 'left', cw - 30);
      t(x, s.note, cx + 16, cy + rh - 8, 10.5, 600, '#7d8b9d', 'left', cw - 30);
    });
  }
  function drawC2(x, m, cd, land) {
    drawHeadBand(x, cd, '02', '투자 조건 · 감정/시세 분석', '단순 수익률 기준', land);
    var top = cd.y + 58, priceW = land ? 360 : 330;
    t(x, m.money.label, cd.x + 20, top + 12, 12, 800, C.lab);
    var amt = fit(m.money.value, priceW - 8, land ? [50, 46, 42, 38, 34, 30] : [46, 42, 38, 34, 30], 900);
    var ax = cd.x + 20, ay = top + 16 + amt.size * 0.86;
    t(x, amt.text, ax, ay, amt.size, 900, C.org);
    t(x, m.money.note, cd.x + 20, ay + 20, 11, 600, '#7d8b9d');
    var mx = cd.x + (land ? 400 : 360), my = cd.y + 58;
    var mw = land ? cd.w - 420 : cd.w - 380, cols = 4;
    var cellW = mw / cols, cellH = land ? 88 : 84;
    m.money.metrics.forEach(function (k, i) {
      var xx = mx + (i % cols) * cellW, yy = my + Math.floor(i / cols) * cellH;
      if (i % cols) { x.fillStyle = '#edf1f6'; x.fillRect(xx, yy + 8, 1, cellH - 16); }
      icon(x, k.ic, xx + 14, yy + 2, 12);
      t(x, k.lab, xx + 30, yy + 12, 10.5, 700, C.lab, 'left', cellW - 40);
      var v = fit(k.val, cellW - 26, [16, 15, 14, 13, 12], 800);
      t(x, v.text, xx + 14, yy + 14 + v.size * 1.3, v.size, 800, C.val, 'left', cellW - 26);
      t(x, k.note, xx + 14, yy + cellH - 8, 10, 600, '#7d8b9d', 'left', cellW - 26);
    });
    if (!m.money.sale) {
      var hy2 = cd.y + (land ? 166 : 170), hh2 = Math.max(40, Math.min(cd.y + cd.h - hy2 - 56, 96));
      x.fillStyle = C.soft; rr(x, cd.x + 20, hy2, cd.w - 40, hh2, 10); x.fill();
      x.strokeStyle = 'rgba(212,175,55,.45)'; x.lineWidth = 1.5; rr(x, cd.x + 20, hy2, cd.w - 40, hh2, 10); x.stroke();
      t(x, '매매가·임대차를 넣으면 이 칸이 채워집니다', cd.x + 36, hy2 + hh2 / 2 - 2, 12, 900, '#8a6a22');
      t(x, '부채비율 · 실투자금 · 월 순수익 · 권리분석 배지가 자동으로 계산됩니다.', cd.x + 36, hy2 + hh2 / 2 + 16, 11, 600, '#7d8b9d', 'left', cd.w - 72);
    }
    if (m.mkt.length) {
      var sy = cd.y + cd.h - 46;
      x.fillStyle = C.soft; rr(x, cd.x + 20, sy, cd.w - 40, 32, 9); x.fill();
      x.strokeStyle = 'rgba(212,175,55,.22)'; x.lineWidth = 1; x.stroke();
      var cx2 = cd.x + 34;
      m.mkt.forEach(function (tx) {
        x.fillStyle = C.gold2; x.beginPath(); x.arc(cx2 + 2, sy + 16, 2.5, 0, Math.PI * 2); x.fill();
        var s = clip(tx, font(11, 700), land ? 230 : 240);
        t(x, s, cx2 + 10, sy + 20, 11, 700, '#4f5f75');
        cx2 += 10 + measure(s, font(11, 700)) + 22;
      });
    }
  }
  function drawC3(x, m, cd, land, P) {
    var L = m.leases, cap = P.leaseCap;
    drawHeadBand(x, cd, '03', '임대차 현황', L.rows.length ? '총 ' + L.rows.length + '실 · 보증금 ' + eok(L.sumDep * 1e4) + ' · 월 ' + eok(L.sumRent * 1e4) : (L.totalOnly ? '보증금 ' + eok(L.sumDep * 1e4) + ' · 월 ' + eok(L.sumRent * 1e4) : '임대차 자료 없음'), land);
    if (!L.rows.length) {
      if (L.totalOnly) {
        var tyC = cd.y + 62;
        t(x, '보증금 ' + won(L.sumDep * 1e4) + ' · 월세 ' + won(L.sumRent * 1e4), cd.x + 24, tyC + 30, 30, 900, C.val, 'left', cd.w - 48);
        t(x, '층별 내역은 [⋯] → 「임대차 직접 입력」에서 줄마다 넣으면 표로 채워집니다.', cd.x + 24, tyC + 64, 12, 500, '#7d8b9d', 'left', cd.w - 48);
      } else t(x, '임대차 자료가 없습니다 — [⋯] → 「임대차 직접 입력」', cd.x + 24, cd.y + 88, 18, 800, '#7d8b9d', 'left', cd.w - 48);
      return;
    }
    var rows = L.rows, over = rows.length > cap;
    var show = over ? rows.slice(0, cap - 1) : rows.slice(0, cap);
    var note = L.note || (over ? '나머지 ' + (rows.length - show.length) + '실은 합계에 포함했습니다.' : '');
    var tables = show.length <= 3 ? [show] : [show.slice(0, Math.ceil(show.length / 2)), show.slice(Math.ceil(show.length / 2))];
    var tw = tables.length > 1 ? (cd.w - 40 - 22) / 2 : cd.w - 40;
    var rowsN = Math.max(1, Math.ceil(show.length / tables.length));
    var rh = Math.max(17, Math.min(land ? 30 : 34, Math.floor((cd.h - 58 - 26 - 28 - 16) / rowsN)));
    var top = cd.y + 58, headH = 26, sumH = 28;
    tables.forEach(function (list, ti) {
      if (!list.length) return;
      var xx = cd.x + 20 + ti * (tw + 22);
      x.fillStyle = '#f4f6fa'; x.fillRect(xx, top, tw, headH);
      x.fillStyle = 'rgba(212,175,55,.35)'; x.fillRect(xx, top + headH - 1, tw, 1);
      t(x, '호실', xx + 10, top + 17, 11, 800, '#64748b');
      t(x, '보증금', xx + tw * 0.595, top + 17, 11, 800, '#64748b', 'center');
      t(x, '월세', xx + tw - 10, top + 17, 11, 800, '#64748b', 'right');
      list.forEach(function (r, i) {
        var y = top + headH + i * rh;
        x.fillStyle = '#eef2f7'; x.fillRect(xx, y + rh - 1, tw, 1);
        t(x, r.room, xx + 10, y + rh - 8, 11.5, 600, C.val, 'left', tw * 0.42);
        if (r.jeonse) t(x, '전세', xx + 10 + measure(clip(r.room, font(11.5, 600), tw * 0.42), font(11.5, 600)) + 4, y + rh - 8, 9, 800, '#a9741a');
        t(x, r.deposit ? num(r.deposit) + '만' : '-', xx + tw * 0.73, y + rh - 8, 11.5, 800, C.val, 'right');
        t(x, r.rent ? num(r.rent) + '만' : '-', xx + tw - 10, y + rh - 8, 11.5, 800, C.val, 'right');
      });
      var sy = top + headH + list.length * rh;
      x.fillStyle = '#fdf7ea'; x.fillRect(xx, sy, tw, sumH);
      x.fillStyle = 'rgba(212,175,55,.55)'; x.fillRect(xx, sy, tw, 1.5);
      if (ti === 0) {
        t(x, '합계 ' + L.rows.length + '실', xx + 10, sy + 19, 11.5, 900, C.navy);
        t(x, num(L.sumDep) + '만', xx + tw * 0.73, sy + 19, 11.5, 900, '#c2410c', 'right');
        t(x, num(L.sumRent) + '만', xx + tw - 10, sy + 19, 11.5, 900, '#c2410c', 'right');
      }
    });
    var noteY = top + headH + rowsN * rh + sumH + 16;
    if (note) {
      x.fillStyle = '#ffb066'; x.beginPath(); x.arc(cd.x + 25, noteY - 4, 2, 0, Math.PI * 2); x.fill();
      t(x, note, cd.x + 33, noteY, 11, 600, '#8e9aab', 'left', cd.w - 60);
    }
  }
  /* 04 권리분석 — 저장(캔버스) */
  function drawC4(x, m, cd, land) {
    var R = m.rights;
    drawHeadBand(x, cd, '04', '권리분석', '', land);
    var vc = verdictCols(R.verdict), vw = 112, vx = cd.x + cd.w - 20 - vw, vy = cd.y + 12;
    x.fillStyle = vc.bg; rr(x, vx, vy, vw, 30, 15); x.fill();
    x.strokeStyle = vc.fg; x.globalAlpha = .35; x.lineWidth = 1; rr(x, vx, vy, vw, 30, 15); x.stroke(); x.globalAlpha = 1;
    x.fillStyle = vc.fg; x.beginPath(); x.arc(vx + 18, vy + 15, 3.5, 0, Math.PI * 2); x.fill();
    t(x, R.vtext, vx + 30, vy + 19.5, 12.5, 900, vc.fg, 'left', vw - 40);

    var top = cd.y + 58, cols = 3, cw = (cd.w - 40) / cols;
    var cells = [
      { lab: '부채비율', val: R.ratio != null ? R.ratio + '%' : '—', note: R.ratio != null ? '융자+보증금 ÷ 매매가' : '매매가를 넣어 주세요', size: land ? [34, 30, 26, 22, 18] : [32, 28, 24, 20], org: 1 },
      { lab: '실투자금', val: R.invest != null ? won(R.invest) : '—', note: '매매가 − 융자 − 보증금', size: land ? [22, 20, 18, 16, 14] : [21, 19, 17, 15] },
      { lab: '월 순수익', val: R.net != null ? (R.net < 0 ? '−' : '') + won(Math.abs(R.net)) : '—', note: R.interest != null ? '월세 − 이자' : '월세 − 추정이자', size: land ? [22, 20, 18, 16, 14] : [21, 19, 17, 15] }
    ];
    cells.forEach(function (c, i) {
      var cx = cd.x + 20 + i * cw;
      if (i) { x.fillStyle = '#edf1f6'; x.fillRect(cx - 1, top + 12, 1, 84); }
      t(x, c.lab, cx + 2, top + 20, 10.5, 800, C.lab);
      var v = fit(c.val, cw - 24, c.size, 900);
      t(x, v.text, cx + 2, top + 26 + v.size * 0.92, v.size, 900, c.org ? C.org : C.val);
      t(x, c.note, cx + 2, top + 100, 9.5, 600, '#8b97a8', 'left', cw - 22);
    });

    var lines = R.lines || [];
    var ly0 = top + 112, room = cd.h - (ly0 - cd.y) - 12;
    var lh = Math.max(18, Math.min(land ? 24 : 28, room / Math.max(1, lines.length)));
    lines.forEach(function (tx, i) {
      var y = ly0 + i * lh + lh / 2;
      x.fillStyle = C.gold2; x.beginPath(); x.arc(cd.x + 25, y - 3, 2.5, 0, Math.PI * 2); x.fill();
      t(x, tx, cd.x + 34, y + 1, land ? 12 : 12.5, 600, '#33465f', 'left', cd.w - 64);
    });
  }

  function drawFoot(x, m, P) {
    var F = P.foot, b = m.broker, land = P.land;
    x.fillStyle = '#08111f'; x.fillRect(0, F.y, P.W, F.h);
    x.fillStyle = 'rgba(212,175,55,.28)'; x.fillRect(0, F.y, P.W, 1);
    var bx = land ? 36 : 30;
    x.fillStyle = '#f2700a'; rr(x, bx, F.y + F.h / 2 - 20, 40, 40, 9); x.fill();
    t(x, 'KTS', bx + 20, F.y + F.h / 2 + 5, 12, 900, '#fff', 'center');
    t(x, b.org, bx + 54, F.y + F.h / 2 - 2, land ? 16 : 15, 900, '#fff');
    t(x, (b.title ? b.title + ' ' : '') + b.name, bx + 54, F.y + F.h / 2 + 16, 11.5, 600, '#96a5bb');
    var vx = bx + 54 + Math.max(measure(b.org, font(16, 900)), 120) + 22;
    x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(vx, F.y + F.h / 2 - 16, 1, 32);
    t(x, '대표 직통', vx + 14, F.y + F.h / 2 - 6, 9, 700, '#7f8fa6');
    t(x, b.phone, vx + 14, F.y + F.h / 2 + 14, land ? 19 : 17, 900, C.gold2);
    t(x, '교환급매물.com · KTS 원클릭', P.W - bx, F.y + F.h / 2 + 5, land ? 14 : 12.5, 900, '#fff', 'right');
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
    parseLeaseText: parseLeaseText, parseLeaseLine: parseLeaseLine, leaseLinesOf: leaseLinesOf, clip: clip, measure: measure, font: font, esc: esc, C: C, FONT: FONT
  };
})(window);
