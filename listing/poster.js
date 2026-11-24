/* KTS 원클릭 — 물건 포스터(A4 1장) 엔진 · 적립 170·174·175
   · 내부 금액은 전부 '만원' 정수 하나로 통일 → 억/만원 표시는 마지막 단계에서만 (1만 배 오류 차단)
   · 사진·표·원문은 이 브라우저 IndexedDB(kts_poster_db)에만 보관 · 서버 전송 0
   · 지어내기 금지: 입력·사진에 없는 값은 '확인되지 않음' / 비워 둔다 */
(function () {
  'use strict';
  function num(s) { var n = parseFloat(String(s == null ? '' : s).replace(/[,\s원]/g, '')); return isFinite(n) ? n : null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- 1. 단위: 만원 정수 ---------- */
  /* '21억' 210000 · '5억2000' '5억 2,000' '5억2천' 52000 · '15억8000' 158000 · '350' 350 · '2천' 2000
     단위 없는 숫자는 그대로(만원) 돌려준다 → 1,000 이상이면 화면이 1회 확인 */
  function parseMan(s) {
    var t = String(s == null ? '' : s).replace(/[,\s]/g, '').replace(/만원?$/, '');
    if (!t) return null;
    var m = t.match(/^(\d+(?:\.\d+)?)억(?:(\d+(?:\.\d+)?)(천)?)?$/);
    if (m) return Math.round(parseFloat(m[1]) * 10000 + (m[2] ? parseFloat(m[2]) * (m[3] ? 1000 : 1) : 0));
    m = t.match(/^(\d+(?:\.\d+)?)천$/); if (m) return Math.round(parseFloat(m[1]) * 1000);
    m = t.match(/^(\d+(?:\.\d+)?)$/); if (m) return parseFloat(m[1]);
    return null;
  }
  function fmtMan(v) {
    if (v == null || !isFinite(v)) return '—';
    var neg = v < 0; v = Math.round(Math.abs(v));
    var e = Math.floor(v / 10000), r = v % 10000, s;
    if (e && r) s = e.toLocaleString('ko-KR') + '억 ' + r.toLocaleString('ko-KR') + '만';
    else if (e) s = e.toLocaleString('ko-KR') + '억';
    else s = r.toLocaleString('ko-KR') + '만';
    return (neg ? '−' : '') + s;
  }
  function wonToMan(w) { return w == null ? null : w / 10000; }

  /* ---------- 2. 계산 + 가드 ---------- */
  function calc(d) {
    var c = { price: d.price, loan: d.loan || 0, rent: null, dep: null, py: d.areaPy || null };
    c.invest = d.price != null ? d.price - (d.loan || 0) : null;
    var rows = d.rows || [];
    if (d.kind === 'lease') {
      var rs = 0, ds = 0, hr = 0;
      rows.forEach(function (r) { if (r.rent != null) { rs += r.rent; hr = 1; } if (r.deposit != null) ds += r.deposit; });
      c.rent = hr ? rs : null; c.dep = ds || null;   /* 실투자금 = 매매가 − 융자 (지시서 §3-3 그대로 · 보증금은 표시만) */
    }
    if (d.rentSum != null) c.rent = d.rentSum;
    c.yield = (c.rent != null && c.invest > 0) ? c.rent * 12 / c.invest * 100 : null;
    c.perPy = (d.price != null && c.py) ? d.price / c.py : null;
    c.loanRatio = (d.price && d.loan) ? d.loan / d.price * 100 : null;
    c.guard = null;
    if (c.yield != null && (c.yield < 0 || c.yield > 30)) c.guard = '수익률 ' + c.yield.toFixed(1) + '% — 입력 단위 확인(만원/억)';
    if (c.invest != null && c.invest < 0) c.guard = '실투자금이 0보다 작습니다 — 융자 단위 확인(만원/억)';
    return c;
  }
  function pct(v) { return v == null ? '—' : (Math.round(v * 10) / 10).toFixed(1) + '%'; }

  /* ---------- 3. 목록형 (샘플1: 필지 목록) ---------- */
  var LOT = /^\s*(\d+)\s*\.\s*([0-9]+(?:\s*-\s*[0-9]+)*)\s*[:：]+[\s:：._]*([0-9.]+)\s*평(?:\s*\(\s*도로\s*([0-9.]+)\s*평\s*\))?\s*(?:-+\s*(.+))?$/;
  var ADDR = /(서울|경기|인천|부산|대구|광주|대전|울산|세종|강원|충북|충남|전북|전남|경북|경남|제주)[^\n]{4,40}/;
  function parseList(text) {
    var lines = String(text || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    var d = { kind: 'land', rows: [], raw: text, left: [], title: '', addr: '' };
    lines.forEach(function (ln, i) {
      var t = ln.replace(/：/g, ':'), m = t.match(LOT), hit = false;
      if (m) {
        d.rows.push({ no: +m[1], lot: m[2].replace(/\s+/g, ''), area: num(m[3]), road: m[4] != null ? num(m[4]) : null, note: (m[5] || '').replace(/\s+/g, ' ').trim() });
        return;
      }
      var g;
      if ((g = t.match(/합\s*([\d,.]+)\s*평/))) { d.sumOrig = num(g[1]); hit = true; }
      if ((g = t.match(/신축\s*주택\s*(\d+)\s*채/))) { d.houses = +g[1]; hit = true; }
      if ((g = t.match(/매가\s*([\d,.]+(?:억[\d,.]*천?)?)/))) { d.price = parseMan(g[1]); hit = true; }
      if ((g = t.match(/융자\s*([\d,.]+(?:억[\d,.]*천?)?)/))) { d.loan = parseMan(g[1]); hit = true; }
      if ((g = t.match(/잔가\s*([\d,.]+(?:억[\d,.]*천?)?)/))) { d.remainOrig = parseMan(g[1]); hit = true; }
      if (!d.title && i < 3 && /[가-힣]{2,}/.test(t) && !/\d+\s*\./.test(t)) { d.title = t.replace(/\s*물건\s*내역\s*$/, '').trim() + (/물건\s*내역/.test(t) ? ' 물건' : ''); d.addr = (t.match(ADDR) || [''])[0].replace(/\s*물건\s*내역.*$/, ''); hit = true; }
      if (!hit) d.left.push(ln);
    });
    var sum = 0; d.rows.forEach(function (r) { sum += r.area || 0; });
    d.sumCalc = Math.round(sum * 10) / 10; d.areaPy = d.sumOrig || d.sumCalc || null;
    var seen = {}, dup = [];
    d.rows.forEach(function (r) { if (seen[r.lot] && dup.indexOf(r.lot) < 0) dup.push(r.lot); seen[r.lot] = 1; });
    d.dupLots = dup;
    return d;
  }

  /* ---------- 4. 붙여넣기 (카톡·문자·엑셀) ---------- */
  /* askBig(n) → true(만원) / false(원) : 단위 없는 1,000 이상 숫자에 1회만 묻는다 */
  function parseRent(text, askBig) {
    var raw = String(text || ''), out = { kind: 'lease', rows: [], left: [], raw: raw }, ans = null;
    function man(s) {
      var v = parseMan(s); if (v == null) return null;
      if (/[억천만]/.test(s) || v < 1000) return v;
      if (ans == null) ans = askBig ? !!askBig(v) : true;
      return ans ? v : v / 10000;
    }
    var g;
    if ((g = raw.match(/매매(?:가)?\s*[:：]?\s*([\d,.]+\s*억?\s*[\d,.]*\s*천?)/))) out.price = man(g[1].replace(/\s/g, ''));
    if ((g = raw.match(/융자\s*[:：]?\s*([\d,.]+\s*억?\s*[\d,.]*\s*천?)/))) out.loan = man(g[1].replace(/\s/g, ''));
    if ((g = raw.match(/평당\s*[:：]?\s*([\d,.]+)/))) out.perPyIn = num(g[1]);
    if ((g = raw.match(ADDR))) out.addr = g[0].trim();
    raw.split(/\r?\n/).forEach(function (line) {
      var segs = line.split(/\s*\/\s*(?=(?:B|지하)?\d+\s*(?:층|호)|\d+\s*BL)/i), used = false;
      segs.forEach(function (s) {
        var fl = s.match(/((?:B|지하)?\d+\s*층|\d+\s*호|B?\d+\s*BL)/i);
        var mm = s.match(/보증금\s*([\d,.]+\s*억?\s*[\d,.]*\s*천?)\s*\/?\s*월세\s*([\d,.]+)/) || s.match(/([\d,.]+\s*억?\s*[\d,.]*\s*천?)\s*\/\s*([\d,.]+)/);
        if (!fl || !mm) return;
        var note = s.replace(fl[0], '').replace(mm[0], '').replace(/[\/,|]/g, ' ').replace(/보증금|월세/g, '').replace(/\s+/g, ' ').trim();
        out.rows.push({ room: fl[0].replace(/\s+/g, ''), deposit: man(mm[1].replace(/\s/g, '')), rent: man(mm[2].replace(/\s/g, '')), use: note || null });
        used = true;
      });
      if (!used && line.trim()) out.left.push(line.trim());
    });
    return out;
  }

  /* ---------- 5. 대형 표 (샘플2: 호실 표) ---------- */
  var COLS = [['no', /^NO$|^번호$/i], ['block', /블록|^BL$/], ['ho', /^호(실)?$/], ['areaPy', /전용.*평/], ['areaM2', /전용/],
    ['contractPy', /계약.*평/], ['contractM2', /계약/], ['perPyeong', /평당/], ['supply', /공급가/], ['vat', /부가세/], ['total', /분양가/], ['lease', /임대/]];
  /* 원 단위 금액: '1.904.700.000' 처럼 쉼표가 점으로 읽혀도 3자리 묶음이면 구분자로 본다 */
  function money(s) { var t = String(s == null ? '' : s).replace(/[\s원_]/g, ''); if (/^\d{1,3}([.,]\d{3})+$/.test(t)) t = t.replace(/[.,]/g, ''); return num(t); }
  function unitRow(o) {
    ['areaM2', 'areaPy', 'contractM2', 'contractPy'].forEach(function (k) { o[k] = num(o[k]); });
    ['perPyeong', 'supply', 'vat', 'total'].forEach(function (k) { o[k] = money(o[k]); });
    if (o.lease !== undefined) o.lease = String(o.lease || '').replace(/^[-–—\s]+$/, '').trim() || null;   /* undefined = 글자 미판독(공실로 세지 않음) */
    /* 상식 범위를 벗어난 값은 잘못 읽은 것으로 보고 비운다(노란 칸) — 추정해서 고치지 않는다 */
    var RNG = { areaM2: [3, 3000], areaPy: [1, 1000], contractM2: [3, 6000], contractPy: [1, 2000], perPyeong: [1e6, 3e8], supply: [1e7, 2e10], vat: [1e6, 2e9], total: [1e7, 2.2e10] };
    Object.keys(RNG).forEach(function (k) { if (o[k] != null && (o[k] < RNG[k][0] || o[k] > RNG[k][1])) { o[k] = null; o._partial = 1; } });
    if (o.areaM2 != null && o.areaPy != null && Math.abs(o.areaM2 / 3.3058 - o.areaPy) > 0.2) { o.areaM2 = o.areaPy = null; o._partial = 1; }
    o.vatOk = (o.supply != null && o.vat != null) ? Math.abs(o.supply * 0.1 - o.vat) <= 1 : null;
    return o;
  }
  /* KTSPHOTO.struct() 결과(칸 글자) → 열 사전 매핑 */
  function parseUnitsCells(st) {
    var grid = {}, map = {}, hdr = -1;
    (st.cells || []).forEach(function (c) { (grid[c.r] = grid[c.r] || {})[c.c] = c.text || ''; });
    Object.keys(grid).some(function (r) {
      var hits = 0; Object.keys(grid[r]).forEach(function (c) { var t = grid[r][c].replace(/\s/g, ''); COLS.some(function (k) { if (k[1].test(t) && !(k[0] in map)) { map[k[0]] = +c; hits++; return true; } }); });
      if (hits >= 4) { hdr = +r; return true; } map = {}; return false;
    });
    var rows = [];
    Object.keys(grid).forEach(function (r) {
      if (+r <= hdr) return; var o = {}; Object.keys(map).forEach(function (k) { o[k] = grid[r][map[k]] || ''; });
      if (!/\d/.test(o.no || '') && !/\d/.test(o.supply || '')) return; rows.push(unitRow(o));
    });
    return rows;
  }
  /* 줄 글자(OCR·엑셀 붙여넣기) → 행. NO 블록 호 전용㎡ 전용평 계약㎡ 계약평 평당가 공급가 부가세 분양가 [임대] */
  var UROW = /^\s*(\d{1,3})\s+([0-9]\s*BL)\s+([0-9]{1,3}[A-Z]?)\s+(\d+\.\d+)\s+(\d+\.\d+)\s+(\d+\.\d+)\s+(\d+\.\d+)\s+([\d,.]{6,})\s+([\d,.]{6,})\s+([\d,.]{5,})\s+([\d,.]{6,})\s*(.*)$/i;
  function parseUnitsText(text) {
    var rows = [], left = [];
    String(text || '').split(/\r?\n/).forEach(function (ln) {
      var t = ln.replace(/\t/g, ' ').replace(/[|｜_]/g, ' ').replace(/\b([34])\s*[8B]\s*[L1I]\b/g, '$1BL').replace(/\s+/g, ' ').trim(), m = t.match(UROW);
      if (!m) {
        /* 느슨한 줄: NO·블록·호만 확실하면 행을 만들고, 개수가 안 맞는 값은 비워 노란 칸(추정해서 채우지 않음) */
        var lo = t.match(/^(\d{1,2})\s+([34]BL)\s+([0-9]{1,3}[A-Z]?)\s+(.*)$/);
        if (!lo) { if (t) left.push(ln); return; }
        var dec = lo[4].match(/\b\d+\.\d{2}\b(?![.,]\d)/g) || [], mon = lo[4].match(/\d{1,3}(?:[.,]\d{3}){1,3}(?![\d])/g) || [];
        var o = { no: +lo[1], block: lo[2], ho: lo[3], _partial: 1 };
        if (dec.length === 4) { o.areaM2 = dec[0]; o.areaPy = dec[1]; o.contractM2 = dec[2]; o.contractPy = dec[3]; }
        if (mon.length === 4) { o.perPyeong = mon[0]; o.supply = mon[1]; o.vat = mon[2]; o.total = mon[3]; }
        rows.push(unitRow(o)); left.push(ln); return;
      }
      rows.push(unitRow({ no: +m[1], block: m[2].replace(/\s/g, ''), ho: m[3], areaM2: m[4], areaPy: m[5], contractM2: m[6], contractPy: m[7], perPyeong: m[8], supply: m[9], vat: m[10], total: m[11], lease: m[12] }));
    });
    return { rows: rows, left: left };
  }
  function unitsSummary(rows, expect) {
    var s = { total: rows.length, leased: 0, vacant: 0, unknown: 0, ppMin: null, ppMax: null, supply: 0, vatBad: 0, py: 0, partial: 0 };
    rows.forEach(function (r) {
      if (r.lease === undefined) s.unknown++; else if (r.lease) s.leased++; else s.vacant++;
      if (r._partial) s.partial++;
      if (r.perPyeong != null) { s.ppMin = s.ppMin == null ? r.perPyeong : Math.min(s.ppMin, r.perPyeong); s.ppMax = s.ppMax == null ? r.perPyeong : Math.max(s.ppMax, r.perPyeong); }
      if (r.supply != null) s.supply += r.supply; if (r.vatOk === false) s.vatBad++; if (r.areaPy != null) s.py += r.areaPy;
    });
    s.expect = expect || null; s.sumOk = s.leased + s.vacant + s.unknown === s.total && (!expect || s.total === expect);
    return s;
  }

  /* ---------- 6. 입지·권리 3~5줄 (계산값 + 입력값만) ---------- */
  function analysis(d, c) {
    var L = [], a = d.addr || '';
    var area = a.split(/\s+/).filter(function (t) { return t && !/\d/.test(t) && !/[()]/.test(t); }).slice(0, 4).join(' ');
    L.push('입지 · ' + (area || '주소 확인되지 않음') + (d.road ? ' · ' + d.road : '') + (d.station ? ' · ' + d.station : ''));
    if (d.kind === 'units') {
      var u = d.units || {};
      L.push('가치 · 평당 ' + (u.ppMin != null ? fmtMan(wonToMan(u.ppMin)) + '~' + fmtMan(wonToMan(u.ppMax)) : '—') + ' · 공급가 합계 ' + fmtMan(wonToMan(u.supply)));
      L.push(u.unknown ? '임대 · 임대현황 글자 미판독 ' + u.unknown + '호 — 원본 사진 확인 필요' : '임대 · 임대 표기 ' + u.leased + '호 · 공실(표기 없음) ' + u.vacant + '호 · 합계 ' + u.total + '호');
    } else {
      if (c.perPy != null || c.invest != null) L.push('가치 · ' + (c.perPy != null ? '평당 ' + fmtMan(c.perPy) + '/평' : '') + (c.invest != null ? (c.perPy != null ? ' · ' : '') + '실투자금 ' + fmtMan(c.invest) : ''));
      var rk = []; if (c.yield != null) rk.push('수익률 ' + pct(c.yield)); if (c.loanRatio != null) rk.push('융자 비율 ' + pct(c.loanRatio));
      if (d.kind === 'lease') { var v = (d.rows || []).filter(function (r) { return !r.rent && !r.deposit; }).length; rk.push('공실 ' + v + '곳'); }
      if (d.houses) rk.push('신축 주택 ' + d.houses + '채');
      if (rk.length) L.push('수익·리스크 · ' + rk.join(' · '));
    }
    L.push('권리관계 미확인 — 등기부 확인 필요');
    return L;
  }

  /* ---------- 7. 포스터 그리기 (210×297mm 1장 · 넘치면 '외 N건') ---------- */
  var MAXROW = 6;
  function render(d, host) {
    var c = calc(d), rows = d.rows || [], more = Math.max(0, rows.length - MAXROW), h = [];
    var photo = d.photo ? '<img src="' + esc(d.photo) + '" alt="">' : '<span>사진 없음</span>';
    var sum3, facts, list;
    if (d.kind === 'units') {
      var u = d.units || unitsSummary(rows);
      sum3 = [['총 호실', u.total + '호' + (u.expect && u.expect !== u.total ? ' / 표 ' + u.expect : '')], ['임대 / 공실', u.unknown === u.total ? '미판독' : u.leased + ' / ' + u.vacant + (u.unknown ? ' · 미판독 ' + u.unknown : '')], ['공급가 합계', fmtMan(wonToMan(u.supply))]];
      facts = [['전용 합계', u.py ? (Math.round(u.py * 100) / 100).toLocaleString('ko-KR') + '평' : '—'], ['평당가 범위', u.ppMin != null ? fmtMan(wonToMan(u.ppMin)) + '~' + fmtMan(wonToMan(u.ppMax)) : '—'],
        ['부가세 검산', u.vatBad ? '원본 확인 ' + u.vatBad + '행' : '맞음'], ['임대+공실+미판독', (u.leased + u.vacant + u.unknown) + (u.expect ? ' / 표 ' + u.expect : '') + (u.sumOk ? ' ✓' : ' ⚠')]];
      list = rows.slice(0, MAXROW).map(function (r) { return [r.no, (r.block || '') + ' ' + (r.ho || ''), r.areaPy != null ? r.areaPy + '평' : '—', r.lease === undefined ? '임대 미판독' : (r.lease || '공실')]; });
    } else {
      sum3 = [['매매가', fmtMan(c.price)], ['실투자금', fmtMan(c.invest)], ['수익률', c.rent == null ? '임대 없음' : pct(c.yield)]];
      facts = [['면적', d.areaPy ? d.areaPy.toLocaleString('ko-KR') + '평' + (d.sumCalc != null && d.sumOrig != null && d.sumCalc !== d.sumOrig ? ' (계산 ' + d.sumCalc.toLocaleString('ko-KR') + ')' : '') : '—'],
        ['평당가', c.perPy != null ? fmtMan(c.perPy) + '/평' : '—'], ['융자', d.loan ? fmtMan(d.loan) : '없음'], ['월세합', c.rent != null ? fmtMan(c.rent) : '—']];
      list = rows.slice(0, MAXROW).map(function (r) { return d.kind === 'lease' ? [r.room, r.use || '', fmtMan(r.deposit) + ' / ' + fmtMan(r.rent), ''] : [r.no, r.lot, r.area + '평' + (r.road ? ' (도로 ' + r.road + ')' : ''), r.note || '']; });
    }
    h.push('<div class="pp-ph">' + photo + '</div>');
    h.push('<div class="pp-hd"><h1>' + esc(d.title || '제목 없음') + '</h1><p>' + esc(d.addr || '주소 확인되지 않음') + '</p></div>');
    h.push('<div class="pp-s3">' + sum3.map(function (x) { return '<div><span>' + x[0] + '</span><b>' + esc(x[1]) + '</b></div>'; }).join('') + '</div>');
    h.push('<table class="pp-kv"><tbody>' + [0, 2].map(function (i) { return '<tr><th>' + facts[i][0] + '</th><td>' + esc(facts[i][1]) + '</td><th>' + facts[i + 1][0] + '</th><td>' + esc(facts[i + 1][1]) + '</td></tr>'; }).join('') + '</tbody></table>');
    h.push('<div class="pp-ls"><h2>' + (d.kind === 'land' ? '필지 내역' : '호실 내역') + ' <small>' + rows.length + '건</small></h2><table><tbody>' +
      list.map(function (r) { return '<tr>' + r.map(function (v) { return '<td>' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') +
      (more ? '<tr class="more"><td colspan="4">외 ' + more + '건 · 전체는 [원본 내역서 보기]</td></tr>' : '') + '</tbody></table>' +
      (d.dupLots && d.dupLots.length ? '<p class="warn">지번 중복 의심: ' + esc(d.dupLots.join(', ')) + '</p>' : '') +
      (d.sumOrig != null && d.sumCalc != null && d.sumOrig !== d.sumCalc ? '<p class="warn">원본 표기 ' + d.sumOrig.toLocaleString('ko-KR') + '평 · 계산 ' + d.sumCalc.toLocaleString('ko-KR') + '평 (차이 ' + Math.round(Math.abs(d.sumOrig - d.sumCalc) * 10) / 10 + '평)</p>' : '') + '</div>');
    if (d.kind === 'units' && d.units && (d.units.partial || !d.units.sumOk)) h.push('<p class="warn" style="font-weight:700;font-size:9pt">⚠ 사진 읽기 불완전 — 읽은 ' + d.units.total + '행' + (d.units.expect ? ' / 표 ' + d.units.expect + '행' : '') + ' · 일부 값 미판독 ' + d.units.partial + '행 · 숫자는 원본 내역서와 대조 후 사용</p>');
    h.push('<div class="pp-an"><h2>입지 · 권리분석</h2><ul>' + analysis(d, c).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>');
    var chk = d.kind === 'units' ? ['공급가 합계 = 행별 공급가(원) 합 ÷ 10,000 → 만원', '부가세 ≒ 공급가 × 0.10 (오차 1원)', '임대 표기 + 공실 = 총 호실']
      : ['매매가 ' + fmtMan(c.price) + ' − 융자 ' + fmtMan(c.loan) + ' = 실투자금 ' + fmtMan(c.invest) + (c.dep ? ' (보증금 합 ' + fmtMan(c.dep) + ' 별도)' : ''),
        c.rent != null ? '월세합 ' + fmtMan(c.rent) + ' × 12 ÷ 실투자금 ' + fmtMan(c.invest) + ' = ' + pct(c.yield) : '월세 없음 → 수익률 계산 안 함',
        c.perPy != null ? '평당가 = 매매가 ' + fmtMan(c.price) + ' ÷ ' + d.areaPy.toLocaleString('ko-KR') + '평 = ' + fmtMan(c.perPy) + '/평' : '평수 없음 → 평당가 계산 안 함'];
    h.push('<ol class="pp-ck">' + chk.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol>');
    var b = d.broker || {};
    h.push('<div class="pp-ft">' + (b.office || b.name || b.phone ? '<b>' + esc(b.office || '') + '</b> ' + esc(b.name || '') + ' <b>' + esc(b.phone || '') + '</b>' : '<i>문의처 미입력 — 중개사 상호·담당·전화를 넣어 주세요</i>') + '<em>KTS 원클릭</em></div>');
    host.innerHTML = h.join('');
    return c;
  }

  /* ---------- 8. PNG 300dpi (2480×3508 · 외부 라이브러리 없이 foreignObject) ---------- */
  function cssText() {
    var out = []; Array.prototype.forEach.call(document.styleSheets, function (ss) { try { Array.prototype.forEach.call(ss.cssRules, function (r) { out.push(r.cssText); }); } catch (e) {} });
    return out.join('\n');
  }
  function toPNG(el, W, H) {
    W = W || 2480; H = H || 3508;
    var w = el.offsetWidth, h = el.offsetHeight, clone = el.cloneNode(true);
    clone.style.transform = 'none'; clone.style.margin = '0';
    var xhtml = new XMLSerializer().serializeToString(clone);
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + w + ' ' + h + '"><foreignObject x="0" y="0" width="' + w + '" height="' + h + '">' +
      '<div xmlns="http://www.w3.org/1999/xhtml"><style>' + cssText().replace(/</g, '\\3c ') + '</style>' + xhtml + '</div></foreignObject></svg>';
    return new Promise(function (ok, no) {
      var im = new Image();
      im.onload = function () {
        var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(im, 0, 0, W, H);
        try { cv.toBlob(function (bl) { bl ? ok(bl) : no(new Error('PNG')); }, 'image/png'); } catch (e) { no(e); }
      };
      im.onerror = function () { no(new Error('PNG 미지원')); };
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }

  /* ---------- 9. 원본 보관 (IndexedDB kts_poster_db) ---------- */
  function db() {
    return new Promise(function (ok, no) {
      var r = indexedDB.open('kts_poster_db', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('orig', { keyPath: 'id' }); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); };
    });
  }
  function tx(mode, fn) { return db().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction('orig', mode), s = t.objectStore('orig'), q = fn(s); t.oncomplete = function () { ok(q && q.result); }; t.onerror = function () { no(t.error); }; }); }); }
  var store = {
    put: function (o) { o.saved_at = new Date().toISOString(); return tx('readwrite', function (s) { return s.put(o); }).then(function () { return o.id; }); },
    get: function (id) { return tx('readonly', function (s) { return s.get(id); }); },
    all: function () { return tx('readonly', function (s) { return s.getAll(); }); },
    del: function (id) { return tx('readwrite', function (s) { return s.delete(id); }); }
  };
  function csv(rows) {
    if (!rows || !rows.length) return '';
    var ks = Object.keys(rows[0]).filter(function (k) { return k !== 'vatOk'; });
    return '﻿' + [ks.join(',')].concat(rows.map(function (r) { return ks.map(function (k) { var v = r[k] == null ? '' : String(r[k]); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); })).join('\n');
  }

  /* ---------- 10. 매물장(listing) 데이터 → 포스터 데이터 ---------- */
  function fromListing(l) {
    var p = l.price || {}, f = l.facts || {};
    var py = num(String(f.site || '').replace(/[^\d.]/g, '')); if (py && /㎡|m2/i.test(f.site || '')) py = Math.round(py / 3.3058 * 10) / 10;
    return { kind: (l.leases || []).length ? 'lease' : 'land', title: l.title, addr: l.address, price: p.sale, loan: p.loanAmount || 0,
      areaPy: py || null, photo: (l.photos || [])[0] || null, broker: { office: (l.broker || {}).office, name: (l.broker || {}).name, phone: (l.broker || {}).phone },
      rows: (l.leases || []).map(function (r) { return { room: r.room, use: r.use, deposit: r.deposit, rent: r.rent }; }), src: 'listing:' + (l.id || '') };
  }

  /* ---------- 11. 자체 검산 (보고서 단위 검증표) ---------- */
  function selftest() {
    var T = [[fmtMan(210000), '21억'], [fmtMan(52000), '5억 2,000만'], [fmtMan(158000), '15억 8,000만'], [fmtMan(350), '350만'],
      [String(parseMan('5억2000')), '52000'], [String(parseMan('5억 2,000')), '52000'], [String(parseMan('15억8000')), '158000'], [String(parseMan('5억2천')), '52000'],
      [pct(350 * 12 / 158000 * 100), '2.7%'], [fmtMan(210000 / 2100), '100만']];
    return T.map(function (t) { return { got: t[0], want: t[1], ok: t[0] === t[1] }; });
  }

  window.KTSPOSTER = { parseMan: parseMan, fmtMan: fmtMan, calc: calc, parseList: parseList, parseRent: parseRent, parseUnitsCells: parseUnitsCells,
    parseUnitsText: parseUnitsText, unitsSummary: unitsSummary, analysis: analysis, render: render, toPNG: toPNG, store: store, csv: csv, fromListing: fromListing, selftest: selftest, esc: esc };
})();
