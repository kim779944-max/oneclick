/* =====================================================================
   KTS 원클릭 — 1초진단 다필지 묶음 + 사진·PDF 지번 읽기 (059 · 2026-12-25)
   /kakao/ · /diag/ 가 같은 파일을 쓴다. 페이지는 KTS_MULTI.attach(어댑터) 한 번만 부른다.
   · 1필지 입력은 손대지 않는다(페이지의 run 그대로) — 2필지 이상일 때만 여기로 온다.
   · 필지별 값은 페이지의 K.geo·K.feat·K.ned·K.title 로 받은 공부 값만. 실패는 실패로 적는다.
   · K.state(단일 상태)는 읽지도 쓰지도 않는다. 다필지 목록은 KM 하나.
   · 올린 파일·읽은 글자·소유자 이름은 어디에도 남기지 않는다.
   ===================================================================== */
(function (w) {
  'use strict';
  if (w.KTS_MULTI) return;
  var MULTI_MAX = 10, IMG_MAX = 5, PY = 3.305785;
  var J = w.KTS_JIBUN, V = w.KTS_VISION;
  var SAFE = '사진·스캔 PDF는 글자 인식을 위해 AI 서버로 보내며, 서버는 저장·기록하지 않고 읽은 결과만 돌려줍니다.<br>글자 레이어가 있는 PDF는 이 기기 안에서만 읽습니다.';

  /* ---------- 글 → 지번 목록 ---------- */
  /* 주소창에 자주 쓰는 꼴만 더 받아 준다: '신하리 162, 163'(본번만) · '75-70,175-232'(띄어쓰기 없음) · '75-70번지' · 끝 마침표.
     파서(640)는 그대로 두고, 앞 동·리를 번지마다 붙여 다시 물을 뿐이다. 면적·금액·층·호 앞 숫자는 건드리지 않는다. */
  var CHAIN = /([가-힣]+\d{0,2}(?:리|동|가))\s*((?:산\s*)?\d{1,5}(?:-\d{1,5})?(?:\s*[,·\/;\n]\s*(?:산\s*)?\d{1,5}(?:-\d{1,5})?)+)(?!\d|,\d{3}|\.\d|\s*(?:평|㎡|m2|원|만|억|층|호|동|번|필|세|가|%))/g;
  function loose(v) {
    return String(v).replace(/(\d)\s*번지(?=[\s,.]|$)/g, '$1').replace(/(\d)\.(?=\s|$)/g, '$1').replace(CHAIN, function (_, d, list) {
      return list.split(/\s*[,·\/;\n]\s*/).map(function (x) { return d + x.replace(/\s+/g, ''); }).join(', ');
    });
  }
  function read(v) {
    var a = J.parse(v, '').items, b = J.parse(loose(v), '').items;
    return b.length >= 2 && b.length > a.length ? b : a;
  }
  /* 글 속 첫 행정구역 줄(… 동·리까지) */
  function zoneOf(t) {
    var a = String(t || '').split(/[\s,()\[\]【】]+/), run = [];
    for (var i = 0; i < a.length; i++) {
      var lv = J.level(a[i]) || (/^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)$/.test(a[i]) ? 1 : 0);
      if (!lv) { run = []; continue; }
      run.push(a[i]);
      if (lv === 5 && run.length > 1) return run.join(' ');
    }
    return '';
  }
  function glue(t) { return String(t).replace(/([가-힣]+\d{0,2}(?:리|동|가))\s+(산\s*)?(\d{1,5}(?:-\d{1,5})?)(?![\d-]|\s*(?:동|층|호))/, function (_, d, s, n) { return d + (s ? '산' : '') + n; }); }
  /* PDF 표는 줄이 이어 붙어 소유자 이름(○길동·○미리)이 동·리처럼 보인다 → 행정구역 뒤에 나온 적 있는 동·리만 믿고,
     처음 보는 말은 바로 뒤가 지번일 때만 남긴다. 이름 같은데 지번이 뒤따르면 지우고 '확인 필요'로 돌린다 */
  var SUR = '김이박최정강조윤장임한오서신권황안송류전홍고문양손배백허유남심노하곽성차주우구민진지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용';
  function named(x) { return /^[가-힣]{3}$/.test(x) && /[동리]$/.test(x) && SUR.indexOf(x.charAt(0)) >= 0; }
  function noNames(text, z) {
    var a = String(text).split(/([\s,|()]+)/), known = {}, any = 0, i, unsure = false;
    if (z) { known[z.split(' ').pop()] = 1; any = 1; }
    for (i = 2; i < a.length; i += 2) if (J.level(a[i]) === 5 && J.level(a[i - 2])) { known[a[i]] = 1; any = 1; }
    for (i = 0; i < a.length; i += 2) {
      if (J.level(a[i]) !== 5 || known[a[i]]) continue;
      if (!any && !named(a[i])) { known[a[i]] = 1; any = 1; continue; }
      var n1 = a[i + 2] || '', n2 = a[i + 4] || ''; if (n1 === '산') { n1 = '산' + n2; n2 = a[i + 6] || ''; }
      if (/^산?\d{1,5}(-\d{1,5})?$/.test(n1) && (/[-산]/.test(n1) || J.JIBOK[n2])) { if (!named(a[i]) || !any) continue; unsure = true; }
      a[i] = '';
    }
    return { text: a.join(''), unsure: unsure };
  }
  /* PDF 글자 → 지번. 등기부·대장은 소유자 주소와 순위번호(1-1)가 섞여 있어 '그 부동산' 자리만 읽는다 */
  function clean(t) { return String(t || '').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b\ufeff]+/g, ' ').replace(/ {2,}/g, ' '); }   /* PDF 글꼴에 따라 띄어쓰기가 제어문자로 나온다 — '산 12-3'의 산을 잃지 않게 */
  function readPdf(text, base) {
    text = clean(text);
    var flat = String(text || '').replace(/[ \t\u00a0\r\n]+/g, ' '), out = [], seen = {}, m, rx;
    function add(x) { if (x && !seen[x.q]) { seen[x.q] = 1; out.push(x); } }
    if (/등기\s*사항|표\s*제\s*부/.test(flat)) {
      rx = /\[\s*(?:토지|건물|집합건물)\s*\]\s*([^【\[]{4,90})/g;
      while ((m = rx.exec(flat))) add(J.parse(glue(m[1]), base).items[0]);
      if (!out.length) add(J.parse(glue(flat.split(/갑\s*구/)[0]), base).items[0]);
      return out;
    }
    if (/대\s*장/.test(flat)) {
      rx = /(?:^|\D)\d{10}\s*-\s*([12])(\d{4})\s*-\s*(\d{4})(?!\d)/g;
      var at = flat.search(/토지\s*소재/), z = (at >= 0 && zoneOf(flat.slice(at, at + 160))) || zoneOf(flat) || base;
      while ((m = rx.exec(flat))) {
        var no = +m[2] + (+m[3] ? '-' + (+m[3]) : ''), jm = m[1] === '2' ? '산' : '', jb = (jm ? '산 ' : '') + no;
        add({ q: (z ? z + ' ' : '') + jb, jb: jb, pre: z, no: no, jm: jm });
      }
      if (out.length) return out;
    }
    var c = noNames(text, base);
    out = J.parse(c.text, base).items;
    if (c.unsure) out.forEach(function (x) { x.un = true; });
    return out;
  }
  /* 서버 표 인식 결과 → 주소. 소유자 칸은 읽지 않는다 */
  function rowsToItems(j, hint) {
    var base = hint || String((j.base && j.base.text) || '').replace(/\s+/g, ' ').trim(), a = base.split(' '), seen = {}, out = [];
    while (a.length && J.level(a[a.length - 1]) < 4) a.pop();
    if (a.length) base = a.join(' ');
    j.rows.forEach(function (r) {
      var m = J.norm(r.jibun).replace(/\s+/g, '').match(/^(산)?(\d{1,5}(?:-\d{1,5})?)/); if (!m) return;
      var ri = String(r.ri || '').trim(); if (J.level(ri) !== 5) ri = '';
      var pre = ri ? J.upper(base, /리$/.test(ri) ? 5 : 4).concat([ri]).join(' ') : base;
      var jm = m[1] || r.jm === '산' ? '산' : '', jb = (jm ? '산 ' : '') + m[2], q = (pre ? pre + ' ' : '') + jb;
      if (seen[q]) return; seen[q] = 1;
      out.push({ q: q, jb: jb, pre: pre, no: m[2], jm: jm, un: !!r.unread });
    });
    return out;
  }
  /* /area/?q= 목록 — 같은 동·리가 이어지면 번지만 적어 주소를 짧게 한다(/area/ 가 앞머리를 이어받는다) */
  function areaUrl(list) {
    var last = '', out = [];
    list.slice(0, 60).forEach(function (q) {
      var m = String(q).trim().match(/^(.*?)\s*(산\s*)?(\d+(?:-\d+)?)$/);
      if (!m) { out.push(q); last = ''; return; }
      var no = (m[2] ? '산' : '') + m[3];
      out.push(m[1] && m[1] === last ? no : (m[1] ? m[1] + ' ' : '') + no); last = m[1];
    });
    return '/area/?q=' + encodeURIComponent(out.join(', '));
  }

  var CSS = '#kakao{--km-l:#ececec;--km-b:#fff;--km-f:#f6f6f6;--km-s:#6f6f6f;--km-a:#FEE500;--km-w:#fff6cc;--km-wt:#6b5a00}'
    + '#diag{--km-l:#22324e;--km-b:#0f1c30;--km-f:#14233b;--km-s:#b9c7db;--km-a:#ff6b00;--km-w:#33290a;--km-wt:#ffd24d}'
    + '.kmon #kDeed,.kmon #kSv,.kmon #kCta,.kmon #kToDiag{display:none!important}'
    + '.kmw{position:relative}.kmw #kAddr{padding-right:52px}.kmw.drag #kAddr{border-color:var(--km-a)}'
    + '.kmclip{position:absolute;right:4px;top:50%;width:44px;height:44px;margin-top:-22px;padding:0;border:0;border-radius:10px;background:transparent;color:var(--km-s);display:flex;align-items:center;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent}'
    + '.kmclip:disabled{opacity:.45}.kmclip svg{width:21px;height:21px;display:block}'
    + '.kmbk{display:inline-flex;align-items:center;min-height:44px;margin:-6px 0 4px;padding:0;border:0;background:none;color:var(--km-s);font:700 13px inherit;font-family:inherit;cursor:pointer}'
    + '.kmchips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px}'
    + '.kmchip{display:inline-flex;align-items:center;max-width:100%;border:1px solid var(--km-l);border-radius:12px;background:var(--km-b);font-size:13px;line-height:1.35}'
    + '.kmchip.un{border-style:dashed;border-color:var(--km-a)}'
    + '.kmchip button{min-height:44px;border:0;background:none;color:inherit;font:inherit;font-family:inherit;cursor:pointer;text-align:left}'
    + '.kmchip .t{padding:4px 2px 4px 12px;font-weight:700;min-width:0}.kmchip .t small{display:block;font-weight:400;font-size:11.5px;color:var(--km-s)}'
    + '.kmchip .x{flex:none;width:40px;padding:0;text-align:center;font-size:14px;color:var(--km-s)}'
    + '.kmchip label{display:flex;align-items:center;min-height:44px;padding-left:10px}.kmchip label input{width:20px;height:20px;margin:0;accent-color:var(--km-a)}'
    + '.kmchip input[type=text]{width:230px;max-width:100%;min-height:44px;padding:6px 10px;border:0;font-size:16px}'
    + '.kmsafe{margin:0 0 12px;color:var(--km-s);font-size:11.5px;line-height:1.55}'
    + '.kmwarn{margin:0 0 10px;padding:10px 12px;border-radius:12px;background:var(--km-w);color:var(--km-wt);font-size:13px;line-height:1.55}.kmwarn a{color:inherit;font-weight:700}'
    + '.kmact{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.kmact .btn2{margin:0;padding:6px 4px;font-size:14px}'
    + '.kmh{margin:6px 0 14px;color:var(--km-s);font-size:12px;line-height:1.55}'
    + '.card.kmc{padding:0;overflow:hidden}.kmhd{display:grid;grid-template-columns:24px minmax(0,1fr) auto;gap:8px;align-items:start;width:100%;min-height:56px;padding:13px 14px;border:0;background:none;color:inherit;font:inherit;font-family:inherit;text-align:left;cursor:pointer}'
    + '.kmhd i{display:flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:var(--km-f);font-style:normal;font-size:12px;font-weight:800}'
    + '.kmhd b{display:block;font-size:14.5px;line-height:1.4}.kmhd small{display:block;margin-top:2px;color:var(--km-s);font-size:12.5px;line-height:1.5}.kmhd .lv{white-space:nowrap}'
    + '.kmbd{padding:0 14px 14px}.kmbd dl{display:grid;grid-template-columns:92px minmax(0,1fr);gap:0;margin:0;font-size:13.5px;line-height:1.5}'
    + '.kmbd dt,.kmbd dd{margin:0;padding:7px 0;border-top:1px solid var(--km-l)}.kmbd dt{color:var(--km-s);font-size:12.5px}.kmbd dd{font-weight:700}.kmbd dd small{font-weight:400;color:var(--km-s)}'
    + '.kmgo{display:inline-flex;align-items:center;min-height:44px;padding:0;border:0;background:none;color:inherit;font:700 13px inherit;font-family:inherit;text-decoration:underline;cursor:pointer}'
    + '.kmsum .wide{grid-column:1/-1}';

  var USE_ZONES = ('도시지역 제1종전용주거지역 제2종전용주거지역 제1종일반주거지역 제2종일반주거지역 제3종일반주거지역 준주거지역 중심상업지역 일반상업지역 근린상업지역 유통상업지역'
    + ' 전용공업지역 일반공업지역 준공업지역 보전녹지지역 생산녹지지역 자연녹지지역 보전관리지역 생산관리지역 계획관리지역 농림지역 자연환경보전지역').split(' ');

  function attach(A) {
    if (!J || !V) return null;
    var $ = A.$, K = A.K, esc = A.esc, num = A.num, D = K.data, root = $('#' + A.page), box = $('#kOut');
    var KM = null, uid = 0, reading = false;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    /* 다필지 화면일 때만 단일 전용 칸(등기부 카드·저장바·경사도 버튼)을 숨긴다 — 결과가 바뀌면 저절로 돌아온다 */
    new MutationObserver(function () { root.classList.toggle('kmon', !!$('#kmBox')); }).observe(box, { childList: true });

    /* ---------- 한 필지 조회 ---------- */
    function down() { var e = new Error('down'); e.html = w.KTS_ADDR.down + '<br><small>' + w.KTS_ADDR.links + '</small>'; return e; }
    function why(t) { var e = new Error('no'); e.html = esc(t); return e; }
    function bldgLine(t, q) {   /* 단일 book() 의 건축물 한 줄과 같은 규칙 */
      t = t || {}; q = q || {};
      var up = +t.grndFlrCnt || +q.grnd_flr || 0, dn = +t.ugrndFlrCnt || +q.ugrnd_flr || 0, ht = +t.heit || +q.height || 0, s = function (x) { return String(x || '').trim(); };
      return [esc(s(t.bldNm)), esc(s(t.mainPurpsCdNm)), esc(s(t.strctCdNm)), up ? (dn ? '지하' + dn + '/' : '') + '지상' + up : '', ht ? '높이 ' + num(ht, 1) + 'm' : up ? '높이 ' + num(up * 3.3, 1) + 'm <small>추정</small>' : ''].filter(Boolean).join(' · ') || '있음(세부 미확인)';
    }
    function ask(it) {
      var c;
      return K.cap(K.geo(it.q), 15000).catch(function (e) {
        throw e && e.message === 'addr' ? why('주소를 찾지 못했습니다 — 시·군·동을 함께 넣어 주세요') : down();
      }).then(function (r) {
        c = r;
        return K.cap(K.feat('LP_PA_CBND_BUBUN', 'POINT(' + c.lon + ' ' + c.lat + ')', 1), 15000).catch(function () { throw down(); });
      }).then(function (f) {
        if (!f || !f.length) throw why('이 지점의 지적 자료를 받지 못했습니다 — 지번을 확인해 주세요');
        var pr = f[0].properties, rings = [].concat.apply([], A.polys(f[0].geometry)), jb = K.split(pr.jibun), bad = {};
        function got(k, p) { return K.cap(p, 15000).catch(function () { bad[k] = 1; return []; }); }
        return Promise.all([
          got('land', K.ned('ladfrlList', pr.pnu, 'ladfrlVOList', null, true)),
          got('char', K.ned('getLandCharacteristics', pr.pnu, 'landCharacteristicss', { numOfRows: 30 }, true)),
          got('use', K.ned('getLandUseAttr', pr.pnu, 'landUses', { numOfRows: 200 }, true)),
          got('bldg', K.title(pr.pnu))
        ]).then(function (r) {
          if (r[3].length) return [r, null];
          return K.cap(K.feat('LT_C_BLDGINFO', 'POINT(' + c.lon + ' ' + c.lat + ')', 5), 15000).catch(function () { bad.bldg = 1; return []; }).then(function (b) { return [r, b[0] && b[0].properties]; });
        }).then(function (x) {
          var r = x[0], L = r[0][0] || {}, CH = r[1].slice().sort(function (a, b) { return String(b.stdrYear || '').localeCompare(String(a.stdrYear || '')); })[0] || {};
          var jp = K.jigaPick(+pr.jiga || 0, pr.gosi_year || '', CH.pblntfPclnd, CH.stdrYear), ar = +L.lndpclAr || +CH.lndpclAr || 0, src = ar ? '토지대장' : '';
          if (!ar) { var g = A.ringArea(rings, c.lat); if (g > 1) { ar = g; src = '지적도 계산'; } }
          var uses = r[2].filter(function (u) { return String(u.cnflcAtNm || '').trim() === '포함' && A.lawIsUQ(u); }).map(A.useName).filter(function (n, i, a) { return n && a.indexOf(n) === i; });
          var t = r[3].slice().sort(function (a, b) { return (+b.totArea || 0) - (+a.totArea || 0); })[0];
          var ask0 = (it.q.match(/(산\s*)?\d+(?:-\d+)?$/) || [''])[0].replace(/\s+/g, '');
          return {
            pnu: pr.pnu, no: jb.no, mok: String(L.lndcgrCodeNm || CH.lndcgrCodeNm || jb.mok || '').trim(), area: ar, src: src,
            jiga: jp.jg || 0, gosi: jp.yr ? String(jp.yr) : '', uses: uses, useBad: !!bad.use,
            bldg: t || x[1] ? bldgLine(t, x[1]) : bad.bldg ? '' : '건축물 없음 (나대지·임야)',
            addr: c.addr || it.q, fix: c.fix || null, rings: rings, lat: c.lat, lon: c.lon,
            off: ask0 && jb.no.replace(/\s+/g, '') !== ask0 ? jb.no : ''
          };
        });
      });
    }

    /* ---------- 줄 세워 한 필지씩 ---------- */
    function live() { return KM.items.filter(function (x) { return x.on; }); }
    function pump() {
      var M = KM, my = M.my; if (M.run) return;
      var it = live().filter(function (x) { return x.st === 'wait'; })[0];
      paint(); if (!it) return;
      if (!it.pre && it.src === 'file' && /^(산\s*)?\d+(-\d+)?$/.test(it.q)) { it.st = 'fail'; it.why = '동·리 이름이 없습니다 — 위 칩을 눌러 넣어 주세요'; pump(); return; }
      if (M.dn >= 3) { it.st = 'fail'; it.dn = 1; it.why = down().html; pump(); return; }   /* 지도 서버가 연달아 3번 끊기면 남은 필지는 기다리게 하지 않는다 */
      it.st = 'busy'; M.run = it; paint();
      var q = it.q;
      ask(it).then(function (r) { return { r: r }; }, function (e) { return { e: e }; }).then(function (o) {
        M.run = null;
        if (M !== KM || my !== A.cur()) { if (it.st === 'busy') it.st = 'wait'; return; }
        if (it.q !== q) it.st = 'wait';                       /* 조회 중에 칩을 고쳤다 */
        else if (o.r) { it.st = 'ok'; it.r = o.r; M.dn = 0; }
        else { it.st = 'fail'; it.dn = o.e.message === 'down'; it.why = o.e.html || esc('조회하지 못했습니다'); M.dn = it.dn ? M.dn + 1 : 0; }
        pump();
      });
    }

    /* ---------- 합계 ---------- */
    function sums() {
      var L = live(), s = { n: L.length, ok: [], fail: 0, dup: 0, area: 0, noArea: 0, calc: 0, jiga: 0, noJiga: 0, yr: {}, use: {}, noUse: 0, wait: 0, sgg: {} }, seen = {};
      L.forEach(function (it) {
        it.dup = false;
        if (it.st === 'wait' || it.st === 'busy') { s.wait++; return; }
        if (it.st === 'fail') { s.fail++; return; }
        var r = it.r;
        if (seen[r.pnu]) { it.dup = true; s.dup++; return; }   /* 같은 땅을 두 번 더하지 않는다 */
        seen[r.pnu] = 1; s.ok.push(it); s.sgg[String(r.pnu).slice(0, 5)] = 1;
        if (r.area) s.area += r.area; else s.noArea++;
        if (r.src === '지적도 계산') s.calc++;
        if (r.area && r.jiga) { s.jiga += r.area * r.jiga; if (r.gosi) s.yr[r.gosi] = 1; } else s.noJiga++;
        if (r.uses.length) r.uses.forEach(function (u) { s.use[u] = (s.use[u] || 0) + 1; }); else s.noUse++;
      });
      return s;
    }
    K.multiSum = function () { if (!KM) return null; var s = sums(); return { n: s.n, ok: s.ok.length, fail: s.fail, dup: s.dup, wait: s.wait, area: +s.area.toFixed(2), jiga: Math.round(s.jiga), use: s.use, items: KM.items.map(function (x) { return { q: x.q, st: x.st, on: x.on }; }) }; };
    function pyArea(a) { return num(a, 1) + '㎡ (' + num(a / PY, 1) + '평)'; }
    function cell(t, v, sub, wide) { return '<div' + (wide ? ' class="wide"' : '') + '><span>' + t + '</span><b>' + v + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</div>'; }
    /* 060 — 법정 용도지역 이름과 똑같을 때만 '용도지역', 나머지는 '허가·관리구역'(화면 표시용) */
    function isUseZone(n) { return USE_ZONES.indexOf(String(n).replace(/\s+/g, '')) >= 0; }
    function notUseZone(n) { return !isUseZone(n); }
    function sumHtml(s) {
      var ys = Object.keys(s.yr).sort(), u = Object.keys(s.use).sort(function (a, b) { return s.use[b] - s.use[a] || a.localeCompare(b, 'ko'); });
      function zoneCell(t, a, none) {
        return cell(t, a.length ? a.slice(0, 4).map(function (x) { return esc(x) + ' ' + s.use[x]; }).join(' · ') + (a.length > 4 ? ' · 외 ' + (a.length - 4) : '') : none, u.length && s.noUse ? t + ' 미확인 ' + s.noUse + '필지' : '', 1);
      }
      var W = s.wait ? '조회 중…' : '미확인', hold = KM.items.length - s.n;
      var busy = KM.run, k = busy ? live().indexOf(busy) + 1 : 0;
      return '<h2>묶음 요약</h2>' + (busy ? '<p class="s">조회 중 ' + k + '/' + s.n + ' — ' + esc(busy.q) + '</p>' : '')
        + '<div class="grid kmsum">'
        + cell('필지 수', '총 ' + s.n + '필지', '성공 ' + s.ok.length + ' · 실패 ' + s.fail + (s.dup ? ' · 중복 ' + s.dup : '') + (hold ? ' · 확인 대기 ' + hold + '(미포함)' : ''))
        + cell('합계 면적', s.area ? '합계 ' + pyArea(s.area) : W, [s.calc ? '지적도 계산 ' + s.calc + '필지' : '', s.noArea ? '면적 미확인 ' + s.noArea + '필지 제외' : ''].filter(Boolean).join(' · '))
        + cell('공시지가 합계', s.jiga ? num(Math.round(s.jiga)) + '원' : W, [s.jiga ? A.fmt(s.jiga) : '', ys.length === 1 ? ys[0] + ' 기준' : ys.length ? ys.join('·') + ' 기준 (연도 섞임)' : '', s.noJiga ? '공시지가 미확인 ' + s.noJiga + '필지 제외' : ''].filter(Boolean).join(' · '), 1)
        + zoneCell('용도지역', u.filter(isUseZone), W)
        + zoneCell('허가·관리구역', u.filter(notUseZone), s.wait || !u.length ? W : '없음')
        + '</div>'
        + (s.fail ? '<p class="bad">실패 ' + s.fail + '필지는 합계에서 빠져 있습니다</p>' : '')
        + (s.dup ? '<p class="s">같은 필지로 찾힌 ' + s.dup + '건은 한 번만 더했습니다</p>' : '')
        + (!s.wait && live().some(function (x) { return x.dn; }) ? '<button type="button" class="btn2" data-m="again">실패 필지 다시 조회</button>' : '')
        + '<p class="s">합계는 1차 참고용 · 공부 자료 기준</p>';
    }

    /* ---------- 그리기 ---------- */
    function short(q) { var a = String(q).split(' '), i = a.length - (a[a.length - 2] === '산' ? 3 : 2); return a.slice(Math.max(0, i)).join(' '); }
    function chipsHtml() {
      return KM.items.map(function (it) {
        var no = !it.pre && /^(산\s*)?\d+(-\d+)?$/.test(it.q);
        return '<span class="kmchip' + (it.un || no ? ' un' : '') + '" data-id="' + it.id + '">'
          + (it.un ? '<label><input type="checkbox" data-m="ck"' + (it.on ? ' checked' : '') + ' aria-label="' + esc(short(it.q)) + ' 조회에 넣기"></label>' : '')
          + '<button type="button" class="t" data-m="ed" aria-label="' + esc(it.q) + ' 고치기">' + esc(short(it.q)) + (no ? '<small>동·리 이름을 넣어 주세요 — 탭해서 고치기</small>' : it.un ? '<small>읽기 어려움 — 확인 후 체크</small>' : '') + '</button>'
          + '<button type="button" class="x" data-m="rm" aria-label="' + esc(it.q) + ' 빼기">✕</button></span>';
      }).join('');
    }
    function cardHtml(it, i) {
      var r = it.st === 'ok' ? it.r : null, op = KM.open[it.id];
      var tag = it.st === 'fail' ? '<span class="lv r">조회 실패</span>' : it.dup ? '<span class="lv y">중복</span>' : r ? '<span class="lv g">성공</span>' : '<span class="lv y">' + (it.st === 'busy' ? '조회 중' : '대기') + '</span>';
      var sub = r ? [r.mok, r.area ? pyArea(r.area) : '면적 미확인', r.jiga ? num(r.jiga) + '원/㎡' : '공시지가 미확인'].filter(Boolean).map(esc).join(' · ') : it.st === 'fail' ? '합계 제외' : '';
      var h = '<button type="button" class="kmhd" data-m="tog" aria-expanded="' + !!op + '"><i>' + (i + 1) + '</i><span><b>' + esc(r ? r.addr : it.q) + '</b>'
        + (r && r.fix ? '<small>보정: ' + esc(r.fix.from) + ' → ' + esc(r.fix.to) + '</small>' : '') + (sub ? '<small>' + sub + '</small>' : '') + '</span>' + tag + '</button>';
      if (!op) return h;
      if (!r) return h + '<div class="kmbd"><p' + (it.st === 'fail' ? ' class="bad"' : '') + '>' + (it.st === 'fail' ? '조회 실패(' + it.why + ')' : '앞 필지부터 차례로 조회하고 있습니다…') + '</p></div>';
      function row(t, v) { return '<dt>' + t + '</dt><dd>' + v + '</dd>'; }
      function zones(f) { return r.uses.filter(f).map(esc).join(', ') || (r.useBad ? '미확인' : r.uses.length ? '없음' : '자료 없음'); }
      return h + '<div class="kmbd">' + (r.off ? '<p class="bad">넣은 지번과 지적도 지번(' + esc(r.off) + ')이 다릅니다 — 확인해 주세요</p>' : '') + (it.dup ? '<p class="s">앞 필지와 같은 땅이라 합계에 더하지 않았습니다</p>' : '') + '<dl>'
        + row('지번·지목', esc(r.no) + (r.mok ? '(' + esc(r.mok) + ')' : ''))
        + row('면적', r.area ? pyArea(r.area) + ' <small>' + r.src + '</small>' : '미확인')
        + row('공시지가', r.jiga ? num(r.jiga) + '원/㎡' + (r.gosi ? ' <small>(' + esc(r.gosi) + ')</small>' : '') : '미확인')
        + row('공시지가 합계', r.jiga && r.area ? num(Math.round(r.jiga * r.area)) + '원' : '미확인')
        + row('용도지역', zones(isUseZone)) + row('허가·관리구역', zones(notUseZone))
        + row('건축물', r.bldg || '미확인')
        + '</dl><button type="button" class="kmgo" data-m="one">이 필지 자세히 진단 →</button></div>';
    }
    function put(e, h) { if (e && e._h !== h) { e._h = h; e.innerHTML = h; } }
    function paint() {
      if (!$('#kmBox')) return;
      var s = sums(), L = live(), w1 = '';
      if (KM.src === 'file' && !$('#kmChips input[type=text]')) put($('#kmChips'), chipsHtml());
      if (KM.over) w1 += '<p class="kmwarn">' + MULTI_MAX + '필지까지만 조회했습니다(입력 ' + KM.over.length + '필지) — 나머지 ' + (KM.over.length - MULTI_MAX) + '필지는 <a href="' + esc(areaUrl(KM.over)) + '" target="_blank" rel="noopener">/area/ 면적그리기에서 한꺼번에 담아 보세요</a></p>';
      if (KM.say) w1 += '<p class="kmwarn">' + esc(KM.say) + '</p>';
      if (Object.keys(s.sgg).length > 1) w1 += '<p class="kmwarn"><b>서로 다른 지역 주소로 찾혔습니다 — 주소를 확인해 주세요</b><br>' + s.ok.map(function (x) { return esc(x.r.addr); }).join('<br>') + '</p>';
      put($('#kmWarn'), w1); put($('#kmSum'), sumHtml(s));
      var act = '';
      if (!s.wait && s.ok.length) {
        var first = s.ok[0].r.addr, rest = s.n - 1;
        act = '<div class="kmact"><a class="btn2" id="kmArea" href="' + esc(areaUrl(s.ok.map(function (x) { return x.r.addr; }))) + '" target="_blank" rel="noopener">면적그리기</a>'
          + '<button type="button" class="btn2" id="kmHb" data-m="hb">한방발급</button>'
          + '<a class="btn2" id="kmDoc" href="/contract/?addr=' + encodeURIComponent(first) + '&amp;from=' + A.page + '_multi" target="_blank" rel="noopener">계약서</a></div>'
          + '<p class="kmh">계약서에는 첫 필지가 채워집니다' + (rest > 0 ? ' · 나머지 ' + rest + '필지는 계약서 화면의 필지 추가에서' : '') + '</p>';
      }
      put($('#kmAct'), act);
      var list = $('#kmList');
      Array.prototype.slice.call(list.children).forEach(function (e) { if (!L.some(function (x) { return String(x.id) === e.getAttribute('data-id'); })) e.remove(); });
      L.forEach(function (it, i) {
        var e = list.querySelector('[data-id="' + it.id + '"]');
        if (!e) { e = document.createElement('div'); e.className = 'card kmc'; e.setAttribute('data-id', it.id); }
        if (list.children[i] !== e) list.insertBefore(e, list.children[i] || null);
        put(e, cardHtml(it, i));
      });
    }
    function show() {
      A.out('<div id="kmBox"><button type="button" class="kmbk" data-m="back">← 주소 고치기</button>'
        + (KM.src === 'file' ? '<div class="kmchips" id="kmChips"></div><p class="kmsafe">' + SAFE + '</p>' : '')
        + '<div id="kmWarn"></div><div class="card" id="kmSum"></div><div id="kmAct"></div><div id="kmList"></div></div>');
      $('#kNote').innerHTML = A.note;
      root.classList.add('kmon');
      paint();
    }
    function make(x) { return { id: ++uid, q: x.q, pre: x.pre || '', un: !!x.un, on: !x.un, src: KM.src, st: 'wait', r: null, why: '' }; }
    function start(list, src, raw, say) {
      KM = { id: Date.now(), src: src, raw: raw || '', my: A.next(), items: [], open: {}, run: null, dn: 0, say: say || '', over: list.length > MULTI_MAX ? list.map(function (x) { return x.q; }) : null };
      KM.items = list.slice(0, MULTI_MAX).map(make);
      if (KM.items[0]) KM.open[KM.items[0].id] = 1;
      if (K.saveReset) K.saveReset();
      show(); A.step(2); w.history.pushState({ k: 2, km: KM.id }, ''); pump();
    }
    function restore() {   /* 필지 상세에서 뒤로 → 보던 묶음 그대로 */
      KM.my = A.next(); KM.run = null;
      KM.items.forEach(function (x) { if (x.st === 'busy') x.st = 'wait'; });
      if (KM.src === 'text') $('#kAddr').value = KM.raw;
      show(); A.step(2); pump();
    }
    w.addEventListener('popstate', function (e) { if (KM && e.state && e.state.km === KM.id && +D.step !== 2) restore(); });

    /* ---------- 결과 화면 조작 ---------- */
    function byEl(e) { var b = e.closest('[data-id]'), id = b && +b.getAttribute('data-id'); return KM.items.filter(function (x) { return x.id === id; })[0]; }
    function back() {
      if (KM.src === 'file') { $('#kAddr').value = KM.items.map(function (x) { return x.q; }).join(', '); }
      K.back1(); A.ready();
    }
    function again(it) { it.st = 'wait'; it.r = null; it.why = ''; it.dn = 0; KM.dn = 0; }
    function edit(it, chip) {
      var ip = document.createElement('input'), done = false; ip.type = 'text'; ip.value = it.q; ip.setAttribute('aria-label', '지번 고치기'); ip.setAttribute('enterkeyhint', 'done');
      chip.innerHTML = ''; chip.appendChild(ip); ip.focus(); ip.select();
      function end(ok, enter) {
        if (done) return; done = true;
        var v = ip.value.replace(/\s+/g, ' ').trim(), p = v && J.parse(glue(v), it.pre).items[0], q = p ? p.q : v; ip.remove(); $('#kmChips')._h = null;
        if (ok && v && (q !== it.q || (it.un && enter))) { it.q = q; it.pre = p ? p.pre : ''; it.un = false; it.on = true; again(it); }
        pump();
      }
      ip.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); end(true, true); } else if (e.key === 'Escape') end(false); });
      ip.addEventListener('blur', function () { end(true); });
    }
    box.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('[data-m]'); if (!t || !KM || !$('#kmBox')) return;
      var m = t.getAttribute('data-m'), it = m === 'back' || m === 'hb' || m === 'again' ? null : byEl(t);
      if (m === 'back') back();
      else if (m === 'tog') { KM.open[it.id] = !KM.open[it.id]; paint(); }
      else if (m === 'rm') { KM.items = KM.items.filter(function (x) { return x !== it; }); if (!KM.items.length) { $('#kAddr').value = ''; K.back1(); return; } pump(); }
      else if (m === 'ed') edit(it, t.closest('.kmchip'));
      else if (m === 'again') { KM.items.forEach(function (x) { if (x.st === 'fail') again(x); }); pump(); }
      else if (m === 'one') { var q = it.q; $('#kAddr').value = q; if (A.push) w.history.pushState({ k: 2 }, ''); A.run(q); }
      else if (m === 'hb') K.hb.addItems(sums().ok.map(function (x) { var r = x.r; return { pnu: r.pnu, no: r.no, mok: r.mok, jiga: r.jiga, gosi: r.gosi, rings: r.rings, bb: A.bbox(r.rings), area: r.area, addr: r.addr, lon: r.lon, lat: r.lat }; }));
    });
    box.addEventListener('change', function (e) {
      if (!e.target.getAttribute || e.target.getAttribute('data-m') !== 'ck') return;
      var it = byEl(e.target); it.on = e.target.checked; $('#kmChips')._h = null; pump();
    });

    /* ---------- 사진 · PDF ---------- */
    var ad = $('#kAddr'), clip = $('#kAddrClip'), fi = $('#kAddrFile');
    function errSay(t) { var e = $('#kErr'); e.textContent = t; e.hidden = false; }
    function stEl(h) {
      var e = $('#kFileSt');
      if (h == null) { if (e) e.remove(); return; }
      if (!e) { e = document.createElement('p'); e.id = 'kFileSt'; e.className = 'hint'; e.setAttribute('role', 'status'); ad.parentNode.insertAdjacentElement('afterend', e); }
      e.innerHTML = '<b>' + h + '</b><br>' + SAFE;
    }
    function hint() { var v = J.norm(ad.value).replace(/\s+/g, ' ').trim(); return v && !/\d/.test(v) && J.level(v.split(' ').pop()) >= 4 ? v : ''; }
    function kindOf(f) {
      var n = String(f.name || '').toLowerCase();
      return f.type === 'application/pdf' || (!f.type && /\.pdf$/.test(n)) ? 'pdf' : /^image\/(jpeg|png|webp)$/.test(f.type) || (!f.type && /\.(jpe?g|png|webp)$/.test(n)) ? 'img' : '';
    }
    function pdfPages(f, room) {   /* 스캔 PDF — 앞쪽만 그림으로 */
      return f.arrayBuffer().then(function (buf) {
        return w.pdfjsLib.getDocument({ data: buf, isEvalSupported: false, cMapUrl: '/rights/vendor/cmaps/', cMapPacked: true }).promise;
      }).then(function (d) {
        var n = Math.min(d.numPages, room);
        stEl('스캔 PDF라 앞 ' + n + '쪽만 그림으로 바꿔 읽습니다… (20~30초쯤 걸립니다)');
        return V.fit(function (max, q) {
          var out = [], p = Promise.resolve();
          for (var i = 1; i <= n; i++) (function (i) {
            p = p.then(function () { return d.getPage(i); }).then(function (pg) {
              var v = pg.getViewport({ scale: 1 }); v = pg.getViewport({ scale: max / Math.max(v.width, v.height) });
              var cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = Math.round(v.width); cv.height = Math.round(v.height);
              g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
              return pg.render({ canvasContext: g, viewport: v }).promise.then(function () { out.push(cv.toDataURL('image/jpeg', q)); cv.width = cv.height = 0; });
            });
          })(i);
          return p.then(function () { return out; });
        }).then(function (a) { try { d.destroy(); } catch (e) { } return a; });
      });
    }
    function files(list) {
      list = Array.prototype.slice.call(list || []); if (!list.length || reading) return;
      var imgs = list.filter(function (f) { return kindOf(f) === 'img'; }), pdfs = list.filter(function (f) { return kindOf(f) === 'pdf'; });
      $('#kErr').hidden = true;
      if (!imgs.length && !pdfs.length) { errSay('사진(JPG·PNG·WEBP) 또는 PDF만 올릴 수 있습니다'); return; }
      var my = A.cur(), h = hint(), found = [], shots = [], bad = '', say = '', b0 = '';
      if (imgs.length > IMG_MAX) { say = '사진은 한 번에 5장까지입니다 — 앞 5장만 읽습니다'; imgs = imgs.slice(0, IMG_MAX); }
      else if (imgs.length + pdfs.length < list.length) say = '사진(JPG·PNG·WEBP)·PDF 가 아닌 파일은 빼고 읽었습니다';
      reading = true; clip.disabled = true; stEl(say || '파일을 여는 중…');
      var p = imgs.length ? V.pack(imgs).then(function (a) { shots = a; }, function () { bad = 'img'; }) : Promise.resolve();
      pdfs.forEach(function (f) {
        p = p.then(function () { stEl('PDF 글자를 이 기기 안에서 읽는 중…'); return w.KTS_DEED.pdfText(f); }).then(function (t) {
          t = clean(t); var z = h || zoneOf(t.split('\n')[0]), a = t.replace(/\s/g, '').length < 30 ? [] : readPdf(t, z);
          if (a.length) { found = found.concat(a); return; }
          b0 = b0 || z;
          var room = IMG_MAX - shots.length; if (room < 1) { say = '사진·스캔 쪽은 합쳐서 5장까지만 읽습니다'; return; }
          return pdfPages(f, room).then(function (s) { shots = shots.concat(s); });
        }).catch(function () { bad = bad || 'pdf'; });
      });
      p.then(function () {
        if (!shots.length || my !== A.cur()) return;
        if (imgs.length) stEl((say ? say + '<br>' : '') + '사진 ' + shots.length + '장에서 지번을 읽는 중… (20~30초쯤 걸립니다)');
        return V.run(shots, h || b0).then(function (j) { found = found.concat(rowsToItems(j, h || b0)); }, function (e) { bad = e.message; });
      }).then(function () {
        reading = false; clip.disabled = false; stEl(null); shots = [];
        if (my !== A.cur() || +D.step !== 1) return;            /* 그사이 다른 조회를 시작했다 */
        var seen = {}; found = found.filter(function (x) { if (seen[x.q]) return false; seen[x.q] = 1; return true; });
        var m = bad === 'pdf' ? 'PDF를 열지 못했습니다 — 암호가 걸렸는지 확인하거나 주소를 직접 입력해 주세요' : bad ? V.say(bad) : '';
        if (!found.length) { errSay(m || 'PDF에서 지번을 찾지 못했습니다 — 주소를 직접 입력해 주세요'); return; }
        if (found.length === 1 && !found[0].un && found[0].pre) { ad.value = found[0].q; A.ready(); A.run(found[0].q); return; }
        start(found, 'file', '', [say, m && '일부 파일은 읽지 못했습니다: ' + m].filter(Boolean).join(' · '));
      });
    }
    clip.addEventListener('click', function () { fi.click(); });
    fi.addEventListener('change', function () { var a = Array.prototype.slice.call(fi.files || []); fi.value = ''; files(a); });
    /* 끌어다 놓기 — 파일일 때만, 평소엔 보이는 것 없음 */
    var wrap = ad.parentNode;
    function hasFile(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0; }
    ['dragenter', 'dragover'].forEach(function (n) { wrap.addEventListener(n, function (e) { if (hasFile(e)) { e.preventDefault(); wrap.classList.add('drag'); } }); });
    wrap.addEventListener('dragleave', function () { wrap.classList.remove('drag'); });
    wrap.addEventListener('drop', function (e) { wrap.classList.remove('drag'); if (hasFile(e)) { e.preventDefault(); files(e.dataTransfer.files); } });
    /* 한 줄 입력칸은 붙여넣은 줄바꿈을 지워 번지가 붙어 버린다(75-7075-232) → 여러 필지일 때만 쉼표로 바꿔 넣는다 */
    ad.addEventListener('paste', function (e) {
      var t = e.clipboardData && e.clipboardData.getData('text'); if (!t || !/\S\s*\n\s*\S/.test(t) || read(t).length < 2) return;
      e.preventDefault(); ad.setRangeText(t.trim().replace(/[ \t]*,?[ \t]*[\r\n]+\s*/g, ', '), ad.selectionStart, ad.selectionEnd, 'end'); A.ready();
    });

    return {
      text: function (v) { var a = read(v); if (a.length < 2) return false; start(a, 'text', v); return true; },
      files: files
    };
  }

  /* ---------- 060 — 헤더 오른쪽 끝 ≡ : 지금 결과 화면에 실제로 있는 칸으로만 이동한다(바깥 링크 없음) ---------- */
  var NAV_CSS = '.band div{position:relative}'
    + '.kmenu-btn{flex:none;display:flex;align-items:center;justify-content:flex-end;width:44px;height:44px;margin:-10px 0 -10px auto;padding:0;border:0;background:none;color:#191919;cursor:pointer;-webkit-tap-highlight-color:transparent}'
    + '.kmenu-btn svg{display:block}'
    + '@media (max-width:480px){.band.kmnav span{display:none}}'
    + '.band .kmenu{position:absolute;right:0;top:calc(100% + 6px);z-index:50;display:block;width:210px;max-width:calc(100vw - 24px);margin:0;padding:6px;border:1px solid #ececec;border-radius:12px;background:#fff;color:#191919;box-shadow:0 6px 18px rgba(0,0,0,.12)}'
    + '.kmenu button{display:block;width:100%;min-height:44px;padding:8px 12px;border:0;background:transparent;color:inherit;font-family:inherit;font-size:13.5px;font-weight:700;line-height:1.4;text-align:left;cursor:pointer}'
    + '.kmenu button+button{border-top:1px solid #ececec}'
    + '#kVd,#kmSum,#kmAct,#kmList,#kOut .card[data-k],#kOut .blk{scroll-margin-top:10px}';
  var NAV_DIAG = '.kmenu-btn{color:#e9effb}.band .kmenu{background:#14233b;border-color:#22324e;color:#e9effb}.kmenu button+button{border-top-color:#22324e}';
  var NAV = {
    multi: [['묶음 요약', '#kmSum'], ['후속 도구', '#kmAct', '#kmAct > *'], ['필지별 상세', '#kmList', '#kmList .card.kmc']],
    kakao: [['한눈 판정', '#kVd'], ['공시지가·면적', '.card[data-k="book"]'], ['토지이용계획', '.card[data-k="use"]'], ['참고 실거래가', '.card[data-k="price"]'], ['경사도', '.card[data-k="slope"]'], ['맹지·사도', '.card[data-k="meng"]'], ['지도·3D', '.card[data-k="map"]']],
    diag: [['한눈 판정', '#kVd'], ['권리분석', '.blk[data-blk="right"]'], ['위험도', '.blk[data-blk="risk"]'], ['가치분석', '.blk[data-blk="value"]']]
  };
  function nav(o) {
    var $ = o.$, btn = $('#kMenuBtn'), pan = $('#kMenuPanel'), box = $('#kOut'); if (!btn || !pan || !box) return;
    var band = btn.closest('.band'), to = [];
    var st = document.createElement('style'); st.textContent = NAV_CSS + (o.page === 'diag' ? NAV_DIAG : ''); document.head.appendChild(st);
    function seen(e) { return !!e && !e.hidden && e.getClientRects().length > 0; }
    function sections() {
      return NAV[box.querySelector('#kmBox') ? 'multi' : o.page].map(function (x) { return { t: x[0], el: box.querySelector(x[1]), has: !x[2] || !!box.querySelector(x[2]) }; })
        .filter(function (x) { return x.has && seen(x.el); });
    }
    function close(focus) {
      if (pan.hidden) return;
      pan.hidden = true; pan.innerHTML = ''; to = []; btn.setAttribute('aria-expanded', 'false');
      if (focus && !btn.hidden) btn.focus({ preventScroll: true });
    }
    function open(focus) {
      to = sections(); if (!to.length) return;
      pan.innerHTML = '';
      to.forEach(function (x) {
        var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.textContent = x.t;
        b.addEventListener('click', function () { close(true); x.el.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
        pan.appendChild(b);
      });
      pan.hidden = false; btn.setAttribute('aria-expanded', 'true');
      if (focus) pan.firstChild.focus({ preventScroll: true });
    }
    function sync() {
      var on = o.step() === 2 && sections().length > 0;
      if (!on || to.some(function (x) { return !box.contains(x.el); })) close();
      btn.hidden = !on; band.classList.toggle('kmnav', on);
    }
    btn.addEventListener('click', function (e) { if (pan.hidden) open(e.detail === 0); else close(true); });   /* 키보드로 열면 첫 항목으로 */
    pan.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0, a = pan.children; if (!d) return;
      e.preventDefault(); a[(Array.prototype.indexOf.call(a, document.activeElement) + d + a.length) % a.length].focus({ preventScroll: true });
    });
    document.addEventListener('pointerdown', function (e) { if (!pan.contains(e.target) && !btn.contains(e.target)) close(true); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(true); });
    new MutationObserver(sync).observe(o.root, { attributes: true, attributeFilter: ['data-step'] });
    new MutationObserver(sync).observe(box, { childList: true });
    sync();
  }

  w.KTS_MULTI = { attach: attach, nav: nav, read: read, readPdf: readPdf, rowsToItems: rowsToItems, areaUrl: areaUrl, MAX: MULTI_MAX };
})(window);
