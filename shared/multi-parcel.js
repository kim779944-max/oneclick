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
  var MULTI_MAX = 300, MULTI_GAP_MS = 200, RETRY_MS = 800, DOWN_STOP = 5, IMG_MAX = 5, PY = 3.305785;
  var J = w.KTS_JIBUN, V = w.KTS_VISION;
  var SAFE = '사진·스캔 PDF는 글자 인식을 위해 AI 서버로 보내며, 서버는 저장·기록하지 않고 읽은 결과만 돌려줍니다.<br>글자 레이어가 있는 PDF는 이 기기 안에서만 읽습니다.';

  /* ---------- 글 → 지번 목록 ---------- */
  /* 주소창에 자주 쓰는 꼴만 더 받아 준다: '신하리 162, 163'(본번만) · '75-70,175-232'(띄어쓰기 없음) · '75-70번지' · 끝 마침표.
     파서(640)는 그대로 두고, 앞 동·리를 번지마다 붙여 다시 물을 뿐이다. 면적·금액·층·호 앞 숫자는 건드리지 않는다. */
  var CHAIN = /([가-힣]+\d{0,2}(?:리|동|가))\s*((?:산\s*)?\d{1,5}(?:-\d{1,5})?(?:\s*[,·\/;\n]\s*(?:산\s*)?\d{1,5}(?:-\d{1,5})?)+)(?!\d|,\d{3}|\.\d|[ \t]*(?:평|㎡|m2|원|만|억|층|호|동|번|필|세|가|%)(?![가-힣]*(?:시|군|구|도)(?:\s|$)))/g;   /* 676 — 다음 줄·다음 낱말이 '가평군·원주시'로 시작해도 끝 번지를 버리지 않는다 */
  function loose(v) {
    return String(v).replace(/(\d)\s*번지(?=[\s,.]|$)/g, '$1').replace(/(\d)\.(?=\s|$)/g, '$1').replace(CHAIN, function (_, d, list) {
      return list.split(/\s*[,·\/;\n]\s*/).map(function (x) { return d + x.replace(/\s+/g, ''); }).join(', ');
    });
  }
  /* 676 — '…동·리 162' 처럼 본번만 띄어 쓴 줄. 줄 전체가 행정구역 이름 + 번지일 때만 붙인다(호수·층·금액 줄은 건드리지 않는다) */
  function glueLine(v) {
    /* 한 줄에 이어 붙은 '…리 산106 강원특별자치도 … 리 100'(PDF 글자)은 다음 주소 앞에서 줄을 나눈다 */
    v = String(v).replace(/(\d)[ \t\u00a0]+(?=(?:(?:[가-힣]+(?:도|시|군|구|읍|면)|서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)[ \t\u00a0]+)+[가-힣]+\d{0,2}(?:리|동|가)[ \t\u00a0]*(?:산\s*)?\d)/g, '$1\n');
    var L = v.split(/([\n,;])/), RX = /^(\s*(?:[가-힣]+\d{0,2}\s+)*)([가-힣]+\d{0,2}(?:리|동|가))\s+(산\s*)?(\d{1,5}(?:-\d{1,5})?)\s*[,.;]?\s*$/, seen = {};
    L.forEach(function (ln) { var m = ln.match(RX); if (m && m[1].trim()) seen[m[2]] = 1; });   /* 앞에 읍·면·시·군이 붙어 나온 적 있는 동·리만 — '관리동 101' 같은 건물 이름은 뺀다 */
    return L.map(function (ln) {
      var m = ln.match(RX);
      if (!m || !seen[m[2]] || J.level(m[2]) !== 5 || !m[1].split(/\s+/).filter(Boolean).every(function (x) { return J.level(x) || SIDO.test(x); })) return ln;
      return m[1] + m[2] + (m[3] ? '산' : '') + m[4];
    }).join('');
  }
  var SIDO = /^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)$/;
  /* 676 — 공용 파서는 60필지에서 끊는다. 끊기면 줄·토막 단위로 나눠 이어 읽고, 앞 동·리는 다음 덩어리로 넘긴다 */
  function parseAll(v, base) {
    v = J.sub(v);   /* 682 — '510-1,2' → 510-1, 510-2 (30개씩 토막 내기 전에) */
    var r = J.parse(v, base); if (!r.cut) return r.items;
    var A = [], out = [], seen = {}, s = 0, ctx = base || '';
    String(v).split(/\r?\n/).forEach(function (ln) {
      if (!J.parse(ln, 'x').cut) { A.push(ln); return; }
      var t = ln.split(/([,;|])/), c = '', n = 0;   /* 한 줄에 60개가 넘는 줄만 토막낸다 */
      t.forEach(function (x, i) { c += x; if (/^[,;|]$/.test(x) && ++n % 30 === 0) { A.push(c); c = ''; } }); if (c) A.push(c);
    });
    function part(e) { return J.parse(A.slice(s, e).join('\n'), ctx); }
    while (s < A.length) {
      var lo = s + 1, hi = Math.min(A.length, s + 400), e;
      while (lo < hi) { var mid = Math.ceil((lo + hi) / 2); if (part(mid).cut) hi = mid - 1; else lo = mid; }
      e = lo; if (e < A.length) while (e > s + 1 && !/\d/.test(A[e - 1])) e--;   /* 뒤에 남은 동·리 이름 줄은 다음 덩어리 머리로 */
      var a = part(e).items;
      a.forEach(function (x) { if (!seen[x.q]) { seen[x.q] = 1; out.push(x); } });
      if (a.length) ctx = a[a.length - 1].pre; s = e;
    }
    return out;
  }
  var lastCut = { cut: false, total: 0, max: MULTI_MAX };
  function counted(a) { lastCut = { cut: a.length > MULTI_MAX, total: a.length, max: MULTI_MAX }; if (w.KTS_MULTI) w.KTS_MULTI.lastCut = lastCut; return a; }   /* 배열은 자르지 않고 돌려준다 — 300 넘는 몫은 화면이 '이어서 조회'로 받는다 */
  function read(v) {
    v = J.sub(v);
    var a = parseAll(v, ''), b = parseAll(loose(glueLine(v)), '');
    return counted(b.length >= 2 && b.length > a.length ? b : a);
  }
  /* 676 — ?q=주소1|주소2|… : 이미 확정된 주소라 토막 그대로 쓴다. 토막마다 번지가 있을 때만 목록으로 본다 */
  /* 한 줄 입력칸은 줄바꿈을 지워 글이 붙는다(광적면효촌리) → 여러 필지면 쉼표로 잇는다. 다음 줄에 홀로 선 번지는 앞 본번을 물려받지 않게 세미콜론으로(682) */
  function oneLine(t) {
    t = String(t || '').trim(); if (!/[\r\n]/.test(t) || read(t).length < 2) return t;
    return t.replace(/[ \t]*,?[ \t]*[\r\n]+\s*(?=\d{1,4}(?![\d-]))/g, '; ').replace(/[ \t]*,?[ \t]*[\r\n]+\s*/g, ', ');
  }
  function fromQuery(q) {
    var a = String(q || '').split('|').map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(Boolean), seen = {};
    if (a.length < 2 || !a.every(function (x) { return /[가-힣]\s*(산\s*)?\d+(?:-\d+)?$/.test(x); })) return null;
    return counted(a.filter(function (x) { if (seen[x]) return false; seen[x] = 1; return true; }).map(function (x) {
      var m = x.match(/^(.*?)\s*(산\s*)?(\d+(?:-\d+)?)$/); return { q: x, jb: (m[2] ? '산 ' : '') + m[3], pre: m[1], no: m[3], jm: m[2] ? '산' : '' };
    }));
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
    var c = noNames(J.sub(text), base);
    out = parseAll(c.text, base); var alt = parseAll(loose(glueLine(c.text)), base); if (alt.length >= 2 && alt.length > out.length) out = alt;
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
    list.slice(0, MULTI_MAX).forEach(function (q) {
      var m = String(q).trim().match(/^(.*?)\s*(산\s*)?(\d+(?:-\d+)?)$/);
      if (!m) { out.push(q); last = ''; return; }
      var no = (m[2] ? '산' : '') + m[3];
      out.push(m[1] && m[1] === last && (/-/.test(no) || !/-/.test(out[out.length - 1])) ? no : (m[1] ? m[1] + ' ' : '') + no); last = m[1];
    });
    return '/area/?q=' + encodeURIComponent(out.join(', '));
  }

  function pdfPages(f, room, say) {   /* 스캔 PDF — 앞쪽만 그림으로 */
    return f.arrayBuffer().then(function (buf) {
      return w.pdfjsLib.getDocument({ data: buf, isEvalSupported: false, cMapUrl: '/rights/vendor/cmaps/', cMapPacked: true }).promise;
    }).then(function (d) {
      var n = Math.min(d.numPages, room);
      say('스캔 PDF라 앞 ' + n + '쪽만 그림으로 바꿔 읽습니다… (20~30초쯤 걸립니다)');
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

  /* =====================================================================
     676 — /gongbu/·/appraisal/ 가 같이 쓰는 한 벌: 파일 읽기 · 여러 필지 담기 칸 · 한 필지씩 조회 줄
     ===================================================================== */
  function escH(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function shortQ(q) { var a = String(q).split(' '), i = a.length - (a[a.length - 2] === '산' ? 3 : 2); return a.slice(Math.max(0, i)).join(' '); }
  function kindOf(f) {
    var n = String(f.name || '').toLowerCase();
    return f.type === 'application/pdf' || (!f.type && /\.pdf$/.test(n)) ? 'pdf' : /^image\/(jpeg|png|webp)$/.test(f.type) || (!f.type && /\.(jpe?g|png|webp)$/.test(n)) ? 'img' : '';
  }
  function readFiles(list, h, say) {   /* 사진·PDF → { list, say, err } */
    var fs = Array.prototype.slice.call(list || []), imgs = fs.filter(function (f) { return kindOf(f) === 'img'; }), pdfs = fs.filter(function (f) { return kindOf(f) === 'pdf'; });
    if (!imgs.length && !pdfs.length) return Promise.resolve({ list: [], say: '', err: '사진(JPG·PNG·WEBP) 또는 PDF만 올릴 수 있습니다' });
    var found = [], shots = [], bad = '', msg = '', b0 = '';
    if (imgs.length > IMG_MAX) { msg = '사진은 한 번에 ' + IMG_MAX + '장까지입니다 — 앞 ' + IMG_MAX + '장만 읽었습니다'; imgs = imgs.slice(0, IMG_MAX); }
    else if (imgs.length + pdfs.length < fs.length) msg = '사진(JPG·PNG·WEBP)·PDF 가 아닌 파일은 빼고 읽었습니다';
    var p = imgs.length ? V.pack(imgs).then(function (a) { shots = a; }, function () { bad = 'img'; }) : Promise.resolve();
    pdfs.forEach(function (f) {
      p = p.then(function () { say('PDF 글자를 이 기기 안에서 읽는 중…'); return w.KTS_DEED.pdfText(f); }).then(function (t) {
        t = clean(t); var z = h || zoneOf(t.split('\n')[0]), a = t.replace(/\s/g, '').length < 30 ? [] : readPdf(t, z);
        if (a.length) { found = found.concat(a); return; }
        b0 = b0 || z; var room = IMG_MAX - shots.length; if (room < 1) { msg = '사진·스캔 쪽은 합쳐서 ' + IMG_MAX + '장까지만 읽습니다'; return; }
        return pdfPages(f, room, say).then(function (s) { shots = shots.concat(s); });
      }).catch(function () { bad = bad || 'pdf'; });
    });
    return p.then(function () {
      if (!shots.length) return;
      say('사진 ' + shots.length + '장에서 지번을 읽는 중… (20~30초쯤 걸립니다)');
      return V.run(shots, h || b0).then(function (j) { found = found.concat(rowsToItems(j, h || b0)); }, function (e) { bad = e.message; });
    }).then(function () {
      var seen = {}, m = bad === 'pdf' ? 'PDF를 열지 못했습니다 — 암호가 걸렸는지 확인하거나 지번을 직접 붙여넣어 주세요' : bad ? V.say(bad) : '';
      found = found.filter(function (x) { if (seen[x.q]) return false; seen[x.q] = 1; return true; });
      return { list: found, say: [msg, found.length && m && '일부 파일은 읽지 못했습니다: ' + m].filter(Boolean).join(' · '), err: found.length ? '' : m || '파일에서 지번을 찾지 못했습니다 — 지번을 직접 붙여넣어 주세요' };
    });
  }

  /* 여러 필지 담기 칸 — o: { host, btn(단추 클래스), main(강조 단추 클래스), go(list) } */
  var PK_CSS = '.kmpk textarea{display:block;width:100%;min-height:88px;padding:10px 11px;border:1px solid var(--km-l);border-radius:8px;background:var(--km-b);color:inherit;font:inherit;font-size:16px;line-height:1.5;resize:vertical}'
    + '.kmpk .kmr{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.kmpk .kmr>*{flex:1 1 140px}.kmpk p{margin:8px 0 0;font-size:13px;line-height:1.55;color:var(--km-s)}.kmpk .w{padding:8px 10px;border-radius:8px;background:var(--km-w);color:var(--km-wt)}'
    + '.kmpk .kmtb{max-height:320px;overflow:auto;margin-top:8px;border:1px solid var(--km-l);border-radius:8px}.kmpk table{width:100%;border-collapse:collapse;font-size:13px;margin:0}.kmpk th,.kmpk td{padding:4px 8px;border:0;border-bottom:1px solid var(--km-l);text-align:left;vertical-align:middle;background:none;color:inherit}.kmpk td:first-child{width:1%;white-space:nowrap}.kmpk .kmck{display:flex;align-items:center;gap:7px;min-height:44px;font-weight:700}'
    + '.kmpk input[type=checkbox]{flex:none;width:22px;height:22px;margin:0;accent-color:var(--km-a)}.kmpk td input[type=text]{width:100%;min-width:0;min-height:44px;margin:0;padding:0 8px;border:1px solid var(--km-l);border-radius:6px;background:var(--km-b);color:inherit;font:inherit;font-size:16px}'
    + '.kmpk tr.un td{color:var(--km-wt)}.kmpk,.kmqb{--km-l:#22324e;--km-b:#0b1526;--km-s:#b9c7db;--km-a:#ff6b00;--km-w:#33290a;--km-wt:#ffd24d}'
    + '.kmqb .kmbar{height:6px;border-radius:3px;background:var(--km-l);overflow:hidden;margin:6px 0}.kmqb .kmbar i{display:block;height:100%;background:var(--km-a)}.kmqb p{margin:6px 0;font-size:13.5px;line-height:1.55}.kmqb .w{padding:8px 10px;border-radius:8px;background:var(--km-w);color:var(--km-wt)}.kmqb .w a{color:inherit}'
    + '.kmqb .kmr{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.kmqb .kmr>*{flex:1 1 130px}.kmqb ul{margin:4px 0;padding-left:18px;max-height:200px;overflow:auto;font-size:13px;line-height:1.55}';
  function css2() { if (css2.on) return; css2.on = 1; var st = document.createElement('style'); st.textContent = PK_CSS; document.head.appendChild(st); }
  function picker(o) {
    css2(); var h = o.host, rows = [], busy = false, tm = 0; h.classList.add('kmpk');
    h.innerHTML = '<label>지번 목록 붙여넣기<textarea placeholder="예: 가평군 조종면 신하리 162, 163&#10;원주시 부론면 정산리 산106, 산106-5" autocomplete="off"></textarea></label>'
      + '<div class="kmr"><button type="button" class="' + o.btn + '" data-x="img">사진으로 담기</button><button type="button" class="' + o.btn + '" data-x="pdf">PDF로 담기</button></div>'
      + '<input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden data-f="img"><input type="file" accept="application/pdf,.pdf" multiple hidden data-f="pdf">'
      + '<p>' + SAFE + '</p><p role="status" data-s></p><div data-t></div>';
    var ta = h.querySelector('textarea'), st = h.querySelector('[data-s]'), box = h.querySelector('[data-t]');
    function say(t) { st.innerHTML = t; }
    function clash(x) { return !x.pre && /^(산\s*)?\d+(-\d+)?$/.test(x.q); }
    function draw() {
      if (!rows.length) { box.innerHTML = ''; return; }
      box.innerHTML = '<div class="kmtb"><table><thead><tr><th>담기</th><th>주소 (틀리면 눌러서 고치기)</th></tr></thead><tbody>' + rows.map(function (x, i) {
        return '<tr class="' + (x.un || clash(x) ? 'un' : '') + '"><td><label class="kmck"><input type="checkbox" data-i="' + i + '"' + (x.on ? ' checked' : '') + ' aria-label="' + escH(x.q) + ' 담기">' + escH(shortQ(x.q)) + '</label></td><td><input type="text" data-i="' + i + '" value="' + escH(x.q) + '" aria-label="지번 고치기">' + (clash(x) ? '동·리 이름을 넣어 주세요' : x.un ? '읽기 어려움 — 확인 후 체크' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div><div class="kmr"><button type="button" class="' + o.main + '" data-x="go"></button><button type="button" class="' + o.btn + '" data-x="clr">목록 비우기</button></div>'; count();
    }
    function count() { var n = rows.filter(function (x) { return x.on; }).length, b = box.querySelector('[data-x=go]'); if (b) { b.textContent = n + '필지 조회'; b.disabled = !n; } }
    function put(a, t) { rows = J.sort(a).map(function (x) { return { q: x.q, pre: x.pre || '', un: !!x.un, on: !x.un && !clash(x) }; }); say('<b>' + rows.length + '필지 인식</b>' + (rows.length > MULTI_MAX ? ' — 앞 ' + MULTI_MAX + '필지부터 조회하고 나머지는 이어서 조회합니다' : '') + (t ? '<br>' + escH(t) : '')); draw(); }
    function typed() { var v = ta.value.trim(), a = v ? read(v) : []; if (!v) { rows = []; say(''); draw(); return; } if (!a.length) { rows = []; say('지번을 찾지 못했습니다 — 「동·리 + 번지」로 넣어 주세요'); draw(); return; } put(a, ''); }
    ta.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(typed, 250); });
    h.addEventListener('change', function (e) {
      var f = e.target.getAttribute('data-f'), i = e.target.getAttribute('data-i');
      if (f) {
        var a = Array.prototype.slice.call(e.target.files || []); e.target.value = ''; if (!a.length || busy) return; busy = true;
        var z = J.norm(ta.value).replace(/\s+/g, ' ').trim(); z = z && !/\d/.test(z) && J.level(z.split(' ').pop()) >= 4 ? z : '';
        say('파일을 여는 중…'); readFiles(a, z, say).then(function (r) { busy = false; if (r.err) { say(escH(r.err)); return; } put(r.list, r.say); }, function () { busy = false; say('파일을 읽지 못했습니다 — 지번을 직접 붙여넣어 주세요'); });
        return;
      }
      if (i == null) return; var x = rows[i];
      if (e.target.type === 'checkbox') { x.on = e.target.checked; count(); return; }
      var v = e.target.value.replace(/\s+/g, ' ').trim(), p = v && J.parse(glue(v), x.pre).items[0]; if (!v) { x.on = false; } else { x.q = p ? p.q : v; x.pre = p ? p.pre : v.replace(/\s*(산\s*)?\d+(-\d+)?$/, ''); x.un = false; x.on = !clash(x); } draw();
    });
    h.addEventListener('click', function (e) {
      var k = e.target.getAttribute && e.target.getAttribute('data-x'); if (!k) return;
      if (k === 'img' || k === 'pdf') h.querySelector('[data-f=' + k + ']').click();
      else if (k === 'clr') { rows = []; ta.value = ''; say(''); draw(); }
      else { var a = rows.filter(function (x) { return x.on; }); if (a.length) o.go(a); }
    });
    return { put: put };
  }

  /* 한 필지씩 조회 줄 — o: { ask(it, signal) → 결과, paint(), done() }. 오류 message 'down' 은 서버 끊김, 'why' 는 e.why 문구 */
  function queue(list, o) {
    css2(); var id = 0; list = J.sort(list);   /* 685 — 번호순 */
    function mk(x) { return { id: ++id, q: x.q, pre: x.pre || '', on: true, st: 'wait', r: null, why: '', tries: 0 }; }
    var Q = { items: list.slice(0, MULTI_MAX).map(mk), more: list.slice(MULTI_MAX), total: list.length, run: null, dn: 0, downs: 0, stopped: 0, paused: 0, gap: MULTI_GAP_MS, tk: 0, t: 0, t0: Date.now(), ms: 0, dead: 0 };
    function n(st) { return Q.items.filter(function (x) { return x.st === st; }).length; }
    Q.count = function () { return { n: Q.items.length, ok: n('ok'), fail: n('fail'), wait: n('wait') + n('busy') }; };
    function halt() { clearTimeout(Q.t); Q.t = 0; Q.tk++; if (Q.ctl) try { Q.ctl.abort(); } catch (e) { } Q.ctl = null; if (Q.run) { Q.run.st = 'wait'; Q.run = null; } }
    function pump() {
      if (Q.dead) return; if (Q.run || Q.t) { o.paint(); return; }
      var it = Q.items.filter(function (x) { return x.st === 'wait'; })[0];
      if (!it) { Q.stopped = Q.paused = 0; Q.ms = Date.now() - Q.t0; o.paint(); if (o.done) o.done(); return; }
      if (Q.stopped || Q.paused) { o.paint(); return; }
      it.st = 'busy'; Q.run = it; var tk = Q.tk; Q.ctl = w.AbortController ? new AbortController() : null; o.paint();
      Promise.resolve().then(function () { return o.ask(it, Q.ctl && Q.ctl.signal); }).then(function (r) { return { r: r }; }, function (e) { return { e: e || {} }; }).then(function (x) {
        if (Q.tk !== tk || Q.dead) return; Q.run = null; Q.ctl = null; var g = 0;
        if (x.r) { it.st = 'ok'; it.r = x.r; it.why = ''; Q.dn = 0; Q.gap = MULTI_GAP_MS; if (o.got) o.got(it); }
        else {
          var d = x.e.message !== 'why'; it.why = d ? '지도 서버 응답 없음' : x.e.why;
          if (d) { Q.downs++; Q.gap = Math.min(3200, Q.gap * 2); }
          if (d && !it.tries) { it.tries = 1; it.st = 'wait'; g = RETRY_MS; }
          else { it.st = 'fail'; Q.dn = d ? Q.dn + 1 : 0; if (Q.dn >= DOWN_STOP && Q.count().wait) { Q.paused = 1; Q.dn = 0; } }
        }
        Q.t = setTimeout(function () { Q.t = 0; pump(); }, Math.max(g, Q.gap)); o.paint();
      });
    }
    Q.go = function () { Q.stopped = Q.paused = 0; Q.dn = 0; Q.gap = MULTI_GAP_MS; pump(); };
    Q.stop = function () { halt(); Q.stopped = 1; Q.paused = 0; o.paint(); };
    Q.again = function () { Q.items.forEach(function (x) { if (x.st === 'fail') { x.st = 'wait'; x.why = ''; x.tries = 0; } }); Q.go(); };
    Q.addMore = function () { Q.items = Q.items.concat(Q.more.splice(0, MULTI_MAX).map(mk)); Q.go(); };
    Q.kill = function () { halt(); Q.dead = 1; };
    Q.click = function (e) { var b = e.target.closest && e.target.closest('[data-q]'), k = b && b.getAttribute('data-q'); if (!k || Q.dead) return false; ({ stop: Q.stop, go: Q.go, again: Q.again, more: Q.addMore }[k] || function () { })(); return true; };
    Q.html = function (btn) {   /* 진행률·중지·실패 목록 — 두 화면이 같은 문구 */
      var c = Q.count(), k = c.n - c.wait, B = function (d, t) { return '<button type="button" class="' + btn + '" data-q="' + d + '">' + t + '</button>'; }, h = '';
      if (Q.more.length) h += '<p class="w">입력 ' + Q.total + '필지 중 ' + (Q.total - Q.more.length) + '필지부터 조회합니다 — 남은 ' + Q.more.length + '필지는 이어서 조회하거나 <a href="' + escH(areaUrl(Q.more.map(function (x) { return x.q; }))) + '" target="_blank" rel="noopener">/area/ 면적그리기</a>에서 담아 보세요</p><div class="kmr">' + B('more', '이어서 조회') + '</div>';
      if (c.wait) h += '<div class="kmbar" role="progressbar" aria-valuemin="0" aria-valuemax="' + c.n + '" aria-valuenow="' + k + '"><i style="width:' + Math.round(k / c.n * 100) + '%"></i></div>';
      if (Q.paused) h += '<p class="w"><b>지도 서버 응답 없음</b> — 연달아 ' + DOWN_STOP + '필지를 받지 못해 멈췄습니다. 남은 ' + c.wait + '필지는 그대로 있습니다</p><div class="kmr">' + B('go', '계속') + B('stop', '중지') + '</div>';
      else if (Q.stopped && c.wait) h += '<p>중지했습니다 — ' + k + '/' + c.n + ' 끝남 · 남은 ' + c.wait + '필지 대기</p><div class="kmr">' + B('go', '이어서 조회') + '</div>';
      else if (c.wait) { var it = Q.run || Q.items.filter(function (x) { return x.st === 'wait'; })[0]; h += '<p role="status">조회 중 ' + (k + 1) + '/' + c.n + ' — ' + escH(it.q) + '</p><div class="kmr">' + B('stop', '중지') + '</div>'; }
      if (c.fail) h += '<p class="w">실패 ' + c.fail + '필지 — 합계에서 빠져 있습니다</p><ul>' + Q.items.filter(function (x) { return x.st === 'fail'; }).map(function (x) { return '<li><b>' + escH(shortQ(x.q)) + '</b> — ' + escH(x.why) + '</li>'; }).join('') + '</ul><div class="kmr">' + B('again', '실패 필지만 다시 조회 (' + c.fail + ')') + '</div>';
      return h;
    };
    Q.start = pump; return Q;
  }

  var CSS = '.kmbar{height:6px;border-radius:3px;background:var(--km-l);overflow:hidden;margin:4px 0 8px}.kmbar i{display:block;height:100%;background:var(--km-a)}.kmq{display:flex;gap:8px;margin:0 0 10px}.kmq .btn2{flex:1;margin:0}.kmfail{margin:4px 0 8px;padding-left:18px;font-size:13px;line-height:1.55;max-height:220px;overflow:auto}'
    + '#kakao,header{--km-l:#2a3b62;--km-b:#131c35;--km-f:#0f1730;--km-s:#9aa8c4;--km-a:#ff6b00;--km-w:#33290a;--km-wt:#ffd24d}'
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
    + '.kmsum .wide{grid-column:1/-1}'
    + '.kmtop{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:0 0 12px}.kmtop a{display:flex;align-items:center;justify-content:center;min-height:48px;margin:0;padding:6px 8px;font-size:14.5px}.kmtop .go{grid-column:1/-1;border-radius:12px;background:var(--km-a);color:#fff;font-weight:800;font-size:16px;text-decoration:none}.kmtop .km3d{grid-column:1/-1;min-height:48px;margin:0;font-size:14.5px}.kmtop p{grid-column:1/-1;margin:0;color:var(--km-s);font-size:12px;line-height:1.5}.kmact.two{grid-template-columns:repeat(2,minmax(0,1fr))}';

  var USE_ZONES = ('도시지역 제1종전용주거지역 제2종전용주거지역 제1종일반주거지역 제2종일반주거지역 제3종일반주거지역 준주거지역 중심상업지역 일반상업지역 근린상업지역 유통상업지역'
    + ' 전용공업지역 일반공업지역 준공업지역 보전녹지지역 생산녹지지역 자연녹지지역 보전관리지역 생산관리지역 계획관리지역 농림지역 자연환경보전지역').split(' ');

  /* =====================================================================
     062 — /kakao/ 전용: 6그룹 24칸 신호등 · 상세 시트 · 격자 표(가로형/세로형) · 한 장 요약
     · 칸은 이미 받은 조회 값(ctx)만으로 켠다. 여기서 새로 묻는 것은 없다(네트워크 0).
     · 못 받았거나 확인 수단이 없는 칸은 none(자료 없음) — 초록(ok)으로 바꾸지 않는다.
     ===================================================================== */
  var UI = (function () {
    var ST = { ok: '정상', info: '참고', warn: '주의', bad: '문제', none: '자료 없음' }, SY = { ok: '○', info: '□', warn: '△', bad: '✕', none: '–' };
    var GR = ['4대 공부', '지도·보기', '도로·접근', '규제·용도', '가격·시세', '권리·위험'];
    var DEF = [['land', 0, '토지대장'], ['bldg', 0, '건축물대장'], ['deed', 0, '등기부등본'], ['useplan', 0, '토지이용계획', '토지이용계획확인원'],
      ['jijeok', 1, '지적도'], ['air', 1, '항공지도'], ['view3d', 1, '3D뷰'], ['drone', 1, '드론뷰 50°'], ['sun', 1, '3D 일조권'], ['slope', 1, '경사도'],
      ['meng', 2, '맹지 여부'], ['road', 2, '도로 전면'], ['nbr', 2, '인접지 소유'],
      ['usezone', 3, '용도지역'], ['develop', 3, '개발행위 가능성'], ['forest', 3, '산지·농지 구분'], ['herit', 3, '문화재·군사'], ['water', 3, '상수원·하천'],
      ['jiga', 4, '공시지가'], ['sale', 4, '주변 실거래가'], ['level', 4, '시세 수준'], ['jeonse', 4, '전세가율'],
      ['right', 5, '선순위 권리'], ['case', 5, '사건 접수 여부']];
    /* 한 장 요약 「할 일」 — 자료 없음 칸의 실제 다음 행동 */
    var TODO = { land: '토지대장 원본에서 확인', bldg: '정부24 건축물대장에서 확인', deed: '등기부를 올리면 확인', useplan: '토지이음(eum.go.kr)에서 확인', jijeok: '지번 확인 후 다시 조회', air: '지번 확인 후 다시 조회', view3d: '주소 확인 후 다시 조회', drone: '주소 확인 후 다시 조회', sun: '주소 확인 후 다시 조회',
      slope: '경사도 정밀분석에서 확인', meng: '지적도·현장에서 도로 확인', road: '현장·지적도에서 도로 폭 확인', nbr: '접한 필지 토지대장·등기부로 소유자 확인', usezone: '토지이음(eum.go.kr)에서 확인', develop: '지자체 인허가 부서에 확인', forest: '토지이음·산지관리시스템에서 확인', herit: '토지이음(eum.go.kr)에서 확인', water: '토지이음(eum.go.kr)에서 확인',
      jiga: '부동산공시가격알리미에서 확인', sale: '국토부 실거래가 공개시스템에서 확인', level: '시세를 확인하면 비교', jeonse: '등기부·보증금·시세를 넣으면 계산', right: '등기부를 올리면 확인', 'case': '법원경매정보에서 확인' };

    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
    function num(v, d) { return Number(v).toLocaleString('ko-KR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
    function two(n) { return ('0' + n).slice(-2); }
    /* 064 — 셀 값은 전부 cell() 한 길로 나간다 : 빈 괄호 제거 + 주민번호 가림 + HTML 이스케이프 */
    function clean(s) { return String(s == null ? '' : s).replace(/[\(\（]\s*[\)\）]/g, '').replace(/\s{2,}/g, ' ').trim(); }
    function maskRRN(s) { return String(s == null ? '' : s).replace(/\b(\d{6})[-\s]?([1-4])\d{6}\b/g, '$1-$2******'); }
    function cell(v) { return esc(clean(maskRRN(v))); }
    function once(list, key) { var seen = {}; return (list || []).filter(function (x) { var k = key(x); if (seen[k]) return false; seen[k] = 1; return true; }); }
    function dedupeUses(list) { return once(list, function (x) { return x.law + '|' + x.cn + '|' + clean(x.nm).replace(/\s+/g, ''); }); }
    function movesOf(a) {   /* 토지이동 응답 → 최신순 {일자, 사유} · 같은 줄은 한 번만 */
      return once((a || []).filter(function (x) { return x.ladMvmnDe; }).sort(function (x, y) { return String(y.ladMvmnDe).localeCompare(String(x.ladMvmnDe)); })
        .map(function (x) { return { d: String(x.ladMvmnDe).trim(), t: clean(x.ladMvmnPrvonshCodeNm), k: clean(x.ladMvmnPrvonshCode) }; }), function (x) { return x.d + '|' + x.t; });
    }
    function won(v) { return num(Math.round(v)) + '원'; }
    function ar(a) { return num(a, 1) + '㎡ (' + num(a / PY, 1) + '평)'; }
    function per(v) { if (v < 100000) return num(Math.round(v)) + '원'; var k = Math.round(v / 1e3); return num(k / 10, k % 10 ? 1 : 0) + '만원'; }
    function dt(v) { return v ? Math.floor(v / 10000) + '.' + two(Math.floor(v % 10000 / 100)) + '.' + two(v % 100) : '—'; }
    function ymd() { var d = new Date(); return d.getFullYear() + '.' + two(d.getMonth() + 1) + '.' + two(d.getDate()); }
    function uniq(a) { return a.filter(function (x, i) { return x && a.indexOf(x) === i; }); }
    function sum(a, f) { return a.reduce(function (t, x) { return t + (f(x) || 0); }, 0); }
    function isZone(n) { return USE_ZONES.indexOf(String(n).replace(/\s+/g, '')) >= 0; }
    function dash(a, n) { while (a.length < n) a.push('—'); return a; }

    /* ---------- 목록형 칸의 표 데이터 : 1행 = 1필지(1동·1권리·1구역) ---------- */
    function units(c) { return c.group || c.parcels || [c]; }
    function tag(u) { return [u.dup ? '중복 — 합계 제외' : '', u.calc ? '지적도 계산' : ''].filter(Boolean); }
    function off(u, n) {   /* 실패·대기 필지도 빠뜨리지 않고 1행 */
      return u.st === 'fail' ? dash([u.no], n - 1).concat(['조회 실패(' + u.why + ')']) : u.st === 'wait' ? dash([u.no], n - 1).concat(['조회 중…']) : null;
    }
    function good(c) { return units(c).filter(function (u) { return !u.st && !u.dup; }); }
    function totals(c) {
      var g = good(c), ys = uniq(g.map(function (u) { return u.jiga ? u.gosi : ''; })).sort();
      var pn = g.filter(function (u) { return u.jiga && u.area; }).length, an = units(c).filter(function (u) { return !u.dup; }).length;   /* 710 — pn: 실제로 더한 필지 수 · miss: 공시지가를 못 받아 합계에서 빠진 필지 수 */
      return { nr: g.filter(function (u) { return !(u.jiga && u.area) && /미등재/.test(u.jigaWhy || ''); }).length, n: units(c).length, area: sum(g, function (u) { return u.area; }), jiga: sum(g, function (u) { return (u.jiga || 0) * (u.area || 0); }), yr: ys.join('·'), an: an, pn: pn, miss: an - pn };
    }
    var LIST = {
      land: function (c) {
        var t = totals(c);
        return { cols: ['지번', '지목', '면적(㎡)', '면적(평)', '공시지가(원/㎡)', '기준연도', '소유/구분', '변동일/비고'], r: [2, 3, 4], count: '총 ' + t.n + '필지',
          rows: units(c).map(function (u) { return off(u, 8) || [u.no, u.mok || '미확인', u.area ? num(u.area, 1) : '미확인', u.area ? num(u.area / PY, 1) : '미확인', u.jiga ? num(u.jiga) : '미확인', u.jiga && u.gosi || '—', '미조회', [u.moved || ''].concat(tag(u)).filter(Boolean).join(' · ') || '—']; }),
          foot: '총 ' + t.n + '필지 · 면적 합계 ' + (t.area ? ar(t.area) : '미확인') + ' · 공시지가 합계 ' + (t.jiga ? won(t.jiga) + (t.yr ? '(' + t.yr + ')' : '') + (t.miss ? ' — ' + t.an + '필지 중 ' + t.pn + '필지 합계(' + (t.nr ? t.nr + '필지 미등재' : '') + (t.miss - t.nr ? (t.nr ? ' · ' : '') + (t.miss - t.nr) + '필지 미조회' : '') + ')' : '') : '미확인') };
      },
      bldg: function (c) {
        var rows = [], n = 0, tot = 0, V = '미확인(정부24 원본)';
        units(c).forEach(function (u) {
          var o = off(u, 8); if (o) { rows.push(o); return; }
          var b = u.bldg;
          if (!b || b.miss) rows.push(dash([u.no, b ? '조회 실패' : '미조회'], 7).concat([V]));
          else if (b.list.length) b.list.forEach(function (x) {
            if (!u.dup) { n++; tot += x.area; }
            rows.push([u.no, x.dong || '—', x.purps || x.etc || '—', x.strct || '—', [x.dn ? '지하 ' + x.dn : '', x.up ? '지상 ' + x.up : ''].filter(Boolean).join('/') || '—', x.area ? num(x.area, 2) + ' (' + num(x.area / PY, 1) + '평)' : '—', /^\d{8}$/.test(x.apr) ? x.apr.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3') : '—', V]);
          });
          else if (b.raw) { if (!u.dup) n++; rows.push(dash([u.no, '건물 있음(세부 미확인)'], 7).concat([V])); }
          else rows.push(dash([u.no, '건물 없음'], 7).concat([V]));
        });
        return { cols: ['지번', '동/명칭', '주용도', '구조', '층수(지하/지상)', '연면적(㎡/평)', '사용승인', '위반 여부'], r: [5], count: '총 ' + units(c).length + '필지 · 건물 ' + n + '동', rows: rows,
          foot: '총 ' + units(c).length + '필지 · 건물 ' + n + '동 · 연면적 합계 ' + (tot ? num(tot, 2) + '㎡ (' + num(tot / PY, 1) + '평)' : n ? '미확인' : '0㎡') };
      },
      useplan: function (c) {
        var rows = [], k = {}, all = 0;
        units(c).forEach(function (u) {
          var o = off(u, 5); if (o) { rows.push(o); return; }
          var L = dedupeUses(u.use);
          if (!L.length) rows.push([u.no, '—', '—', '자료 없음', u.useMiss ? '조회 실패' : '응답 없음']);
          L.forEach(function (x) { if (!u.dup) { all++; k[x.law] = (k[x.law] || 0) + 1; k[x.cn] = (k[x.cn] || 0) + 1; } rows.push([u.no, x.law, x.cn, x.nm, u.dup ? '중복 — 합계 제외' : '—']); });
        });
        return { cols: ['지번', '법률 구분', '포함·저촉·접함', '구역·지구 명칭', '비고'], count: '총 ' + all + '건', rows: rows,
          foot: '구역 ' + all + '개 (국토법 ' + (k['국토법'] || 0) + ' · 기타법률 ' + (k['기타법률'] || 0) + ') · 포함 ' + (k['포함'] || 0) + ' · 저촉 ' + (k['저촉'] || 0) + ' · 접함 ' + (k['접함'] || 0) };
      },
      usezone: function (c) {
        return { cols: ['지번', '용도지역', '허가·관리구역', '그 밖의 구역'], count: '총 ' + units(c).length + '필지',
          rows: units(c).map(function (u) {
            var o = off(u, 4); if (o) return o;
            var L = u.use || [], none = u.useMiss ? '미확인' : L.length ? '—' : '자료 없음';
            function j(f) { return uniq(L.filter(f).map(function (x) { return x.nm + (x.cn === '포함' ? '' : '(' + x.cn + ')'); })).join(', ') || none; }
            function uq(x) { return x.law === '국토법' && (x.cn === '포함' || x.cn === '저촉'); }   /* 저촉도 제 칸에 — (저촉) 표시는 붙는다 */
            return [u.no, j(function (x) { return uq(x) && isZone(x.nm); }), j(function (x) { return uq(x) && !isZone(x.nm); }), j(function (x) { return !uq(x); })];
          }), foot: '총 ' + units(c).length + '필지' };
      },
      jiga: function (c) {
        var t = totals(c);
        return { cols: ['지번', '공시지가(원/㎡)', '기준연도', '면적(㎡)', '면적(평)', '공시지가 합계(원)', '비고'], r: [1, 3, 4, 5], count: '총 ' + t.n + '필지',
          rows: units(c).map(function (u) { return off(u, 7) || [u.no, u.jiga ? num(u.jiga) : '미확인', u.jiga && u.gosi || '—', u.area ? num(u.area, 1) : '미확인', u.area ? num(u.area / PY, 1) : '미확인', u.jiga && u.area ? num(Math.round(u.jiga * u.area)) : '미확인', tag(u).join(' · ') || '—']; }),
          foot: '총 ' + t.n + '필지 · 공시지가 합계 ' + (t.jiga ? won(t.jiga) + (t.yr ? ' (' + t.yr + ')' : '') : '미확인') };
      },
      sale: function (c) {
        var cols = ['지번/대상', '구분', '거래 수', '㎡당 중위(원)', '추정 시세(원)', '기간', '비고'];
        if (c.mode === 'multi') return { cols: cols, r: [2, 3, 4], count: '총 ' + units(c).length + '필지', rows: units(c).map(function (u) { return off(u, 7) || dash([u.no], 6).concat(['미조회 — 전체 진단에서']); }), foot: '대상 ' + units(c).length + ' · 거래 합계 미조회' };
        var p = c.price;
        return { cols: cols, r: [2, 3, 4], count: p ? '거래 ' + p.n + '건' : '거래 자료 없음', rows: [p ? [c.no, (p.ho ? '집합상가' : p.kind) + ' 매매', num(p.n), num(Math.round(p.perM)), num(Math.round(p.sale)), c.span || '최근 6개월', p.where + (p.basis ? ' · 보정 단가' : '')] : [c.no, c.kind || '—', '—', '—', '—', c.span || '—', '자료 없음 — ' + (c.saleWhy || '시세를 받지 못했습니다')]],
          foot: '대상 1 · 거래 합계 ' + (p ? num(p.n) + '건' : '자료 없음') };
      },
      deed: function (c, only) {
        if (c.mode === 'multi') return { cols: ['지번', '등기부', '비고'], count: '총 ' + units(c).length + '필지', rows: units(c).map(function (u) { return [u.no, '등기부 미업로드', '등기부 필요 — 자료 없음']; }), foot: '총 ' + units(c).length + '필지 · 등기부 미업로드' };
        var cols = ['구분', '권리 종류', '내용(금액)', '일자', '비고'], R = c.deed;
        if (!R) return { cols: cols, r: [], count: '등기부 없음', rows: [['—', '등기부 미업로드', '—', '—', '등기부 필요 — 자료 없음']], foot: only ? '을구 권리 미확인' : '근저당·압류·임차권 미확인' };
        var rows = [], eul = 0;
        if (!only) rows.push(['갑구', '소유권', [c.owner || '소유자 미확인', R.cause].filter(Boolean).join(' · '), dt(R.ownDate), '—']);
        (R.seize || []).forEach(function (x) { rows.push(['갑구', x, '금액 미확인', '—', '처분 제한']); });
        if (R.auction) rows.push(['갑구', R.auction, '—', '—', '경매 절차 시작']);
        (R.other || []).forEach(function (x) { if (/신탁|가등기/.test(x) || x === '예고등기') rows.push(['갑구', x, '—', '—', '원문 확인']); });
        (R.mort || []).forEach(function (m) { eul++; rows.push(['을구', '근저당권', m.won ? '채권최고액 ' + won(m.won) : '채권최고액 미확인', dt(m.date), m.hist && m.hist.length > 1 ? '설정 ' + won(m.hist[0]) + '에서 변경' : '—']); });
        (R.lease || []).forEach(function (m) { eul++; rows.push(['을구', m.kind, m.won ? '보증금 ' + won(m.won) : '금액 미확인', dt(m.date), '—']); });
        (R.other || []).forEach(function (x) { if (/전세권|지상권|지역권/.test(x) || (x === '임차권' && !(R.lease || []).length)) { eul++; rows.push(['을구', x, '금액 미확인', '—', '원문 확인']); } });
        if (R.tax) rows.push(['—', '국세·지방세 문구', R.tax + '곳', '—', '원문 확인']);
        if (only && !rows.length) rows.push(['을구', unread(R) ? '미확인' : '읽은 범위에 없음', '—', '—', unread(R) ? '요약 포함본 필요' : '—']);
        return { cols: cols, r: [], count: '총 ' + rows.length + '건', rows: rows,
          foot: only ? '을구 권리 ' + eul + '건' + (rows.length > eul && (R.seize.length || R.auction || R.other.length) ? ' · 갑구 제한 포함' : '') : '근저당 ' + R.mort.length + '건 채권최고액 합계 ' + (R.mortNa ? '미확인' : won(R.mortSum)) + ' · 압류·가압류 ' + R.seize.filter(function (x) { return /압류/.test(x); }).length + '건 · 임차권 ' + ((R.lease || []).length || R.other.filter(function (x) { return x === '임차권'; }).length) + '건' };
      }
    };
    function unread(R) { return !!R.mortNa && !R.mort.length; }   /* 요약 없는 본문에서 근저당을 못 읽음 — '없음'이라 하지 않는다 */
    function serious(R, tax) {   /* 등기부에서 바로 문제로 보는 것 */
      var o = {}, a = [];
      function p(k) { o[k] = (o[k] || 0) + 1; }
      (R.seize || []).forEach(p); (R.other || []).forEach(function (x) { if (/신탁|가등기|예고등기/.test(x) || (x === '임차권' && !(R.lease || []).length)) p(x); });
      (R.lease || []).forEach(function (x) { p(x.kind); }); if (R.auction) p(R.auction); if (tax && R.tax) p('국세·지방세');
      Object.keys(o).forEach(function (k) { a.push(k + ' ' + o[k] + '건'); });
      return a;
    }

    /* =====================================================================
       064 — 01~04 공문서 양식(실물 틀). 값은 이미 받은 응답만, 없는 칸은 '-'·'미조회'.
       · 자료가 온 대장만 양식을 그린다. 없으면 한 줄(없음 / 자료 없음(미조회)).
       · 증명 문구·관인·가짜 번호는 넣지 않는다. 하단은 FOOT 한 줄뿐.
       ===================================================================== */
    var FOOT = '자료 출처 : 국토교통부 공공데이터 · 참고용 (법적 효력 없음 · 원본은 정부24/세움터)', NOQ = '미조회 (정부24·등기부 원본 확인)', NA = '자료 없음(미조회)';
    var BLD_EXCL_PP = 2, BLD_COMM_PP = 4, BLD_EUL_PP = 12, HO_ALL_MAX = 40, HO = {}, SHOT_MAX = 8, OWN_NOTE = '올린 등기부 기준 · 주소·지분·등록번호는 원본 확인';
    function tr(a) { return '<tr>' + a.join('') + '</tr>'; }
    function td(v, o) { o = o || {}; return '<' + (o.h ? 'th' : 'td') + (o.h && !o.rs ? ' scope="' + (o.h === 'r' ? 'row' : 'col') + '"' : '') + (o.c ? ' class="' + o.c + '"' : '') + (o.s > 1 ? ' colspan="' + o.s + '"' : '') + (o.rs > 1 ? ' rowspan="' + o.rs + '"' : '') + '>' + cell(v) + '</' + (o.h ? 'th' : 'td') + '>'; }
    function th(v, s, rs) { return td(v, { h: 'c', s: s, rs: rs }); }
    function tl(v, s) { return td(v, { h: 'r', s: s }); }
    function end(n, t) { return tr([td(t, { s: n, c: 'end' })]); }
    function fil(cols) { return '<div class="kfil" style="grid-template-columns:' + cols.map(function (x) { return 'minmax(0,' + x + 'fr)'; }).join(' ') + '" aria-hidden="true">' + new Array(cols.length + 1).join('<i></i>') + '</div>'; }   /* 이하여백 아래 — 세로줄만 이어진 빈 칸으로 종이 끝까지 채운다(실물처럼) */
    function table(cls, cols, body, head) { return '<table class="' + cls + '"><colgroup>' + cols.map(function (w0) { return '<col style="width:' + w0 + '%">'; }).join('') + '</colgroup>' + (head ? '<thead>' + head + '</thead>' : '') + '<tbody>' + body + '</tbody></table>'; }
    function kdate(v) { var m = String(v || '').trim(); return /^\d{8}$/.test(m) && +m ? m.slice(0, 4) + '년 ' + m.slice(4, 6) + '월 ' + m.slice(6) + '일' : m && +m !== 0 ? m : '-'; }
    function hms(t) { if (!t) return '-'; var d = new Date(t); return two(d.getHours()) + ':' + two(d.getMinutes()) + ':' + two(d.getSeconds()); }
    function jibunOf(u, c) { return (String(u.st || u.mode === 'multi' ? u.addr || u.no : '').match(/(?:산\s*)?\d+(?:-\d+)?\s*$/) || [''])[0].trim().replace(/^산\s*/, '산 ') || u.no || c.no || '-'; }
    function siteOf(u, c) { return clean(u.lad && u.lad.ldCodeNm) || String(u.addr || c.addr || '').replace(/\s*(?:산\s*)?\d+(?:-\d+)?(?:\s*외\s*\d+필지)?\s*$/, '') || '-'; }
    function sanOf(u, c) {   /* 응답이 대장 구분을 주면 그 값, 아니면 지목·지번으로 */
      var g = String(u.lad && u.lad.regstrSeCodeNm || ''); if (/^(토지|임야)대장$/.test(g)) return g === '임야대장';
      return /^임/.test(String(u.mok || '')) || /^산/.test(jibunOf(u, c));
    }
    function years(u) {   /* 연도별 공시지가 — 연도 중복은 최신 공시일 1건, 최신 7개년 */
      var a = once((u.chars || []).filter(function (x) { return +x.pblntfPclnd > 0 && x.stdrYear; }).slice().sort(function (p, q) { return String(q.stdrYear).localeCompare(String(p.stdrYear)) || String(q.pblntfDe || '').localeCompare(String(p.pblntfDe || '')); }), function (x) { return String(x.stdrYear); })
        .map(function (x) { var y = String(x.pblntfDe || '').trim(); return { y: +x.stdrYear, m: +x.stdrMt || 0, d: y ? kdate(y) : x.stdrYear + '년 (기준일 -)', v: +x.pblntfPclnd }; });
      if (u.jiga > 0 && (!a.length || +u.gosi > a[0].y)) a.unshift({ y: +u.gosi || 0, d: u.gosi ? u.gosi + '년 (기준일 -)' : '-', v: u.jiga });   /* 18 공시지가와 같은 최신 값 */
      return { list: a.slice(0, 7), more: a.length > 7 };
    }
    function zonesIn(u) {   /* 국토법 용도지역 — 정본처럼 '저촉'도 인정한다. '포함'이 먼저, '접함'(이웃 땅)은 뺀다 */
      var L = (u.use || []).filter(function (x) { return x.law === '국토법' && isZone(x.nm); }), f = function (cn) { return L.filter(function (x) { return x.cn === cn; }).map(function (x) { return x.nm; }); };
      return uniq(f('포함').concat(f('저촉')));
    }
    function zoneNames(u) { return zonesIn(u).join(' · ') || '미확인'; }
    function ownerOf(u, c, i) { var R = !i && c.mode !== 'multi' && c.deed; return R ? { date: kdate(R.ownDate), cause: clean(R.cause) || '-', name: c.owner || '-' } : null; }
    function waitOr(u, c, w0) { return u.st === 'fail' ? NA + (u.why ? ' — ' + u.why : '') : u.st === 'wait' || (c.mode !== 'multi' && w0) ? '조회 중…' : ''; }

    var DOC = {
      land: function (u, c, i) {
        var t = sanOf(u, c) ? '임야대장' : '토지대장', w0 = waitOr(u, c, c.wait.book), L = u.lad;
        if (w0) return { none: w0 };
        if (!L || u.ladMiss) return { none: NA + ' — 정부24 ' + t + ' 원본 확인' };
        if (!Object.keys(L).length) return { none: t + ' 없음' };
        return { u: u, title: t, no: jibunOf(u, c), site: siteOf(u, c), own: ownerOf(u, c, i), at: u.at || c.at };
      },
      bldg: function (u, c, i) {
        var b = u.bldg, w0 = waitOr(u, c, c.wait.book); if (w0) return { none: w0 };
        if (!b || b.miss) return { none: NA + ' — 정부24·세움터 원본 확인' };
        if (!b.list.length) return { none: b.raw ? NA + ' — 지도에는 건물이 있으나 건축물대장 응답 없음 · 정부24·세움터 원본 확인' : '건축물대장 없음' };
        if (u.expoWait) return { none: '전유부·공용부분 조회 중…' };
        if (u.tops) {   /* 822 — 집합건물: 고른 동의 표제부(tops = 대장번호들) + 고른 호의 전유부(expos) */
          var o8 = [], L8 = b.list; u.tops.forEach(function (id) { var x = L8.filter(function (q) { return q.id === id; })[0]; if (x) o8 = o8.concat(DOC.bldg(Object.assign({}, u, { tops: null, expos: [], bldg: Object.assign({}, b, { list: [x].concat(L8.filter(function (q) { return q !== x; })) }) }), c, i)); });
          if ((u.expos || []).length) o8 = o8.concat(DOC.bldg(Object.assign({}, u, { tops: null }), c, i));
          if (o8.length) return o8;
        }
        function nat(p, q) { return String(p || '').localeCompare(String(q || ''), 'ko', { numeric: true }); }
        function fl(x) { return clean(x.flrNoNm) || (+x.flrNo ? x.flrNo + '층' : ''); }   /* 822 — 층이 없는 공용부분에 '0' 이 찍히던 것 */
        var E = (u.expos || []).slice().sort(function (p, q) { return nat(p.dongNm, q.dongNm) || (/^지/.test(fl(q)) - /^지/.test(fl(p))) || nat(fl(p), fl(q)) || nat(p.hoNm, q.hoNm) || nat(p.mainPurpsCdNm, q.mainPurpsCdNm); });
        var hos = uniq(E.filter(function (x) { return String(x.exposPubuseGbCd) === '1'; }).map(function (x) { return clean(clean(x.dongNm) + ' ' + clean(x.hoNm)); })), dongs = uniq(E.map(function (x) { return clean(x.dongNm); }));
        function row(x) {   /* 실물 표기 — 구분은 주/부, 구조·용도는 대장에 적힌 상세 표기를 먼저 */
          var g = clean(x.mainAtchGbCdNm).charAt(0);
          return [/[주부]/.test(g) ? g : clean(x.exposPubuseGbCdNm) || '-', fl(x) || '-', clean(x.etcStrct) || clean(x.strctCdNm) || '-', clean(x.etcPurps) || clean(x.mainPurpsCdNm) || '-', +x.area ? (+x.area).toLocaleString('en-US', { maximumFractionDigits: 2 }) : '-'];
        }
        function hoKey(x) { return clean(clean(x.dongNm) + ' ' + clean(x.hoNm)); }
        function of(gb, ho) { return E.filter(function (x) { var k = hoKey(x); return String(x.exposPubuseGbCd) === gb && (!ho || k === ho || (gb === '2' && !k)); }).map(row); }
        var HH = !i && hoHit(c); HH = HH && HH.st === 'ok' ? HH.g : null;   /* 778 — 주소에 적힌 동·호의 대장을 낸다. 예전엔 목록 첫 호가 나올 수 있었다 */
        var B = (HH && HH.dong && b.list.filter(function (x) { return dongN(x.dong) && dongN(x.dong) === dongN(HH.dong); })[0]) || b.list[0], jip = hos.length || b.list.some(function (x) { return x.gb === '집합' || x.gb === '2'; }), many = hos.length > 1, all = many && hos.length <= HO_ALL_MAX;
        var sel = many ? (hos.indexOf(HO[u.pnu]) >= 0 || (all && HO[u.pnu] === '*') ? HO[u.pnu] : HH && hos.indexOf(HH.key) >= 0 ? HH.key : hos[0]) : hos[0] || '';
        var plat = String(B.plat || siteOf(u, c)).replace(/\s*(?:산\s*)?\d+(?:-\d+)?\s*(?:번지)?(?:\s*외)?\s*$/, '');
        return (sel === '*' ? hos : [sel]).map(function (ho, k) {   /* 실물처럼 호별 1벌 */
          var ex = of('1', ho), co = of('2', ho), miss = '', has = ex.length > 0, one = E.filter(function (x) { return ho && hoKey(x) === ho; })[0] || E[0] || {};
          var Bk = (clean(one.dongNm) && b.list.filter(function (x) { return clean(x.dong) === clean(one.dongNm) || (dongN(x.dong) && dongN(x.dong) === dongN(one.dongNm)); })[0]) || B;
          if (!has && jip) miss = '전유부 자료 없음(미조회)';
          else if (!has) ex = b.list.map(function (x) { return ['-', [x.dn ? '지하 ' + x.dn : '', x.up ? '지상 ' + x.up : ''].filter(Boolean).join('/') || '-', x.strct || '-', (b.list.length > 1 && x.dong ? x.dong + ' · ' : '') + (x.purps || x.etc || '-'), x.area ? num(x.area, 2) : '-']; });
          var gn = Math.max(1, Math.ceil(ex.length / BLD_EXCL_PP), has ? 0 : Math.ceil(co.length / BLD_COMM_PP)), en = has ? Math.max(1, Math.ceil((co.length - gn * BLD_COMM_PP) / BLD_EUL_PP)) : 0;
          return { u: u, title: has ? '집합건축물대장(전유부)' : jip ? '집합건축물대장(표제부, 갑)' : '일반건축물대장(갑)', jip: !!jip, no: jibunOf(u, c), own: ownerOf(u, c, i), ex: ex, co: co, miss: miss, gn: gn, n: gn + en,
            hos: many && !k ? hos : null, sel: sel, all: all, id: has ? one.mgmBldrgstPk || B.id || '-' : B.id || one.mgmBldrgstPk || '-', name: Bk.bld && Bk.dong && Bk.bld !== Bk.dong ? Bk.bld + ' ' + Bk.dong : Bk.dong || Bk.bld || '', ho: ho,
            plat: plat || '-', lot: jibunOf(u, c) + (B.bylot > 0 ? ' 외 ' + B.bylot + '필지' : ''), road: B.road || '-',
            spec: Bk, list: b.list, flrs: (c.flrs || []).filter(function (x) { return !B.id || !x.mgmBldrgstPk || String(x.mgmBldrgstPk) === String(B.id); }),
            zones: (u.use || []).filter(function (x) { return x.law === '국토법' && x.cn !== '접함'; }) };   /* bylotCnt = 외필지수(대표 지번 밖의 필지 수) */
        });
      },
      deed: function (u, c) {
        var R = c.mode !== 'multi' && c.deed; if (!R) return { none: '등기부 필요 — 등기부 PDF를 올리면 이 양식으로 채워집니다' };
        var gap0 = [], eul = [], n = 0, D8 = function (v) { return v ? dt(v) : ''; };
        if (c.owner || R.cause || R.ownDate) gap0.push([/보존/.test(R.cause) ? '소유권보존' : '소유권이전', '-', clean(clean(R.cause) + ' ' + D8(R.causeDate || R.ownDate)) || '-', c.owner || '소유자 미확인']);
        (R.seize || []).forEach(function (x) { gap0.push([x, '-', '-', '처분 제한']); });
        if (R.auction) gap0.push([R.auction, '-', '-', '경매 절차 시작']);
        (R.other || []).forEach(function (x) { if (/신탁|가등기|예고등기/.test(x)) gap0.push([x, '-', '-', '원문 확인']); });
        (R.mort || []).forEach(function (m) { n++; eul.push(['근저당권설정', '-', D8(m.date) || '-', (m.won ? '채권최고액 ' + won(m.won) : '채권최고액 미확인') + (m.hist && m.hist.length > 1 ? ' (설정 ' + won(m.hist[0]) + '에서 변경)' : '')]); });
        (R.lease || []).forEach(function (m) { n++; eul.push([m.kind, '-', D8(m.date) || '-', m.won ? '보증금 ' + won(m.won) : '금액 미확인']); });
        (R.other || []).forEach(function (x) { if (/전세권|지상권|지역권/.test(x) || (x === '임차권' && !(R.lease || []).length)) { n++; eul.push([x, '-', '-', '금액 미확인 · 원문 확인']); } });
        if (R.tax) eul.push(['국세·지방세 문구', '-', '-', R.tax + '곳 · 원문 확인']);
        return { title: '등기사항전부증명서', no: jibunOf(u, c), site: siteOf(u, c), bl: (c.bldg && c.bldg.list || []).map(function (x) { return [x.dong, x.purps || x.etc, x.strct, [x.up ? '지상' + x.up : '', x.dn ? '지하' + x.dn : ''].filter(Boolean).join('/'), x.area ? '연면적 ' + num(x.area, 2) + '㎡' : ''].filter(Boolean).join(' · '); }), gap: gap0, eul: eul,
          foot: '을구 권리 ' + n + '건 · 근저당 ' + (R.mort || []).length + '건 채권최고액 합계 ' + (R.mortNa ? '미확인' : won(R.mortSum || 0)) + ' · 압류·가압류 ' + (R.seize || []).filter(function (x) { return /압류/.test(x); }).length + '건 · 임차권 ' + ((R.lease || []).length || (R.other || []).filter(function (x) { return x === '임차권'; }).length) + '건' + (unread(R) ? ' · 근저당은 읽지 못했습니다(요약 포함본 필요)' : '') };
      },
      useplan: function (u, c, i) {
        var w0 = waitOr(u, c, c.wait.use), L = dedupeUses(u.use); if (w0) return { none: w0 };
        if (!L.length) return { none: (u.useMiss ? NA : '자료 없음') + ' — 토지이음(eum.go.kr)에서 확인하세요.' };
        var z = [[], [], []];
        L.forEach(function (x) { if (x.law === '국토법') z[isZone(x.nm) ? 0 : /지구$/.test(clean(x.nm)) ? 1 : 2].push(clean(x.nm) + (x.cn === '포함' ? '' : ' (' + x.cn + ')')); });
        return { u: u, title: '토지이용계획확인서', rings: u.rings || (c.mode !== 'multi' && !i ? c.rings : null), around: c.around || [], mapImg: /^(data:image\/|blob:)/.test(u.planImg || '') ? u.planImg : '', mapScale: +u.planScale || 0, mapLegend: u.planLegend || null, uses: L, no: jibunOf(u, c), site: siteOf(u, c), z: z, etc: L.filter(function (x) { return x.law !== '국토법'; }) };   /* 698 — 묶음 확인도면에도 같은 묶음 다른 필지 경계를 함께 */
      },
      jijeok: function (u, c, i) {   /* 698 별도 선택 — 지적도·임야도 원본 틀 쪽. 기본 합본에는 넣지 않는다 */
        var san = sanOf(u, c);
        return { u: u, title: san ? '임야도' : '지적도', san: san, rings: u.rings || (c.mode !== 'multi' && !i ? c.rings : null), around: c.around || [], mapImg: /^(data:image\/|blob:)/.test(u.jijeokImg || '') ? u.jijeokImg : '', no: jibunOf(u, c), site: siteOf(u, c), scale: clean((u.lad || {}).ladFrtlScNm), outScale: +u.jijeokScale || 0, at: u.at || c.at };
      },
      air: function (u, c, i) {   /* 700 — 06 항공지도: 실제 항공(위성) 그림에 필지 경계·지번을 겹친 쪽 */
        return { u: u, title: '항공지도', rings: u.rings || (c.mode !== 'multi' && !i ? c.rings : null), around: c.around || [], mapImg: /^(data:image\/|blob:)/.test(u.airImg || '') ? u.airImg : '', no: jibunOf(u, c), site: siteOf(u, c), at: u.at || c.at };
      }
    };
    function docOf(key, c) {   /* 시트를 열 때만 계산한다 */
      var m = null, v = -1; return { kind: key, forms: function () {
        if (m && v === HO.v) return m;   /* 호를 바꾸면 다시 만든다 */
        v = HO.v; m = []; var L = key === 'deed' && c.mode !== 'multi' ? [c] : units(c), seenB = {};
        L.forEach(function (u, i) { [].concat(DOC[key](u, c, i)).forEach(function (f, k) {
          if (key === 'bldg' && !f.none) {   /* 714후속2 — 실제 합본 경로(docOf→docHTML)에서 같은 건축물 쪽은 한 번만. 필지마다 조회된 동 목록 구성이 달라도 대표 건축물 관리번호(f.id)가 같으면 같은 쪽이다(어유지리 53-10·53-17·53-18 중복 원인) */
            var bk = f.id && f.id !== '-' ? 'id:' + f.id + '#' + clean(f.ho || '')
              : 'spec:' + [clean(f.plat || ''), clean(f.lot || ''), clean(f.name || ''), clean(f.ho || ''), (f.spec && f.spec.area) || '', (f.spec && f.spec.up) || '', (f.spec && f.spec.dn) || ''].join('|');
            if (seenB[bk]) return; seenB[bk] = 1;
          }
          f.jb = jibunOf(u, c); f.ui = c.ui || i + 1; f.un = c.un || L.length;   /* 796 — 한 필지씩 그려도 전체 번호를 지킨다 */  f.first = !k; m.push(f); }); });
        return m;
      } };
    }

    /* 745 (대표님 지시) — 직인 자리에는 빨간 '참고용' 도장. 관청 이름·관인 모양·발급번호·문서확인번호·바코드는 만들지 않는다 */
    var STAMP = '<span class="kst"><b>열람용</b></span>';
    /* 752 — 아래 까만 띠: 관청 위조방지 바코드를 흉내 내지 않고, 찍으면 이 땅이 다시 열리는 우리 QR */
    function qrPng(q) {   /* 803 — 같은 그림(칸 8점·여백 16점)을 캔버스로. 예전 방식은 한 장에 12ms 라 180필지면 2초 멈췄다 */
      try { var n = q.getModuleCount(), c = document.createElement('canvas'), x = c.getContext('2d'), r, k; c.width = c.height = n * 8 + 32; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000'; for (r = 0; r < n; r++) for (k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(16 + k * 8, 16 + r * 8, 8, 8); return c.toDataURL('image/png'); } catch (e) { return q.createDataURL(8, 16); }
    }
    function band(f) {
      var pn = String((f && f.u && f.u.pnu) || ''); if (!window.qrcode || !/^\d{19}$/.test(pn)) return '';
      try {
        var q = window.qrcode(0, 'M'); q.addData((/^siya-/.test(location.hostname) ? location.origin : 'https://autooneclick.com') + '/kakao/?hanbang=1&pnu=' + pn); q.make();
        return '<div class="kqr"><img alt="" src="' + qrPng(q) + '"><div><b>폰으로 찍으면 이 땅이 바로 열립니다</b><span>최신 자료로 다시 조회합니다</span></div><strong>www.autooneclick.com</strong></div>';
      } catch (e) { return ''; }
    }
    function made(nm) { return '<div class="kmk"><p>' + '국토교통부 공공데이터로 만든 ' + nm + ' 열람용입니다.</p><p>' + ymd().replace(/(\d+)\.(\d+)\.(\d+)/, '$1년 $2월 $3일') + '</p>' + STAMP + '</div>'; }

    /* ---------- 양식 그리기 ---------- */
    function ownRows(o) {   /* 소유자란 — 자동 조회엔 소유자가 없다. 등기부를 올렸을 때만 읽은 값 */
      return tr([td(o ? o.date : '-'), td(o ? '' : NOQ, { s: 2, c: o ? '' : 'nq' })]) + tr([td(o ? o.cause : '-'), td(o ? o.name : ''), td('')]);
    }
    /* 065 — 01 가로형: 실물 토지대장 사진의 칸 배치 그대로(굵은 바깥틀 · 옅은 안줄 · 두 줄 한 벌 · 공시지가 7칸 + 용도지역 등).
       사진의 발급번호·발급자·증명 문구·관인·수입증지 자리는 만들지 않고 조회번호·구분·참고용 안내로 둔다. */
    function kday(v) { var m = String(v || '').match(/^(\d{4})\D*(\d{2})\D*(\d{2})$/); return m ? m[1] + '년' + +m[2] + '월' + +m[3] + '일' : clean(v) || '-'; }
    function yday(x) { return x.y ? x.y + '년' + (x.m ? x.m + '월1일' : '') : '-'; }   /* 기준일 = 기준연도·기준월 1일(공시일 아님) */
    function code(k) { k = clean(k); return /^\d{1,2}$/.test(k) ? '(' + two(+k) + ')' : ''; }
    /* 651 — 한 장 용량 = 4벌. 넘치면 글자를 줄이지 않고 쪽을 나눈다 */
    function landSlots(u) { return Math.max(4, Math.max(1, Math.min(8, (u.moves || []).length)) + 1); }
    function landParts(u) { return Math.ceil(landSlots(u) / 4); }
    function landSheet(f, u, L, mv, y, E, pg, one) {   /* 698 별도 선택 — 원본 한 쪽판: 기존 2쪽은 그대로 두고 고를 때만 필지당 한 쪽(토지표시·소유자·등급·공시지가 한 장) */
      var slots = landSlots(u), parts = one ? 1 : landParts(u), last = one || pg >= parts;
      var pnu = /^\d{19}$/.test(u.pnu || '') ? u.pnu.slice(0, 10) + '-' + u.pnu.slice(10, 15) + '-' + u.pnu.slice(15) : u.pnu || '-', o = f.own, im = f.title === '임야대장', day = function (d) { return im ? kdate(String(d).replace(/\D/g, '')) : kday(d); }, i, body = '', a = [], b = [], c0 = [], d = [];
      function v(x, s) { return td(x, { c: 'v', s: s }); }
      var A = table('', [19.5, 37.5, 19, 24], tr([tl('고유번호'), v(pnu, 3)]) + tr([tl('토지소재'), v(f.site, 3)]) + tr([tl('지 번'), v(f.no), tl('축 척'), v(clean(L.ladFrtlScNm).replace(/^(\d+)$/, '1:$1') || '-')]));
      var B = table('', [19.5, 22, 19.5, 39], tr([tl('도면번호'), v(L.dwgNo || '-'), tl('조회번호'), v('***************')]) + tr([tl('장번호'), td(parts > 1 ? parts + ' - ' + pg : '1 - 1'), tl('처리시각'), v(f.at ? hms(f.at).replace(/^(\d+):(\d+):(\d+)$/, '$1시 $2분 $3초') : '-')]) + tr([tl('비 고'), v(+L.cnrsPsnCo > 0 ? '공유 외' + +L.cnrsPsnCo + '인' : ''), tl('구 분'), v('1차 참고용')]));
      var M = mv.slice(0, 8), n = Math.max(1, M.length);   /* 한 벌 = 두 줄 · 기존은 쪽마다 4벌, 한 쪽판은 전부 한 장 */
      for (i = one ? 0 : (pg - 1) * 4; i < (one ? slots : pg * 4); i++) {
        var m = M[i];
        body += tr([td(i ? '' : clean(code(L.lndcgrCode) + '\n' + (u.mok || '미확인')), { rs: 2 }), td(i ? '' : u.area ? '*' + num(u.area, 2).replace(/\.?0+$/, '') + '*' : '미확인', { rs: 2, c: 'r' }), td(m ? code(m.k) + day(m.d) + '\n' + (m.t || '-') : i === n ? E : i ? '' : '-', { rs: 2, c: 'v' }),
          v(i ? '' : o ? (im ? o.date : o.date.replace(/ 0?/g, '')) : '-'), v(i === 1 ? E : i ? '' : o ? '' : NOQ, 2)])
          + tr([v(i ? '' : o ? o.cause : '-'), v(i ? '' : o ? o.name : ''), v('')]);
      }
      var Y = y.slice().reverse();   /* 실물처럼 옛 해 → 최근 해 */
      for (i = 0; i < 8; i++) { a.push(td('-')); b.push(td('-')); if (i < 7) { c0.push(td(Y[i] ? yday(Y[i]) : '')); d.push(td(Y[i] ? num(Y[i].v) : '')); } }
      return '<div class="kl' + (im ? ' im' : '') + (one ? ' kl-one kl-o' + slots : '') + '">' + (parts > 1 ? '<p class="klp">(' + parts + '쪽 중 제' + pg + '쪽)</p>' : '') + '<div class="klh">' + A + '<h4>' + f.title.replace(/^임야/, '임야 ') + '</h4>' + B + '</div>'
        + table('klb', [7.4, 10, 23.6, 13.7, 34.6, 10.7], body, tr([th('토 지 표 시', 3), th('소 유 자', 3)]) + tr([th('지 목', 1, 2), th('면 적 (㎡)', 1, 2), th('사 유', 1, 2), th('변 동 일 자'), th('주 소', 2)]) + tr([th('변 동 원 인'), th('성명 또는 명칭'), th('등록번호')]))
        + (!last ? '<div class="klf"><p>다음 쪽에 이어집니다.</p><p class="kdoc-foot">' + FOOT + '</p></div></div>' : table('kly', [18.4].concat([10.2, 10.2, 10.2, 10.2, 10.2, 10.2, 10.2, 10.2]), tr([tl('등 급 수 정\n연 월 일')].concat(a)) + tr([tl('토 지 등 급\n(기준수확량등급)')].concat(b)) + tr([tl('개별공시지가기준일')].concat(c0, th('용도지역 등'))) + tr([tl('개별공시지가(원/㎡)')].concat(d, td(zoneNames(u)))))
        + '<div class="klf">' + (o ? '<p>' + OWN_NOTE + '</p>' : '') + made(f.title) + '<p class="kfn">소유자·토지등급 등 “-”·미조회 칸은 정부24 원본에서 확인하세요. ' + FOOT + '</p></div>' + band(f) + '</div>');
    }
    /* 065 — 04: 실물 토지이용계획확인서 사진의 칸 배치(세로 한 장 · 확인도면 포함).
       발급번호·수수료·확인 문구·관인·수입증지는 만들지 않는다. 응답에 없는 두 칸은 '해당없음'이 아니라 미조회로 둔다. */
    function planMap(f, blue) {
      var R = (f.rings || []).filter(function (r) { return r.length > 2; }); if (!R.length) return '<p>도면 자료 없음(미조회)</p>';
      var W = 720, H = blue ? 880 : 430, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      R.forEach(function (r) { r.forEach(function (v) { x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); y0 = Math.min(y0, v[1]); y1 = Math.max(y1, v[1]); }); });
      var kx = Math.cos((y0 + y1) / 2 * Math.PI / 180), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, k = Math.min(W * (blue ? .62 : .5) / ((x1 - x0) * kx || 1e-9), H * (blue ? .62 : .5) / (y1 - y0 || 1e-9));
      function pt(v) { return [+((v[0] - mx) * kx * k + W / 2).toFixed(1), +((my - v[1]) * k + H / 2).toFixed(1)]; }
      function mid(q) { var A = 0, x = 0, y = 0; q.forEach(function (a, n) { var b = q[(n + 1) % q.length], c = a[0] * b[1] - b[0] * a[1]; A += c; x += (a[0] + b[0]) * c; y += (a[1] + b[1]) * c; }); return Math.abs(A) < 1 ? q[0] : [x / A / 3, y / A / 3]; }
      function hit(p0, q) { var c = false; q.forEach(function (a, n) { var b = q[(n + 1) % q.length]; if ((a[1] > p0[1]) !== (b[1] > p0[1]) && p0[0] < (b[0] - a[0]) * (p0[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }); return c; }
      function nearEdge(bx, q) {   /* 656 — 글자 상자가 경계선에 닿는지(선분을 몇 점으로 나눠 상자 안을 지나는지 본다) */
        var x0 = bx[0], x1 = bx[2], y0 = bx[1], y1 = bx[3];
        for (var i = 0; i < q.length; i++) {
          var a = q[i], b = q[(i + 1) % q.length];
          if (Math.min(a[0], b[0]) > x1 || Math.max(a[0], b[0]) < x0 || Math.min(a[1], b[1]) > y1 || Math.max(a[1], b[1]) < y0) continue;
          for (var n = 0; n <= 8; n++) { var px = a[0] + (b[0] - a[0]) * n / 8, py = a[1] + (b[1] - a[1]) * n / 8; if (px >= x0 && px <= x1 && py >= y0 && py <= y1) return true; }
        }
        return false;
      }
      function labPt(q) {   /* 698 정정 — 무게중심은 오목한 필지에서 남의 필지 안에 떨어진다. 제 필지 안에서 경계와 가장 먼 점을 찾는다 */
        var big = q.slice().sort(function (a, b) { return b.length - a.length; })[0], xs = big.map(function (v) { return v[0]; }), ys = big.map(function (v) { return v[1]; });
        var x0 = Math.max(0, Math.min.apply(null, xs)), x1 = Math.min(W, Math.max.apply(null, xs)), y0 = Math.max(0, Math.min.apply(null, ys)), y1 = Math.min(H, Math.max.apply(null, ys));
        if (x1 <= x0 || y1 <= y0) return null;
        var step = Math.max(3, Math.min(x1 - x0, y1 - y0) / 24), best = null, bs = -1;
        for (var y = y0 + step / 2; y < y1; y += step) for (var x = x0 + step / 2; x < x1; x += step) {
          if (!hit([x, y], big)) continue;
          var d = 1e9;
          for (var i = 0; i < big.length; i++) { var a = big[i], b = big[(i + 1) % big.length], vx = b[0] - a[0], vy = b[1] - a[1], t = vx * vx + vy * vy ? Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy))) : 0, dx = x - (a[0] + vx * t), dy = y - (a[1] + vy * t); d = Math.min(d, dx * dx + dy * dy); }
          if (d > bs) { bs = d; best = [x, y]; }
        }
        return best;
      }
      function draw1(rs, no, me) {
        var q = rs.map(function (r) { return r.map(pt); }), big = q.slice().sort(function (a, b) { return b.length - a.length; })[0];
        var vis = big.map(function (v) { return [Math.max(0, Math.min(W, v[0])), Math.max(0, Math.min(H, v[1]))]; }), lp = blue ? labPt(q) : null, m = lp || mid(me ? big : vis), w0 = String(no || '').length * (me ? 17 : 13), inside = blue ? !!lp : me || hit(m, big);   /* 지적도 등본만 제 필지 안쪽 점에, 확인도면은 기존 그대로 */
        var tx = me ? m[0] : Math.max(w0 / 2 + 4, Math.min(W - w0 / 2 - 4, m[0])), ty = me ? m[1] + 6 : Math.max(16, Math.min(H - 6, m[1] + 6)), box = [tx - w0 / 2, ty - 15, tx + w0 / 2, ty + 3];   /* 650 — 글자가 도면 밖으로 잘리지 않게 안쪽으로 당긴다 */
        if (inside && !me && nearEdge(box, big)) {   /* 656 — 글자가 제 경계선을 가로지르면 조금 옮겨 본다(옮긴 자리도 필지 안이고 경계에 안 닿을 때만) */
          var tries = [[0, -10], [0, 10], [-w0 / 2, 0], [w0 / 2, 0], [0, -15], [0, 15]];
          for (var ti = 0; ti < tries.length; ti++) {
            var ntx = Math.max(w0 / 2 + 4, Math.min(W - w0 / 2 - 4, tx + tries[ti][0])), nty = Math.max(16, Math.min(H - 6, ty + tries[ti][1])), nb = [ntx - w0 / 2, nty - 15, ntx + w0 / 2, nty + 3];
            if (hit([ntx, nty - 6], big) && !nearEdge(nb, big)) { tx = ntx; ty = nty; box = nb; break; }
          }
        }
        if (!me && inside && seen.some(function (b) { return box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]; })) inside = false;   /* 당긴 글자가 다른 지번을 덮으면 그리지 않는다 */
        if (blue && !me && inside && mainQ && hit([tx, ty - 6], mainQ)) inside = false;   /* 698 정정 — 이웃 지번이 대상 필지 안에 찍히지 않게 */
        if (blue && !me && inside && !hit([tx, ty - 6], big)) inside = false;   /* 698 — 틀로 당긴 자리가 제 필지 밖이면 찍지 않는다(틀 끝 잘림 방지) */
        if (inside && no) seen.push(box);
        return q.map(function (r) { return '<polygon points="' + r.map(function (v) { return v.join(','); }).join(' ') + '" fill="' + (blue && me ? '#bfe0f7' : blue ? '#fff' : me ? fillMe : 'none') + '" stroke="' + (me && !blue ? '#ff6b00' : '#222') + '" stroke-width="' + (me && !blue ? 4 : me ? 2 : 1.2) + '" stroke-linejoin="round"/>'; }).join('')
          + (inside && no ? '<text x="' + tx.toFixed(1) + '" y="' + ty.toFixed(1) + '" text-anchor="middle" font-size="' + (me ? 20 : 14) + '" fill="#000" paint-order="stroke" stroke="' + (blue && me ? '#bfe0f7' : '#fff') + '" stroke-width="' + (me ? 5 : 3.2) + '" stroke-linejoin="round">' + cell(no) + '</text>' : '') + (me && !blue ? '<circle cx="' + m[0].toFixed(1) + '" cy="' + m[1].toFixed(1) + '" r="48" fill="none" stroke="#e23a2e" stroke-width="2.4"/>' : '');
      }
      var myZone = blue ? null : (f.uses || []).filter(function (x) { return x.cn !== '접함'; }).map(function (x) { return x.law === '국토법' && planColor(x.nm); }).filter(function (x) { return x && !x.line; })[0], fillMe = myZone ? myZone.c : 'none';
      var seen = [], mainQ = R.map(function (r) { return r.map(pt); }).sort(function (a, b) { return b.length - a.length; })[0], main = draw1(R, f.no + clean(f.u.mok).charAt(0), true);
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-36 -24 ' + (W + 72) + ' ' + (H + 48) + '" width="' + (W + 72) + '" height="' + (H + 48) + '" role="img" aria-label="확인도면 — 지적도 경계">' + (f.around || []).filter(function (x) { return x.pnu !== f.u.pnu && x.rings.length; }).map(function (x) { return draw1(x.rings, x.no); }).join('') + main + (blue ? '<g stroke="#111" fill="#111"><text x="' + (W - 28) + '" y="34" text-anchor="middle" font-size="24" stroke="none">N</text><path d="M' + (W - 28) + ' 42 L' + (W - 40) + ' 118 L' + (W - 28) + ' 104 L' + (W - 16) + ' 118 Z"/></g>' : '') + '</svg>';
    }
    /* 717후속 — 확인도면 색: 「국토이용정보 통합플랫폼 운영규정」(국토교통부훈령 제1581호) 별표 3 배경 RGB 21색 그대로.
       21개 용도지역만 채우고(경계선 투명), 그 밖의 구역은 배경 없이 선만(line) — 선 색은 별표에 값이 없어 구별용으로 정한 것이다. 도면(kakao paintSheetMap)과 범례가 이 함수 하나를 같이 쓴다. */
    var PLAN_RGB = { '제1종전용주거지역': '#ffffdc', '제2종전용주거지역': '#ffff96', '제1종일반주거지역': '#ebeb5f', '제2종일반주거지역': '#d2d200', '제3종일반주거지역': '#b9b900', '준주거지역': '#a0a014',
      '중심상업지역': '#ff6e6e', '일반상업지역': '#ff8c8c', '근린상업지역': '#ffd2d2', '유통상업지역': '#ffbebe', '전용공업지역': '#ebd7fa', '일반공업지역': '#e1befa', '준공업지역': '#d29bfa',
      '보전녹지지역': '#c8fa8c', '생산녹지지역': '#82f005', '자연녹지지역': '#78dc0a', '계획관리지역': '#64c8c8', '생산관리지역': '#96dcdc', '보전관리지역': '#c8f0f0', '농림지역': '#96fa96', '자연환경보전지역': '#46fa46' };
    function planColor(nm) {
      nm = String(nm || '').replace(/\s+/g, ''); if (PLAN_RGB[nm]) return { c: PLAN_RGB[nm], line: false };
      return { c: /개발제한/.test(nm) ? '#1b7a3d' : /지구단위/.test(nm) ? '#8e24aa' : /도시지역/.test(nm) ? '#e07000' : '#1f6fd0', line: true };
    }
    /* 717후속 — 별지 제2호서식 차례 한 벌: 소재지·지목·면적·개별공시지가 → 지역지구등 → 시행령 제9조제4항 → 확인도면 73% + 범례·축척 27% → 유의사항.
       가로형(land)은 유의사항만 뺀 같은 표·같은 도면이다. 관인·발급번호·문서확인번호·바코드 자리는 만들지 않는다. */
    function planSheet(f, i, n, land) {
      var u = f.u, mine = f.uses.filter(function (x) { return x.law === '국토법'; }), N = function (a) { return a.length ? a.map(function (x) { return clean(x.nm) + (x.cn && x.cn !== '포함' ? '(' + x.cn + ')' : ''); }).join(', ') + '\n[이하 공란]' : '[해당없음]'; };
      function big(v) { return td(v, { c: 'big' }); }
      function hd(v, s, rs) { return td(v, { h: 'r', s: s, rs: rs }); }
      var leg = (f.mapLegend && f.mapLegend.length ? f.mapLegend.map(function (x) { return clean(x.nm); }) : uniq(mine.map(function (x) { return clean(x.nm); }))).filter(Boolean);
      var legItems = leg.map(function (x) { var p = planColor(x); return '<span><i style="' + (p.line ? 'border:2px solid ' + p.c : 'border:1px solid #7A89A3;background:' + p.c) + '"></i>' + cell(x) + '</span>'; }).join('');
      var site = table('kps', [20, 30, 20, 30], tr([hd('소재지'), td(f.site + ' ' + f.no + (/\d$/.test(f.no) ? '번지' : ''), { s: 3 })]) + tr([hd('지목'), td(u.mok || '미확인'), hd('면적'), td(u.area ? num(u.area, 1) + ' ㎡' : '미확인')])
        + tr([hd('개별공시지가(㎡당)'), td(u.jiga > 0 ? num(u.jiga) + '원' + (u.gosi ? ' (' + u.gosi + (/^\d{4}$/.test(u.gosi) ? '년' : '') + ' 기준)' : '') : /미등재/.test(u.jigaWhy || '') ? '미등재' : '미조회', { s: 3 })]));
      var zones = table('kps', [20, 21, 59], tr([hd('지역지구등\n지정여부', 1, 2), hd('「국토의 계획 및 이용에 관한 법률」에 따른 지역·지구등'), big(N(mine))]) + tr([hd('다른 법령 등에 따른 지역·지구등'), big(N(f.etc))])
        + tr([hd('「토지이용규제 기본법 시행령」 제9조제4항 각 호에 해당되는 사항', 2), big('미조회 (토지이음 원본 확인)')]));
      var mapImg = f.mapImg ? '<img alt="확인도면 — 지적도 경계와 용도지역 색, 해당 필지" src="' + f.mapImg + '">' : planMap(f);
      /* 720 — 문구 간소화: 세로형 유의사항 5번과 가로형 안내 모두 「국토교통부·정부24 공개 자료로 조회한 1차 참고용」으로 끝낸다(토지이음 원본 확인 문장 삭제) */
      var note5 = '국토교통부·정부24 공개 자료로 조회한 1차 참고용이며 공식 발급 문서가 아닙니다.';
      /* 722 — 가로형(유의사항 제외): 위 표를 조금 줄이고 범례·축척 칸을 넓히며, 안내 문구를 범례 밑 칸 안에 넣어 확인도면이 종이 맨 아래 끝까지 내려가게 한다 */
      var legBlock = '<div class="kpl-leg2"><div class="kph">범례 · 축척</div><div class="kpl-legitems">' + legItems + '</div><div class="kpl-scale">' + (f.mapScale ? '축척 1/ <b>' + num(f.mapScale) + '</b>' : '축척 없음') + '</div>'
        + (land ? '<p class="kpl-note">' + STAMP + '※ 본 도면은 측량, 설계 등 그 밖의 목적으로 사용할 수 없는 참고도면입니다. ' + note5 + ' · 참고용 · 관인 없음 · ' + ymd() + ' 조회</p>' : '') + '</div>';
      return '<div class="kpt"><span>조회번호 : ***************</span><span>매수 : ' + (i || 1) + ' / ' + (n || 1) + '</span><span>조회일 : ' + ymd().replace(/\./g, '/') + '</span></div>'
        + '<div class="kp' + (land ? ' kp-land' : '') + '"><div class="kpl-title"><h4>' + f.title + '</h4><span>구분 · 1차 참고용</span></div>' + site + zones
        + '<div class="kpl-maprow"><div class="kpl-map"><div class="kph">확인도면</div><div class="pm"><div>' + mapImg + '</div></div></div>'
        + legBlock + '</div>'
        + (land ? ''
          : '<div class="kph kpf-t">유의사항</div><div class="kpf-m"><p>1. 토지이용계획확인서는 「토지이용규제 기본법」 제5조 각 호에 따른 지역·지구등의 지정내용과 그 지역·지구등 안에서의 행위제한내용, 그리고 같은 법 시행령 제9조제4항에서 정하는 사항을 확인하여 드리는 것으로서 지역·지구·구역 등의 명칭을 쓰는 모든 것을 확인하여 드리는 것은 아닙니다.</p><p>2. 「토지이용규제 기본법」 제8조제2항 단서에 따라 지형도면을 작성·고시하지 아니하는 경우로서 철도보호지구·하천구역 등과 같이 별도의 지정절차 없이 법령 또는 자치법규에 따라 지역·지구등의 범위가 직접 지정되는 경우에는 당해 지역·지구등의 지정여부를 확인하여 드리지 못합니다.</p><p>3. 「토지이용규제 기본법」 제8조제3항 단서에 따라 지역·지구등의 지정시 지형도면등의 고시가 곤란한 경우로서 「토지이용규제 기본법 시행령」 제7조제4항 각 호에 해당하는 경우에는 그 지형도면등의 고시 전에 토지이용계획확인서를 발급하는 것이므로, 확인도면의 지역·지구등의 경계가 실제와 다를 수 있습니다.</p><p>4. “확인도면”은 해당 필지에 지정된 지역·지구등의 지정 여부를 확인하기 위한 참고 도면으로서 법적 효력이 없고, 측량이나 그 밖의 목적으로 사용할 수 없습니다.</p><p>5. ' + note5 + '</p><p class="kpf-d">' + ymd() + ' 조회 · 참고용 · 관인 없음</p>' + STAMP + '</div>') + '</div>';
    }

    /* 698 별도 선택 — 일반건축물대장 원본 틀(갑·을): 기존 표제부/전유·공용 쪽은 그대로 두고 고를 때만.
       문서확인번호·관인·발급자·QR은 만들지 않고 참고용 표시를 유지한다. 자료 없는 칸은 비우거나 미조회. */
    /* 816 — 한 땅의 연면적 합계. 부속건축물 면적이 주건물 연면적에 이미 들어 있으면 두 번 더하지 않는다.
       inc: 1 들어 있음 · 0 들어 있지 않음 · -1 알 수 없음 · null 부속 없음 */
    function bldTotal(list, flrs) {
      var L = list || [], S9 = function (a) { return a.reduce(function (t, x) { return t + (+x.area || 0); }, 0); }, at = L.filter(function (x) { return /^부속/.test(x.atch || ''); }), all = S9(L);
      if (!at.length || at.length === L.length) return { sum: all, inc: null };
      var m = L.filter(function (x) { return at.indexOf(x) < 0; }), b = m[0], a9 = S9(at), inc = -1;
      var f9 = S9((flrs || []).filter(function (x) { return b.id && String(x.mgmBldrgstPk) === String(b.id); })), near = function (p, q) { return Math.abs(p - q) < Math.max(1, q * .002); };
      if (f9 > 0 && near(f9 + a9, b.area)) inc = 1; else if (f9 > 0 && near(f9, b.area)) inc = 0;
      return { sum: inc === 1 ? all - a9 : all, inc: inc };
    }
    function flK(x) { var g9 = clean(x.flrGbCdNm), c9 = String(x.flrGbCd || ''), n9 = +x.flrNo || 0; return c9 === '10' || /지하/.test(g9) || /^(지|B)/i.test(clean(x.flrNoNm)) ? -n9 : c9 === '30' || /옥탑/.test(g9 + clean(x.flrNoNm)) ? 1000 + n9 : n9 || 2000; }
    function bldgRows(f) {
      var B = f.spec || {}, byul = '', fl = (f.flrs || []).slice().sort(function (a, b) { return flK(a) - flK(b); });   /* 822 (대표님 지적 · 봉명동 538-8) — 층 번호만 보고 세워 지하1·1층·지하2·2층으로 섞였다. 맨 아래 지하층부터 위로 */
      var cur = fl.length ? fl.map(function (x) { return ['주', clean(x.flrNoNm) || (x.flrNo ? x.flrNo + '층' : '-'), clean(x.etcStrct) || clean(x.strctCdNm) || '-', clean(x.etcPurps) || clean(x.mainPurpsCdNm) || '-', +x.area ? num(+x.area, 2) : '-']; }) : f.ex;
      /* 816 (파라오 4차 · 태안 안면초·부안 변산초) — 811 은 줄이 많으면 구분이 '-' 인 동 목록으로 되돌아가며 설명까지 빠졌고, 부속 면적이 이미 든 연면적에도 '들어 있지 않다' 고 적었다.
         층+다른 동이 다 들어가면 그대로, 넘치면 동별 한 줄씩(주·별동·부속). 부속이 연면적에 들었는지는 층 합계로 따져 보고, 모르면 모른다고 적는다 */
      if (!f.jip && (f.list || []).length > 1) {
        var bt = bldTotal(f.list, f.flrs), rest8 = f.list.filter(function (x) { return x !== B; }), kind8 = function (x) { return /^부속/.test(x.atch || '') ? '부속' : '별동'; };
        var row8 = function (x, k) { return [k, [x.dn ? '지하 ' + x.dn + '층' : '', x.up ? '지상 ' + x.up + '층' : ''].filter(Boolean).join('/') || '-', x.strct || '-', (x.dong ? x.dong + ' · ' : '') + (x.purps || x.etc || '-'), x.area ? num(x.area, 2) : '-']; };
        cur = (fl.length && cur.length + rest8.length <= 11 ? cur : [row8(B, '주')]).concat(rest8.map(function (x) { return row8(x, kind8(x)); }));
        var by8 = rest8.filter(function (x) { return kind8(x) === '별동'; }), at8 = rest8.filter(function (x) { return kind8(x) === '부속'; }), ar8 = function (a) { return num(a.reduce(function (t, x) { return t + (+x.area || 0); }, 0), 2) + '㎡'; };
        byul = '※ ' + (by8.length ? '‘별동’ ' + by8.length + '동(' + ar8(by8) + ')은 같은 땅의 다른 건물로, 위 연면적에 들어 있지 않습니다. ' : '')
          + (at8.length ? '‘부속’ ' + at8.length + '동(' + ar8(at8) + ')은 ' + (bt.inc === 1 ? '위 연면적에 이미 들어 있습니다. ' : bt.inc === 0 ? '위 연면적에 들어 있지 않습니다. ' : '위 연면적에 들어 있는지 원본에서 확인하세요. ') : '')
          + (bt.inc === -1 ? '' : '이 땅 건물 ' + f.list.length + '동의 연면적 합계는 ' + num(bt.sum, 2) + '㎡입니다. ') + (by8.length ? '다른 건물의 대장은 정부24에서 따로 확인하세요.' : '') + '<br>';
      }
      return { cur: cur, byul: byul };
    }
    /* 822 — 쪽 차례: 갑 → (층이 많으면) 갑 이어서 → 을 → 원본 틀이면 전유부. 예전에는 12줄에서 잘라 '외 15건' 으로 적었다 */
    var CAPG = 12, CAPN = 20;
    function bldgSeq(f, orig) {
      var n = bldgRows(f).cur.length, q = [{ M: 1, k: 0 }], k; if (n > CAPG) for (k = 1; (k - 1) * CAPN < n - (CAPG - 1); k++) q.push({ M: 1, k: k });
      q.push({ M: 2 }); if (orig && f.jip) q.push({ M: 3 }); return q;
    }
    function bldgOrigSheet(f, M, total, part, pos) {
      var B = f.spec || {}, E = '- 이하여백 -', own = f.own;
      function lv(a, v) { return '<td><div class="klv"><i>' + a + '</i><span>' + cell(v == null ? '' : v) + '</span></div></td>'; }
      function ar(v) { return v > 0 ? num(v, 2) + '㎡' : ''; }
      function pc(v) { return v > 0 ? num(v, 2) + '%' : ''; }
      function dy(v) { return /^\d{8}$/.test(String(v || '')) ? String(v).replace(/(\d{4})(\d\d)(\d\d)/, '$1.$2.$3') : ''; }
      function zn(kind) { return uniq((f.zones || []).filter(function (x) { return kind === 0 ? isZone(x.nm) : kind === 1 ? /지구$/.test(clean(x.nm)) : !isZone(x.nm) && !/지구$/.test(clean(x.nm)); }).map(function (x) { return clean(x.nm); })).join(', '); }
      var jip2 = f.jip || (f.list && f.list.some(function (x) { return x.gb === '집합' || x.gb === '2'; }));
      var title = jip2 ? (M === 3 ? '집합건축물대장(전유부)' : '집합건축물대장(표제부, ' + (M === 1 ? '갑' : '을') + ')') : '일반건축물대장(' + (M === 1 ? '갑' : '을') + ')';
      var top = '<div class="kdt"><h4>' + title + '</h4><span>(' + (total || (jip2 ? 3 : 2)) + '쪽 중 제' + (pos || M) + '쪽)</span></div>'   /* 698 정정 — 집합 전유부는 3쪽 중 제3쪽 */
        + table('kb kbo', [30, 25, 22, 23], '<tr>' + lv('고유번호', f.u.pnu || '-') + lv('조회번호', '***************') + lv('명칭', B.bld || f.name || '') + lv('호수/가구수/세대수', [B.hoCnt, B.fmlyCnt, B.hhldCnt].some(function (v) { return v != null; }) ? (B.hoCnt || 0) + '호/' + (B.fmlyCnt || 0) + '가구/' + (B.hhldCnt || 0) + '세대' : '') + '</tr>')
        + table('kb kbo', [42, 18, 40], '<tr>' + lv('대지위치', f.plat) + lv('지번', f.lot) + lv('도로명주소', f.road) + '</tr>');
      if (M === 3) {   /* 집합 전유부 — 전유부분/소유자현황 + 공용부분/공동주택가격 */
        var exR = (f.ex || []).length ? f.ex : [[f.miss || '전유부 자료 없음(미조회)', '', '', '', '']], coR = f.co || [];
        var b3 = '';
        for (var i3 = 0; i3 < Math.max(4, exR.length + 1); i3++) {
          var r3 = exR[i3] || ['', '', i3 === exR.length ? E : '', '', ''];
          var o3 = i3 === 0 ? [own ? own.name : '미조회', own ? '' : '정부24·등기부 원본 확인', '', own ? own.date : '-'] : i3 === 1 ? ['', '', '', own ? own.cause : '-'] : i3 === 2 ? [E, '※ 이 건축물대장은 현소유자만 표시한 것입니다.', '', ''] : ['', '', '', ''];
          b3 += tr((i3 === 0 && !(f.ex || []).length ? [td(r3[0], { s: 5, c: 'l' })] : r3.map(function (v, j) { return td(v, { c: j >= 2 ? 'l' : '' }); })).concat(o3.map(function (v) { return td(v, { c: 'l' }); })));   /* 698 정정 — 자료 없음 문구는 전유부분 5칸을 합쳐 한두 줄로 */
        }
        var b4 = '';
        for (var i4 = 0; i4 < Math.max(4, coR.length + 1); i4++) { var r4 = coR[i4] || ['', '', i4 === coR.length ? E : '', '', '']; b4 += tr(r4.map(function (v, j) { return td(v, { c: j >= 2 ? 'l' : '' }); }).concat([td(i4 === 0 ? '미조회' : ''), td(i4 === 0 ? '정부24 원본 확인' : '')])); }
        return top + table('kb kbo ks2 kbf-sparse', [4, 7, 14, 17, 8, 13, 19, 8, 10], b3, tr([th('전 유 부 분', 5), th('소 유 자 현 황', 4)]) + tr(['구분', '층별', '※구조', '용도', '면적(㎡)', '성명(명칭) 주민(법인)등록번호', '주소', '소유권 지분', '변동일/변동원인'].map(function (x) { return th(x); })))
          + table('kb kbo ks2 kbf-sparse', [4, 7, 14, 17, 8, 25, 25], b4, tr([th('공 용 부 분', 5), th('공동주택(아파트) 가격 (단위 : 원)', 2)]) + tr(['구분', '층별', '구조', '용도', '면적(㎡)', '기준일', '공동주택(아파트) 가격'].map(function (x) { return th(x); })))
          + '<p class="kbn">※경계벽이 없는 구분점포의 경우에는 전유부분 구조란에 경계벽이 없음을 기재합니다.</p>';
      }
      if (M === 2) {
        /* 752 — 대표님 사진(진짜 둘째 장)과 같은 칸 배열 */
        function bx(a, v, x) { return '<td' + (x || '') + '>' + a + '<u>' + cell(v == null || v === '' ? '' : v) + '</u></td>'; }
        function mm(a, x) { return '<td class="m"' + (x || '') + '>' + a + '</td>'; }
        function hh(a, x) { return '<th' + (x || '') + '>' + a + '</th>'; }
        function pk(c, ar2) { return '<td class="p"><u>' + (c != null ? c : '') + '대<br>' + (ar2 > 0 ? num(ar2, 2) : '') + '㎡</u></td>'; }
        function rt(a, v) { return '<div>' + a + '<u>' + cell(v || '') + '</u></div>'; }
        var R2 = ' rowspan="2"', C2 = ' colspan="2"', D2 = '<td></td><td></td>';
        var fillN = [B.pkInAuto, B.pkOutAuto, B.pkInMech, B.pkOutMech, B.totPkng, B.elvRide, B.elvEmer, B.pmsDay, B.stcnsDay, B.useApr || B.apr, B.engrGrade, B.engrRat, B.engrEpi, B.gnGrade, B.gnCert, B.itgGrade, B.itgCert, B.quakeYn, B.quakeAbl].filter(function (v) { return v != null && v !== '' && v !== 0; }).length;
        var denE = fillN <= 6 ? ' kbf-sparse' : fillN <= 12 ? ' kbf-mid' : ' kbf-full';   /* 698 정정 — 정보 적으면 변동사항표를 과하게 늘리지 않고 여유롭게 */
        return top + '<div class="k2f"><div>'
          + table('kb kbo k2', [12, 16.6, 15.3, 7, 6.6, 6.6, 6.5, 6.6, 10.4, 12.4],
            '<tr>' + hh('구분') + hh('성명 또는 명칭') + hh('면허(등록)번호') + hh('※주차장' + (B.totPkng != null ? ' (총 ' + B.totPkng + '대)' : ''), ' colspan="5"') + hh('승강기', C2) + '</tr>'
            + '<tr>' + mm('건축주') + D2 + mm('구분', R2) + mm('옥내', R2) + mm('옥외', R2) + mm('인근', R2) + mm('면제', R2) + bx('승용', (B.elvRide != null ? B.elvRide : '') + '대') + bx('비상용', (B.elvEmer != null ? B.elvEmer : '') + '대') + '</tr>'
            + '<tr>' + mm('설계자') + D2 + mm('※하수처리시설', C2) + '</tr>'
            + '<tr>' + mm('공사감리자') + D2 + mm('자주식') + pk(B.pkInAuto, B.pkInAutoArea) + pk(B.pkOutAuto, B.pkOutAutoArea) + pk(null) + '<td' + R2 + '><u>대</u></td>' + bx('형식', '', C2) + '</tr>'
            + '<tr>' + mm('공사시공자<br>(현장관리인)') + D2 + mm('기계식') + pk(B.pkInMech, B.pkInMechArea) + pk(B.pkOutMech, B.pkOutMechArea) + pk(null) + bx('용량', '', C2) + '</tr>')
          + table('kb kbo k2', [27.3, 22.7, 25.1, 24.9],
            '<tr>' + hh('※건축물 에너지효율등급 인증') + hh('※에너지성능지표(EPI) 점수') + hh('※녹색건축 인증') + hh('※지능형건축물 인증') + '</tr>'
            + '<tr>' + bx('등급', B.engrGrade) + '<td rowspan="3"><u>' + (B.engrEpi != null ? B.engrEpi : '') + ' 점</u></td>' + bx('등급', B.gnGrade) + bx('등급', B.itgGrade) + '</tr>'
            + '<tr>' + bx('에너지절감률(또는<br>1차에너지 소요량)', (B.engrRat > 0 ? num(B.engrRat, 2) : '') + '%(kWh)') + bx('인증점수', (B.gnCert || '') + ' 점') + bx('인증점수', (B.itgCert || '') + ' 점') + '</tr>'
            + '<tr>' + bx('유효기간:', '. . ~ . .') + bx('유효기간:', '. . ~ . .') + bx('유효기간:', '. . ~ . .') + '</tr>')
          + table('kb kbo k2', [16.8, 15.1, 18.2, 49.9], '<tr>' + bx('내진설계 적용 여부', B.quakeYn) + bx('내진능력', B.quakeAbl) + bx('특수구조 건축물', '') + bx('특수구조 건축물 유형', '') + '</tr>')
          + table('kb kbo k2', [27.3, 22.7, 25.1, 24.9], '<tr>' + bx('지하수위', 'G.L 　　　 m') + bx('기초형식', '') + bx('설계지내력(지내력기초인 경우)', '') + bx('구조설계 해석법', '') + '</tr>')
          + '</div><div class="k2r">' + rt('허가일', dy(B.pmsDay)) + rt('착공일', dy(B.stcnsDay)) + rt('사용승인일', dy(B.useApr || B.apr)) + '<div class="h">관련 주소</div><div class="x">지번</div><div class="x">도로명</div></div></div>'
          + table('kb kbo kch' + denE, [8.6, 32.8, 8.6, 32.7, 17.3], tr([th('변동사항', 4), th('')]) + tr([th('변동일'), th('변동내용 및 원인'), th('변동일'), th('변동내용 및 원인'), th('그 밖의 기재사항')])
            + '<tr class="tall">' + td('-') + td('미조회 (정부24·세움터 원본 확인)', { c: 'l' }) + td('') + td(E, { c: 'l' }) + td('') + '</tr>')
          + '<p class="kbn">※ 표시 항목은 총괄표제부가 있는 경우에는 기재하지 않을 수 있습니다. 빈칸은 공공데이터에 없는 항목이니 정부24·세움터 원본에서 확인하세요.</p>';
      }
      var spec = table('kb kbo', [25, 25, 25, 25],
        '<tr>' + lv('※대지면적', ar(B.platArea)) + lv('연면적', ar(B.area)) + lv('※지역', B.jiyuk || zn(0)) + lv('※지구', B.jigu || zn(1)) + '</tr>'
        + '<tr>' + lv('건축면적', ar(B.archArea)) + lv('용적률산정용 연면적', ar(B.vlArea)) + lv('주구조', B.strct || '') + lv('주용도', [B.purps, B.etc && B.etc !== B.purps ? B.etc : ''].filter(Boolean).join(' · ')) + '</tr>'
        + '<tr>' + lv('※건폐율', pc(B.bcRat)) + lv('※용적률', pc(B.vlRat)) + lv('높이', B.ht > 0 ? num(B.ht, 2) + 'm' : '') + lv('층수', [B.dn ? '지하 ' + B.dn + '층' : '', B.up ? '지상 ' + B.up + '층' : ''].filter(Boolean).join(' / ')) + '</tr>'
        + '<tr>' + lv('조경면적', '') + lv('공개 공지·공개 공간의 면적', '') + lv('지붕', B.roof || '') + lv('부속건축물', B.atchCnt != null ? B.atchCnt + '동' + (B.atchArea > 0 ? ' ' + num(B.atchArea, 2) + '㎡' : '') : '') + '</tr>'
        + '<tr>' + lv('※구역', B.guyuk || zn(2)) + lv('건축선 후퇴면적', '') + lv('건축선 후퇴거리', '') + lv('특이사항', '미조회 (원본 확인)') + '</tr>'
        + '<tr>' + lv('지하수위', '') + lv('기초형식', '') + lv('설계지내력(지내력기초인 경우)', '') + lv('구조설계 해석법', '') + '</tr>');
      var R8 = bldgRows(f), cur = R8.cur, byul = R8.byul, E0 = E;
      var more8 = cur.length > CAPG, left8 = 0;
      if (part) { var a0 = CAPG - 1 + (part - 1) * CAPN; left8 = cur.length - a0 - CAPN; cur = cur.slice(a0, a0 + CAPN); }
      else if (more8) { left8 = cur.length - (CAPG - 1); cur = cur.slice(0, CAPG - 1); }
      var cap8 = part ? CAPN + 1 : CAPG, nx8 = left8 > 0 ? '- 다음 쪽에 이어짐 -' : E0;
      var body = '', denG = cur.length <= 2 ? ' kbf-sparse' : cur.length <= 4 ? ' kbf-mid' : ' kbf-full', rowsG = Math.max(3, Math.min(cap8, cur.length + 1));   /* 698 정정 — 현황 행 수만큼만 표를 잡고, 많을 때만 쪽에 맞춰 채운다 */
      for (var i = 0; i < rowsG; i++) {
        var r = cur[i] || ['', '', i === cur.length ? nx8 : '', '', ''];
        var o = part ? ['', '', '', ''] : i === 0 ? [own ? own.name : '미조회', own ? '' : '정부24·등기부 원본 확인', '', own ? own.date : '-']
          : i === 1 ? ['', '', '', own ? own.cause : '-'] : i === 2 ? [E, '※ 이 건축물대장은 현소유자만 표시한 것입니다.', '', ''] : ['', '', '', ''];
        body += tr(r.map(function (v, j) { return td(v, { c: j >= 2 ? 'l' : '' }); }).concat(o.map(function (v) { return td(v, { c: 'l' }); })));
      }
      return top + (part ? '' : spec) + table('kb kbo ks2' + denG, [4, 7, 14, 17, 8, 13, 19, 8, 10], body,
        tr([th('건축물 현황', 5), th('소유자 현황', 4)])
        + tr(['구분', '층별', '구조', '용도', '면적(㎡)', '성명(명칭) 주민(법인)등록번호', '주소', '소유권 지분', '변동일/변동원인'].map(function (x) { return th(x); })))
        + '<p class="kbn">' + (part ? '※ 앞쪽 건축물 현황에서 이어집니다.<br>' : byul) + '※ 표시 항목은 총괄표제부가 있는 경우에는 기재하지 않을 수 있습니다. 소유자·특이사항 등 미조회 칸은 정부24·세움터 원본에서 확인하세요.</p>';
    }
    var DRAW = {
      land: function (f, P, M, n, one) {
        var u = f.u, L = u.lad || {}, mv = u.moves || [], y = years(u).list, i, E = '--- 이하 여백 ---';
        if (!P) return landSheet(f, u, L, mv, y, E, M, one);
        var rows = tr([td(u.mok || '미확인'), td(u.area ? num(u.area, 1) : '미확인', { c: 'r' }), td(mv[0] ? mv[0].d + ' ' + mv[0].t : '')]) + mv.slice(1, 8).map(function (x) { return tr([td(''), td(''), td(x.d + ' ' + x.t)]); }).join('');
        var A = table('kh', [30, 70], tr([tl('고유번호'), td(u.pnu || '-')]) + tr([tl('토지소재'), td(f.site)]) + '<tr>' + tl('지번') + '<td class="in">' + table('', [40, 25, 35], tr([td(f.no), tl('축척'), td(L.ladFrtlScNm || '-')])) + '</td></tr>');
        var B = table('kh', [25, 23, 25, 27], tr([tl('도면번호'), td(L.dwgNo || '-'), tl('조회번호'), td('***************')]) + tr([tl('장번호'), td('1 - 1'), tl('처리시각'), td(hms(f.at))]) + tr([tl('비고'), td('-'), tl('구분'), td('1차 참고용')]));
        var h = '<div class="kd3">' + A + '<h4>' + f.title + '</h4>' + B + '</div><div class="kd2">'
          + '<div>' + table('', [18, 24, 58], rows + end(3, E), tr([th('토 지 표 시', 3)]) + tr(['지목', '면적(㎡)', '사유'].map(function (x) { return td(x, { h: 'c', c: 'h2' }); }))) + fil([18, 24, 58]) + '</div>'
          + '<div>' + table('', [30, 40, 30], ownRows(f.own) + end(3, E), tr([th('소 유 자', 3)]) + tr([th('변동일자'), th('주소', 2)]) + tr([th('변동원인'), th('성명 또는 명칭'), th('등록번호')])) + fil([30, 40, 30]) + (f.own ? '<p class="kdn">' + OWN_NOTE + '</p>' : '') + '</div></div>';
        return h + table('', [50, 50], y.map(function (x) { return tr([td(yday(x)), td(num(x.v), { c: 'r' })]); }).join('') || tr([td('-'), td('-', { c: 'r' })]), tr([th('개별공시지가기준일'), th('개별공시지가(원/㎡)')]))
          + table('', [50, 50], tr([tl('등급수정연월일'), td('-')]) + tr([tl('토지등급(기준수확량등급)'), td('-')]) + tr([tl('용도지역 등'), td(zoneNames(u))]));
      },
      bldg: function (f, P, M, n, one, orig) { if (orig || f.miss || !f.jip) { var Q8 = bldgSeq(f, orig), q8 = Q8[M - 1] || Q8[0]; return bldgOrigSheet(f, q8.M, Q8.length, q8.k, M); }   /* 752 — 일반건축물도 둘째 장(을: 허가·착공·사용승인일, 주차·승강기)까지 */   /* 698 버그수정 — 일반건축물은 기본 쪽도 일반 틀(갑: 위쪽 표+건축물현황/소유자현황), 전유·공용 양식은 집합만 */   /* M쪽(1..N) — 실물 배치: 갑(전유 2·공용 4행) → 마지막에 을(공용 이어쓰기·가격·변동사항) */
        var E = '- 이하여백 -', eul = M > f.gn, i, k, L = [], O = [], own = f.own;
        function lv(a, v, s) { return '<td' + (s > 1 ? ' colspan="' + s + '"' : '') + '><div class="klv"><i>' + a + '</i><span>' + cell(v) + '</span></div></td>'; }
        function five(a, at, mark, miss) {   /* 한 줄 5칸 — 마지막 행 다음 줄 구조 칸에 이하여백 */
          if (miss) return td(miss, { s: 5 });
          var r = a[at] || ['', '', at === mark ? E : '', '', '']; return r.map(function (v, j) { return td(v, { c: a[at] && (j === 2 || j === 3) ? 'l' : '' }); }).join('');
        }
        function heads(st, rs) { return ['구분', '층별', st, '용도', '면적(㎡)'].map(function (x) { return th(x, 1, rs); }).join(''); }
        var top = '<div class="kdt">' + (eul ? '' : '<h4>' + f.title + '</h4>') + '<span>(' + f.n + '쪽 중 제' + M + '쪽)</span></div>'
          + table('kb', [32.4, 32.8, 18, 16.8], '<tr>' + lv('건물ID', f.id) + lv('고유번호', f.u.pnu || '-') + lv('명칭', f.name) + lv('호명칭', f.ho) + '</tr>') + table('kb', [50, 15, 35], '<tr>' + lv('대지위치', f.plat) + lv('지번', f.lot) + lv('도로명주소', f.road) + '</tr>');
        var coEnd = f.co.length || 1;
        if (eul) {
          var o0 = f.gn * BLD_COMM_PP + (M - f.gn - 1) * BLD_EUL_PP, h = '', q = '';
          for (i = 0; i < BLD_EUL_PP; i++) { L.push(five(f.co, o0 + i, coEnd)); O.push(i === BLD_EUL_PP - 1 ? td('* 「부동산 가격공시에 관한 법률」 제18조에 따른 공동주택가격만 표시됩니다.', { s: 2 }) : i ? td('') + td('') : td('미조회') + td('정부24 원본 확인')); }
          var Lh = [th('공 용 부 분', 5), heads('※구조')], Oh = [th('공동주택 (아파트) 가격 (단위 : 원)', 2), th('기 준 일') + th('공동주택 (아파트) 가격')], CL = [3.9, 7.5, 14.3, 17, 7.3], CO = [24.9, 25.1];
          var actE = Math.max(0, Math.min(BLD_EUL_PP, f.co.length - o0)), showE = Math.min(BLD_EUL_PP, Math.max(4, actE + 1)), denE2 = actE <= 2 ? ' kbf-sparse' : actE <= 6 ? ' kbf-mid' : ' kbf-full';   /* 698 정정 — 공용 행이 적으면 빈 행을 줄이고 자연 높이로 */
          if (showE < BLD_EUL_PP) O[showE - 1] = td('* 「부동산 가격공시에 관한 법률」 제18조에 따른 공동주택가격만 표시됩니다.', { s: 2 });
          for (k = 0; k < 2; k++) h += tr([Lh[k], P ? '' : Oh[k]]); for (i = 0; i < showE; i++) h += tr([L[i], P ? '' : O[i]]);
          if (P) for (q = tr([Oh[0]]) + tr([Oh[1]]), i = 0; i < showE; i++) q += tr([O[i]]);
          return top + (P ? table('kb ks2' + denE2, CL, h) + table('kb ks2' + denE2, CO, q) : table('kb ks2' + denE2, CL.concat(CO), h))
            + table('kb kch' + denE2, [8.4, 34.2, 8.1, 33.9, 15.4], tr([th('변동사항', 4), th('그 밖의 기재사항', 1, 2)]) + tr([th('변동일'), th('변동내용 및 원인'), th('변동일'), th('변동내용 및 원인')]) + '<tr class="tall">' + td('-') + td('미조회 (정부24 원본 확인)', { c: 'l' }) + td('') + td('') + td('미조회') + '</tr>');
        }
        for (i = 0; i < 8; i++) {
          L.push(i < BLD_EXCL_PP ? (f.miss && M === 1 && !i ? five(0, 0, 0, f.miss) : five(f.ex, (M - 1) * BLD_EXCL_PP + i, f.miss ? -1 : f.ex.length)) : i === 2 ? th('공 용 부 분', 5) : i === 3 ? heads('구조') : five(f.co, (M - 1) * BLD_COMM_PP + i - 4, coEnd));
          var a = M === 1 && !i, z = M === 1 && i === 2;
          O.push(i % 2 ? td('') + td(M === 1 && i === 1 ? (own ? own.cause : '-') : '')
            : td(a ? (own ? own.name : '미조회') : '') + (z ? '<td rowspan="2" class="kow">' + E + '<em>※ 이 건축물대장은 현소유자만 표시한 것입니다.</em></td>' : td(a && !own ? '정부24·등기부 원본 확인' : '', { rs: 2 })) + td('', { rs: 2 }) + td(a ? (own ? own.date : '-') : ''));
        }
        var actG = Math.min(BLD_EXCL_PP, Math.max(0, f.ex.length - (M - 1) * BLD_EXCL_PP)) + Math.min(BLD_COMM_PP, Math.max(0, f.co.length - (M - 1) * BLD_COMM_PP)), denG2 = actG <= 3 ? ' kbf-sparse' : actG <= 5 ? ' kbf-mid' : ' kbf-full';   /* 698 정정 — 전유·공용 행이 적으면 표를 과하게 늘리지 않는다 */
        var lh = [th('전 유 부 분', 5), heads('※구조', 2), ''], oh = [th('소 유 자 현 황', 4), th('성명(명칭)') + th('주소', 1, 2) + th('소유권 지분', 1, 2) + th('변동일자'), th('주민(법인)등록번호 (부동산등기용등록번호)') + th('변동원인')];
        var A = lh.concat(L), Z = oh.concat(O), C1 = [3.9, 6.4, 15.4, 17.2, 7.1], C2 = [13.1, 19.1, 7.5, 10.3];
        return top + (P ? table('kb ks2' + denG2, C1, A.map(function (x) { return tr([x]); }).join('')) + table('kb ks2' + denG2, C2, Z.map(function (x) { return tr([x]); }).join('')) : table('kb ks2' + denG2, C1.concat(C2), A.map(function (x, j) { return tr([x, Z[j]]); }).join('')))
          + (own && M === 1 ? '<p class="kdn">' + OWN_NOTE + '</p>' : '') + '<p class="kbn">※경계벽이 없는 구분점포의 경우에는 전유부분 구조란에 경계벽이 없음을 기재합니다.</p>';
      },
      deed: function (f) {
        var E = '- 이하여백 -', C = [8, 20, 10, 24, 38];
        function gu(t, last, a) { return table('', C, a.map(function (x, i) { return tr([td(i + 1)].concat(x.map(function (v) { return td(v); }))); }).join('') + end(5, E), tr([th(t, 5)]) + tr(['순위번호', '등기목적', '접수', '등기원인', last].map(function (x) { return th(x); }))); }
        return '<div class="kdt"><h4>' + f.title + '</h4><span>1쪽</span></div>' + table('', [16, 84], tr([tl('소재지'), td(f.site)]) + tr([tl('지번'), td(f.no)]) + (f.bl.length ? f.bl : ['-']).map(function (x, i) { return tr([tl(i ? '' : '건물내역'), td(x)]); }).join(''), tr([th('표 제 부', 2)]))
          + gu('갑 구 (소유권에 관한 사항)', '권리자 및 기타사항', f.gap) + gu('을 구 (소유권 이외의 권리에 관한 사항)', '채권최고액 · 보증금 (원)', f.eul)
          + '<p class="kdn">' + cell(f.foot) + '</p><p class="kdn">올린 등기부에서 읽은 값입니다. 순위번호는 이 표의 표시 순서이며, 접수일자·접수번호와 실제 순위번호는 등기부 원본에서 확인하세요.</p>';
      },
      useplan: function (f, P, i, n) { return planSheet(f, i, n, !P); },
      jijeok: function (f) {   /* 698 — 지적도·임야도 등본 원본 틀(세로). 발급번호·관인·QR 없이 참고용 */
        var sc = (f.scale ? '등록 ' + (/^\d+$/.test(f.scale) ? '1:' + f.scale : f.scale) + '\n' : '') + (f.outScale ? '출력 1:' + f.outScale : '출력 축척 없음');   /* 727 — 도면은 필지에 맞춰 그리므로 대장 축척(등록)과 종이 축척(출력)을 나눠 적는다 */
        return '<div class="kj"><h4>' + f.title + '</h4>'
          + table('kjh', [13, 37, 13, 17, 8, 12], tr([tl('조회번호'), td('***************'), tl('처리시각'), td(f.at ? hms(f.at).replace(/^(\d+):(\d+):(\d+)$/, '$1시 $2분 $3초') : '-'), tl('구 분'), td('1차 참고용')])
            + tr([tl('토지소재'), td(f.site, { c: 'l' }), tl('지 번'), td(f.no + '번지'), tl('축 척'), td(sc)]))
          + '<div class="kjm">' + (f.mapImg ? '<img alt="지적도 — 해당 필지와 주변 필지 지번" src="' + f.mapImg + '">' : planMap(f, true)) + '</div>'
          + '<div class="kjf">' + STAMP + '<p>' + (f.san ? '임야도' : '지적도') + ' 자료에 의하여 작성한 참고 도면입니다.<br>이 도면으로는 지적측량에 사용할 수 없습니다.</p><p>' + ymd() + ' 조회</p><p class="kdoc-foot">' + FOOT + '</p></div></div>';
      },
      air: function (f) {   /* 700 — 06 항공지도 실제 그림 */
        return '<div class="kj"><h4>항공지도</h4>'
          + table('kjh', [13, 37, 13, 17, 8, 12], tr([tl('조회번호'), td('***************'), tl('처리시각'), td(f.at ? hms(f.at).replace(/^(\d+):(\d+):(\d+)$/, '$1시 $2분 $3초') : '-'), tl('구 분'), td('1차 참고용')])
            + tr([tl('토지소재'), td(f.site, { c: 'l' }), tl('지 번'), td(f.no + '번지'), tl('그 림'), td('항공사진')]))
          + '<div class="kjm">' + (f.mapImg ? '<img alt="항공지도 — 항공사진 위 해당 필지 경계와 주변 지번" src="' + f.mapImg + '">' : planMap(f, true)) + '</div>'
          + '<div class="kjf">' + STAMP + '<p>항공사진에 지적 경계를 겹친 참고 도면입니다.<br>이 도면으로는 지적측량에 사용할 수 없습니다.</p><p>' + ymd() + ' 조회</p><p class="kdoc-foot">' + FOOT + '</p></div></div>';
      }
    };
    var WM = '<div class="kwm" aria-hidden="true">' + new Array(7).join('<i>참고용</i>') + '</div>';   /* 원본으로 오인되지 않게 — 화면·인쇄·그림 어디서도 빼지 않는다 */
    function docHTML(doc, o, shot) {
      var F = doc.forms(), one = o === 'land-one' && doc.kind === 'land', orig = o === 'bldg-orig' && doc.kind === 'bldg', P = o === 'plan-land' || one || orig ? false : (o === 'port' || doc.kind === 'useplan' || doc.kind === 'jijeok' || doc.kind === 'air'), out = [];   /* 698 — 04 가로판은 'plan-land', 토지대장 원본 한 쪽판은 'land-one', 건축물 원본 틀은 'bldg-orig'일 때만. 기본은 기존 그대로 */
      F.forEach(function (f) {
        if (f.none) { out.push('<p class="knone">' + (f.un > 1 ? '<b>' + cell(f.jb) + '</b> ' : '') + cell(f.none) + '</p>'); return; }
        for (var m = 1, mn = doc.kind === 'bldg' && (orig || !f.jip || f.miss) ? bldgSeq(f, orig).length : doc.kind === 'land' && !P ? (one ? 1 : landParts(f.u)) : f.n || 1; m <= mn; m++)   /* 714후속3 — 일반건축물은 갑 한 쪽만 그리는데 쪽수를 전유 행수(f.n=2)로 세어 같은 갑 쪽이 두 번 나왔다(어유지리 24=25·26=27·28=29, 69쪽). 일반·미조회는 1쪽으로 고정해 66쪽 */ out.push('<section class="kdoc kdoc-' + doc.kind + (P ? ' port' : '') + '" aria-label="' + cell(f.title + ' · ' + f.no) + '">' + WM + (f.un > 1 && f.first && m === 1 ? '<p class="kdoc-cap">' + f.ui + ' / ' + f.un + ' 필지 · ' + cell(f.jb) + '</p>' : '')
          + DRAW[doc.kind](f, P, doc.kind === 'bldg' || doc.kind === 'land' ? m : f.ui, f.un, one, orig) + ((doc.kind === 'land' && !P) || doc.kind === 'useplan' || doc.kind === 'jijeok' || doc.kind === 'air' ? '' : '<div class="kbs">' + (doc.kind === 'deed' ? '' : STAMP) + '<p class="kdoc-foot">' + FOOT + '</p></div>' + (doc.kind === 'bldg' ? band(f) : '')) + '</section>');   /* 711 — 워터마크 층: 도면 그림(-2) < 참고용(-1, 10%) < 글자·표. html2canvas 는 음수 층을 DOM 역순으로 쌓아 WM 을 맨 앞에 둔다 */
      });
      if (shot && out.length > SHOT_MAX) { out.push('<p class="knone">그림에는 앞 ' + SHOT_MAX + '장만 담았습니다(전체 ' + (out.length) + '장) — 나머지는 호를 골라 따로 보세요</p>'); out.splice(SHOT_MAX, out.length - SHOT_MAX - 1); }
      return out.join('');
    }

    /* =====================================================================
       065 — 호실 요약 · 건물 스펙 · 확장 4종(호별 표 · 층별 개요 · 최근 실거래 · 입주 상가)
       · 공문서 양식(.kdoc) 밖에만 놓는다. 받은 응답만 쓰고 없는 값은 만들지 않는다(0 은 0 그대로).
       · 고른 호는 02 양식과 같은 HO, 평/㎡·더보기는 V — 메모리에만 두고 저장하지 않는다.
       ===================================================================== */
    var V = { unit: 'p', more: {} }, DEEDQ = '등기부 확인 필요';
    function hoN(s) { return clean(s).toUpperCase().replace(/^제\s*/, '').replace(/\s+/g, '').replace(/호$/, '').replace(/^(?:지하층?|지층|지|비|B)-?(?=\d)/, 'B').replace(/^(B?)0+(?=.)/, '$1'); }   /* '제603호'·'0603' → '603' · '지하3호'·'비03' → 'B3' */
    function dongN(s) { var m = clean(s).match(/\d+/); return m ? String(+m[0]) : ''; }
    function floorN(s) { var m = clean(s).match(/^(지하|지|B)?\s*(\d+)\s*층?$/i); return m ? (m[1] ? '-' : '') + +m[2] : ''; }   /* '각층'·'지하층'은 비교하지 않는다 */
    function nat(p, q) { return String(p || '').localeCompare(String(q || ''), 'ko', { numeric: true }); }
    function flOf(x) { var t = clean(x.flrNoNm); return t.replace(/^지(\d+)층?$/, '지하 $1층').replace(/^(\d+)$/, '$1층') || (x.flrNo ? x.flrNo + '층' : '-'); }
    function aT(v) { return num(v, 2) + '㎡ (' + num(v / PY, 1) + '평)'; }
    function aU(v) { return !(v > 0) ? '-' : V.unit === 'p' ? num(v / PY, 1) + '평' : num(v, 2) + '㎡'; }
    function hoLabel(g) { return [g.dong, clean(g.ho).replace(/호$/, '') + '호'].filter(Boolean).join(' '); }
    function hoGroups(c) {   /* 전유 행 → 호 목록(동·호·대장번호가 같으면 한 호) */
      var by = {}, out = [];
      (c.expos || []).forEach(function (x) {
        if (String(x.exposPubuseGbCd) !== '1') return;
        var key = clean(clean(x.dongNm) + ' ' + clean(x.hoNm)), id = key + '|' + (x.mgmBldrgstPk || '');
        if (!by[id]) out.push(by[id] = { key: key, pk: String(x.mgmBldrgstPk || ''), dong: clean(x.dongNm), ho: clean(x.hoNm), floor: flOf(x) });
      });
      return out.sort(function (a, b) { return nat(a.dong, b.dong) || (/^지/.test(b.floor) - /^지/.test(a.floor)) || nat(a.floor, b.floor) || nat(a.ho, b.ho); });
    }
    function hoRows(c, g, gb) { return (c.expos || []).filter(function (x) { return String(x.exposPubuseGbCd) === gb && clean(clean(x.dongNm) + ' ' + clean(x.hoNm)) === g.key && (!g.pk || !x.mgmBldrgstPk || String(x.mgmBldrgstPk) === g.pk); }); }
    function hoHit(c) {   /* 주소에 적힌 호 ↔ 전유부 */
      var h = c.ho; if (c.mode === 'multi' || !h || !h.ho) return null;
      var G = hoGroups(c).filter(function (g) { return hoN(g.ho) === hoN(h.ho); }), t;
      if (h.dong && G.some(function (g) { return dongN(g.dong); })) G = G.filter(function (g) { return dongN(g.dong) === dongN(h.dong); });
      if (h.floor && G.length > 1) { t = G.filter(function (g) { return floorN(g.floor) === floorN(h.floor); }); if (t.length) G = t; }
      if (!G.length) return { st: c.wait.book || c.expoWait || c.expoHoWait ? 'wait' : (c.bldg && c.bldg.miss) || (c.expoHoMiss && (c.expoMiss || c.expoPart)) ? 'miss' : 'none' };
      if (G.length > 1) { t = G.filter(function (g) { return g.key === HO[c.pnu]; }); if (t.length !== 1) return { st: c.expoWait ? 'wait' : 'many', n: G.length }; G = t; }   /* 같은 호가 여러 동 — 값을 섞지 않는다 */
      return { st: 'ok', g: G[0] };
    }
    function quota(c, g) {   /* 대지권 비율 — 응답 ldaQotaRate '분자/분모' 그대로 */
      if (c.hoCoWait) return { st: 'wait' };
      var L = (c.hoCo || []).filter(function (x) {
        var a = dongN(x.buldDongNm), b = dongN(g.dong), p = floorN(x.buldFloorNm), q = floorN(g.floor);
        return hoN(x.buldHoNm) === hoN(g.ho) && !(a && b && a !== b) && !(p && q && p !== q);
      }), on = L.filter(function (x) { var k = clean(x.clsSeCodeNm); return !k || k === '현재'; });
      if (L.length && !on.length) return { st: 'closed' };
      var r = uniq(on.map(function (x) { return clean(x.ldaQotaRate); })); if (r.length !== 1) return { st: 'none' };
      var m = r[0].replace(/,/g, '').split('/'), n0 = +m[0], den = +m[1]; if (!(n0 > 0 && den > 0 && n0 <= den)) return { st: 'none' };
      function near(a, p) { return a > 0 && Math.abs(den - a) / a <= p; }
      return { st: 'ok', n: n0, den: den, m2: near(c.area, .05) || near(c.bldg && c.bldg.list[0] && c.bldg.list[0].platArea, .05), same: near(c.area, .01) };   /* 분모가 대지면적과 맞을 때만 분자를 ㎡ 로 읽는다 */
    }
    function hxDl(a) { return '<dl>' + a.map(function (x) { return '<div><dt>' + cell(x[0]) + '</dt><dd>' + cell(x[1]) + '</dd></div>'; }).join('') + '</dl>'; }
    function hoBox(c, h) {
      var no = clean(c.ho.ho).replace(/^B/, '지하 '), t = (c.ho.dong ? c.ho.dong + '동 ' : '') + no + '호';
      if (h.st !== 'ok') return '<h4>' + cell(t) + '</h4><p class="hxn">' + cell(h.st === 'wait' ? '전유부에서 ' + t + '를 찾는 중…' : h.st === 'miss' ? '전유부 미조회 — 건축물대장 원본 확인' : h.st === 'many' ? t + '가 ' + h.n + '곳에 있습니다 — 동을 함께 넣어 다시 조회하세요' : '전유부에서 ' + t + '를 찾지 못했습니다 — 건축물대장 원본 확인') + '</p>';
      var g = h.g, ex = hoRows(c, g, '1'), co = hoRows(c, g, '2'), f = function (x) { return +x.area; }, one = ex[0] || {}, q = quota(c, g), A = [];
      A.push(['전용면적', sum(ex, f) > 0 ? aT(sum(ex, f)) : '미조회'], ['공용면적', sum(co, f) > 0 ? aT(sum(co, f)) : co.length ? '0㎡' : '미조회']);
      A.push(['호별 용도', [uniq(ex.map(function (x) { return clean(x.etcPurps) || clean(x.mainPurpsCdNm); })).join(', ') || '미조회', clean(one.strctCdNm)].filter(Boolean).join(' · ')]);
      if (q.st === 'ok') {
        A.push(['대지권 비율', num(q.n / q.den * 100, 4) + '% (' + q.n.toLocaleString('ko-KR') + ' / ' + q.den.toLocaleString('ko-KR') + (q.m2 ? '㎡' : '') + ')']);
        A.push(['대지권 면적', q.m2 ? aT(q.n) : DEEDQ], ['대지권 공시지가 환산', q.m2 ? (c.jiga > 0 ? c.fmt(q.n * c.jiga) : '공시지가 미확인') : DEEDQ]);
        if (c.area && !q.same) A.push(['대지 면적 대조', '대지 ' + q.den.toLocaleString('ko-KR') + (q.m2 ? '㎡' : '') + ' (대지권 분모) · 토지대장 ' + num(c.area, 1) + '㎡']);
      } else A.push(['대지권 비율', q.st === 'wait' ? '조회 중…' : q.st === 'closed' ? '대지권 말소 — ' + DEEDQ : DEEDQ]);
      return '<h4>' + cell(hoLabel(g)) + ' · ' + cell(g.floor) + ' <small>전유부 자동 매칭</small></h4><div class="hxb">' + hxDl(A) + '</div>';
    }
    function spec(c) {
      var b = c.bldg; if (c.wait.book || !b) return '';
      if (b.miss || (!b.list.length && b.raw)) return '<h4>건물 스펙</h4><p class="hxn">건물 정보 미조회 — 정부24 건축물대장 원본 확인</p>';
      var x = b.list[0], A = []; if (!x) return '';
      function n0(v) { return v == null ? '미조회' : num(v); }
      A.push(['승강기', x.elvRide == null && x.elvEmer == null ? '미조회' : !x.elvRide && !x.elvEmer && x.elvRide != null && x.elvEmer != null ? '승강기 없음' : '승용 ' + n0(x.elvRide) + ' · 비상용 ' + n0(x.elvEmer)]);
      var P = [['옥내 자주식', x.pkInAuto], ['옥외 자주식', x.pkOutAuto], ['옥내 기계식', x.pkInMech], ['옥외 기계식', x.pkOutMech]], K4 = P.filter(function (p) { return p[1] != null; }), tot = x.totPkng != null ? x.totPkng : K4.length ? sum(K4, function (p) { return p[1]; }) : null;
      A.push(['주차장', tot == null ? '미조회' : !tot && (K4.length === 4 || x.totPkng === 0) ? '주차 없음' : P.map(function (p) { return p[0] + ' ' + n0(p[1]); }).join(' · ') + ' · 합계 ' + num(tot) + '대']);
      if (x.purps || x.etc) A.push(['주용도', [x.purps && x.etc && x.etc !== x.purps ? x.purps + ' (' + x.etc + ')' : x.purps || x.etc, x.strct ? '구조 ' + x.strct : ''].filter(Boolean).join(' · ')]);
      if (x.up || x.dn) A.push(['층수', (x.dn ? '지하 ' + x.dn + '층 / ' : '') + '지상 ' + x.up + '층' + (x.ht ? ' · 높이 ' + num(x.ht, 1) + 'm' : '')]);
      if (/^\d{8}$/.test(x.useApr)) A.push(['준공', x.useApr.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3')]);
      if (x.area) A.push(['연면적', aT(x.area) + (x.platArea ? ' · 대지면적 ' + num(x.platArea, 1) + '㎡' : '')]);
      if (x.bcRat || x.vlRat) A.push(['건폐율·용적률', [x.bcRat ? '건폐율 ' + num(x.bcRat, 2) + '%' : '', x.vlRat ? '용적률 ' + num(x.vlRat, 2) + '%' : ''].filter(Boolean).join(' · ')]);
      return '<h4>건물 스펙 <small>표제부' + (b.list.length > 1 ? ' · ' + b.list.length + '동 중 가장 큰 동' + (x.dong ? ' ' + cell(x.dong) : '') : '') + '</small></h4>' + hxDl(A);
    }
    function hoTop(c) {   /* 한페이지·한 장 요약 맨 위 — 호 값 먼저, 토지 전체 값은 맨 아래 작게 */
      if (c.mode === 'multi' || (c.parcels && c.parcels.length > 1)) return '';
      var h = hoHit(c), s = spec(c); if (!h && !s) return '';
      return '<section class="hx hxtop" aria-label="호실 요약 · 건물 스펙">' + (h ? hoBox(c, h) : '') + s
        + (h && h.st === 'ok' && c.area ? '<p class="hxall">「토지 전체 기준」 면적 ' + ar(c.area) + (c.jiga ? ' · 공시지가 ' + num(c.jiga) + '원/㎡' + (c.gosi ? ' (' + cell(c.gosi) + ')' : '') : '') + (c.jigaTotal ? ' · 공시지가 합계 ' + c.fmt(c.jigaTotal) : '') + '</p>' : '') + '</section>';
    }
    function hxTbl(cols, rows, r) { return '<table class="hxt' + (r.length ? r.length === 1 ? ' u' : '' : ' w') + '"><thead><tr>' + cols.map(function (x, i) { return '<th scope="col"' + (r.indexOf(i) >= 0 ? ' class="r"' : '') + '>' + x + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (a) { return '<tr>' + a.map(function (x, i) { return '<td' + (r.indexOf(i) >= 0 ? ' class="r"' : '') + '>' + cell(x) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>'; }
    function hxCut(k, rows, st) {   /* 기본 5줄 + 더보기 */
      var all = V.more[k] || rows.length <= 5;
      return { rows: all ? rows : rows.slice(0, 5), foot: rows.length <= 5 ? '' : '<p class="hxm"><span>' + (all ? '전체 ' + rows.length : '전체 ' + rows.length + ' 중 5') + '</span>' + (st ? '' : '<button type="button" class="hxno" data-more="' + k + '">' + (all ? '접기' : '더보기') + '</button>') + '</p>' };
    }
    function hxPick(c) {   /* 지금 보고 있는 호 : 고른 호 → 주소의 호 → 첫 호 */
      var G = hoGroups(c), h = hoHit(c), g = G.filter(function (x) { return x.key === HO[c.pnu]; })[0];
      return { G: G, g: g || (h && h.st === 'ok' ? h.g : G[0]) };
    }
    function hxHo(c, st, pick) {
      var o = hxPick(c), g = o.g, G = o.G, b = c.bldg;
      var btn = st ? '' : '<button type="button" class="hxno" data-act="unit" aria-label="평과 제곱미터 바꾸기">평 ⇅</button>', T = function (x) { return '<div class="hxh"><h5>호별 전유·공용' + x + '</h5>' + btn + '</div>'; };
      if (!g) return T('') + '<p class="hxn">' + (c.expoWait || c.expoHoWait ? '전유부·공용부분 조회 중…' : !c.expoMiss && !c.expoHoMiss && !b.list.some(function (x) { return x.gb === '집합' || x.gb === '2'; }) ? '호별 전유부 없음 (집합건물 아님)' : '전유부 자료 없음 — 건축물대장 원본 확인') + '</p>';
      function sel(k, name, list, v) { return list.length < 2 && !list[0][1] ? '' : '<label><span>' + name + '</span><select data-hsel="' + k + '">' + list.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === v ? ' selected' : '') + '>' + cell(x[1]) + '</option>'; }).join('') + '</select></label>'; }
      var D = uniq(G.map(function (x) { return x.dong; })), inD = G.filter(function (x) { return x.dong === g.dong; }), F = uniq(inD.map(function (x) { return x.floor; })), inF = inD.filter(function (x) { return x.floor === g.floor; });
      var pk = st || !pick ? '' : '<div class="hxs hxno">' + (D.length ? sel('dong', '동', D.map(function (x) { return [x, x]; }), g.dong) : '') + (F.join('') !== '-' ? sel('floor', '층', F.map(function (x) { return [x, x]; }), g.floor) : '') + sel('ho', '호', inF.map(function (x) { return [x.key, x.ho || '-']; }), g.key) + '</div>';
      function ord(x) { var t = flOf(x); return /^지/.test(t) ? 3 : /각층/.test(t) ? 2 : 1; }
      var rows = hoRows(c, g, '1').concat(hoRows(c, g, '2').sort(function (a, d) { return ord(a) - ord(d) || nat(flOf(a), flOf(d)); })).map(function (x) { return [clean(x.exposPubuseGbCdNm) || (String(x.exposPubuseGbCd) === '1' ? '전유' : '공용'), flOf(x), aU(+x.area), clean(x.mainAtchGbCdNm).charAt(0) || '-', clean(x.etcPurps) || clean(x.mainPurpsCdNm) || '-']; });
      return T(' <small>' + cell(hoLabel(g)) + ' · ' + cell(g.floor) + '</small>') + pk + hxTbl(['구분', '층', '면적', '주/부', '용도'], rows, [2]) + (c.expoPart ? '<p class="hxc">호가 많아 일부 호만 담았습니다. 주소에 호를 넣으면 그 호를 따로 조회합니다.</p>' : '');
    }
    function hxFlr(c, st) {
      var id = c.bldg.list[0] && c.bldg.list[0].id, L = (c.flrs || []).filter(function (x) { return !id || !x.mgmBldrgstPk || String(x.mgmBldrgstPk) === id; }), H = '<div class="hxh"><h5>층별 개요</h5></div>';
      if (!L.length) return H + '<p class="hxn">' + (c.flrWait ? '층별개요 조회 중…' : c.flrMiss ? '층별개요 미조회 — 건축물대장 원본 확인' : '층별개요 자료 없음 — 건축물대장 원본 확인') + '</p>';
      function o(x) { var g = clean(x.flrGbCdNm); return /옥탑/.test(g) ? 0 : /지하/.test(g) ? 2 : 1; }
      L = L.slice().sort(function (a, b) { return o(a) - o(b) || (o(a) === 2 ? 1 : -1) * ((+a.flrNo || 0) - (+b.flrNo || 0)); });
      var k = hxCut('flr', L.map(function (x) { return [clean(clean(x.flrGbCdNm) + ' ' + (+x.flrNo ? x.flrNo : clean(x.flrNoNm))) || '-', clean(x.etcPurps) || clean(x.mainPurpsCdNm) || '-', clean(x.strctCdNm) || clean(x.etcStrct) || '-', aU(+x.area)]; }), st);
      return H + hxTbl(['층', '용도', '구조', '면적'], k.rows, [3]) + k.foot;
    }
    function hxTx(c, st) {
      var L = c.txList || [], land = c.kind === '토지', H = '<div class="hxh"><h5>주변 최근 실거래' + (L.length ? ' <small>' + cell(c.txWhere) + ' · ' + cell(c.kind) + (c.txSub || '') + ' ' + '매매 최근 6개월</small>' : '') + '</h5></div>';
      if (c.txWait) return H + '<p class="hxn">최근 실거래 조회 중…</p>';
      if (c.txMiss) return H + '<p class="hxn">최근 실거래 미조회' + (st ? '' : ' — <button type="button" class="hxno" data-hxre="re:sale">다시 시도</button>') + '</p>';
      if (!L.length) return H + '<p class="hxn">최근 6개월 거래 없음</p>';
      return H + hxTbl(['거래일', land ? '지목' : '층/호', '면적<br>(㎡)', '거래금액', '㎡당 단가<br>(원)', '평당 단가<br>(만원)'], L.map(function (x) { return [x.d, x.fl, num(x.ar, 2), c.fmt(x.amt), unitM(x), unitP(x)]; }), [2, 3, 4, 5]).replace('class="hxt', 'class="hxt tx');
    }
    /* 660 — 행별 단가 : ㎡당 = 거래금액 ÷ 면적, 평당 = 거래금액 ÷ (면적 ÷ 3.305785). 계산이 안 되면 — */
    function unitM(x) { return x.ar > 0 && x.amt > 0 ? num(Math.round(x.amt / x.ar)) : '—'; }
    function unitP(x) { return x.ar > 0 && x.amt > 0 ? num(Math.round(x.amt / (x.ar / PY) / 1e4)) : '—'; }
    function hxStore(c, st) {
      var L = c.stores || [], H = '<div class="hxh"><h5>입주 상가·업체' + (L.length ? ' <small>' + L.length + '곳</small>' : '') + '</h5></div>';
      if (c.storeWait) return H + '<p class="hxn">입주 상가 조회 중…</p>';
      if (c.storeMiss) return H + '<p class="hxn">상가정보 API 키 연결 필요</p>';
      if (!L.length) return H + '<p class="hxn">' + cell(c.storeNote || '이 건물 입주 상가·업체 정보 없음') + '</p>';
      function fn(x) { var m = String(x.flrNo || '').trim().match(/^(지하|지|B|-)?\s*(\d+)/i); return m ? (m[1] ? -1 : 1) * m[2] : 999; }
      var k = hxCut('store', L.slice().sort(function (a, b) { return fn(a) - fn(b) || nat(a.bizesNm, b.bizesNm); }).map(function (x) { var f = fn(x); return [clean(x.bizesNm) + (clean(x.brchNm) ? ' (' + clean(x.brchNm) + ')' : ''), f === 999 ? '—' : f < 0 ? '지하 ' + -f + '층' : f + '층', clean(x.indsSclsNm) || clean(x.indsMclsNm) || clean(x.indsLclsNm) || '—']; }), st);
      return H + hxTbl(['상호', '층', '업종'], k.rows, []) + k.foot;
    }
    function ext(c, o) {   /* o: { stat: 저장·인쇄용(조작 단추 없음), only: '02'·'19' 시트용 } */
      if (!c || c.mode === 'multi' || (c.parcels && c.parcels.length > 1) || c.wait.book) return '';
      o = o || {}; var st = !!o.stat, b = c.bldg && c.bldg.list.length, A = [];
      if (o.only !== 'sale' && b) A.push(hxHo(c, st, !o.only), hxFlr(c, st));
      if (o.only !== 'bldg') A.push(hxTx(c, st));
      if (!o.only && b) A.push(hxStore(c, st));
      if (!A.length) return '';
      return (o.only ? '' : '<h3 class="hxT">' + (b ? '건물·호실 상세' : '주변 거래') + '</h3>') + '<section class="hx">' + A.map(function (x) { return '<div class="hxp">' + x + '</div>'; }).join('') + '</section>';
    }
    function hxAct(b) {   /* 평⇅ · 더보기 — 처리했으면 true */
      var k = b.getAttribute('data-more');
      if (k) V.more[k] = !V.more[k]; else if (b.getAttribute('data-act') === 'unit') V.unit = V.unit === 'p' ? 'm' : 'p'; else return false;
      return true;
    }
    function hxSel(e, c) {   /* 동·층·호 고르기 — 02 양식의 호 선택과 같은 값을 쓴다 */
      var k = e.getAttribute('data-hsel'), o = hxPick(c), v = e.value; if (!k || !o.g) return false;
      var L = o.G.filter(function (x) { return k === 'dong' ? x.dong === v : k === 'floor' ? x.dong === o.g.dong && x.floor === v : x.key === v; });
      if (L[0]) { HO[c.pnu] = L[0].key; HO.v = (HO.v || 0) + 1; }
      return true;
    }

    /* ---------- 24칸 판정 ---------- */
    function rooms(c) {
      var W = c.wait || {}, M = c.mode === 'multi', out = [], NQ = '미조회 — 전체 진단에서', U = c.use && dedupeUses(c.use), R = c.deed;
      /* s 가 '' 이면 아직 조회 중(불 꺼짐) */
      function add(key, s, value, rows, note, x) {
        var d = DEF[out.length]; x = x || {};
        out.push({ n: out.length + 1, g: d[1], key: key, name: d[2], full: d[3] || d[2], s: s, label: s ? ST[s] : '조회 중', value: s ? value : '조회 중…', rows: rows || [], note: note, acts: (x.acts || []).concat(M ? ['one'] : []), list: LIST[key === 'right' ? 'deed' : key] ? LIST[key === 'right' ? 'deed' : key](c, key === 'right') : null, doc: DOC[key] ? docOf(key, c) : null, todo: x.todo || (s === 'none' ? TODO[key] : note.split(/ — |\. /)[0]) });
      }
      function pend(w) { return !!w; }
      function names(rx) { return (U || []).filter(function (x) { return rx.test(x.nm); }); }
      function hit(L) { return uniq(L.map(function (x) { return x.cn; })).map(function (cn) { return cn + ': ' + uniq(L.filter(function (x) { return x.cn === cn; }).map(function (x) { return x.nm; })).join(', '); }).join(' · '); }
      var v, s, L, t;

      /* 01 */
      add('land', pend(W.book) ? '' : c.area && c.mok ? 'ok' : 'none', c.area && c.mok ? c.mok + ' · ' + ar(c.area) + (c.calc ? ' · 지적도 계산' : '') : '미확인', null,
        !W.book && !units(c).some(function (u) { return u.lad && Object.keys(u.lad).length; }) ? '대장 응답이 있을 때만 양식으로 표시합니다. 위 지목·면적은 토지특성·지적도 자료 기준이니 정부24 원본에서 확인하세요.' : '토지대장은 공개 API 값으로 채웠습니다. 소유자·토지등급(기준수확량등급)·등급수정연월일은 자동 조회에 없어 "-"·"미조회"로 두었습니다 — 정부24 원본에서 확인하세요.' + (c.calc ? ' 면적은 대장 값을 받지 못해 지적도 경계로 계산했습니다.' : '') + (units(c).some(function (u) { return years(u).more; }) ? ' 공시지가는 최신 7개년 표시입니다.' : ''), { acts: c.area && !c.ladMiss ? [] : ['re:parcel'], todo: c.area && c.mok ? '정부24 토지대장 원본에서 소유자 확인' : '' });
      /* 02 */
      var b = c.bldg, bn = b && b.list.length, b1 = bn ? b.list[0] : null;
      add('bldg', pend(W.book) ? '' : !b || b.miss ? 'none' : 'info', !b || b.miss ? '미확인' : bn > 1 ? '건축물 ' + bn + '동' : bn ? [b1.purps || b1.etc || '건축물 1동', b1.up ? '지상' + b1.up + '층' : ''].filter(Boolean).join(' · ') : b.raw ? '건축물 있음 (세부 미확인)' : '건축물 없음 (나대지·임야)', null,
        !bn ? '건축물대장 응답이 있을 때만 양식으로 표시합니다. 무허가·위반건축물 여부는 자동 조회에 없습니다 — 정부24·세움터 원본에서 확인하세요.'
          : '건축물대장(표제부·전유부) 공개 API 값으로 채웠습니다. 소유자·지분·등록번호는 자동 조회에 없어 "미조회"로 두었습니다 — 정부24 건축물대장 원본에서 확인하세요. 무허가·위반건축물 여부도 원본에서 확인하세요.'
          + ((c.expos || []).length ? ' 여러 호면 위에서 호를 고르세요. 공동주택 가격·변동사항은 자동 조회에 없어 "미조회"입니다.' + (c.expoPart ? ' 전유부·공용부분이 많아 앞 ' + num(c.expos.length) + '건만 담았습니다.' : '') : c.expoWait ? '' : c.expoMiss ? ' 전유부를 받지 못해 표제부 기준으로 표시합니다.' : ' 전유부 응답이 없어 표제부 기준으로 표시합니다.')
          + (bn > 1 ? ' 건물 ' + bn + '동 — 건물ID·명칭은 가장 큰 동 기준입니다.' : ''), { acts: b && !M && (b.miss || c.expoMiss) ? ['re:bldg'] : [], todo: b && !b.miss ? '정부24 건축물대장 원본에서 위반 여부 확인' : '' });
      /* 03 */
      if (!R) add('deed', 'none', '등기부 필요', null, M ? '묶음 조회에서는 등기부를 보지 않습니다 — [이 필지 전체 진단]에서 등기부 PDF를 올리면 이 칸이 켜집니다.' : '아래 「등기부 · 보증금 지킴이」에서 등기부 PDF를 올리면 갑구·을구를 읽어 이 칸이 켜집니다.', { acts: M ? [] : ['deed'] });
      else {
        var sr = serious(R, 1), soft = R.other.filter(function (x) { return /전세권|지상권|지역권/.test(x); }), mt = '근저당 ' + R.mort.length + '건 · ' + (R.mortNa ? '채권최고액 미확인' : c.fmt(R.mortSum));
        add('deed', sr.length ? 'bad' : R.mort.length || soft.length ? 'warn' : unread(R) ? 'none' : 'ok', sr.length ? sr.join(' · ') + (R.mort.length ? ' · ' + mt : '') : R.mort.length ? mt : soft.length ? uniq(soft).join('·') + ' 있음' : unread(R) ? '근저당 미확인 — 요약 포함본 필요' : '읽은 범위에 문제 없음', null,
          '고객이 올린 등기부 기준입니다. 계약 전 근저당 말소 조건을 특약에 넣고 잔금일에 다시 확인하세요.', { acts: ['deed'], todo: sr.length ? '권리 말소·소유자 동의 확인 전 계약 보류' : R.mort.length ? '말소 조건 특약 · 잔금일 재확인' : unread(R) ? '「주요 등기사항 요약」 포함본으로 확인' : '원문에서 권리 내용 확인' });
      }
      /* 04 */
      L = U || [];
      var mv = (c.moves || []).slice(0, 3).map(function (x) { return x.d + ' ' + x.t; });
      add('useplan', pend(W.use) ? '' : L.length ? 'info' : 'none', L.length ? uniq(L.map(function (x) { return x.nm; })).slice(0, 3).join(', ') + ' · ' + L.length + '개' : c.useMiss ? '미확인' : '자료 없음', null,
        '토지이용계획확인원(토지e음) 기준입니다. 건폐율·용적률은 지자체 조례 확인이 필요합니다.' + (mv.length ? ' 토지이동 최근 ' + mv.length + '건: ' + mv.join(' · ') : ''), { acts: c.useMiss && !M ? ['re:use'] : [] });
      /* 05 ~ 08 */
      var hasR = !!(c.rings && c.rings.length);
      add('jijeok', pend(W.parcel) ? '' : hasR ? 'ok' : 'none', hasR ? '경계 확인 · 지적면적 ' + num(c.ringArea, 1) + '㎡' : '미확인', hasR ? [['필지 번호', c.no], ['지목', c.mok || '미확인'], ['지적도 면적', ar(c.ringArea)], ['꼭짓점 수', num(sum(c.rings, function (r) { return Math.max(0, r.length - 1); })) + '개']] : [['지적 경계', '받지 못함']],
        hasR ? '지적도 경계를 받았습니다 — 지도에서 위성과 겹쳐 보세요.' : '지적도 경계를 받지 못했습니다 — 잠시 뒤 다시 조회해 주세요.', { acts: hasR && !M ? ['map'] : [] });
      add('air', pend(W.parcel) ? '' : hasR ? 'info' : 'none', hasR ? '위성 지도로 보기' : '미확인', [['위성영상', 'Vworld 위성 지도 (지도를 열 때 불러옴)'], ['지적도 겹쳐보기', hasR ? '가능' : '경계를 받지 못해 열 수 없음']], hasR ? '판정 값이 아닙니다 — 지도를 열어 현황을 눈으로 확인하세요.' : '필지 경계를 받지 못해 지도를 열 수 없습니다.', { acts: hasR && !M ? ['map'] : [] });
      s = c.ll ? 'info' : W.parcel ? '' : 'none';
      add('view3d', s, c.ll ? '도심 3D · 이 건물 보기' : '미확인', [['도심 3D', '이 건물 입체로 보기'], ['3D 일조·지형', '태양·경사 입체 보기']], '보기 도구입니다 — 저장하는 판정 값이 아닙니다.', { acts: c.ll && !M ? ['city', 'sun'] : [] });
      add('drone', s, c.ll ? '드론뷰 50° 보기' : '미확인', [['시점', '항공 사진을 50° 기울여 보기'], ['지적 경계', '겹쳐 보기 가능']], '현장에 가지 않아도 필지 모양과 앞쪽 조망을 봅니다.', { acts: c.ll && !M ? ['drone'] : [] });
      /* 687 — 3D 일조권: 3D뷰 칸 안에만 있던 것을 따로 한 칸으로. 경사도는 집합건물에서 접힌 코너로 옮겨지므로 반드시 그룹의 맨 뒤 */
      t = M ? !!(c.rings && c.rings.length) : c.ll;
      add('sun', t ? 'info' : W.parcel ? '' : 'none', t ? '3D 일조·그림자 보기' : '미확인', [['시간', '하루 24시간 그림자 움직임'], ['계절', '동지·춘분·하지·오늘 바로 고르기'], ['주변', '주변 건물·지형을 입체로 세워 보기']], '참고용 그림자 시뮬레이션입니다 — 법적 일조권 판정이 아닙니다.', { acts: t ? ['sun'] : [] });
      /* 09 */
      var o = c.slope, f1 = function (x, u) { return x == null || !isFinite(+x) ? '미확인' : num(+x, 1) + u; };
      add('slope', M ? 'none' : W.slope ? '' : !o ? 'none' : o.avg < 10 ? 'ok' : o.avg < 20 ? 'info' : 'warn', M ? NQ : o ? '평균 ' + f1(o.avg, '°') + ' · 15° 이상 ' + f1(o.p15, '%') : '미확인',
        o ? [['평균 경사', f1(o.avg, '°')], ['최소 / 최대', f1(o.min, '°') + ' / ' + f1(o.max, '°')], ['15° 이상 면적', f1(o.p15, '%')], ['25° 이상 면적', f1(o.p25, '%')], ['필지 안 고저차', f1(o.dh, 'm')], ['표고', f1(o.lo, '') + '~' + f1(o.hi, 'm')]] : [['경사', M ? '묶음 조회에서 조회하지 않음' : c.slopeWhy || '지형 자료를 받지 못했습니다']],
        '30m급 공개 지형자료로 계산한 값입니다. 허가 기준은 지자체·산지 구분마다 달라 이 색은 경사 크기 구간 표시일 뿐 허가 판정이 아닙니다.', { todo: M || !o ? TODO.slope : '토목 설계·지자체에서 경사 기준 확인' });
      /* 10 ~ 12 */
      t = c.touch || []; var road = t.filter(function (x) { return x.mok === '도'; }), rl = road.length ? road[0].len : 0, m = c.meng, side = c.roadSide || '';
      var roadT = road.length ? road.slice(0, 3).map(function (x) { return x.no + '(도) ' + num(x.len, 1) + 'm'; }).join(' · ') : '', clash = side && (m === 'yes' || m === 'suspect') && /맹지/.test(side) === (m === 'yes');
      var MV = { yes: '맹지 아님 · 도로 접면 2m 이상', 'short': '도로 접면 ' + num(rl, 1) + 'm — 확인 필요', priv: '확인 필요 — 개인 사도 여부', suspect: '도로 접한 필지 없음 — 확인 필요' };
      add('meng', M ? 'none' : W.meng ? '' : { yes: 'ok', 'short': 'warn', priv: 'warn', suspect: 'warn' }[m] || 'none', M ? NQ : MV[m] || '미확인',
        [['도로 접함', M ? '미조회' : { yes: '접함 (2m 이상)', 'short': '접함 (2m 미만)', priv: '지목이 확인되지 않는 필지에만 접함', suspect: '접한 도로 없음' }[m] || '미확인'], ['접한 도로 필지', roadT || (MV[m] ? '없음' : '미확인')], ['공부상 도로접면', side || '자료 없음'], ['판정 근거', '건축법 제44조 제1항 — 도로 2m 이상 접면']].concat(clash ? [['공부와 지적', '서로 다름 — 토지대장·지적도 확인']] : []),
        '지적도상 2m 이상 도로에 접하면 접도 의무를 충족합니다. 현황·도로 폭은 현장에서 확인하세요.', { acts: !M && m === 'unknown' ? ['re:meng'] : [], todo: M || !MV[m] ? TODO.meng : m === 'suspect' ? '진입로 확보(통행·토지사용승낙) 확인' : '현장·도로 폭과 도로 소유자 확인' });
      add('road', M ? 'none' : W.meng ? '' : side ? (/맹지/.test(side) ? 'warn' : 'info') : 'none', M ? NQ : side ? '공부상 ' + side : '자료 없음 — 현장·지적도 확인',
        [['공부상 도로접면', side || '자료 없음'], ['접한 도로 필지', roadT || (MV[m] ? '없음' : '미확인')], ['접면 길이', rl ? num(rl, 1) + 'm' : MV[m] ? '없음' : '미확인']], '토지특성 공부상 도로접면 표기입니다. 현황 도로 폭은 현장에서 확인하세요.', { todo: TODO.road });
      add('nbr', M ? 'none' : W.meng ? '' : 'none', '자료 없음 · 소유자 미조회', [['접한 필지', t.length ? t.length + '곳 — ' + t.slice(0, 12).map(function (x) { return x.no + (x.mok ? '(' + x.mok + ')' : ''); }).join(', ') + (t.length > 12 ? ' 외 ' + (t.length - 12) + '곳' : '') : '미확인'], ['소유자', '이 조회에서 받지 않음 — 토지대장·지적도에서 확인']],
        '맹지 해결을 위해 동의를 받을 상대를 찾으려면 접한 필지의 토지대장·등기부가 필요합니다.');
      /* 13 */
      L = zonesIn({ use: U });
      add('usezone', W.use ? '' : L.length ? 'info' : 'none', L.length ? L.join(' · ') : c.useMiss ? '미확인' : '자료 없음', null, '국토의 계획 및 이용에 관한 법률 소관 용도지역입니다. 건폐율·용적률은 지자체 조례 확인이 필요합니다.', { acts: c.useMiss && !M ? ['re:use'] : [] });
      /* 14 */
      var inx = (U || []).filter(function (x) { return x.cn !== '접함'; }), RX_BO = /(^|[^준])보전산지|임업용산지|공익용산지/, why = uniq(inx.filter(function (x) { return /개발행위허가제한지역|개발제한구역/.test(x.nm) || RX_BO.test(x.nm); }).map(function (x) { return x.nm; }));
      if (m === 'suspect') why.push('도로 접한 필지 없음'); else if (m === 'short') why.push('도로 접면 2m 미만'); else if (m === 'priv') why.push('개인 사도 여부');
      if (o && o.avg >= 25) why.push('평균 경사 ' + f1(o.avg, '°'));
      var full = U && U.length && MV[m] && o;
      add('develop', M ? 'none' : W.use || W.meng || W.slope ? '' : why.length ? 'warn' : full ? 'info' : 'none', M ? NQ : why.length ? '확인 필요 · ' + why.join(' · ') : full ? '뚜렷한 제한 구역 없음 — 최종 허가는 지자체 확인' : '미조회 — 일부 자료 없음',
        [['걸리는 점', why.join(' · ') || (full ? '조회한 범위에서 없음' : '미확인')], ['진입로', M ? '미조회' : MV[m] || '미확인'], ['경사', o ? '평균 ' + f1(o.avg, '°') : M ? '미조회' : '미확인'], ['확인할 것', '지자체 개발행위허가 부서 · 산지·농지 전용 여부']],
        '허가 가능 여부를 판정하는 칸이 아닙니다 — 개발행위허가는 지자체 인허가 부서 확인이 필요합니다.', { todo: TODO.develop });
      /* 15 */
      var sanL = uniq(inx.filter(function (x) { return /산지/.test(x.nm); }).map(function (x) { return x.nm; })), nongL = uniq(inx.filter(function (x) { return /농지|농업진흥|농업보호|영농/.test(x.nm); }).map(function (x) { return x.nm; }));
      var bo = sanL.some(function (x) { return RX_BO.test(x); }), any = sanL.concat(nongL), mk = String(c.mok || '');
      s = bo ? 'warn' : any.length || /^(임|임야|전|답|과|과수원)$/.test(mk) ? 'info' : 'none';
      add('forest', W.use || W.book ? '' : s, any.length ? any.join(' · ') : /^임/.test(mk) ? '임야 (지목) · 산지 구분 미확인' : s === 'info' ? '농지 (지목: ' + mk + ')' : c.useMiss ? '미확인' : '자료 없음', [['지목', mk || '미확인'], ['산지 구분', sanL.join(' · ') || '미확인'], ['농지 구역', nongL.join(' · ') || '미확인']],
        '산지 구분·농업진흥구역은 응답에 있을 때만 적었습니다 — 없으면 토지이음·산지관리시스템에서 확인하세요.', { todo: s === 'warn' ? '산지전용 가능 여부를 지자체에 확인' : '' });
      /* 16 · 17 — 응답에 이름이 있을 때만 켠다. 없으면 '해당 없음'이 아니라 자료 없음 */
      [['herit', /문화재|국가유산|문화유산|역사문화환경|군사|비행안전|국방|고도제한/, [['문화재 보호구역', /문화재|국가유산|문화유산|역사문화/], ['군사시설 보호구역', /군사|비행안전|국방|고도제한/]], '이 자동 조회 응답에 없다고 해서 해당 없음이 아닙니다 — 토지이음(eum.go.kr)에서 확인하세요.'],
        ['water', /상수원|수원보호|하천|수변|댐|습지|자연공원/, [['상수원 보호', /상수원|수원보호|수변/], ['하천 구역', /하천|댐|습지|자연공원/]], '응답에 없으면 「해당 없음」이 아닙니다 — 토지이음에서 확인하세요.']].forEach(function (k) {
        var h = names(k[1]);
        add(k[0], W.use ? '' : !h.length ? 'none' : h.some(function (x) { return x.cn === '저촉'; }) ? 'warn' : 'info', h.length ? hit(h) : c.useMiss ? '미확인' : '자료 없음 — 토지이음에서 확인', k[2].map(function (q) { var z = names(q[1]); return [q[0], z.length ? hit(z) : '응답 없음']; }), k[3], { todo: TODO[k[0]] });
      });
      /* 18 */
      var tt = totals(M ? { group: [c] } : c), many = !M && c.parcels && c.parcels.length > 1;
      add('jiga', W.book ? '' : c.jiga > 0 || (many && tt.jiga) ? 'info' : 'none', c.jiga > 0 ? '㎡당 ' + num(c.jiga) + '원' + (c.gosi ? ' (' + c.gosi + ')' : '') : many && tt.jiga ? c.parcels.length + '필지 합계 ' + c.fmt(tt.jiga) : '미확인', null, '국토교통부 공시 기준입니다 — 실제 거래가와 다릅니다.');
      /* 19 ~ 21 */
      var p = c.price, jt = c.jigaTotal || 0;
      /* 656 — 집합상가 호실: 공시지가 합계는 토지 전체 기준이라 그 호 시세와 견줄 수 없다 → 그 호의 대지권 지분 공시지가로 견준다 */
      var hq = hoHit(c), hqq = hq && hq.st === 'ok' ? quota(c, hq.g) : null;
      var hoJ = p && p.ho && hqq && hqq.st === 'ok' && hqq.m2 && c.jiga > 0 ? Math.round(hqq.n * c.jiga) : 0;
      var unitL = c.unit || !!(p && p.ho && !hoJ), jtL = hoJ || jt, r0 = p && p.sale && jtL ? jtL / p.sale * 100 : 0;
      var sh = !M && !p && c.hold ? c.hold : null, shw = sh ? (sh.limits && sh.limits.length ? sh.limits.join(' · ') : '') : '';   /* 091 — 추정 생략은 '자료 없음'이 아니라 주의 */
      add('sale', M ? 'none' : W.sale ? '' : p ? 'info' : sh ? 'warn' : 'none', M ? NQ : sh ? '담보가치 희박 · 추정 생략 — ' + (shw || '공시지가 기준 참고') : p ? p.where + ' ' + p.n + '건 · ㎡당 ' + per(p.perM) : '자료 없음 — ' + (c.saleWhy || '시세를 받지 못했습니다'), sh ? [['공시지가', c.jiga ? '㎡당 ' + num(c.jiga) + '원' : '확인 필요'], ['공시지가 총액', c.jigaTotal ? won(c.jigaTotal) : '확인 필요'], ['생략 사유', shw || '주변 거래와 공시지가가 크게 차이'], ['안내', '공시지가 기준 참고 — 시세 추정 생략']] : null,
        sh ? '추천 용도가 성립하지 않는 임야·맹지·도로는 시세를 추정하지 않고 공시지가를 참고로 보여 드립니다.' : p && p.ho ? '최근 6개월 같은 동 집합상가 매매 중 이 호 전유면적 ±25% 안의 거래로 ㎡당 중위를 내어 × 이 호 전유면적 기준입니다. 감정평가가 아닙니다.' : '최근 6개월 같은 시·군·구 실거래(면적 ±25%) 기준입니다. 보정률은 당사 참고 기준이며 감정평가가 아닙니다.', { acts: M || W.sale ? [] : (c.saleMiss && !sh ? ['re:sale'] : []).concat(c.kind ? ['price'] : []) });
      add('level', M ? 'none' : W.sale ? '' : unitL ? 'none' : r0 ? (r0 >= 100 ? 'warn' : 'info') : 'none',
        M ? NQ : sh ? '해당 없음 — 시세 추정 생략' : unitL ? (c.unit ? '해당 없음 — 공시지가는 단지·건물 전체 기준' : '해당 없음 — 호의 대지권 공시지가 미확인') : r0 ? (hoJ ? '대지권 공시지가가 시세의 ' + num(r0, r0 < 10 ? 1 : 0) + '%' : '공시지가가 시세의 ' + num(r0) + '%') : '자료 없음 — 시세 미확인',
        [[hoJ ? '대지권 공시지가' : '공시지가 합계', hoJ ? won(hoJ) : jt ? won(jt) : M ? '미조회' : '미확인'], ['추정 시세', p ? won(p.sale) : M ? '미조회' : '미확인'], ['비율', r0 && !unitL ? num(r0, r0 < 10 ? 1 : 0) + '%' : '계산하지 않음'], ['판단', unitL ? '집합·단지는 한 세대 시세와 비교하지 않음' : r0 >= 100 ? '추정 시세가 공시지가보다 낮음 — 거래 조건 확인' : r0 ? '추정 시세가 공시지가보다 높음' : '비교할 시세 없음']],
        (hoJ ? '대지권 공시지가는 이 호의 대지권 면적 × ㎡당 공시지가로 환산한 값입니다. ' : '') + '시세는 실거래 보정 추정입니다. 감정평가가 아닙니다.', { todo: r0 >= 100 ? '시세가 공시지가보다 낮은 이유 확인' : '' });
      var isLand = M ? !!b && !b.miss && !b.raw && !bn : c.kind === '토지' && !(b && b.miss), q = c.guard;
      s = !M && W.sale && !c.kind ? '' : isLand ? 'info' : q && q.ratio ? 'info' : 'none';
      add('jeonse', s, isLand ? '해당 없음 (토지)' : q && q.ratio ? '보증금+선순위 = 시세의 ' + num(q.ratio) + '%' : '자료 없음', isLand ? [['전세가율', '건물이 없어 계산하지 않음']] : [['보증금 + 선순위', q && q.ratio ? '시세의 ' + num(q.ratio) + '%' : '계산하지 못함'], ['보증금', q && q.dep ? won(q.dep) : '미입력'], ['선순위', q ? won(q.senior) : '등기부 필요'], ['시세', q && q.price ? won(q.price) : p ? won(p.sale) : '미확인']],
        '주택·상가일 때 등기부 보증금 지킴이에서 계산합니다.' + (q && q.ratio >= 80 ? ' 80%를 넘으면 경매 때 회수 위험이 큽니다 — 아래 지킴이 결과를 꼭 보세요.' : ''), { acts: M || isLand ? [] : ['deed'] });
      /* 22 · 23 */
      if (!R) add('right', 'none', '등기부 필요', null, '등기부 을구 기준입니다. 계약 전 말소 조건·잔금일 재확인.', { acts: M ? [] : ['deed'] });
      else {
        var s2 = serious(R), jr = R.other.filter(function (x) { return /전세권|지상권|지역권/.test(x); });
        add('right', s2.length ? 'bad' : R.mort.length || jr.length ? 'warn' : unread(R) ? 'none' : 'ok', s2.length ? s2.join(' · ') : R.mort.length ? '근저당 ' + R.mort.length + '건 · ' + (R.mortNa ? '채권최고액 미확인' : c.fmt(R.mortSum)) : jr.length ? uniq(jr).join('·') + ' 있음' : unread(R) ? '미확인 — 요약 포함본 필요' : '선순위 권리 없음 (읽은 범위)', null,
          '등기부 을구 기준입니다. 계약 전 말소 조건·잔금일 재확인.', { acts: ['deed'], todo: s2.length ? '말소·동의 확인 전 계약 보류' : unread(R) && !jr.length ? '「주요 등기사항 요약」 포함본으로 확인' : '말소 조건 특약 · 잔금일 재확인' });
      }
      var au = R && R.auction;
      add('case', au ? 'bad' : 'none', au ? '등기부에 ' + au : '미조회 — 법원경매정보 확인', [['확인 시점', au ? '올린 등기부 기준' : '자동 조회 없음'], ['확인 방법', '법원경매정보(courtauction.go.kr) 사건검색 · 잔금 직전 재확인']], '경매·압류 사건 접수 여부는 이 화면에서 자동 조회하지 않습니다 — 법원경매정보에서 직접 확인하세요.', { todo: TODO['case'] });

      var n = { ok: 0, info: 0, warn: 0, bad: 0, none: 0 }, lit = 0;
      out.forEach(function (x) { if (x.s) { n[x.s]++; lit++; } });
      return { c: c, rooms: out, counts: n, bad: out.filter(function (x) { return x.s === 'bad'; }), lit: lit };
    }

    /* ---------- 격자 표 : 가로형(1행=1건 + 합계 행) / 세로형(1건씩 블록) ---------- */
    function tbl(L, name, ori) {
      var land = ori !== 'port', num0 = function (i) { return (L.r || []).indexOf(i) >= 0 ? ' class="r"' : ''; }, h = '<div class="ktblwrap"' + (land ? ' tabindex="0" role="region" aria-label="' + esc(name) + ' 표"' : '') + '><table class="ktbl ' + (land ? 'wide' : 'tall') + '"><caption>' + esc(name) + ' · ' + (land ? '가로형' : '세로형') + ' · ' + esc(L.count) + '</caption>';
      if (land) {
        h += '<thead><tr>' + L.cols.map(function (x, i) { return '<th scope="col"' + num0(i) + '>' + cell(x) + '</th>'; }).join('') + '</tr></thead><tbody>'
          + L.rows.map(function (r) { return '<tr>' + r.map(function (x, i) { return '<td' + num0(i) + '>' + cell(x) + '</td>'; }).join('') + '</tr>'; }).join('')
          + '</tbody><tfoot><tr><th scope="row">합계</th><td colspan="' + (L.cols.length - 1) + '">' + cell(L.foot) + '</td></tr></tfoot>';
      } else {
        h += L.rows.map(function (r, k) {
          return '<tbody><tr><th colspan="2" scope="rowgroup" class="hd">' + (k + 1) + ' · ' + cell(r[0]) + '</th></tr>' + r.slice(1).map(function (x, i) { return '<tr><th scope="row">' + esc(L.cols[i + 1]) + '</th><td>' + cell(x) + '</td></tr>'; }).join('') + '</tbody>';
        }).join('') + '<tbody><tr><th colspan="2" scope="rowgroup" class="hd">합계</th></tr><tr><td colspan="2">' + cell(L.foot) + '</td></tr></tbody>';
      }
      return h + '</table></div>';
    }
    function detail(x, ori) { return x.doc ? docHTML(x.doc, ori) : x.list ? tbl(x.list, x.full, ori) : '<table class="kv">' + x.rows.map(function (r) { return '<tr><th scope="row">' + cell(r[0]) + '</th><td>' + cell(r[1]) + '</td></tr>'; }).join('') + '</table>'; }
    function badge(x) { return '<span class="badge">' + (x.s ? SY[x.s] + ' ' : '') + x.label + (x.value && x.value !== x.label && x.s ? ' · ' + cell(x.value) : '') + '</span>'; }

    /* ---------- 상세 시트(한 개를 같이 쓴다) ---------- */
    var K = null, SH = { b: null, i: -1, back: null, lay: null, h: '' };
    var AL = { map: '위성·지적도 지도 열기', city: '도심 3D 열기', sun: '☀️ 3D 일조권 열기', drone: '드론뷰 열기', deed: '등기부 올리기', price: '유형·전용면적 바꾸기', one: '이 필지 전체 진단 →' };
    function ori() { return K.roomOrient === 'port' ? 'port' : 'land'; }
    function lay() {
      if (SH.lay) return SH.lay;
      var l = SH.lay = document.createElement('div'); l.className = 'lay'; l.id = 'kLay';
      l.innerHTML = '<div id="kSheet" class="sheet" role="dialog" aria-modal="true" aria-labelledby="kSheetT"></div>'; document.body.appendChild(l);
      l.addEventListener('click', function (e) {
        if (e.target === l) return close();
        var t = e.target.closest('button'); if (!t || t.disabled) return;
        var go = t.getAttribute('data-go'), o = t.getAttribute('data-ori'), a = t.getAttribute('data-act'), x = SH.b.res.rooms[SH.i];
        if (t.classList.contains('x')) close();
        else if (hxAct(t)) { draw(); if (K.roomsSoon) K.roomsSoon(); }
        else if (t.hasAttribute('data-hxre')) { var bx = SH.b; close(true); bx.act(t.getAttribute('data-hxre')); }
        else if (go) { SH.i += +go; draw(true); }
        else if (o) { K.roomOrient = o; draw(); }
        else if (a === 'prev') K.preview.rooms([x], SH.b.addr(), SH.b.res.c, x.name, { full: !!x.doc && RRN_FULL, port: x.key === 'useplan' || (x.list && ori() === 'port') });   /* 657 — 저장·인쇄는 미리보기 안에서만 */
        else if (a) { var b = SH.b; close(true); b.act(a, x); }
      });
      l.addEventListener('change', function (e) { if (e.target.id === 'kRrnAll') RRN_FULL = e.target.checked; var p = e.target.getAttribute('data-ho'); if (p) { HO[p] = e.target.value; HO.v = (HO.v || 0) + 1; draw(); if (K.roomsSoon) K.roomsSoon(); } });
      document.addEventListener('keydown', function (e) {
        if (SH.i < 0 || document.getElementById('kPrev')) return;
        if (e.key === 'Escape') { e.preventDefault(); close(); }
        else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !(e.target.closest && e.target.closest('.ktblwrap'))) { var n = SH.i + (e.key === 'ArrowLeft' ? -1 : 1); if (n >= 0 && n < DEF.length) { e.preventDefault(); SH.i = n; draw(true); } }
        else if (e.key === 'Tab') {   /* 시트 안에서만 돈다 */
          var f = SH.lay.querySelectorAll('button:not(:disabled),input,select,[tabindex="0"]'), a = f[0], z = f[f.length - 1];
          if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
        }
      });
      return l;
    }
    function hoPick(x) {   /* 02 — 여러 호면 어느 호의 대장을 볼지 고른다(메모리에만) */
      return x.key !== 'bldg' || !x.doc ? '' : x.doc.forms().map(function (f) {
        if (!f.hos) return '';
        return '<label class="kho"><span>' + (f.un > 1 ? cell(f.jb) + ' ' : '') + '호 선택</span><select data-ho="' + esc(f.u.pnu) + '">' + f.hos.map(function (h) { return '<option value="' + esc(h) + '"' + (h === f.sel ? ' selected' : '') + '>' + cell(h) + '</option>'; }).join('') + (f.all ? '<option value="*"' + (f.sel === '*' ? ' selected' : '') + '>전체 ' + f.hos.length + '개 호</option>' : '') + '</select></label>';
      }).join('');
    }
    function sheetHtml(x) {
      var R = SH.b.res.rooms, p = R[x.n - 2], q = R[x.n], o = ori();
      return '<div class="sh"><h3 id="kSheetT"><span class="n">' + two(x.n) + ' · ' + GR[x.g] + (x.full !== x.name ? ' · ' + x.full : '') + '</span>' + esc(x.name) + '</h3><button type="button" class="x" aria-label="닫기">×</button></div>' + badge(x) + (window.KTS_TERM ? KTS_TERM.chips(x.key) : '')
        + (x.list && x.key !== 'useplan' ? '<div class="kori" role="group" aria-label="표 방향"><button type="button" data-ori="land" aria-pressed="' + (o === 'land') + '">가로형</button><button type="button" data-ori="port" aria-pressed="' + (o === 'port') + '">세로형</button></div>' : '')
        + hoPick(x) + detail(x, o) + (x.key === 'bldg' || x.key === 'sale' ? ext(SH.b.res.c, { only: x.key }) : '') + '<p class="note">' + cell(x.note) + '</p>'
        + (x.doc ? '<label class="krrn" for="kRrnAll"><input type="checkbox" id="kRrnAll"' + (RRN_FULL ? ' checked' : '') + '><span>주민번호 전부 표시 (제출용)</span></label>' : '') + '<div class="acts"><button type="button" class="p" data-act="prev">미리보기</button>'
        + x.acts.map(function (a) { return '<button type="button" data-act="' + a + '">' + (AL[a] || '다시 조회') + '</button>'; }).join('') + '</div>'
        + '<div class="nav"><button type="button" data-go="-1"' + (p ? '>‹ ' + esc(p.name) : ' disabled>‹ 처음') + '</button><button type="button" data-go="1"' + (q ? '>' + esc(q.name) : ' disabled>끝') + ' ›</button></div>';
    }
    function draw(top) {
      var x = SH.b.res.rooms[SH.i], s = lay().firstChild, h = sheetHtml(x), a = document.activeElement, k = null;
      if (h === SH.h) return;
      if (s.contains(a)) ['data-act', 'data-go', 'data-ori', 'data-ho', 'data-more'].forEach(function (n) { if (a.hasAttribute(n)) k = '[' + n + '="' + a.getAttribute(n) + '"]'; });
      s.className = 'sheet ' + (x.s || 'wait'); s.innerHTML = SH.h = h; if (window.KTS_TERM) KTS_TERM.mark(s, SH.b.res); if (top) s.scrollTop = 0;
      var f = k && s.querySelector(k + ':not(:disabled)') || s.querySelector('.x'); if (SH.lay.classList.contains('on')) f.focus({ preventScroll: true });
    }
    /* 064 — 제출용 스위치: 메모리 변수 하나. 인쇄 1회·시트 닫기·새로고침이면 꺼진다(저장·주소·서버 0) */
    var RRN_FULL = false;
    function rrnOff() { RRN_FULL = false; var e = document.getElementById('kRrnAll'); if (e) e.checked = false; }
    function open(b, i, from) { rrnOff(); SH.b = b; SH.i = i; SH.back = from || null; SH.h = ''; draw(true); SH.lay.classList.add('on'); document.body.style.overflow = 'hidden'; SH.lay.querySelector('.x').focus({ preventScroll: true }); }
    function close(quiet) {
      if (SH.i < 0) return; rrnOff(); var i = SH.i; SH.i = -1; SH.lay.classList.remove('on'); document.body.style.overflow = '';
      if (quiet) return;
      var f = SH.back && SH.back.isConnected ? SH.back : SH.b.host.querySelector('.room[data-i="' + (i + 1) + '"]'); if (f) f.focus({ preventScroll: true });
    }
    /* 인쇄·그림 저장용 한 장 — 버튼·토글 없이 글자와 표만 */
    function onePage(x, shot, o, addr, c) {
      if (x.doc && x.doc.forms().some(function (f) { return !f.none; })) return docHTML(x.doc, o, shot);   /* 공문서 4종은 양식 자체가 제목·하단 줄을 갖는다 */
      return '<div class="pp"><div class="pph"><b>' + two(x.n) + ' ' + esc(x.full) + '</b><span>부동산 1초 진단 · 발급 ' + ymd() + ' · 1차 참고용</span></div><p class="ppa">' + esc(addr) + '</p><p class="pps">' + (x.s ? SY[x.s] + ' ' : '') + x.label + (x.s && x.value !== x.label ? ' · ' + cell(x.value) : '') + '</p>'
        + detail(x, o) + (x.key === 'sale' ? ext(c, { only: 'sale', stat: 1 }) : '') + '<p class="ppn">' + cell(x.note) + '</p><p class="ppn">공개 지형·지적·공부 자료 기반 1차 참고용이며 법적 측량·인허가 결과가 아닙니다 · autooneclick.com</p></div>';
    }

    /* ---------- 24칸 판 ---------- */
    var MEAN = { ok: '문제 없음', info: '알아 둘 정보', warn: '확인 필요', bad: '해결해야 함', none: '못 받음' };   /* 폰에서는 범례 줄을 점수 칸 안으로 접는다 */
    function boardHtml() {
      return '<div class="legend"><span class="ok">정상 · 문제 없음</span><span class="info">참고 · 알아 둘 정보</span><span class="warn">주의 · 확인 필요</span><span class="bad">문제 · 해결해야 함</span><span class="none">자료 없음 · 못 받았거나 확인 수단 없음</span></div>'
        + '<div class="score">' + Object.keys(ST).map(function (k) { return '<div class="' + k + '"><b data-s="' + k + '">0</b><small>' + ST[k] + '<i>' + MEAN[k] + '</i></small></div>'; }).join('') + '</div><div id="groups">'
        + GR.map(function (g, i) {
          var a = DEF.map(function (d, k) { return [d, k + 1]; }).filter(function (d) { return d[0][1] === i; });
          return '<details class="grp" data-g="' + i + '" open><summary><h2>' + g + '</h2><span class="pips" aria-hidden="true">' + a.map(function (d) { return '<i class="pip" data-p="' + d[1] + '" data-r="' + d[0][0] + '"></i>'; }).join('') + '</span></summary><div class="rgrid">'
            + a.map(function (d) { return '<button type="button" class="room" data-i="' + d[1] + '" data-r="' + d[0][0] + '"><span class="dot"></span><span class="n">' + two(d[1]) + '</span><span class="t">' + d[0][2] + '</span><span class="v"></span></button>'; }).join('') + '</div></details>';
        }).join('') + '<details class="grp xtra" hidden><summary><h2>추가로 확인하고 싶은 것</h2><span class="pips" aria-hidden="true"></span></summary><div class="rgrid"></div></details></div>';
    }
    function tuck(host, on) {   /* 658 — 집합건물이면 경사도·맹지·도로·인접지 4칸을 맨 아래 접힌 코너로. 판정·점수·칸 수는 그대로 */
      var X = host.querySelector('.xtra'), keep = document.activeElement; if (!X) return;
      XTRA.forEach(function (k) {
        var n = DEF.map(function (d) { return d[0]; }).indexOf(k) + 1, G = on ? X : host.querySelector('.grp[data-g="' + DEF[n - 1][1] + '"]');
        G.querySelector('.rgrid').appendChild(host.querySelector('.room[data-i="' + n + '"]')); G.querySelector('.pips').appendChild(host.querySelector('[data-p="' + n + '"]'));   /* 네 칸 모두 자기 그룹의 맨 뒤라 순서가 그대로 돌아온다 */
      });
      X.hidden = !on; X.open = false; host.querySelector('.grp[data-g="2"]').hidden = on; if (host.contains(keep) && keep !== document.activeElement && !on) keep.focus({ preventScroll: true });
    }
    function board(o) {   /* o: { host, addr(), act(name, room) } */
      o.host.innerHTML = boardHtml();
      var B = { host: o.host, res: null, addr: o.addr, act: o.act };
      o.host.addEventListener('click', function (e) { var r = e.target.closest('.room'); if (r && B.res) open(B, +r.getAttribute('data-i') - 1, r); });
      B.set = function (res) {
        B.res = res; var jip = isJip(res.c); if (jip !== !!B.jip) { B.jip = jip; tuck(o.host, jip); }
        res.rooms.forEach(function (x) {
          var b = o.host.querySelector('.room[data-i="' + x.n + '"]'), c = 'room' + (x.s ? ' ' + x.s + ' lit' : ''), t = two(x.n) + ' ' + x.name + ' — ' + x.label + (x.s ? ' · ' + x.value : '');
          if (b.className !== c) b.className = c; if (b.getAttribute('aria-label') !== t) { b.setAttribute('aria-label', t); b.querySelector('.v').textContent = x.value; }
          o.host.querySelector('[data-p="' + x.n + '"]').className = 'pip' + (x.s ? ' ' + x.s + ' lit' : '');
        });
        Object.keys(res.counts).forEach(function (k) { o.host.querySelector('[data-s="' + k + '"]').textContent = res.counts[k]; });
        if (SH.b === B && SH.i >= 0) draw();
      };
      B.drop = function () { if (SH.b === B) close(true); };
      return B;
    }
    function tabs(a, b, pa, pb) { return '<div class="tabs" role="tablist"><button type="button" role="tab" id="' + a + '" aria-controls="' + pa + '" aria-selected="true">칸 보기</button><button type="button" role="tab" id="' + b + '" aria-controls="' + pb + '" aria-selected="false" tabindex="-1">한 장 요약</button></div>'; }
    function tabWire(a, b, pa, pb, on) {   /* 탭 두 개 — 화살표로도 옮긴다 */
      function go(sum, focus) { a.setAttribute('aria-selected', !sum); b.setAttribute('aria-selected', !!sum); a.tabIndex = sum ? -1 : 0; b.tabIndex = sum ? 0 : -1; pa.hidden = !!sum; pb.hidden = !sum; on(!!sum); if (focus) (sum ? b : a).focus(); }
      a.addEventListener('click', function () { go(false); }); b.addEventListener('click', function () { go(true); });
      [a, b].forEach(function (x) { x.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); go(x === a, true); } }); });
      return go;
    }

    /* ---------- 한 장 요약 ---------- */
    function rings(list, one) {   /* 실제 지적 경계 좌표 → 한 도면 */
      list = list.filter(function (x) { return x.rings && x.rings.length; }); if (!list.length) return '';
      var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      list.forEach(function (p) { p.rings.forEach(function (r) { r.forEach(function (v) { x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); y0 = Math.min(y0, v[1]); y1 = Math.max(y1, v[1]); }); }); });
      var kx = Math.cos((y0 + y1) / 2 * Math.PI / 180), w0 = (x1 - x0) * kx || 1e-9, h0 = y1 - y0 || 1e-9, k = Math.min(280 / w0, 200 / h0), W = 300, H = 220, dx = (W - w0 * k) / 2, dy = (H - h0 * k) / 2;
      function pt(v) { return [+((v[0] - x0) * kx * k + dx).toFixed(1), +((y1 - v[1]) * k + dy).toFixed(1)]; }
      return '<figure class="map"><svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="지적도 경계 도면">' + list.map(function (p, i) {
        var red = one || i === 0, big = p.rings.map(function (r) { return r.map(pt); }), b = big.slice().sort(function (a, c) { return c.length - a.length; })[0], cx = 0, cy = 0;
        b.forEach(function (v) { cx += v[0] / b.length; cy += v[1] / b.length; });
        return big.map(function (r) { return '<polygon points="' + r.map(function (v) { return v.join(','); }).join(' ') + '" fill="' + (one ? 'rgba(196,0,0,.1)' : 'none') + '" stroke="' + (red ? '#c40000' : '#1b2230') + '" stroke-width="' + (red ? 2.4 : 1.6) + '" stroke-linejoin="round"/>'; }).join('')
          + (one ? '' : '<text x="' + cx.toFixed(1) + '" y="' + (cy + 5).toFixed(1) + '" text-anchor="middle" font-size="15" font-weight="800" fill="' + (red ? '#c40000' : '#1b2230') + '">' + p.i + '</text>');
      }).join('') + '</svg><figcaption>지적도 경계 좌표로 그린 도면 · 축척 아님</figcaption></figure>';
    }
    function facts(a) { return '<dl class="facts">' + a.map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl>'; }
    var SYM = '<p class="sym">○ 정상 · □ 참고 · △ 주의 · ✕ 문제 · – 자료 없음</p>';
    function paperOne(c, res) {
      var R = {}, n = res.counts, left = DEF.length - res.lit, hh = hoHit(c), all = hh && hh.st === 'ok' ? ' (토지 전체 기준)' : ''; res.rooms.forEach(function (x) { R[x.key] = x; });
      var jip = isJip(c), L = ['bad', 'warn', 'none'].reduce(function (a, s) { return a.concat(res.rooms.filter(function (x) { return x.s === s && !(jip && XTRA.indexOf(x.key) >= 0); })); }, []);
      var v = (n.bad ? res.bad.map(function (x) { return x.name; }).join(', ') + '부터 해결해야 합니다' : n.warn ? '문제 항목은 없고 주의 ' + n.warn + '건을 확인하세요' : left ? '' : '문제·주의 항목이 없습니다');
      return '<h2>1초 진단 한 장 요약</h2><p class="addr">' + esc(c.addr) + ' · 발급 ' + ymd() + ' · 1차 참고용</p>' + hoTop(c)
        + '<div class="verdict' + (n.bad ? '' : ' calm') + '"><b>문제 ' + n.bad + ' · 주의 ' + n.warn + '</b>' + [v, n.none ? '자료 없음 ' + n.none + '칸은 아직 확인하지 못했습니다' : '', left ? '조회 중 ' + left + '칸' : ''].filter(Boolean).join(' · ') + '</div>'
        + '<div class="head2">' + facts([['지목', W1(c.wait.book, c.mok)], ['면적' + all, W1(c.wait.book, c.area ? ar(c.area) : '')], ['용도지역', R.usezone.value], ['산지·농지', R.forest.value], ['공시지가' + all, R.jiga.value + (R.jiga.s === 'info' && c.jigaTotal ? ' · 합계 ' + c.fmt(c.jigaTotal) : '')], ['주변 시세', R.sale.value + (c.price && !c.wait.sale ? ' · 추정 ' + c.fmt(c.price.sale) : '')]].concat(jip ? [] : [['경사', R.slope.value], ['진입', R.meng.value + (R.road.s && c.roadSide ? ' · ' + R.road.value : '')]])) + rings([{ rings: c.rings }], 1) + '</div>' + ext(c)
        + '<h3>확인할 것</h3>' + SYM + sum2(L.map(function (x) { return [x, two(x.n) + ' ' + x.name]; }))
        + '<p class="rest">나머지 ' + (n.ok + n.info) + '칸(정상 ' + n.ok + ' · 참고 ' + n.info + ')은 따로 확인할 것이 없습니다.</p>' + (jip ? '<p class="rest">그 밖의 땅 관련 4칸은 「칸 보기」 맨 아래 「추가로 확인하고 싶은 것」에 있습니다.</p>' : '');
    }
    function sum2(a) {   /* 상태 · 항목 · 결과 · 할 일 — 한 줄에 두 항목 */
      return '<ul class="sum2">' + a.map(function (p) { var x = p[0]; return '<li class="' + x.s + '"><p><span>' + SY[x.s] + ' ' + x.label + '</span> <b>' + cell(p[1]) + '</b></p><p class="v">' + cell(x.value) + '</p><p class="d">할 일 · ' + cell(x.todo) + '</p></li>'; }).join('') + '</ul>';
    }
    function W1(w0, v) { return w0 ? '조회 중…' : v || '미확인'; }
    function acts(a) { return '<div class="acts"><button type="button" class="p" id="' + a + '">미리보기</button></div>'; }

    /* =====================================================================
       089 — 미리보기·저장·인쇄용 정본 양식(토지·건축물 대장 확인 조서) + 5대 요약 1장
       · 글꼴·크기·칸 간격·열 비율은 gongbu buildLawSheet() 의 숫자 그대로, 캔버스 한 장에 그린다
         (화면·저장·인쇄가 같은 그림 — 기기마다 달라지지 않는다).
       · 넘치면 글자를 줄이지 않고 다음 쪽으로 보내며 머리를 반복한다. 없는 값은 만들지 않는다.
       ===================================================================== */
    var SHF = '"Noto Sans KR","Noto Sans CJK KR","Malgun Gothic",-apple-system,system-ui,"Apple SD Gothic Neo",sans-serif', PX = 2 * 96 / 25.4;
    var YL = { '제1종전용주거': [50, 100], '제2종전용주거': [50, 100], '제1종일반주거': [60, 150], '제2종일반주거': [60, 250], '제3종일반주거': [50, 300], '준주거': [70, 500], '중심상업': [90, 1500], '일반상업': [80, 1300], '근린상업': [70, 900], '유통상업': [80, 1100], '전용공업': [70, 300], '일반공업': [70, 350], '준공업': [70, 400], '보전녹지': [20, 80], '생산녹지': [20, 100], '자연녹지': [20, 100], '계획관리': [40, 100], '생산관리': [20, 80], '보전관리': [20, 80], '농림': [20, 100], '자연환경보전': [20, 80] };
    var ORIG = '미조회 (정부24 원본 확인)', XTRA = ['slope', 'meng', 'road', 'nbr'];
    function isJip(c) {   /* 658 — 집합건물(호가 있는 건물)인가. 상가·업무는 대장이 집합일 때만 */
      return !!(c && ((c.ho && c.ho.ho) || (c.bldg && (c.bldg.list || []).some(function (x) { return x.gb === '집합' || String(x.gb) === '2'; })) || /^(아파트|오피스텔|빌라·연립)$/.test(c.kind || '')));
    }
    function mm(v) { return Math.round(v * PX); }
    function txt(s) { return String(maskRRN(s == null ? '' : s)).replace(/[\r\n\t]+/g, ' ').trim().replace(/\b\d{19}\b/g, '').replace(/\b\d{10}\b/g, ''); }   /* 525 — 내부 코드번호는 출력물에도 내보내지 않는다 */
    function iso() { var d = new Date(); return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); }
    function B9(t, x) { return Object.assign({ t: t, bold: 1 }, x); }
    function V7(t, x) { return Object.assign({ t: t == null || t === '' ? '-' : t }, x); }
    function ptxt(g, s, x, y, w0, h, size, bold, align, color) {
      g.save(); g.beginPath(); g.rect(x + 1, y, w0 - 2, h); g.clip();
      var sz = size, n = 0; s = txt(s); g.font = (bold ? '900 ' : '700 ') + sz + 'px ' + SHF;
      while (sz > 10 && g.measureText(s).width > w0 - 8 && n++ < 40) { sz -= 1; g.font = (bold ? '900 ' : '700 ') + sz + 'px ' + SHF; }
      g.fillStyle = color || '#111'; g.textAlign = align || 'left'; g.textBaseline = 'middle';
      g.fillText(s, align === 'right' ? x + w0 - 6 : align === 'center' ? x + w0 / 2 : x + 6, y + h / 2 + 1); g.restore();
    }
    function colsAt(x, w0, fr) { var out = [], acc = x; fr.forEach(function (f, i) { var cw = i === fr.length - 1 ? x + w0 - acc : Math.round(w0 * f); out.push({ x: acc, w: cw }); acc += cw; }); return out; }
    function lrow(g, x, y, w0, xs, rh, cells, fill) {
      if (fill) { g.fillStyle = fill; g.fillRect(x, y, w0, rh); }
      g.strokeStyle = '#111'; g.lineWidth = 1; g.strokeRect(x + .5, y + .5, w0 - 1, rh - 1);
      var ci = 0;
      cells.forEach(function (c, i) {
        var span = c.span || 1, cw = 0, cx = xs[ci].x; for (var q = 0; q < span; q++) cw += xs[ci + q].w;
        if (i) { g.beginPath(); g.moveTo(cx + .5, y); g.lineTo(cx + .5, y + rh); g.stroke(); }
        ptxt(g, c.t, cx, y, cw, rh, c.sz || 25, c.bold, c.a || 'left', c.color); ci += span;
      });
    }
    function sect(g, x, y, s) { g.fillStyle = '#FF6B00'; g.fillRect(x, y - mm(4.4), mm(1.3), mm(4.4)); g.font = '900 ' + mm(3.6) + 'px ' + SHF; g.fillStyle = '#0B1526'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(s, x + mm(3), y); }
    function say(g, s, x, y, size, wt, color, align, max) {   /* 한 줄 — 칸을 넘으면 그 줄만 줄인다 */
      var z = mm(size); s = txt(s); g.textAlign = align || 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = color;
      do g.font = wt + ' ' + z + 'px ' + SHF; while (max && g.measureText(s).width > max && --z > 14);
      g.fillText(s, x, y);
    }
    var MEAS = null;
    function wrap(s, w0, size) {   /* 가운뎃점·쉼표에서 줄을 나눈다 — 글자를 줄이지 않으려고 */
      MEAS = MEAS || document.createElement('canvas').getContext('2d'); MEAS.font = '700 ' + size + 'px ' + SHF;
      var out = [], cur = ''; s.split(' · ').forEach(function (p) { var t = cur ? cur + ' · ' + p : p; if (cur && MEAS.measureText(t).width > w0 - 12) { out.push(cur); cur = p; } else cur = t; }); if (cur) out.push(cur); return out;
    }
    var HD4 = [B9('항목'), B9('내용'), B9('항목'), B9('내용')];

    /* ---------- 종이 한 벌 : 쪽을 먼저 다 계산하고(총 N쪽) 그다음 그린다 ---------- */
    function sheetBook(port) {
      var W = Math.round((port ? 210 : 297) * PX), H = Math.round((port ? 297 : 210) * PX), P = [];
      var bk = { port: port, W: W, H: H, pages: P, LIM: port ? H - mm(18) : mm(195), top: mm(38) };
      bk.pg = function (k) { while (P.length <= k) P.push({ ops: [], maps: [], end: 0 }); return P[k]; };
      bk.cur = function (x, w0) { return { k: 0, y: bk.top, x: x, w: w0 }; };
      bk.next = function (c) { c.k++; c.y = bk.top; bk.pg(c.k); };
      bk.op = function (c, f) { bk.pg(c.k).ops.push(f); };
      bk.done = function (c, y) { c.y = y; var p = bk.pg(c.k); p.end = Math.max(p.end, y); };
      /* 표 — 남은 줄은 다음 쪽 '(이어서)' */
      bk.table = function (c, o) {
        var i = 0, n = o.rows.length, rh = o.rh, hd = o.head ? rh : 0; if (o.gap && c.y > bk.top) c.y += o.gap;
        do {
          var lim = o.lim ? o.lim(c.k) : bk.LIM, fit = Math.floor((lim - c.y - mm(6) - hd) / rh), left = n - i;
          if (fit < Math.min(left, o.keep || 2) && c.y > bk.top) { bk.next(c); continue; }
          var m = Math.min(left, Math.max(1, fit));
          (function (part, y, t) {
            bk.op(c, function (g) {
              sect(g, c.x, y + mm(4), t); var ty = y + mm(6), xs = colsAt(c.x, c.w, o.fr);
              if (o.head) { lrow(g, c.x, ty, c.w, xs, rh, o.head, '#EFEFEF'); ty += rh; }
              part.forEach(function (r) { lrow(g, c.x, ty, c.w, xs, rh, r, r.bg); ty += rh; });
            });
          })(o.rows.slice(i, i + m), c.y, o.title + (i ? ' (이어서)' : ''));
          bk.done(c, c.y + mm(6) + hd + rh * m); i += m;
          if (i < n) bk.next(c);
        } while (i < n);
      };
      bk.block = function (c, h, f, gap) { c.y += c.y > bk.top ? gap || 0 : 0; if (c.y + h > bk.LIM && c.y > bk.top) bk.next(c); var y = c.y; bk.op(c, function (g) { f(g, y); }); bk.done(c, y + h); };
      bk.map = function (c, h, ref, title) { if (c.y + mm(6) + h > bk.LIM && c.y > bk.top) bk.next(c); bk.pg(c.k).maps.push({ x: c.x, y: c.y, w: c.w, h: h, ref: ref, title: title }); bk.done(c, c.y + mm(6) + h); };
      return bk;
    }
    function cutRows(rows, n, span) {   /* n 줄 안에 — 넘으면 마지막 줄을 '외 N건' 으로 */
      if (rows.length <= n) return rows; var m = Math.max(0, n - 1), last = [{ t: '외 ' + (rows.length - m) + '건', span: span, a: 'center', color: '#666' }]; last.bg = '#FAFAFA'; return rows.slice(0, m).concat([last]);
    }
    function foot(g, bk, more) {
      var x = mm(12), y = bk.H - mm(12.4), two2 = '이 조서는 참고용이며 법적 효력이 없습니다. 공부 원본(법적 효력)은 담당 관청에서 발급받아 확인하세요.', tail2 = '소유자 성명·주민번호는 공개 자료에 없어 원본에서 확인해야 합니다.', R = bk.W - mm(12);
      if (bk.port) y -= mm(3);
      say(g, '자료 · 토지대장 요약·토지특성·개별공시지가·토지이용계획·지적도 · 건축물대장 · 상가(상권)정보', x, y, 2.6, 700, '#666');
      say(g, two2 + (bk.port ? '' : ' ' + tail2), x, y + mm(3), 2.6, 700, '#666'); if (bk.port) say(g, tail2, x, y + mm(6), 2.6, 700, '#666');
      say(g, 'autooneclick.com/kakao/', R, bk.port ? y + mm(6) : y, 2.6, 700, '#999', 'right');
      if (more) say(g, '다음 쪽에 이어집니다', R, y + mm(bk.port ? 0 : 3), 2.6, 900, '#111', 'right');
    }
    function edge(g, bk) { g.fillStyle = '#fff'; g.fillRect(0, 0, bk.W, bk.H); g.strokeStyle = '#111'; g.lineWidth = 2; g.strokeRect(mm(8), mm(8), bk.W - mm(16), bk.H - mm(16)); }
    function rule(g, bk, y) { g.strokeStyle = '#111'; g.lineWidth = 2; g.beginPath(); g.moveTo(mm(12), y); g.lineTo(bk.W - mm(12), y); g.stroke(); }
    function render(bk, i, drawMap) {   /* → 캔버스. 지도는 그림 위 글씨까지 끝난 한 장을 받아 앉힌다 */
      var p = bk.pages[i], cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = bk.W; cv.height = bk.H;
      edge(g, bk); bk.head(g, i, bk.pages.length); p.ops.forEach(function (f) { f(g); }); foot(g, bk, i < bk.pages.length - 1);
      return Promise.all(p.maps.map(function (m) {
        var y = m.y + mm(6), S = (window.KTS_PMAP && window.KTS_PMAP.get()) || { kind: 'jijeok' };   /* g 은 캔버스라 window 로 읽는다 */
        /* 726 — 지적도·항공(위성)은 각각 별도 장(쪽)으로 싣고, 이 요약 칸에는 인쇄 설정에서 고른 지도 한 장만. 지번 숨김·안쪽 선 없애기는 paintSheetMap 이 따른다 */
        function ask(w0, h0, view) { return Promise.resolve(drawMap ? drawMap(m.ref, w0 / PX, h0 / PX, view) : null).catch(function () { return null; }); }
        function seat(r, x, y0, w0, h0, t) {
          sect(g, x, y0 - mm(2), t); g.fillStyle = '#fff'; g.fillRect(x + 1, y0 + 1, w0 - 2, h0 - 2); g.drawImage(r.cv, x + 1, y0 + 1, w0 - 2, h0 - 2); /* 714 — 지적도 패널 흰 바탕 */
          g.strokeStyle = '#111'; g.lineWidth = 1; g.strokeRect(x + .5, y0 + .5, w0 - 1, h0 - 1);
        }
        if (S.kind === 'sat') return ask(m.w, m.h, '').then(function (r) {
          if (r && r.mode !== 'line') { seat(r, m.x, y, m.w, m.h, m.title + '항공(위성) 지도'); return; }
          return ask(m.w, m.h, 'line').then(function (q) { if (q) seat(q, m.x, y, m.w, m.h, m.title + '지적도'); });   /* 677 — 못 그린 지도는 자리표시도 남기지 않는다 */
        });
        return ask(m.w, m.h, 'line').then(function (q) { if (q) seat(q, m.x, y, m.w, m.h, m.title + '지적도'); });
      })).then(function () { return cv; });
    }

    /* ---------- 받은 값 → 칸 ---------- */
    function facts5(c, u) {   /* u: 필지, c: 화면 전체 */
      var L = u.lad || {}, C = (u.chars || []).slice().sort(function (a, b) { return String(b.stdrYear || '').localeCompare(String(a.stdrYear || '')); }), c0 = C[0] || {}, Y = years(u).list, pv = Y[0] && Y[1] && Y[0].y - Y[1].y === 1 ? (Y[0].v - Y[1].v) / Y[1].v * 100 : null;
      var zone = zoneNames(u), zs = zonesIn(u), lim = null, w0 = waitOr(u, c, c.wait.book);
      zs.some(function (z) { var k = z.replace(/\s+/g, ''); return Object.keys(YL).some(function (n) { if (k.indexOf(n) === 0) lim = { z: z, b: YL[n][0], v: YL[n][1] }; return lim; }); });
      var jb = jibunOf(u, c), site = siteOf(u, c), one = Y[0] || {}, day = (C.filter(function (x) { return String(x.stdrYear) === String(u.gosi); })[0] || {}).pblntfDe, own = clean(L.posesnSeCodeNm);
      return { w0: w0, L: L, jb: jb, site: site, mok: u.mok || '-', area: u.area || 0, areaT: u.area ? num(u.area, u.area % 1 ? 1 : 0) + '㎡ (' + num(u.area / PY, 1) + '평)' : '-', zone: zone, lim: lim, unit: u.jiga || 0,
        jigaT: u.jiga ? num(u.jiga) + '원/㎡' + (pv != null ? ' (' + (pv >= 0 ? '+' : '') + num(pv, 1) + '%)' : '') : '-', tot: u.jiga && u.area ? won(u.jiga * u.area) : '-',
        book: w0 || clean(L.regstrSeCodeNm) || (u.ladMiss || !u.lad || !Object.keys(L).length ? ORIG : '-'), own: own ? own + (+L.cnrsPsnCo ? ' 외 ' + L.cnrsPsnCo + '인 (공유)' : '') : ORIG,
        road: [c0.tpgrphHgCodeNm, c0.tpgrphFrmCodeNm, c0.roadSideCodeNm ? '도로 ' + c0.roadSideCodeNm : ''].map(clean).filter(Boolean).join(' · ') || '-', upd: clean(L.lastUpdtDt) || '-', scale: clean(L.ladFrtlScNm),
        yr: u.gosi || (one.y ? String(one.y) : '-'), day: clean(day) || '-', situ: clean(c0.ladUseSittnNm) || '-' };
    }
    function hoTag(c) { var h = c.ho; return h && h.ho ? (h.dong ? h.dong + '동 ' : '') + (/^B/.test(h.ho) ? '지하 ' : '제') + clean(h.ho).replace(/^B/, '') + '호' : ''; }
    function addrOf(c, u, F) { var h = u.pnu && c.pnu && u.pnu !== c.pnu ? '' : hoTag(c); return (F.site === '-' ? '' : F.site + ' ') + F.jb + (h ? ' ' + h : ''); }
    function hoLine(c) {   /* ④ — 주소의 호. 없으면 null */
      var h = hoHit(c); if (!h) return null; var t = hoTag(c);
      if (h.st !== 'ok') return t + ' · ' + (h.st === 'wait' ? '전유부 조회 중…' : h.st === 'many' ? '같은 호가 ' + h.n + '곳 — 동을 함께 넣어 다시 조회하세요' : '전유부 ' + ORIG);
      var f = function (x) { return +x.area; }, ex = sum(hoRows(c, h.g, '1'), f), co = sum(hoRows(c, h.g, '2'), f), q = quota(c, h.g);
      return hoLabel(h.g) + ' · 전용 ' + (ex ? num(ex, 2) + '㎡' : '-') + ' · 공용 ' + (co ? num(co, 2) + '㎡' : '-') + ' · ' + (q.st === 'ok' ? '대지지분율 ' + num(q.n / q.den * 100, 3) + '%' + (q.m2 ? ' · 대지지분 ' + num(q.n, 2) + '㎡' : '') : '대지지분 ' + (q.st === 'wait' ? '조회 중…' : q.st === 'closed' ? '말소 — 등기부 확인' : '미조회 (등기부 확인)'));
    }
    function dayT(v) { v = String(v || '').trim(); return /^\d{8}$/.test(v) ? v.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3') : v || '-'; }
    function noBldg(c, u) { var b = u.bldg, w0 = waitOr(u, c, c.wait.book); return w0 || (!b || b.miss ? '건축물대장 ' + ORIG : b.raw ? '지도에는 건물이 있으나 건축물대장 응답 없음 — 정부24 원본 확인' : '이 필지에 건축물대장이 없습니다(나대지·임야 등)'); }
    function flT(x) { return x.up || x.dn ? '지상 ' + (x.up || 0) + '층 / 지하 ' + (x.dn || 0) + '층' : '-'; }
    function rat(x) { return (x.bcRat ? num(x.bcRat, 2) + '%' : '-') + ' · ' + (x.vlRat ? num(x.vlRat, 2) + '%' : '-'); }
    function purp(x) { return x.purps && x.etc && x.etc !== x.purps ? x.purps + ' (' + x.etc + ')' : x.purps || x.etc || '-'; }
    function sq(v) { return v ? num(v, 2) + '㎡ (' + num(v / PY, 1) + '평)' : '-'; }
    function bldRows(c, u) {
      var b = u.bldg, L = b && !b.miss && b.list || []; if (!L.length || waitOr(u, c, c.wait.book)) return [[B9('건축물대장'), V7(noBldg(c, u), { span: 3 })]];
      var nm = function (x, i) { return x.dong || x.bld || (L.length > 1 ? (i + 1) + '동' : ''); };
      var out = [[B9('건물'), V7(L.length > 1 ? '표제부 ' + L.length + '동 (' + L.map(nm).join(' · ') + ')' : nm(L[0], 0) || L[0].plat || '-', { bold: L.length > 1 }), B9('대장'), V7({ 1: '일반', 2: '집합' }[L[0].gb] || L[0].gb)]];
      L.forEach(function (x, i) {
        var pk = x.totPkng != null ? x.totPkng : [x.pkInAuto, x.pkOutAuto, x.pkInMech, x.pkOutMech].some(function (v) { return v != null; }) ? (x.pkInAuto || 0) + (x.pkOutAuto || 0) + (x.pkInMech || 0) + (x.pkOutMech || 0) : null, ev = x.elvRide == null && x.elvEmer == null ? null : (x.elvRide || 0) + (x.elvEmer || 0);
        out.push([B9(L.length > 1 ? nm(x, i) + ' 주용도' : '주용도'), V7(purp(x)), B9('연면적'), V7(sq(x.area), { bold: 1 })],
          [B9('건축면적·층수'), V7((x.archArea ? num(x.archArea, 2) + '㎡' : '-') + ' · ' + flT(x)), B9('사용승인일'), V7(dayT(x.apr || x.useApr))],
          [B9('구조'), V7(x.strct), B9('건폐율·용적률'), V7(rat(x))],
          [B9('대지면적'), V7(sq(x.platArea)), B9('승강기·주차'), V7((ev == null ? '-' : ev + '대') + ' · ' + (pk == null ? '-' : num(pk) + '대'))]);
      });
      return out;
    }
    function flrRows(c, u) {
      function one(t) { return [[{ t: t, span: 4, a: 'center', color: '#666' }]]; }
      var b = u.bldg, has = b && !b.miss && b.list && b.list.length; if (!b || b.miss) return one(waitOr(u, c, c.wait.book) || '층별 개요 ' + ORIG); if (u.mode === 'multi' || u !== c && c.parcels && c.parcels.length > 1) return one(has ? '층별 개요 미조회 — [이 필지 전체 진단]에서 확인' : '층별 개요 자료가 없습니다');
      if (has && (c.flrWait || c.flrMiss)) return one(c.flrWait ? '층별 개요 조회 중…' : '층별 개요 ' + ORIG);
      var id = has && b.list[0].id, L = (c.flrs || []).filter(function (x) { return b.list.length > 1 || !id || !x.mgmBldrgstPk || String(x.mgmBldrgstPk) === id; }).slice();
      function rk(x) { var g = clean(x.flrGbCdNm); return /옥탑/.test(g) ? 3000 + (+x.flrNo || 0) : /지하/.test(g) ? 1000 - (+x.flrNo || 0) : 2000 + (+x.flrNo || 0); }
      L.sort(function (p, q) { return rk(q) - rk(p); });
      return L.length ? L.map(function (x) { return [V7(clean(x.flrNoNm) || clean(clean(x.flrGbCdNm) + ' ' + (x.flrNo || '')), { a: 'center' }), V7(clean(x.strctCdNm) || clean(x.etcStrct)), V7(uniq([clean(x.mainPurpsCdNm), clean(x.etcPurps)]).join(' · ')), V7(+x.area ? num(+x.area, 2) : '-', { a: 'right' })]; }) : one('층별 개요 자료가 없습니다');
    }
    function useRows(c, u) { var L = dedupeUses(u.use); return L.length ? L.map(function (x) { return [V7(x.cn, { a: 'center', bold: 1 }), V7(x.nm)]; }) : [[B9('자료', { a: 'center' }), V7(waitOr(u, c, c.wait.use) || (u.useMiss ? '미조회 (토지이음 원본 확인)' : '토지이용계획 자료 없음'))]]; }
    /* 677 — 자료가 있는 문서만 담는다. 없으면 표·지도·쪽을 아예 만들지 않는다(자리표시 0) */
    function hasDoc(c, u, i) {
      var F = facts5(c, u), w0 = waitOr(u, c, c.wait.book);
      return { land: !u.st && !!(u.area || u.mok || (u.lad && Object.keys(u.lad).length) || zoneNames(u) !== '미확인'), bldg: !w0 && !!(u.bldg && !u.bldg.miss && (u.bldg.list || []).length), useplan: dedupeUses(u.use).length > 0,
        jijeok: !!(u.rings && u.rings.length), air: !!(u.rings && u.rings.length), jiga: !!F.unit || F.yr !== '-', deed: !i && c.mode !== 'multi' && !!c.deed };
    }
    function ladT(c, L) {   /* 683 — 산 번지·임야대장 등록지는 '임야대장'으로 적는다 */
      var n = L.filter(function (u) { return /임야/.test(clean((u.lad || {}).regstrSeCodeNm)) || /^산/.test(jibunOf(u, c)); }).length; return !n ? '토지대장' : n === L.length ? '임야대장' : '토지·임야대장';
    }
    function docAvail(c, o) {   /* 미리보기 「인쇄·저장할 문서」 목록에 나올 것 */
      var L = c.parcels && c.parcels.length > 1 || c.mode === 'multi' ? units(c) : [c], a = { sum: true, deed: !!(o && o.deedPdf) };
      L.forEach(function (u, i) { if (u.st === 'fail') return; var h = hasDoc(c, u, i); Object.keys(h).forEach(function (k) { a[k] = a[k] || h[k]; }); });
      return a;
    }
    function onDoc(o, h) { var r = {}; Object.keys(h).forEach(function (k) { r[k] = h[k] && (!o || !o.sel || o.sel[k] === true); }); return r; }
    function deedRows(c) {
      var R = c.deed;
      var sz = (R.seize || []).length, ls = (R.lease || []).length || (R.other || []).filter(function (x) { return x === '임차권'; }).length;
      return [[B9('소유자'), V7(c.owner || '미확인'), B9('채권최고액'), V7(R.mortNa ? '미확인 (원본 확인)' : won(R.mortSum || 0) + ' · ' + R.mort.length + '건', { bold: 1 })], [B9('압류·가압류 등'), V7(sz + '건'), B9('임차권'), V7(ls + '건')]];
    }
    function txRows(c) { return (c.txList || []).map(function (x) { return [V7(x.d), V7(x.fl), V7(num(x.ar, 2), { a: 'right' }), V7(c.fmt(x.amt), { a: 'right', bold: 1 }), V7(unitM(x), { a: 'right' }), V7(unitP(x), { a: 'right' })]; }); }
    var TXH = [B9('거래일'), B9('지목·층'), B9('면적(㎡)', { a: 'right' }), B9('거래금액', { a: 'right' }), B9('㎡당 단가(원)', { a: 'right' }), B9('평당 단가(만원)', { a: 'right' })], TXF = [.15, .13, .15, .2, .185, .185];

    /* ---------- 토지·건축물 대장 확인 조서 ---------- */
    var ONLY_T = { land: '', bldg: '건축물대장', useplan: '토지이용계획확인원', jijeok: '지적도', jiga: '개별공시지가' };
    function lawBook(c, u, i, port, o) {
      var ON = o && o.only, bk = sheetBook(port), F = facts5(c, u), x0 = mm(12), a = bk.cur(x0, port ? bk.W - mm(24) : mm(158)), r = port ? a : bk.cur(mm(176), mm(109)), G = mm(2.6), one = u.mode !== 'multi' && !(c.parcels && c.parcels.length > 1), on = onDoc(o, hasDoc(c, u, i));
      bk.name = ON ? (ON === 'land' ? ladT(c, [u]) : ONLY_T[ON] || '토지·건축물 대장 확인 조서') : '토지·건축물 대장 확인 조서'; bk.addr = addrOf(c, u, F);
      bk.head = function (g, k, n) {
        say(g, bk.name, x0, mm(19.5), 6.2, 900, '#0B1526');
        var tot = bk.pgAll || n;   /* D3 — 조서만 세지 않고 미리보기 전체(5대 요약 포함) 쪽수로 센다 */
        if (tot > 1) { var w1 = g.measureText(bk.name).width; say(g, '(총 ' + tot + '쪽 중 제' + ((bk.pgOff || 0) + k + 1) + '쪽)', x0 + w1 + mm(3), mm(19.5), 3.4, 700, '#555'); }
        say(g, iso() + ' · KTS 원클릭', bk.W - x0, mm(15.5), 3.4, 800, '#222', 'right'); say(g, '참고용 · 법적 효력 없음', bk.W - x0, mm(20.5), 2.9, 700, '#777', 'right');
        say(g, bk.addr + (F.area ? '   ·   ' + F.areaT : '') + (F.zone !== '미확인' ? '   ·   ' + F.zone : ''), x0, mm(27), 3.7, 800, '#111', 'left', bk.W - mm(24));
        say(g, '지목 ' + F.mok + '    대장 ' + F.book, x0, mm(31.2), 2.8, 700, '#555'); rule(g, bk, mm(33.4));
      };
      /* 왼쪽 ①~④ */
      if (on.land) bk.table(a, { title: '① ' + ladT(c, [u]), fr: [.24, .34, .18, .24], rh: mm(5.4), head: HD4, rows: [
        [B9('지번'), V7(F.jb, { bold: 1 }), B9('지목'), V7(F.mok)], [B9('소재지'), V7(F.site, { span: 3 })],
        [B9('면적'), V7(F.areaT, { bold: 1 }), B9('대장'), V7(F.book + (F.scale ? ' · 축척 ' + F.scale : ''))], [B9('소유구분'), V7(F.own), B9('지형·도로'), V7(F.road)],
        [B9('공시지가'), V7(F.jigaT), B9('공시 총액'), V7(F.tot)], [B9('용도지역'), V7(F.zone), B9('갱신'), V7(F.upd)]] });
      if (on.bldg) bk.table(a, { title: '② 건축물대장 (표제부)', fr: [.20, .34, .18, .28], rh: mm(5.4), gap: G, head: HD4, rows: bldRows(c, u) });
      var fr3 = on.bldg ? flrRows(c, u) : [], hh = one && on.bldg ? hoHit(c) : null, ho = hh && (hh.st === 'ok' || hh.st === 'many') ? hoLine(c) : null, k0 = a.k, hoH = ho ? G + mm(6) + mm(8) : 0;
      if (fr3.length && fr3[0][0].span !== 4) bk.table(a, { title: '③ 층별 현황', fr: [.20, .28, .34, .18], rh: fr3.length > 7 ? mm(4.8) : mm(5.2), gap: G, rows: fr3, lim: function (k) { return bk.LIM - (k === k0 ? hoH : 0); }, head: [B9('층', { a: 'center' }), B9('구조'), B9('용도'), B9('면적(㎡)', { a: 'right' })] });
      if (ho) {   /* 층이 많아 다음 쪽으로 넘어가도 고른 호는 첫 쪽에 둔다 */
        var back = a.k > k0 ? { k: a.k, y: a.y } : null; if (back) { a.k = k0; a.y = bk.pages[k0].end; }
        bk.block(a, mm(14), function (g, y) { sect(g, a.x, y + mm(4), '④ 고른 호수 · 대지지분'); g.strokeStyle = '#111'; g.lineWidth = 1; g.strokeRect(a.x + .5, y + mm(6) + .5, a.w - 1, mm(8) - 1); ptxt(g, ho, a.x, y + mm(6), a.w, mm(8), 19, 1); }, G);
        if (back) { a.k = back.k; a.y = back.y; }
      }
      /* 오른쪽 ⑤ 지도 · ⑥ · ⑦ · ⑤-2 */
      if (port && a.y > bk.top) a.y += G;
      if (on.jijeok) { bk.map(r, port ? mm(92) : mm(66), { c: c, u: u, i: i }, '⑤ '); r.y += mm(port ? 2.6 : 3); }
      var U = on.useplan ? useRows(c, u) : [], D = on.deed ? deedRows(c) : [], h7 = on.jiga ? mm(6) + mm(5.2) * 4 : 0, h5 = on.deed ? mm(6) + mm(5.2) * D.length : 0, G2 = mm(2.4), rh = mm(5.2), UH = [B9('구분', { a: 'center' }), B9('지역·지구·구역')], rest = [];
      var fit = port ? 11 : Math.max(2, Math.floor((bk.LIM - h7 - h5 - G2 * 2 - r.y - mm(6) - rh) / rh)), U1 = cutRows(U, Math.min(11, fit), 2);
      if (U1.length < U.length || U.length > 11) rest = U.slice(U1.length - 1);
      if (on.useplan) bk.table(r, { title: '⑥ 토지이용계획', fr: [.26, .74], rh: rh, head: UH, rows: U1 });
      if (on.jiga) bk.table(r, { title: '⑦ 개별공시지가', fr: [.24, .34, .18, .24], rh: rh, gap: G2, keep: 3, head: HD4, rows: [[B9('기준연도'), V7(F.yr), B9('공시일'), V7(F.day)], [B9('㎡당 단가'), V7(F.unit ? num(F.unit) + '원' : '-', { bold: 1 }), B9('총액(참고)'), V7(F.tot)], [B9('토지이용상황'), V7(F.situ, { span: 3 })]] });
      if (on.deed) bk.table(r, { title: '⑤-2 등기부 요약', fr: [.24, .26, .2, .3], rh: rh, gap: G2, rows: D });
      /* 왼쪽 나머지 ⑧ · 실거래 · ⑨ */
      if (F.lim && (on.useplan || on.land)) bk.block(a, mm(21), function (g, y) {
        sect(g, a.x, y + mm(4), '⑧ 용도지역 기준 (참고)'); y += mm(6); g.strokeStyle = '#111'; g.lineWidth = 1; g.strokeRect(a.x + .5, y + .5, a.w - 1, mm(8) - 1);
        ptxt(g, F.lim.z + '   ·   건폐율 ' + F.lim.b + '% 이하   ·   용적률 ' + F.lim.v + '% 이하', a.x, y, a.w, mm(8), 20, 1);
        ptxt(g, '국토의 계획 및 이용에 관한 법률 시행령 기준입니다. 지자체 도시계획조례·지구단위계획에 따라 달라질 수 있습니다.', a.x, y + mm(8), a.w, mm(6), 15, 0, 'left', '#555');
      }, mm(3));
      var X = one && on.land ? txRows(c) : []; if (X.length) bk.table(a, { title: '참고 · 주변 최근 실거래 (' + clean(c.txWhere) + ' ' + clean(c.kind) + clean(c.txSub) + ' 매매 6개월)', fr: TXF, rh: rh, gap: G, keep: X.length, head: TXH, rows: X });
      if (rest.length && r !== a && bk.pages.length > 1) { r.k = 1; r.y = bk.top; bk.table(r, { title: '⑥ 토지이용계획 (이어서)', fr: [.26, .74], rh: rh, head: UH, rows: rest }); }
      trim(bk); if (bk.pages.length && bk.LIM - a.y > mm(22)) { var bh = Math.min(bk.LIM - a.y - mm(10), mm(32)); bk.block(a, mm(6) + bh, function (g, y) {
        sect(g, a.x, y + mm(4), '⑨ 비고'); y += mm(6); g.lineWidth = 1; g.strokeStyle = '#111'; g.strokeRect(a.x + .5, y + .5, a.w - 1, bh - 1); g.strokeStyle = '#DDD';
        for (var n = 1; n <= 3; n++) { g.beginPath(); g.moveTo(a.x + mm(4), y + bh * n / 4); g.lineTo(a.x + a.w - mm(4), y + bh * n / 4); g.stroke(); }
      }, a.k ? G : mm(2)); }
      return bk;
    }

    function trim(bk) { for (var i = bk.pages.length - 1; i >= 0; i--) if (!bk.pages[i].ops.length && !bk.pages[i].maps.length) bk.pages.splice(i, 1); }   /* 677 — 담긴 것이 없는 쪽은 뺀다 */

    /* 727 — 첫 장 '확인할 것': 토지이용계획·소유·건물 자료에서 걸리는 것을 필지 번호와 함께 모은다.
       한방발급은 주의 목록에 늘 빈 값을 넘겨 어떤 땅이든 '문제 없음'으로 찍혔다. '접함'(이웃 땅)은 넣지 않는다 */
    var CAUT = [
      ['토지거래허가구역', /토지거래.*허가구역/, '계약 전 허가 대상인지 시·군·구 확인'],
      ['개발제한구역', /개발제한구역/, '건축·토지분할 제한 확인'],
      ['개발행위허가 제한', /개발행위허가제한/, '제한 기간·대상 확인'],
      ['소하천·하천', /하천구역|하천예정지|소하천|홍수관리/, '건축·점용 제한 확인'],
      ['상수원·수변', /상수원|수변구역|특별대책지역/, '건축·오수 제한 확인'],
      ['문화재·역사환경', /역사문화환경|문화재|국가유산|문화유산/, '개발 전 협의 여부 확인'],
      ['군사시설 보호구역', /제한보호구역|통제보호구역|군사|비행안전|대공방어/, '관할부대 협의 여부 확인'],
      ['도로·접도구역', /접도구역|도로구역|^(소로|중로|대로|광로)/, '건축 후퇴·편입 면적 확인'],
      ['공원·녹지 시설', /공원구역|근린공원|어린이공원|소공원|완충녹지|경관녹지|연결녹지/, '시설 편입 면적 확인'],
      ['개발·정비 구역', /정비구역|재정비촉진|도시개발구역|택지개발|공공주택지구/, '사업 단계·보상 조건 확인'],
      ['보전산지', /(^|[^준])보전산지|임업용산지|공익용산지/, '산지전용 가능 여부 확인'],
      ['농업진흥지역', /농업진흥|농업보호구역/, '농지전용 제한 확인'],
      /* 734 — 경매 위험 항목(github.com/Jaemnani/auction, MIT)을 참고해, 우리가 받는 공공자료로 판정되는 것만 보탰다 */
      ['농림·자연환경보전지역', /^농림지역|^자연환경보전지역/, '건축 가능 용도 확인'],
      ['자연보전권역', /자연보전권역/, '개발 면적 제한 확인']];
    function cautRank(nm) { nm = String(nm || '').replace(/\s+/g, ''); for (var i = 0; i < CAUT.length; i++) if (CAUT[i][1].test(nm)) return i; return isZone(nm) ? 99 : 50; }
    function cautions(c, L) {
      var A = L.filter(function (u) { return !u.dup && u.st !== 'fail' && u.st !== 'wait'; }), many = L.length > 1, out = [];
      function put(label, name, H, todo) {
        if (!H.length) return; var who = !many ? '' : H.length === L.length ? H.length + '필지 전부 · ' : H.slice(0, 3).map(function (u) { return jibunOf(u, c); }).join(', ') + (H.length > 3 ? ' 외 ' + (H.length - 3) : '') + ' · ';
        out.push({ s: 'warn', label: label, name: name, todo: who + todo, caut: 1 });
      }
      function mok(u) { return String(u.mok || '').replace(/\s+/g, ''); }
      var nb = c.noBook || []; if (nb.length) out.push({ s: 'warn', label: '주의', name: '대장 없는 땅 ' + nb.length + '곳', todo: nb.slice(0, 3).map(function (x) { return x.no; }).join(', ') + (nb.length > 3 ? ' 외 ' + (nb.length - 3) : '') + ' · 합계에서 뺌 · 구청에 대장·소유자 확인', caut: 1 });   /* 812 — 지적도에만 있는 땅 */
      CAUT.forEach(function (k) { put('주의', k[0], A.filter(function (u) { return (u.use || []).some(function (x) { return x.cn !== '접함' && k[1].test(String(x.nm || '').replace(/\s+/g, '')); }); }), k[2]); });
      if (!(c.wait && c.wait.use)) put('확인', '토지이용계획 미조회', A.filter(function (u) { return !(u.use || []).length; }), '토지이음에서 규제 확인');
      put('확인', '공유 토지', A.filter(function (u) { return +((u.lad || {}).cnrsPsnCo) > 0; }), '공유자 전원 동의·지분 확인');
      put('확인', '건축물대장 없는 대지', A.filter(function (u) { return /^(대|대지|공장용지|창고용지)$/.test(mok(u)) && u.bldg && !u.bldg.miss && !(u.bldg.list || []).length; }), '나대지·무허가·옆 번지 건물 확인');
      put('주의', '묘지', A.filter(function (u) { return /^(묘|묘지)$/.test(mok(u)); }), '분묘 유무·이장 여부 확인');
      put('확인', '지목이 도로', A.filter(function (u) { return /^(도|도로)$/.test(mok(u)); }), '사도 여부·통행 권리 확인');
      put('확인', '아주 작은 땅(30㎡ 이하)', A.filter(function (u) { return +u.area > 0 && +u.area <= 30; }), '단독 활용 여부 확인');
      put('확인', '농지(전·답·과수원)', A.filter(function (u) { return /^(전|답|과|과수원)$/.test(mok(u)); }), '농지취득자격증명 대상 확인');
      return out;
    }
    w.KTS_CAUT = cautions;   /* 743 — 모래 화면(/sand/)이 같은 판정을 그대로 쓴다 */
    /* ---------- 5대 요약 1장 ---------- */
    function sumBook(c, res, port, o) {
      var bk = sheetBook(port), x0 = mm(12), many = c.parcels && c.parcels.length > 1 || c.mode === 'multi', L = many ? units(c) : null, u = many ? L[0] : c, F = facts5(c, u), G = mm(2.6), rh = mm(5.4), n = res.counts, jip = isJip(c);
      bk.name = '5대 요약'; bk.top = mm(40); var a = bk.cur(x0, port ? bk.W - mm(24) : mm(158)), r = port ? a : bk.cur(mm(176), mm(109)), t = many ? totals(c) : null;
      var addr = many ? (c.mode === 'multi' && o.addr) || addrOf(c, u, F) + (L.length > 1 ? ' 외 ' + (L.length - 1) + '필지' : '') : addrOf(c, u, F), arT = many ? (t.area ? '합계 ' + num(t.area, 1) + '㎡ (' + num(t.area / PY, 1) + '평)' + (L.some(function (x) { return x.calc && !x.dup; }) ? ' — 지적도 계산 ' + L.filter(function (x) { return x.calc && !x.dup; }).length + '필지 포함' : '') + (L.some(function (x) { return !x.dup && !x.area; }) ? ' — ' + L.filter(function (x) { return !x.dup && !x.area; }).length + '필지 면적 미조회' : '') : '') : F.area ? F.areaT : '';
      bk.head = function (g) {
        g.fillStyle = '#0B1526'; g.fillRect(mm(8), mm(8), bk.W - mm(16), mm(15)); g.fillStyle = '#FF6B00'; g.fillRect(mm(8), mm(8), mm(6), mm(15));
        say(g, many ? '5대 요약 · 묶음 ' + L.length + '필지' : '5대 요약', mm(18), mm(17.7), 6.2, 900, '#fff'); say(g, '참고용 · 법적 효력 없음', bk.W - x0, mm(17), 2.9, 700, '#fff', 'right');
        say(g, addr + (arT ? '   ·   ' + arT : '') + (!many && F.zone !== '미확인' ? '   ·   ' + F.zone : ''), x0, mm(29.6), 3.7, 800, '#111', 'left', bk.W - mm(24));
        say(g, '발급일 ' + iso() + '    1차 참고용    KTS 원클릭', x0, mm(33.8), 2.8, 700, '#555'); rule(g, bk, mm(36));
      };
      var fr = [.18, .34, .18, .30], bs = [], H = (many ? L : [c]).map(function (x, i) { return hasDoc(c, x, i); }), on = docAvail(c);   /* 요약 본문은 문서 선택(sel)이 아니라 자료 유무로만 켠다 — sel:{sum:true}로 부르면 본문이 통째로 비던 원인 */
      function own(k) { return L.filter(function (x, i) { return H[i][k]; }); }   /* ② 건축물대장만 — 건물이 있는 필지 */
      /* 710 — 묶음 표는 필지를 '외 N건'으로 자르지 않는다. 첫 쪽(아래 '문제·주의' 칸 위)까지 채우고 넘치면 다음 쪽 '(이어서)' */
      var nbk = c.noBook || [], hB = mm(nbk.length ? 22 : 15.5);   /* 812 — 아래 설명 줄이 있으면 첫 쪽 표를 그만큼 일찍 끊는다 */
      function T(title, rows, f2, head) { bk.table(a, { title: title, fr: f2 || fr, rh: rh, gap: G, rows: rows, head: head, keep: 1, lim: many ? function (k) { return k ? bk.LIM : bk.LIM - hB; } : null }); }
      if (many) {
        on.land = on.jiga = true; if (!o.sel || o.sel.useplan !== false) on.useplan = true;   /* 710 — 못 받은 필지도 표에서 빼지 않고 '미조회'로 적는다(고르지 않은 토지이용계획은 '미조회'로 만들지 않는다) */
        var noB = !on.bldg && (!o.sel || o.sel.bldg !== false), ms = noB ? L.filter(function (x) { return x.st || !x.bldg || x.bldg.miss || x.bldg.raw; }).length : 0;   /* 711 — 건물이 하나도 없어도 ②를 한 줄로 남긴다. 못 받은 필지는 '없음'으로 적지 않는다 */
        var B0 = own('bldg'), need = mm(6) * 3 + rh * (2 + L.length * 3 + 1) + G * 2 + (B0.length ? mm(6) + rh * (1 + B0.length) + G : noB ? mm(6) + rh + G : 0), room = bk.LIM - hB - bk.top;
        if (!port && need > room) rh = Math.max(mm(4.6), Math.floor(rh * room / need * 10) / 10 - .1);   /* 살짝 넘칠 때만 줄 높이를 줄인다(글자 크기는 그대로) */
        if (!port && on.useplan && need > room) { var n3 = mm(6) * 2 + G * 2 + (B0.length ? mm(6) : noB ? mm(6) : 0), q3 = 2 + L.length * 2 + (B0.length ? 1 + B0.length : noB ? 1 : 0), r3 = Math.floor((room - n3 - mm(.6)) / q3 * 10) / 10; if (r3 >= mm(4.3) && r3 < rh) rh = r3; }   /* 813 — ①②③이 한두 줄 차이로 잘려 다음 쪽에 한 줄만 남지 않게 */
        var S0 = function (x, k) { var w0 = waitOr(x, c, c.wait.book); return w0 ? [V7(jibunOf(x, c), { bold: 1 }), V7(w0, { span: k - 1 })] : null; };
        T('① ' + ladT(c, L), L.map(function (x) { var f = facts5(c, x); return S0(x, 5) || [V7(f.jb, { bold: 1 }), V7(f.mok), V7((x.calc ? '지적도 계산 ' : '') + f.areaT, { a: 'right' }), V7(f.own), V7(f.zone === '미확인' ? '미조회' : f.zone)]; }), [.16, .1, .26, .2, .28], [B9('지번'), B9('지목'), B9('면적', { a: 'right' }), B9('소유구분'), B9('용도지역')]);
        if (on.bldg) T('② 건축물대장', B0.map(function (x) { var b = x.bldg && !x.bldg.miss && x.bldg.list || [], m = b[0]; return S0(x, 4) || (m ? [V7(jibunOf(x, c), { bold: 1 }), V7(purp(m) + (b.length > 1 ? ' 외 ' + (b.length - 1) + '동' : '')), V7(flT(m)), V7(m.area ? (b.length > 1 ? '합계 ' : '') + sq(bldTotal(b, c.flrs).sum) : '-', { a: 'right' })] : [V7(jibunOf(x, c), { bold: 1 }), V7('', { span: 3 })]); }), [.16, .38, .22, .24], [B9('지번'), B9('주용도'), B9('층수'), B9('연면적', { a: 'right' })]);
        if (noB) T('② 건축물대장 (' + (ms ? '미조회' : '없음') + ')', [[V7(ms ? (ms < L.length ? (L.length - ms) + '필지 건축물 없음 · ' : '') + ms + '필지 미조회 (정부24·세움터 원본 확인)' : (L.length > 1 ? L.length + '필지 모두 ' : '') + '등록된 건축물 없음')]], [1]);
        if (on.useplan) T('③ 토지이용계획', L.map(function (x) { var f = facts5(c, x), z = dedupeUses(x.use); return S0(x, 3) || (z.length ? [V7(f.jb, { bold: 1 }), V7(uniq(z.map(function (q, i) { return [cautRank(q.nm) + (q.cn === '접함' ? 60 : 0), i, q]; }).sort(function (p, q) { return p[0] - q[0] || p[1] - q[1]; }).map(function (q) { return clean(q[2].nm).replace('토지거래계약에관한허가구역', '토지거래허가구역') + (q[2].cn === '포함' ? '' : '(' + q[2].cn + ')'); })).slice(0, 2).join(' · ') + (z.length > 2 ? ' 외 ' + (z.length - 2) + '건' : '')), V7(f.lim ? f.lim.b + '% · ' + f.lim.v + '% 이하' : '-')] : [V7(f.jb, { bold: 1 }), V7('미조회 (토지이음 원본 확인)', { span: 2 })]); }), [.16, .56, .28], [B9('지번'), B9('지역·지구·구역'), B9('건폐율·용적률 한도')]);
        /* 710 — 합계는 실제로 더한 필지 수를 그대로 적는다. 한 필지라도 빠지면 '총 N필지'라고 쓰지 않는다 */
        T('④ 개별공시지가', L.map(function (x) { var f = facts5(c, x), w0 = S0(x, 4); if (w0) return w0; if (x.dup) return [V7(f.jb, { bold: 1 }), V7('중복 — 합계 제외', { span: 3 })];
          return x.jiga && x.area ? [V7(f.jb, { bold: 1 }), V7(f.yr), V7(num(f.unit) + '원/㎡', { a: 'right' }), V7(f.tot + (x.calc ? ' (지적도 면적)' : ''), { a: 'right' })] : [V7(f.jb, { bold: 1 }), V7((/미등재/.test(x.jigaWhy || '') ? '미등재' : '미조회') + (x.jiga ? ' — 면적 자료 없음' : x.jigaWhy ? ' — ' + x.jigaWhy.replace(/^공시지가 미등재/, '개별공시지가가 공시되지 않은 필지') : '') + ' · 합계에서 빠짐', { span: 3 })]; })
          .concat([[B9(t.miss ? '일부 합계' : '합계'), V7(t.miss ? t.an + '필지 중 ' + t.pn + '필지' : '총 ' + t.pn + '필지'), V7(t.miss ? ((t.nr ? t.nr + '필지 미등재' : '') + (t.miss - t.nr ? (t.nr ? ' · ' : '') + (t.miss - t.nr) + '필지 미조회' : '')) : t.yr ? t.yr + '년' : '-', { a: 'right' }), V7(t.pn ? won(t.jiga) : '미조회', { a: 'right', bold: 1 })]]), [.16, .2, .3, .34]);
        if (on.deed) T('⑤ 등기부', deedRows(c));
      } else {
        if (on.land) T('① ' + ladT(c, [u]), [[B9('지번'), V7(F.jb, { bold: 1 }), B9('지목'), V7(F.mok)], [B9('면적'), V7(F.areaT, { bold: 1 }), B9('소유구분'), V7(F.own)], [B9('공시지가'), V7(F.jigaT), B9('공시 총액'), V7(F.tot)], [B9('용도지역'), V7(F.zone), B9('지형·도로'), V7(F.road)]]);
        var bl = c.bldg && !c.bldg.miss && c.bldg.list || [], b0 = bl[0], hs = on.bldg ? hoHit(c) : null, ho = hs && (hs.st === 'ok' || hs.st === 'many') ? hoLine(c) : null, B = [];
        if (on.bldg) B.push([B9('주용도'), V7(purp(b0) + (bl.length > 1 ? ' · 외 ' + (bl.length - 1) + '동' : '')), B9('구조'), V7(b0.strct)], [B9('층수'), V7(flT(b0)), B9('연면적'), V7(sq(b0.area), { bold: 1 })], [B9('사용승인일'), V7(dayT(b0.apr || b0.useApr)), B9('건폐율·용적률'), V7(rat(b0))]);
        if (ho) B.push([B9('고른 호'), V7(ho, { span: 3, bold: 1 })]);
        if (on.bldg) T('② 건축물대장', B);
        var U = dedupeUses(c.use), Z = uniq(U.filter(function (x) { return !(x.law === '국토법' && x.cn === '포함' && isZone(x.nm)); }).map(function (x) { return x.nm + (x.cn === '포함' ? '' : '(' + x.cn + ')'); })), W3 = Z.length ? wrap(Z.join(' · '), a.w * .82, 19) : [], C = [[B9('용도지역'), V7(F.zone, { span: 3, bold: 1 })]];
        var room3 = ho ? 2 : 3; if (W3.length > room3) { var kept = W3.slice(0, room3).join(' · ').split(' · ').length; W3 = W3.slice(0, room3); var cut = W3[room3 - 1].split(' · '); while (cut.length > 1 && wrap(cut.join(' · ') + ' · 외 99건', a.w * .82, 19).length > 1) { cut.pop(); kept--; } W3[room3 - 1] = cut.join(' · ') + ' · 외 ' + (Z.length - kept) + '건'; }
        W3.forEach(function (s, i) { C.push([B9(i ? '' : '지구·구역'), V7(s, { span: 3 })]); });
        C.push([B9('건폐·용적 한도'), V7(F.lim ? '건폐율 ' + F.lim.b + '% 이하 · 용적률 ' + F.lim.v + '% 이하 (시행령 기준 · 조례 확인)' : '-', { span: 3 })]);
        if (on.useplan) T('③ 토지이용계획', C);
        if (on.jiga) T('④ 개별공시지가', [[B9('기준연도'), V7(F.yr), B9('공시일'), V7(F.day)], [B9('㎡당 단가'), V7(F.unit ? num(F.unit) + '원' : '-', { bold: 1 }), B9('공시 총액'), V7(F.tot)]]);
        if (on.deed) T('⑤ 등기부', deedRows(c));
      }
      /* 지도 · 확인할 것 */
      var bot = bk.LIM - hB, ck = res.rooms.filter(function (x) { return (x.s === 'bad' || x.s === 'warn') && !(jip && XTRA.indexOf(x.key) >= 0); }).sort(function (p, q) { return (p.s === 'bad' ? 0 : 1) - (q.s === 'bad' ? 0 : 1); });
      if (o.checks) ck = o.checks;
      var cau = cautions(c, many ? L : [c]);   /* 727 — 규제·공유는 필지를 묶어 한 줄로. 같은 뜻의 칸(문화재·군사 / 상수원·하천)은 겹치므로 뺀다 */
      ck = ck.filter(function (x) { return x.s === 'bad' || !/(문화재·군사|상수원·하천)$/.test(x.name); });
      ck = ck.filter(function (x) { return x.s === 'bad'; }).concat(cau.filter(function (x) { return x.label === '주의'; }), ck.filter(function (x) { return x.s !== 'bad'; }), cau.filter(function (x) { return x.label !== '주의'; }));
      var nBad = ck.filter(function (x) { return x.s === 'bad'; }).length, nWarn = ck.length - nBad, cauT = cau.filter(function (x) { return x.label === '주의'; }).map(function (x) { return x.name; }).join(', ');
      var kH = mm(6) + mm(5.2) * (1 + Math.max(1, Math.min(ck.length, 9)));
      if (port) a.y += G;
      var mh = port ? Math.max(mm(58), Math.min(mm(92), bot - G - a.y - mm(6) - (bot - a.y - mm(6) - mm(66) - G * 2 > kH ? kH + G : 0))) : Math.min(mm(100), bot - G * 2 - kH - r.y - mm(6));
      if (port && many && !a.k && a.y + mm(6) + mm(58) > bot) { bk.next(a); mh = mm(92); }   /* 710 — 필지가 많아 지도 자리가 없으면 다음 쪽 */
      if (on.jijeok) bk.map(r, mh, { c: c, u: many ? null : u, all: many ? L : null, i: 0 }, '');
      var kr = Math.floor((bot - G * 2 - r.y - mm(6)) / mm(5.2)) - 1;
      if (kr >= 1) bk.table(r, { title: '확인할 것', fr: port ? [.12, .22, .66] : [.16, .28, .56], rh: mm(5.2), gap: G, keep: 1, head: [B9('구분', { a: 'center' }), B9('항목'), B9('할 일')], rows: ck.length ? cutRows(ck.map(function (x) { return [B9(x.label, { a: 'center' }), V7(x.name), V7(x.todo)]; }), kr, 3) : [[{ t: '자동 조회에서 걸린 항목 없음 — 계약 전 원본 확인', span: 3, a: 'center', color: '#666' }]] });
      bk.pg(0); if (!many) bk.pages.length = 1;   /* 710 — 묶음은 필지를 다 적느라 넘친 쪽을 버리지 않는다 · 요약은 언제나 한 장 — 줄 수를 줄여 맞춘다 */
      bk.pages[0].ops.push(function (g) {
        sect(g, x0, bot + mm(4), '문제 · 주의'); g.strokeStyle = '#111'; g.lineWidth = 1; g.strokeRect(x0 + .5, bot + mm(6) + .5, bk.W - mm(24) - 1, mm(8) - 1);
        var left = DEF.length - res.lit, bad = res.bad.filter(function (x) { return !(jip && XTRA.indexOf(x.key) >= 0); });
        ptxt(g, o.verdict ? (ck.length ? '확인할 것 ' + ck.length + '가지' + (cauT ? ' (' + cauT + ')' : '') + '   ·   ' : '') + o.verdict.replace(/문제 \d+ · 주의 \d+\s+·\s+/, '') : ('문제 ' + nBad + ' · 주의 ' + nWarn + ' — ' + (bad.length ? bad.map(function (x) { return x.name; }).join(', ') + '부터 해결해야 합니다' : n.warn ? '문제 항목은 없고 주의 ' + nWarn + '건을 확인하세요' : left ? '조회가 끝나면 다시 확인하세요' : '걸린 항목 없음 — 원본 확인') + '   ·   자료 없음 ' + n.none + '칸' + (left ? '   ·   조회 중 ' + left + '칸' : '')), x0, bot + mm(6), bk.W - mm(24), mm(8), 20, 1);
        if (nbk.length) ptxt(g, '※ ' + nbk.slice(0, 5).map(function (x) { return x.no; }).join(', ') + (nbk.length > 5 ? ' 외 ' + (nbk.length - 5) + '곳' : '') + ' — 지적도에는 그려져 있으나 토지·임야대장 자료가 없는 땅입니다. 필지 수·면적·공시지가 합계와 아래 서류에서 뺐습니다. 대장 유무와 소유자는 관할 구청·군청 지적 부서에 확인하세요.', x0, bot + mm(14.3), bk.W - mm(24), mm(7), 18, 1);   /* 812 (대표님 지시) — 왜 뺐는지 서류에 적는다 */
      });
      return bk;
    }
    /* 미리보기 한 벌 → [{ name, w, h, doc, draw(그리기) }] — 쪽수는 그리기 전에 정해진다
       677 — o.sel { 문서: true/false } : 고른 문서만(없으면 전부) · o.deedPdf { n: 쪽수, draw(i) → 캔버스 } : 등기부 원문 PDF 쪽을 그대로 뒤에 붙인다 */
    function pagesOf(c, res, port, drawMap, o) {
      o = o || {}; var out = [], books = [], many = c.parcels && c.parcels.length > 1 || c.mode === 'multi', L = many ? units(c) : [c], S = o.sel;
      function add(bk, doc) { trim(bk); books.push({ bk: bk, at: out.length }); bk.pages.forEach(function (_, i) { out.push({ name: bk.name + (many && bk.addr ? ' (' + (bk.addr.match(/(산 )?[^ ]+$/) || [bk.addr])[0] + ')' : ''), w: bk.W, h: bk.H, doc: doc, draw: function () { return render(bk, i, drawMap); } }); }); }
      if (o.sum !== false && (!S || S.sum === true)) add(sumBook(c, res, port, o), 'sum');
      if (o.law !== false) {
        if (o.byDoc) {   /* 697 — 서류 종류 먼저(토지·임야대장 → 건축물대장(건물 있는 필지만) → 토지이용계획확인원 …), 그 안에서 필지 순서 */
          var keys = o.byDoc === true ? ['land', 'bldg', 'useplan', 'jijeok', 'jiga'] : o.byDoc;
          var seenBldg = {};   /* 714 — 같은 건축물(관리번호·동)이 여러 필지에 걸쳐 조회돼도 합본에는 한 번만 */
          keys.forEach(function (k) {
            L.forEach(function (u, i) {
              if (u.st === 'fail') return;
              var h = hasDoc(c, u, i); if (!h[k] || (o.sel && o.sel[k] !== true)) return;
              if (k === 'bldg') {
                var bk2 = (u.bldg && u.bldg.list || []).map(function (x) { return String(x.id || '') + '|' + clean(x.dong || x.bld || '') + '|' + clean(x.plat || ''); }).sort().join(';');
                if (bk2 && seenBldg[bk2]) return; if (bk2) seenBldg[bk2] = 1;
              }
              var one = Object.assign({}, o, { only: k, sel: { land: k === 'land', bldg: k === 'bldg', useplan: k === 'useplan', jijeok: k === 'jijeok', jiga: k === 'jiga', deed: false, sum: false } });
              add(lawBook(c, u, i, port, one), k);
            });
          });
        } else L.forEach(function (u, i) { if (u.st !== 'fail') add(lawBook(c, u, i, port, o), 'law'); });
      }
      if (o.deedPdf && (!S || S.deed === true)) for (var k = 0; k < o.deedPdf.n; k++) (function (k) { out.push({ name: '⑤ 등기부 원문', w: 1587, h: 2245, doc: 'deed', draw: function () { return o.deedPdf.draw(k); } }); })(k);
      books.forEach(function (x) { x.bk.pgAll = out.length; x.bk.pgOff = x.at; });   /* D3 — 머리 쪽수 = 미리보기 전체 쪽 기준 */
      return out;
    }

    var CSS = '.ks .tabs{display:flex;gap:6px;margin:12px 0 8px}.ks .tabs button{height:44px;padding:0 18px;border-radius:22px;border:1px solid var(--line);background:var(--panel);color:var(--ink);font:700 15px/1 inherit;font-family:inherit;cursor:pointer}.ks .tabs [aria-selected=true]{background:var(--acc);color:#fff;border-color:var(--acc)}'
      + '.ks .legend{display:flex;flex-wrap:wrap;gap:2px 12px;font-size:11.5px;line-height:1.4;margin:0 0 6px}.ks .legend span{color:var(--mute)}.ks .legend span::before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;margin-inline-end:4px;background:var(--c)}'
      + '.ks .score{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin:0 0 6px}.ks .score div{display:flex;align-items:baseline;gap:6px;background:var(--panel);color:var(--ink);border-radius:8px;padding:6px 8px;border-top:3px solid var(--c)}.ks .score b{font-size:22px;line-height:1;font-weight:800;white-space:nowrap;flex:none;letter-spacing:-.04em}.ks .score small{font-size:12px;color:var(--mute);white-space:nowrap}.ks .score i{display:none;font-style:normal}'
      + '#groups{display:grid;grid-template-columns:minmax(0,1fr);gap:3px;margin:0 0 14px}.ks .grp,.ks .grp[open]{margin:0;border:1px solid var(--line);border-radius:7px;padding:1px 6px;background:var(--panel);scroll-margin-top:10px}.ks .grp[open]{padding-bottom:3px}.ks .grp h2{font-size:12px;line-height:1.2;margin:0;color:#fff;font-weight:800;flex:1}'
      + '.ks .grp summary{display:flex;align-items:center;gap:6px;min-height:24px;padding:0 2px;color:#fff;cursor:pointer;list-style:none}.ks .grp summary::after{content:"›";font-size:12px;color:var(--acc);font-weight:800;transition:transform .2s}.ks .grp[open] summary::after{content:"›";transform:rotate(90deg)}'
      + '.ks .grp.xtra summary h2{color:var(--mute)}.ks .grp[hidden]{display:none}.ks .pips{display:flex;gap:3px}.ks .pip{width:6px;height:6px;border-radius:50%;background:var(--line);transition:background .3s}.ks .pip.lit{background:var(--c);box-shadow:0 0 4px var(--c)}'
      + '.ks .rgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:3px}.ks .room{position:relative;min-width:0;text-align:start;height:32px;min-height:32px;padding:0 20px 0 6px;border-radius:6px;border:1px solid var(--line);background:var(--off);color:var(--ink);font-family:inherit;display:flex;align-items:center;gap:4px;cursor:pointer;opacity:.55;transition:background .3s,border-color .3s,opacity .3s;-webkit-tap-highlight-color:transparent}'
      + '.ks .room .n{font-size:10.5px;color:var(--mute);font-variant-numeric:tabular-nums}.ks .room .t{min-width:0;font-weight:800;font-size:12px;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ks .room .v{display:none}.ks .room .dot{position:absolute;top:50%;margin-top:-4px;right:7px;width:8px;height:8px;border-radius:50%;background:var(--line)}'
      + '.ks .room.lit{opacity:1;background:var(--panel);border-color:var(--acc)}.ks .room.lit .dot{background:var(--c);box-shadow:0 0 0 3px rgba(255,255,255,.08),0 0 8px var(--c);box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 25%,transparent),0 0 8px var(--c)}.ks .room.lit.none .dot{box-shadow:none}.ks .room.lit.bad .t{color:var(--bad)}.ks .room.none .t{color:var(--mute)}'
      + '@media(max-width:600px){.ks .tabs{margin:4px 0}.ks .tabs button{height:36px;font-size:14px}.ks .legend{display:none}.ks .score{gap:3px;margin-bottom:3px}.ks .score div{padding:3px 4px;gap:4px;border-top-width:2px;border-radius:6px}.ks .score b{font-size:18px}.ks .score small{min-width:0;font-size:10.5px;line-height:1.2}.ks .score i{display:block;font-size:9px;letter-spacing:-.03em}#groups{gap:2px}.ks .grp,.ks .grp[open]{padding:0 5px 2px}.ks .grp summary{min-height:22px}.ks .rgrid{grid-template-columns:repeat(2,minmax(0,1fr));gap:2px 3px}}'
      /* 상세 시트 */
      + '.lay{position:fixed;inset:0;background:rgba(0,0,0,.55);display:none;align-items:center;justify-content:center;padding:16px;z-index:60}.lay.on{display:flex}'
      + '#kSheet{--panel:#131c35;--ink:#f4f6fb;--mute:#9aa8c4;--off:#0f1730;--line:#2a3b62;--c:var(--line);background:var(--panel);color:var(--ink);width:min(560px,100%);max-width:100%;max-height:88vh;overflow:auto;border-radius:18px;border-top:6px solid var(--c);padding:20px;animation:kup .25s ease-out;overscroll-behavior:contain;font-family:inherit}@keyframes kup{from{transform:translateY(24px);opacity:0}}'
      + '#kSheet.ok{--c:#22c55e}#kSheet.info{--c:#3d9bff}#kSheet.warn{--c:#ffc21a}#kSheet.bad{--c:#ff3b30}#kSheet.none{--c:#5b6b8c}@media(min-width:900px){#kSheet:has(.wide){width:min(1000px,100%)}}'
      + '#kSheet .sh{display:flex;align-items:flex-start;gap:10px;border:0;margin:0;padding:0}#kSheet .sh h3{flex:1;margin:0;font-size:24px;line-height:1.2;color:var(--ink)}#kSheet .sh .n{display:block;font-size:13px;color:var(--mute);font-weight:600;margin-bottom:2px}#kSheet button{color:var(--ink);font-family:inherit;cursor:pointer}#kSheet button:disabled{opacity:.45;cursor:default}'
      + '#kSheet .x{width:44px;height:44px;border-radius:12px;border:1px solid var(--line);background:var(--off);font-size:20px;flex:none}#kSheet .badge{display:inline-block;margin:10px 0 4px;padding:4px 12px;border-radius:20px;background:var(--c);color:#0b1226;font-weight:800;font-size:14px}#kSheet.none .badge,#kSheet.wait .badge{color:#fff}'
      + '#kSheet .kv{width:100%;border-collapse:collapse;margin:12px 0;font-size:15px}#kSheet .kv th{text-align:start;font-weight:600;color:var(--mute);width:38%;padding:8px 8px 8px 0;vertical-align:top}#kSheet .kv td{padding:8px 0}#kSheet .kv tr+tr{border-top:1px solid var(--line)}'
      + '#kSheet .note{background:var(--off);color:var(--ink);border-left:4px solid var(--c);border-radius:12px;padding:12px 14px;font-size:15px;margin:12px 0 14px}.acts{display:flex;flex-wrap:wrap;gap:8px}.acts button{flex:1 1 120px;min-height:46px;border-radius:12px;border:1px solid var(--line);background:transparent;color:inherit;font-weight:700;font-size:15px;font-family:inherit;cursor:pointer}.acts .p,#kSheet .acts .p{background:var(--acc);color:#fff;border-color:var(--acc)}'
      + '#kSheet .nav{display:flex;justify-content:space-between;gap:8px;margin:12px 0 0}#kSheet .nav button{height:44px;padding:0 14px;border-radius:12px;border:1px solid var(--line);background:var(--off);font-weight:600;font-size:14px}'
      + '#kSheet .kori{display:flex;width:max-content;border:1px solid var(--line);border-radius:999px;overflow:hidden;margin:6px 0 10px}#kSheet .kori button{min-height:40px;padding:0 16px;border:0;background:var(--panel);color:var(--mute);font-weight:700;font-size:13.5px}#kSheet .kori button[aria-pressed=true]{background:var(--acc);color:#fff}'
      + '.ktblwrap{overflow-x:auto;-webkit-overflow-scrolling:touch}.ktbl{border-collapse:collapse;width:100%;color:var(--ink)}.ktbl.wide{min-width:max-content}.ktbl caption{caption-side:top;text-align:left;font-weight:800;font-size:14px;padding:0 0 6px}.ktbl th,.ktbl td{border:1px solid var(--line);padding:8px 10px;font-size:13.5px;line-height:1.45;vertical-align:top;text-align:left}.ktbl.wide td{max-width:320px}'
      + '.ktbl th{background:var(--off);font-weight:800}.ktbl thead th{white-space:nowrap}.ktbl .r{text-align:right;font-variant-numeric:tabular-nums}.ktbl tfoot td{background:var(--off);font-weight:800;max-width:none}.ktbl.tall tbody>tr>th:not(.hd){width:38%;font-weight:600;color:var(--mute)}'
      + '@media(max-width:600px){.lay{align-items:flex-end;padding:0}#kSheet{border-radius:18px 18px 0 0;max-height:90vh;padding:16px 16px calc(16px + env(safe-area-inset-bottom))}}'
      + '#kSheet .krrn{display:flex;align-items:center;gap:8px;min-height:44px;padding:4px 2px;font-size:13.5px;color:var(--mute);cursor:pointer}#kSheet .krrn input{width:20px;height:20px;flex:none;margin:0;accent-color:var(--acc)}'
      /* 064 — 공문서 양식(흰 종이) : 화면·인쇄·그림이 같은 틀. 좁은 화면은 글자를 줄여 가로 넘침 없이 담는다 */
      + '.kdoc{position:relative;z-index:0;font-family:Gulim,"굴림",GulimChe,Dotum,"돋움","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif;box-sizing:border-box;width:100%;max-width:297mm;margin:10px auto 14px;padding:.9em .8em .5em;background:#fff;color:#111;font-size:clamp(7.4px,calc(1.15vw + 2.9px),12.8px);line-height:1.3;animation:none;word-break:keep-all;overflow-wrap:anywhere}.kdoc.port{max-width:210mm;font-size:clamp(10.8px,calc(.65vw + 8px),12.8px)}'
      + '.kdoc table{width:100%;margin:0;border-collapse:collapse;table-layout:fixed;font-size:1em;line-height:inherit}.kdoc th,.kdoc td{border:1px solid #000;padding:.34em .35em;background:transparent;color:#111;font-size:1em;font-weight:400;text-align:center;vertical-align:middle;height:1.95em}.kdoc th{background:transparent;font-weight:400}.kdoc table+table{margin-top:-1px}.kdoc .r{text-align:right;font-variant-numeric:tabular-nums}.kdoc .end{color:#000}.kdoc .in{padding:0;height:1px}.kdoc .in table{height:100%}.kdoc .in td,.kdoc .in th{border-width:0 0 0 1px;height:auto}.kdoc .in td:first-child{border-left:0}'
      + '.kdoc h4{letter-spacing:.14em;font-family:inherit;margin:0;font-size:2.1em;line-height:1.2;font-weight:800;color:#111;text-align:center}.kd3{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,.8fr) minmax(0,1.2fr);align-items:center;margin-bottom:-1px;border:1px solid #000}.kdoc:not(.port) .kd3>table{width:calc(100% + 1px);margin:-1px 0 -1px -1px}.kdoc:not(.port) .kd3>table:last-child{margin:-1px 0 -1px 0}.kdt{position:relative;margin-bottom:.8em;padding:0 9em}.kdt span{position:absolute;right:0;bottom:0;font-size:1em}'
      + '.kd2{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr)}.kd2>div+div{margin-left:-1px}.kd2>div{border:1px solid #000;display:flex;flex-direction:column}.kfil{margin-left:-1px;width:calc(100% + 1px);flex:1 1 auto;min-height:2.4em;display:grid}.kfil i{border-left:1px solid #000}.kfil i:first-child{border-left:0}.kdoc:not(.port){display:flex;flex-direction:column;aspect-ratio:297/210}.kdoc:not(.port) .kd2{flex:1 1 auto}.kdoc:not(.port) .kdoc-foot{margin-top:auto;padding-top:.7em}.kd2>div>table{width:calc(100% + 2px);margin:-1px 0 0 -1px!important}.kd2>div>table+table{margin-top:-1px!important}.kdoc .h2{height:4.55em}.ky{margin-top:-1px!important}.kdoc-deed table+table,.kdoc-useplan table+table{margin-top:.9em}'
      + '.kd2>div>.kdn{margin:0!important;padding:.4em .3em;border-top:1px solid #000}.kdoc .kdn{margin:.4em .2em 0;font-size:.92em;line-height:1.4;color:#000;text-align:left}.kdoc .kdoc-foot{margin:.7em 0 0;text-align:center;font-size:.9em;color:#000}.kdoc .kdoc-cap{margin:0 0 .6em;font-size:12px;font-weight:700;color:#444}'
      + '.kdoc.port .kd3,.kdoc.port .kd2{grid-template-columns:minmax(0,1fr)}.kdoc.port .kd3{row-gap:.7em;border:0;margin-bottom:.8em}.kdoc.port .kd3 h4{order:-1}.kdoc.port .kd2>div+div{margin:.8em 0 0}.kdoc.port .kd2{margin:0 0 .8em}.kdoc.port .kdt{padding:0}.kdoc.port .kdt h4{font-size:1.8em}.kdoc.port .kdt span{position:static;display:block;text-align:right;margin-top:.2em}.kdoc-land.port>table+table{margin-top:.8em}'
      + '.kdoc-bldg .kdt{min-height:2.7em}.kdoc-bldg .kdt span{font-size:1.15em}.kdoc-bldg.port .kdt{min-height:1.6em}.kb tr>*:first-child{border-left:0!important}.kb tr>*:last-child{border-right:0!important}.kb.ks2{margin-top:.45em!important}.kb td,.kb th{height:2.3em}.kb .l{text-align:left}.kb .klv{display:flex;align-items:center;gap:.4em}.kb .klv i{font-style:normal;align-self:flex-start;white-space:nowrap}.kb .klv span{flex:1;min-width:0}.kb .tall td{height:9.5em;vertical-align:top}'
      + '.kb .kow{position:relative;background:none;vertical-align:top!important}.kb .kow em{position:absolute;left:0;right:0;bottom:.25em;font-style:normal;text-align:center;white-space:normal;word-break:keep-all;font-size:.85em;line-height:1.25}.kdoc .kjm,.kdoc .pm>div{z-index:-2}.kdoc .pm>img,.kdoc .pm>svg{position:relative;z-index:-2}.kwm{position:absolute;inset:0;z-index:-1;display:flex;flex-wrap:wrap;align-content:space-around;pointer-events:none;overflow:hidden}.kdoc .kpl-scale button,.kdoc .kpl-legitems button{display:none!important}.kwm i{flex:0 0 50%;box-sizing:border-box;text-align:center;white-space:nowrap;font-style:normal;font-size:5em;line-height:1;color:rgba(0,0,0,.05)}.kdoc.kdoc-useplan .kwm i{color:rgba(0,0,0,.045)}.kdoc-bldg .kbn{margin:auto 0 0;padding:.5em .4em 0;border-top:1px solid #000;font-size:.95em;text-align:left}.kdoc-bldg.port .kbn{margin-top:2em}.kdoc-bldg .kbn+.kdoc-foot{margin-top:.2em!important;padding-top:.2em!important}'
      + '.kho{display:flex;align-items:center;gap:10px;margin:10px 0 0;font-size:15px;font-weight:700}.kho select{min-height:44px;max-width:220px;padding:0 12px;border:1px solid var(--line);border-radius:12px;background:var(--off);color:var(--ink);font:inherit}'
      + '#kSheet .knone{margin:12px 0;padding:14px;border:1px solid var(--line);border-radius:10px;background:var(--off);font-weight:700;font-size:15px}.knone{margin:10px 0;font-weight:700;color:inherit}@media(min-width:900px){#kSheet:has(.kdoc:not(.port)){width:min(1160px,100%)}#kSheet:has(.kdoc.port){width:min(840px,100%)}}'
      + '.kl{flex:1 1 auto;display:flex;flex-direction:column}.kl table+table{margin-top:0}.kdoc .kl th,.kdoc .kl td,#kPrint .kdoc .kl th,#kPrint .kdoc .kl td{box-sizing:border-box;height:2.45em;padding:.16em .4em;border:solid #333;border-width:0 1px 1px 0;white-space:pre-line}.kdoc .kl tr>:last-child,#kPrint .kdoc .kl tr>:last-child{border-right-width:0}.kdoc .kl .klh tr:last-child>*,#kPrint .kdoc .kl .klh tr:last-child>*{border-bottom-width:0}.kdoc .kl .klh th{white-space:nowrap;padding:.2em .1em}@media(max-width:600px){#kSheet .kdoc .kl .klh th{padding:0;letter-spacing:-.12em}}.kdoc .kl td{font-family:Batang,"바탕",BatangChe,"Nanum Myeongjo","Noto Serif KR",AppleMyungjo,serif}.kdoc .kl .v{text-align:left}.kdoc .kl .r{text-align:right}'
      + '.kdoc .kl .klp{margin:0 .2em .35em;text-align:right;font-size:1em;color:#000}.kdoc .kl .klh{display:grid;grid-template-columns:36.8% minmax(0,1fr) 37.4%;align-items:center}.kdoc .kl .klh table{border:2px solid #000;border-bottom:0}.kdoc .kl .klh h4{font-size:2.5em;font-weight:500;letter-spacing:.06em}.kdoc .kl .klb{border:2px solid #000;border-bottom:0}.kdoc .kl .klb thead th{height:2.55em;word-spacing:.3em}.kdoc .kl .klb thead tr:first-child th{word-spacing:1.4em;font-size:1.15em}.kdoc .kl .kly{border:solid #000;border-width:0 2px}.kdoc .kl .kly th,.kdoc .kl .kly td{padding:.2em .1em}'
      + '.kdoc .kl .klf{flex:1 1 auto;min-height:4.4em;display:flex;flex-direction:column;justify-content:center;border:2px solid #000;border-top:0;padding:.6em}.kdoc .kl .klf p{margin:.2em 0;text-align:center;font-size:1em;color:#111}.kdoc .kl .klf .kdoc-foot,#kPrint .kdoc .kl .klf .kdoc-foot{margin:.4em 0 0;padding:0;font-size:1.25em}'
      + '.kst{position:absolute;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;width:7em;height:7em;border:.24em solid #d3222a;outline:.08em solid #d3222a;outline-offset:-.5em;border-radius:.35em;color:#d3222a;line-height:1.15;text-align:center}.kst b{display:block;font-size:1.95em;font-weight:900;letter-spacing:-.02em;white-space:nowrap}.kqr{display:flex;align-items:center;gap:1.2em;margin-top:.6em;padding:.45em 1.4em .45em .45em;background:#d9dbde;color:#111;-webkit-print-color-adjust:exact;print-color-adjust:exact}.kqr img{image-rendering:pixelated;width:5.8em;height:5.8em;flex:none;background:#fff}.kqr div{flex:1;text-align:left}.kqr b{display:block;font-size:1.45em;line-height:1.35}.kqr span{display:block;margin-top:.2em;font-size:1.05em;color:#444}.kqr strong{font-size:1.6em;font-weight:700;line-height:1.3;color:#0645d8;border-bottom:.09em solid #0645d8;white-space:nowrap}.k2f{display:flex}.k2f>div:first-child{width:82.7%}.k2r{width:17.3%;display:flex;flex-direction:column;border-top:2px solid #111}.k2r>div{height:2.7em;border-bottom:1px solid #111;border-left:1px solid #111;padding:.15em .4em;position:relative;text-align:left}.k2r>.x{flex:1;height:auto}.k2r>.h{text-align:center;line-height:2.3em}.k2r u,.k2 u{position:absolute;right:.4em;bottom:.1em;text-decoration:none;text-align:right}.k2 td{position:relative;height:2.7em;vertical-align:top;text-align:left!important;padding:.15em .4em!important}.k2 .p{height:3.1em;text-align:right!important}.k2 .p u{position:static}.k2 td.m{white-space:nowrap;letter-spacing:-.03em}.k2 td.m,.k2 th{vertical-align:middle;text-align:center!important}.k2 th{height:2.7em;font-weight:400}.kst em{position:absolute;right:91%;top:50%;margin-top:-.62em;color:#000;font-style:normal;font-size:2em;font-weight:900;line-height:1.2;letter-spacing:-.01em;white-space:nowrap}.kmk .kst em{top:76%}.kbs .kst b,.kpf-m .kst b{font-size:1.65em}.kbs .kst em,.kpf-m .kst em{right:95%}.kmk{position:relative;flex:1 1 auto;display:flex;flex-direction:column;justify-content:center;min-height:7.6em;padding:0 11em 0 0}.kdoc .kl .klf .kmk p{margin:.15em 0;text-align:right;font-size:1.35em}.kmk .kst{right:2.4em;top:50%;margin-top:-3.5em}.kdoc .kl .klf .kfn{margin:.3em 0 0;font-size:.86em;color:#333}.kjf{position:relative}.kdoc .kjf p{padding-right:9em}.kdoc .kjf .kdoc-foot{padding-right:10em}.kjf .kst{right:1.4em;top:50%;margin-top:-3.5em}.kbs{position:relative;margin-top:auto;padding:1.4em 9em 1.4em 0}.kbs .kst{right:.6em;top:50%;width:6em;height:6em;margin-top:-3em}.kpf-m .kpf-d{box-sizing:border-box;min-height:6em;padding-top:2.2em}.kpf-m .kst{right:1em;bottom:.6em;width:6em;height:6em}.kpf-m{position:relative}.kpl-note .kst{position:static;display:inline-flex;vertical-align:middle;width:5em;height:5em;margin:0 0 .3em .6em;float:right}'
      + '.kdoc .kl.im th,.kdoc .kl.im td,#kPrint .kdoc .kl.im th,#kPrint .kdoc .kl.im td{border-color:#222}.kdoc .kl.im td{font-family:inherit}'
      + '.kdoc .kl-one.kl-o5 th,.kdoc .kl-one.kl-o5 td,#kPrint .kdoc .kl-one.kl-o5 th,#kPrint .kdoc .kl-one.kl-o5 td{height:2.45em}.kdoc .kl-one.kl-o6 th,.kdoc .kl-one.kl-o6 td,#kPrint .kdoc .kl-one.kl-o6 th,#kPrint .kdoc .kl-one.kl-o6 td{height:2.2em}.kdoc .kl-one.kl-o7 th,.kdoc .kl-one.kl-o7 td,#kPrint .kdoc .kl-one.kl-o7 th,#kPrint .kdoc .kl-one.kl-o7 td{height:2em}.kdoc .kl-one.kl-o8 th,.kdoc .kl-one.kl-o8 td,#kPrint .kdoc .kl-one.kl-o8 th,#kPrint .kdoc .kl-one.kl-o8 td{height:1.85em}.kdoc .kl-one.kl-o9 th,.kdoc .kl-one.kl-o9 td,#kPrint .kdoc .kl-one.kl-o9 th,#kPrint .kdoc .kl-one.kl-o9 td{height:1.7em}'
      + '.kdoc .kl-one .klb thead th,#kPrint .kdoc .kl-one .klb thead th{height:2.3em}.kdoc .kl-one .kly th,.kdoc .kl-one .kly td,#kPrint .kdoc .kl-one .kly th,#kPrint .kdoc .kl-one .kly td{height:1.9em}.kdoc .kl-one.kl-o7,.kdoc .kl-one.kl-o8,.kdoc .kl-one.kl-o9{font-size:.94em}.kdoc .kl-one .klf{min-height:3.4em}'
      + '.kpt{display:flex;justify-content:space-between;margin:0 .2em .5em}'
      /* 717후속 — 토지이용계획확인서 양식 한 벌(세로·가로 공용). :is(#kPrint,html) 로 화면·그림(.ppshot, html2canvas)·인쇄(#kPrint) 공용 표 규칙보다 늘 앞선다.
         값 칸은 흰 종이(.kdoc #fff)를 그대로 비춘다 — 칸마다 흰색을 칠하면 뒤층의 10% 「참고용」 워터마크가 가려진다. 도면은 html2canvas 가 object-fit 을 지원하지 않아 kakao hbPlanImgs 가 칸 크기 그대로 그려 넣는다. */
      + [['', 'display:flex;flex-direction:column;font-family:NanumGothic,"Noto Sans KR","Apple SD Gothic Neo",sans-serif'], ['.kp', 'flex:1 1 auto;display:flex;flex-direction:column;box-sizing:border-box;width:100%;min-height:0;border:1px solid #7A89A3'],
        ['.kp h4', 'font-size:1.8em;letter-spacing:.06em;color:#111'], ['.kpl-title', 'flex:0 0 auto;display:flex;align-items:center;justify-content:center;position:relative;padding:.4em .5em;border-bottom:1px solid #7A89A3'], ['.kpl-title span', 'position:absolute;right:.7em;bottom:.5em;font-size:.9em'],
        ['.kp .kps', 'flex:0 0 auto;margin:0'], ['.kp .kps :is(th,td)', 'box-sizing:border-box;height:2.1em;padding:.3em .6em;border:solid #7A89A3;border-width:0 1px 1px 0;line-height:1.45;white-space:pre-line;letter-spacing:normal'], ['.kp .kps tr>:last-child', 'border-right-width:0'],
        ['.kp .kps th,U.kph', 'background:#E9EEF4;color:#1E3A6E;font-weight:700;text-align:center;padding-left:.3em;padding-right:.3em'], ['.kp .kps td', 'color:#111;font-weight:400;text-align:left'], ['.kp .kps .big', 'height:3.6em;vertical-align:middle'],
        ['.kph', 'flex:0 0 auto;padding:.35em .5em;border-bottom:1px solid #7A89A3;line-height:1.45'], ['.kpl-maprow', 'flex:1 1 auto;display:flex;min-height:17em'], ['.kpl-map', 'flex:0 0 73%;box-sizing:border-box;display:flex;flex-direction:column;min-width:0;border-right:1px solid #7A89A3'],
        ['.kpl-leg2', 'flex:1 1 0;display:flex;flex-direction:column;min-width:0'], ['.pm', 'flex:1 1 auto;position:relative;overflow:hidden;line-height:0'], ['.pm>div', 'position:absolute;inset:0;overflow:hidden'], ['.pm :is(img,svg)', 'display:block;width:100%;height:100%'], ['.pm p', 'margin:1em;line-height:1.5'],
        ['.kpl-legitems', 'flex:1 1 auto;padding:.6em .7em'], ['.kpl-legitems span', 'display:block;position:relative;padding-left:1.7em;line-height:1.6;text-align:left'], ['.kpl-legitems i', 'position:absolute;left:0;top:.35em;box-sizing:border-box;width:1.2em;height:.9em'], ['.kpl-scale', 'flex:0 0 auto;padding:.6em .7em;border-top:1px solid #7A89A3;text-align:left'], ['.kpl-scale b', 'font-weight:400'],
        ['.kpl-note', 'flex:0 0 auto;margin:0;padding:.4em .6em;border-top:1px solid #7A89A3;font-size:.9em;line-height:1.4;text-align:left'], ['.kpf-t', 'border-top:1px solid #7A89A3'], ['.kpf-m', 'flex:0 0 auto;padding:.5em .8em;text-align:left;font-size:.88em;line-height:1.45'], ['.kpf-m p', 'margin:.2em 0'], ['.kpf-m .kpf-d', 'text-align:center;margin-top:.5em'],
        /* 722 — 가로형(kp-land) 전용: 위 표 높이·여백만 살짝 줄여 도면 자리를 넓히고, 범례·축척 칸을 58:42 로 넓혀 글자를 키운다. 도면 칸이 좁아진 만큼 세로로 길어져 납작한 직사각이 사각형에 가까워진다. 안내 문구는 범례 밑 칸 안(테두리 위)에 둔다 */
        ['.kp-land .kpl-title', 'padding:.2em .5em'], ['.kp-land .kpl-title h4', 'font-size:1.5em'],
        ['.kp-land .kps :is(th,td)', 'height:1.45em;padding:.1em .5em;line-height:1.32'], ['.kp-land .kps .big', 'height:2.3em'],
        ['.kp-land .kpl-maprow', 'min-height:10em'], ['.kp-land .kpl-map', 'flex:0 0 58%'], ['.kp-land .kpl-leg2', 'flex:1 1 0'],
        ['.kp-land .kpl-legitems', 'padding:.7em .8em'], ['.kp-land .kpl-legitems span', 'font-size:1.12em;line-height:1.72;padding-left:1.9em'],
        ['.kp-land .kpl-legitems i', 'width:1.35em;height:1em;top:.4em'], ['.kp-land .kpl-scale', 'padding:.55em .8em;font-size:1.06em'],
        ['.kp-land .kpl-note', 'margin:0;padding:.5em .8em;border-top:1px solid #7A89A3;font-size:.8em;line-height:1.45;color:#222']
      ].map(function (r) { var U = ':is(#kPrint,html) .kdoc.kdoc-useplan'; return r[0].split(',U').map(function (x) { return U + (x ? ' ' + x : ''); }).join(',') + '{' + r[1] + '}'; }).join('')
      + '.ppshot .kdoc.kdoc-useplan{aspect-ratio:279/190}.ppshot .kdoc.kdoc-useplan.port{aspect-ratio:186/273}#kSheet .kdoc.kdoc-useplan .kpl-maprow{min-height:26em}#kPrint .kdoc.kdoc-useplan.port{min-height:262mm}#kPrint .kdoc.kdoc-useplan:not(.port){min-height:172mm}@media(max-width:600px){#kSheet .kdoc-useplan{font-size:clamp(7.2px,1.95vw,10.8px)}}'
      + '.kb.kbo td,.kb.kbo th{height:1.9em;padding:.22em .32em}.kdoc-bldg .kb.kbo.ks2{margin-top:.35em!important}'
      + '.kdoc-bldg:not(.port)>table.kb.ks2,.kdoc-bldg:not(.port)>table.kb.kch{flex:1 1 auto}.kdoc-bldg:not(.port)>table.kb.ks2 td,.kdoc-bldg:not(.port)>table.kb.ks2 th,.kdoc-bldg:not(.port)>table.kb.kch td,.kdoc-bldg:not(.port)>table.kb.kch th,#kPrint .kdoc-bldg:not(.port)>table.kb.ks2 td,#kPrint .kdoc-bldg:not(.port)>table.kb.ks2 th,#kPrint .kdoc-bldg:not(.port)>table.kb.kch td,#kPrint .kdoc-bldg:not(.port)>table.kb.kch th{height:auto}.kdoc-bldg:not(.port) .kb .tall td,#kPrint .kdoc-bldg:not(.port) .kb .tall td{height:auto;vertical-align:top}.kdoc-bldg:not(.port) .kbn{margin-top:0}.kdoc-bldg:not(.port) .kdoc-foot{margin-top:.4em}' /* 698 — 건축물대장 갑·을·기존 쪽 표를 쪽 아래까지 늘려 하단 여백 제거 */
      + '.kdoc-bldg:not(.port)>table.kb.kbf-sparse,.kdoc-bldg:not(.port)>table.kb.kbf-mid{flex:1 1 auto}.kdoc-bldg:not(.port)>table.kb.kbo.kbf-sparse,.kdoc-bldg:not(.port)>table.kb.kbo.kbf-mid{max-height:23em}.kdoc-bldg:not(.port)>table.kb.ks2:not(.kbo).kbf-sparse,.kdoc-bldg:not(.port)>table.kb.ks2:not(.kbo).kbf-mid{max-height:34em}.kdoc-bldg:not(.port):has(>table.kb.kch:not(.kbo))>table.kb.ks2.kbf-sparse,.kdoc-bldg:not(.port):has(>table.kb.kch:not(.kbo))>table.kb.ks2.kbf-mid{max-height:20em}.kdoc-bldg:not(.port)>table.kb.kch:not(.kbo).kbf-sparse,.kdoc-bldg:not(.port)>table.kb.kch:not(.kbo).kbf-mid{max-height:14em}.kdoc-bldg:not(.port)>table.kb.kbf-sparse td,.kdoc-bldg:not(.port)>table.kb.kbf-sparse th,#kPrint .kdoc-bldg:not(.port)>table.kb.kbf-sparse td,#kPrint .kdoc-bldg:not(.port)>table.kb.kbf-sparse th{height:2.4em}.kdoc-bldg:not(.port)>table.kb.kbf-sparse .tall td,#kPrint .kdoc-bldg:not(.port)>table.kb.kbf-sparse .tall td{height:6em;vertical-align:top}.kdoc-bldg:not(.port)>table.kb.kbf-mid td,.kdoc-bldg:not(.port)>table.kb.kbf-mid th,#kPrint .kdoc-bldg:not(.port)>table.kb.kbf-mid td,#kPrint .kdoc-bldg:not(.port)>table.kb.kbf-mid th{height:2.6em}.kdoc-bldg:not(.port)>table.kb.kbf-mid .tall td,#kPrint .kdoc-bldg:not(.port)>table.kb.kbf-mid .tall td{height:7em;vertical-align:top}' /* 698 정정 — 아까 반이면 3분의 2 정도만: 정보 적으면 아래 표를 쪽의 약 2/3까지만 늘리고(상한 max-height), 많을 때(kbf-full)만 쪽에 맞춰 채움 */
      + '.kj h4{margin:.1em 0 .3em}.ppshot .kdoc.port{aspect-ratio:210/297}.kdoc.port .kj{height:100%;display:flex;flex-direction:column}.kdoc.port .kjm{flex:1 1 auto;min-height:0;position:relative;overflow:hidden}.kdoc.port .kjm svg,.kdoc.port .kjm img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}.kj .kjh td,.kj .kjh th{height:2.1em;white-space:pre-line}.kj .kjh .l{text-align:left}.kjm{border:1px solid #000;border-top:0;line-height:0}.kjm svg,.kjm img{display:block;width:100%;height:auto}.kjf{border:1px solid #000;border-top:0;padding:.55em;text-align:center}.kjf p{margin:.25em 0}'
      + '.ppshot .kdoc{width:1080px;max-width:none;margin:0 0 20px;font-size:14.4px}.ppshot .kdoc th,.ppshot .kdoc td{padding:.22em .3em}.ppshot .kdoc .kl th,.ppshot .kdoc .kl td{height:2.15em}.ppshot .kdoc .kp th,.ppshot .kdoc .kp td{height:1.85em}.ppshot .kb td,.ppshot .kb th{height:2em}.ppshot .kdoc-useplan:not(.port){font-size:15px}#kPrint .kdoc-useplan:not(.port){font-size:10pt}.ppshot .kdoc.port{width:760px}.ppshot .kdoc-cap{display:none}.ppshot .knone{color:#111;font-size:14px}'
      /* 한 장 요약(밝은 종이) */
      + '.paper{--ink:#1b2230;--mute:#5a6475;--line:#c3ccd9;--panel:#eef1f6;--off:#e2e7ef;--ok:#1b2230;--info:#1b2230;--warn:#c40000;--bad:#c40000;--none:#5a6475;background:#e9edf3;color:#111;max-width:794px;border-radius:4px;box-shadow:0 12px 40px rgba(0,0,0,.45);padding:clamp(16px,5vw,44px);margin:0 auto 30px;font-size:16px;line-height:1.5;scroll-margin-top:10px}'
      + '.paper h2{font-size:24px;line-height:1.25;margin:0 0 4px;color:#111;font-weight:800}.paper h3{font-size:17px;margin:20px 0 6px;color:#111;font-weight:800}.paper .addr{margin:0 0 14px;color:var(--mute);font-size:14px}.paper .verdict{border-radius:12px;padding:14px 16px;background:var(--off);border-left:6px solid var(--bad);margin:0 0 16px;font-weight:600}.paper .verdict.calm{border-left-color:var(--ink)}.paper .verdict b{display:block;font-size:19px}'
      + '.paper .head2{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:18px;align-items:start}.paper .facts{margin:0}.paper .facts div{display:grid;grid-template-columns:92px minmax(0,1fr);gap:8px;padding:6px 0;border-bottom:1px solid var(--line)}.paper .facts dt{color:var(--mute);font-size:14px;font-weight:600}.paper .facts dd{margin:0;font-size:15px;font-weight:700}'
      + '.paper .map{margin:0}.paper .map svg{display:block;width:100%;height:auto;max-height:260px;border:1px solid var(--line);border-radius:8px;background:#fff}.paper .map figcaption{margin-top:4px;font-size:12px;color:var(--mute)}.paper .sym{margin:0 0 4px;font-size:12.5px;color:var(--mute)}'
      + '.paper table.sum{width:100%;padding:0;border:0;border-radius:0;background:none;border-collapse:collapse;font-size:15px}.paper .sum th{text-align:start;font-size:13px;color:var(--mute);font-weight:600;padding:8px;border-bottom:2px solid var(--line)}.paper .sum td{padding:9px 8px;border-bottom:1px solid var(--line);vertical-align:top;color:#111}.paper .sum tr{color:#111}.paper .sum td:first-child span{font-weight:700;color:var(--c);white-space:nowrap}.paper .sum tr.none td{color:var(--mute)}.paper .sum tr.bad td:nth-child(-n+3){color:var(--bad);font-weight:700}.paper .sum tr.bad td:nth-child(3),.paper .sum tr.warn td:nth-child(3){text-decoration:underline;text-underline-offset:3px}'
      + '.paper .sum2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:18px;margin:0;padding:0;list-style:none;font-size:13.5px;line-height:1.4;border-top:2px solid var(--line)}.paper .sum2 li{display:block;min-width:0;padding:6px 0;border:0;border-bottom:1px solid var(--line);color:#111;font-size:1em;line-height:inherit;break-inside:avoid;overflow-wrap:anywhere}.paper .sum2 p{margin:0;font-size:1em}.paper .sum2 span{font-weight:700;color:var(--c);white-space:nowrap}.paper .sum2 b{font-size:1em;font-weight:800;line-height:inherit}.paper .sum2 .v{font-weight:700}.paper .sum2 .d{color:var(--mute);font-size:.93em}.paper .sum2 .none .v{font-weight:400;color:var(--mute)}.paper .sum2 .bad b,.paper .sum2 .bad .v{color:var(--bad)}'
      + '.paper .rest{margin:12px 0 16px;font-size:14px;color:var(--mute)}.paper table.km{font-size:13px}.paper table.km th,.paper table.km td{border:1px solid var(--line);padding:7px 6px;color:#111}.paper table.km th{background:var(--off);color:#111;font-weight:800}.paper table.km .r{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.paper table.km tfoot td{background:var(--off);font-weight:800}'
      + '@media(max-width:600px){.paper:not(.out) .head2{grid-template-columns:minmax(0,1fr)}.paper:not(.out) table.sum{font-size:12px}.paper:not(.out) .sum2{font-size:11.5px;column-gap:10px}.paper:not(.out) .sum th,.paper:not(.out) .sum td{padding:7px 4px}.paper:not(.out) table.km{min-width:640px}}'
      /* 이 칸 한 장(인쇄·그림 공용) */
      + '.pp,.paper.out{--ink:#111;--mute:#444;--line:#333;--off:#eef1f6;--panel:#fff}.pp{background:#fff;color:#111;font-size:14px;line-height:1.5}.pph{display:flex;align-items:baseline;justify-content:space-between;gap:16px;border-bottom:2px solid var(--acc);padding-bottom:6px}.pph b{font-size:20px}.pph span{font-size:12px;color:#444}.ppa{margin:8px 0 0;font-weight:800;font-size:15px}.pps{margin:2px 0 10px;font-weight:700}.ppn{margin:10px 0 0;font-size:12px;color:#333}'
      + '.pp .kv{width:100%;border-collapse:collapse}.pp .kv th,.pp .kv td{border:1px solid #333;padding:7px 9px;text-align:left;vertical-align:top}.pp .kv th{width:32%;background:#eef1f6}.pp .ktblwrap{overflow:visible}'
      + '.ppshot{position:fixed;left:-20000px;top:0;width:max-content;min-width:620px;max-width:1500px;padding:24px;background:#fff}.ppshot .pp{width:max-content;min-width:572px}.ppshot .ppa,.ppshot .pps,.ppshot .ppn{width:0;min-width:100%}'
      + '.paper table.km th,.paper table.km tfoot td{white-space:nowrap}.paper.out{width:794px;max-width:none;margin:0;box-shadow:none;border-radius:0;padding:34px;--line:#c3ccd9;--off:#e2e7ef;--mute:#5a6475}.paper.out .ktblwrap{overflow:visible}'
      /* 065 — 호실 요약·건물 스펙·확장 4종 : 화면(밝은 종이·어두운 시트)·저장 시트·인쇄 어디서나 흰 바탕 */
      + '.hx{animation:none;opacity:1;box-sizing:border-box;margin:0 0 16px;padding:12px 14px;background:#fff;color:#111;border:1px solid #c3ccd9;border-radius:10px;font-size:14px;line-height:1.5;text-align:left;word-break:keep-all;overflow-wrap:anywhere}.hx.hxtop{border:2px solid #0b1526}.hx h4,.hx h5{margin:0;color:#111;font-weight:800;letter-spacing:0}.hx h4{font-size:19px;line-height:1.3}.hx dl+h4,.hx .hxb+h4,.hx .hxn+h4{margin-top:12px;padding-top:10px;border-top:1px solid #c3ccd9}.hx h4+dl{margin-top:4px}.hx .hxb+h4,.hx dl+h4,.hx .hxn+h4{font-size:16px}.hx h5{font-size:15px;line-height:1.35}.hx h4 small,.hx h5 small{font-size:12px;font-weight:600;color:#5a6475}'
      + '.hx dl{margin:0;padding:0}.hx dl div{display:grid;grid-template-columns:92px minmax(0,1fr);gap:8px;padding:4px 0;border:0;border-bottom:1px solid #e2e7ef;background:none}.hx dl div:last-child{border-bottom:0}.hx dt{margin:0;color:#5a6475;font-size:13px;font-weight:600}.hx dd{margin:0;color:#111;font-size:14px;font-weight:700}.hx .hxb dd{font-size:16px;font-weight:800}.hx .hxn{margin:6px 0 0;color:#111;font-size:14px;font-weight:600}.hx .hxall{margin:10px 0 0;padding-top:8px;border-top:1px solid #c3ccd9;color:#5a6475;font-size:12px}.hx .hxc{margin:4px 0 0;color:#5a6475;font-size:12px}'
      + '.hx .hxp+.hxp{margin-top:14px;padding-top:12px;border-top:1px solid #c3ccd9}.hx .hxh{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 4px}.hx table.hxt{width:100%;margin:0;padding:0;border:0;border-collapse:collapse;background:#fff;font-size:13px;line-height:1.4}.hx .hxt th,.hx .hxt td{padding:5px 4px;border:0;border-bottom:1px solid #e2e7ef;background:#fff;color:#111;font-size:1em;text-align:left;vertical-align:top}.hx .hxt th{border-bottom:2px solid #c3ccd9;color:#5a6475;font-weight:700;white-space:nowrap}.hx .hxt td:first-child{font-weight:700}.hx .hxt:not(.w) td:first-child{white-space:nowrap}.hx .hxt.u .r{white-space:nowrap}.hx .hxt .r{text-align:right;overflow-wrap:normal;font-variant-numeric:tabular-nums}'
      + '.hx button,#kSheet .hx button{min-height:40px;padding:0 14px;border:1px solid #c3ccd9;border-radius:10px;background:#eef1f6;color:#111;font-weight:700;font-size:13px;font-family:inherit;cursor:pointer;white-space:nowrap}.hx .hxm{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:6px 0 0;color:#5a6475;font-size:12px}.hx .hxs{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 6px}.hx .hxs label{display:flex;align-items:center;gap:4px;min-width:0;max-width:100%;margin:0;color:#5a6475;font-size:12px;font-weight:700}.hx .hxs span{flex:none}.hx .hxs select{min-width:0;max-width:170px;height:40px;padding:0 8px;border:1px solid #c3ccd9;border-radius:10px;background:#fff;color:#111;font:700 14px inherit;font-family:inherit}'
      + '.hx .hxt.tx th,.hx .hxt.tx td{padding-left:2px;padding-right:2px}.hx .hxt.tx td:first-child{white-space:nowrap}.hx .hxt.tx td:nth-child(n+5){font-weight:700}'
      + '.sheet .hxT,.paper .hxT{margin:14px 0 6px;font-size:16px;font-weight:800;color:#111}.pp .hx{margin-top:12px}@media(max-width:600px){.hx{padding:10px}.hx .hxt{font-size:12px}.hx .hxt.tx{font-size:11px;letter-spacing:-.04em}.hx .hxt.tx th,.hx .hxt.tx td{padding-left:1px;padding-right:1px}.hx .hxt th,.hx .hxt td{padding:5px 3px}.hx dl div{grid-template-columns:78px minmax(0,1fr)}}'
      + '@media print{#kPrint .sheet>.hx,#kPrint .sheet>.hxT{grid-column:1/-1;margin:0}#kPrint .hx{padding:2mm 3mm;font-size:10pt;line-height:1.4}#kPrint .hx h4{font-size:13pt}#kPrint .hx h5{font-size:11pt}#kPrint .hx dd,#kPrint .hx .hxb dd{font-size:10pt}#kPrint .hx dt,#kPrint .hx h4 small,#kPrint .hx h5 small,#kPrint .hx .hxall,#kPrint .hx .hxn{font-size:9pt}#kPrint .hx dl{display:grid;grid-template-columns:1fr 1fr;column-gap:5mm}#kPrint .hx dl div{grid-template-columns:26mm minmax(0,1fr);padding:.7mm 0}#kPrint .hx dt{word-break:keep-all;overflow-wrap:anywhere}#kPrint .hx .hxt{font-size:9pt}#kPrint .hx .hxt th,#kPrint .hx .hxt td{padding:.7mm .8mm;overflow-wrap:anywhere}#kPrint .hx .hxp{break-inside:avoid}#kPrint .hx .hxp+.hxp{margin-top:2mm;padding-top:2mm}#kPrint .sheet .hxT{font-size:12pt}}   /* 716 — 인쇄용 글씨 8.5pt→10pt, 화면 규칙 무변경, dt 칸 22→26mm·표 패딩 조정으로 잘림 방지 */'
      /* 다필지 */
      + '#kmPick{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}#kmPick button{min-height:44px;padding:0 14px;border:1px solid var(--line);border-radius:12px;background:var(--panel);color:var(--ink);font:700 14px inherit;font-family:inherit;cursor:pointer}#kmPick [aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:#fff}#kmPick small{font-weight:600;opacity:.8}'
      + '#kmPRooms .btn2{margin:0 0 14px}#kSumPaper,#kmSumPaper,#kmPRooms{scroll-margin-top:10px}'
      + '@media print{:root{color-scheme:light!important}#kPrint .pp,#kPrint .paper{width:auto;max-width:none;margin:0;padding:0;background:#fff;color:#111;box-shadow:none;border-radius:0}#kPrint .ktblwrap{overflow:visible!important}#kPrint table.ktbl{width:100%;min-width:0;font-size:9.5pt;line-height:1.35}#kPrint table.ktbl th,#kPrint table.ktbl td{border:1px solid #333;padding:3px 5px;color:#111;background:#fff;font-size:9.5pt;max-width:none;white-space:normal}#kPrint table.ktbl thead th,#kPrint table.ktbl tfoot td,#kPrint table.ktbl tfoot th,#kPrint table.ktbl .hd{background:#eef1f6;font-weight:800}}'   /* 아래 두 줄은 @media 밖 — 인쇄 직전에 화면 밖에서 높이를 재야 해서(#kPrint 는 화면에선 숨어 있다) */
      + '#kPrint .kdoc{width:100%;max-width:none;margin:0;padding:0;font-size:9.5pt;line-height:1.35;color:#111;background:#fff;break-inside:avoid}#kPrint .kdoc.port{font-size:9pt}#kPrint .kdoc:not(.port){aspect-ratio:auto;min-height:187mm}#kPrint .knone{color:#111}#kPrint .kdoc th,#kPrint .kdoc td{border:1px solid #000;padding:1.2mm 1.2mm;color:#111;vertical-align:middle}#kPrint .kdoc-land:not(.port) th,#kPrint .kdoc-land:not(.port) td{padding:1.9mm 1.2mm}#kPrint .kb td,#kPrint .kb th{height:7mm}#kPrint .kb .tall td{height:38mm;vertical-align:top}#kPrint .kdoc .in{padding:0!important}#kPrint .kdoc .in td,#kPrint .kdoc .in th{border-width:0 0 0 1px}#kPrint .kdoc .in td:first-child{border-left:0}'
      + '#kPrint .kdoc~.kdoc{break-before:page;page-break-before:always}#kPrint .kdoc tr{break-inside:avoid}#kPrint .kdoc .kdoc-cap{display:none!important}#kPrint .kdoc .kdoc-foot{border:0;text-align:center;font-size:9.5pt;color:#000;padding-top:2mm}#kPrint .paper .sum2{font-size:9pt;column-gap:6mm}#kPrint .paper .sum2 li{padding:1mm 0}'
      + '@media print{#kPrint thead{display:table-header-group}#kPrint tfoot{display:table-row-group}#kPrint tr,#kPrint .verdict,#kPrint .map,#kPrint .facts div{break-inside:avoid}#kPrint .hd{break-after:avoid}#kPrint .paper h2{font-size:17pt}#kPrint .paper h3{font-size:12pt;margin:10px 0 4px;break-after:avoid}#kPrint .paper{font-size:10.5pt;--off:#eef1f6}#kPrint .paper .verdict{padding:8px 12px;margin-bottom:8px}#kPrint .paper .verdict b{font-size:12.5pt}#kPrint .paper .head2{grid-template-columns:minmax(0,1.5fr) minmax(0,1fr)}#kPrint .paper .facts div{padding:3px 0}#kPrint .paper .facts dt,#kPrint .paper .facts dd{font-size:10pt}#kPrint .paper .map svg{max-height:42mm}#kPrint .paper table.sum{font-size:10pt;min-width:0}#kPrint .paper .sum th{font-size:9pt;padding:3px 5px}#kPrint .paper .sum td{padding:3px 5px}#kPrint .paper table.km th,#kPrint .paper table.km td{border-color:#333}#kPrint .acts{display:none!important}}'
      + '@media(prefers-reduced-motion:reduce){#kSheet{animation:none}.ks .room,.ks .pip,.ks .grp summary::after,.prog b{transition:none!important}}';

    return { isJip: isJip, pagesOf: pagesOf, planColor: planColor, docAvail: docAvail, onePage: onePage, docHTML: function (c, key, o) { return docHTML(docOf(key, c), o); }, XTRA: XTRA, GR: GR, DEF: DEF, sheetFont: SHF, hoTop: hoTop, hoHit: hoHit, quotaOf: function (c) { var h = hoHit(c); return h && h.st === 'ok' ? quota(c, h.g) : { st: h ? h.st : 'none' }; }, hoSet: function (p, k) { HO[p] = k; HO.v = (HO.v || 0) + 1; }, ext: ext, hxAct: hxAct, hxSel: hxSel, hxReset: function () { V.unit = 'p'; V.more = {}; }, clean: clean, maskRRN: maskRRN, dedupeUses: dedupeUses, movesOf: movesOf, rrnOff: rrnOff, sum2: sum2, rooms: rooms, board: board, tabs: tabs, tabWire: tabWire, rings: rings, facts: facts, paperOne: paperOne, acts: acts, SY: SY, esc: esc, ymd: ymd, bldgs: function (a) {
      return (a || []).map(function (t) { var s = function (x) { return String(x || '').trim(); }, q = function (x) { x = String(x == null ? '' : x).trim(); return x === '' || !isFinite(+x) ? null : +x; }; return { elvRide: q(t.rideUseElvtCnt), elvEmer: q(t.emgenUseElvtCnt), pkInAuto: q(t.indrAutoUtcnt), pkOutAuto: q(t.oudrAutoUtcnt), pkInMech: q(t.indrMechUtcnt), pkOutMech: q(t.oudrMechUtcnt), totPkng: q(t.totPkngCnt), bcRat: q(t.bcRat), vlRat: q(t.vlRat), platArea: q(t.platArea), archArea: q(t.archArea), hoCnt: q(t.hoCnt), hhldCnt: q(t.hhldCnt), fmlyCnt: q(t.fmlyCnt), useApr: s(t.useAprDay), pmsDay: s(t.pmsDay), dong: s(t.dongNm) || s(t.bldNm), purps: s(t.mainPurpsCdNm), etc: s(t.etcPurps), strct: s(t.strctCdNm), up: +t.grndFlrCnt || 0, dn: +t.ugrndFlrCnt || 0, ht: +t.heit || 0, area: +t.totArea || 0, apr: s(t.useAprDay), id: s(t.mgmBldrgstPk), plat: s(t.platPlc), road: s(t.newPlatPlc), bylot: +t.bylotCnt || 0, gb: s(t.regstrGbCdNm) || s(t.regstrGbCd), bld: s(t.bldNm),
        atch: s(t.mainAtchGbCdNm), vlArea: q(t.vlRatEstmTotArea), roof: s(t.roofCdNm) || s(t.etcRoof), atchCnt: q(t.atchBldCnt), atchArea: q(t.atchBldArea),
        jiyuk: s(t.jiyukCdNm), jigu: s(t.jiguCdNm), guyuk: s(t.guyukCdNm), stcnsDay: s(t.stcnsDay),
        engrGrade: s(t.engrGrade), engrRat: q(t.engrRat), engrEpi: q(t.engrEpi), gnGrade: s(t.gnBldGrade), gnCert: s(t.gnBldCert),
        itgGrade: s(t.itgBldGrade), itgCert: s(t.itgBldCert), quakeYn: s(t.rserthqkDsgnApplyYn), quakeAbl: s(t.rserthqkAblty),
        pkInAutoArea: q(t.indrAutoArea), pkOutAutoArea: q(t.oudrAutoArea), pkInMechArea: q(t.indrMechArea), pkOutMechArea: q(t.oudrMechArea) }; }).sort(function (x, y) { return y.area - x.area; });
    }, uses: function (a, A) {
      return dedupeUses((a || []).map(function (u) { return { law: A.lawIsUQ(u) ? '국토법' : '기타법률', cn: String(u.cnflcAtNm || '').trim(), nm: A.useName(u) }; }).filter(function (x) { return x.nm && ['포함', '저촉', '접함'].indexOf(x.cn) >= 0; }));
    }, init: function (k) { K = k; if (!K.roomOrient) K.roomOrient = 'land'; var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); } };
  })();

  function attach(A) {
    if (!J || !V) return null;
    var $ = A.$, K = A.K, esc = A.esc, num = A.num, D = K.data, root = $('#' + A.page), box = $('#kOut'), NEW = A.page === 'kakao';   /* 062 새 화면은 /kakao/ 에서만 */
    var KM = null, uid = 0, reading = false;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    if (NEW) UI.init(K);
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
    function ask(it, M) {   /* M.stop 이 바뀌면 남은 요청을 더 보내지 않는다(676 중지) */
      var c, tk = M.tk; function go() { if (M.tk !== tk) throw new Error('stop'); }
      return K.cap(K.geo(it.q), 15000).catch(function (e) {
        throw e && e.message === 'addr' ? why(w.KTS_ADDR.want && w.KTS_ADDR.want(it.q) ? '입력한 지번을 찾지 못했습니다 — 지번을 확인해 다시 담아 주세요' : '주소를 찾지 못했습니다 — 시·군·동을 함께 넣어 주세요') : down();
      }).then(function (r) {
        c = r; go();
        return K.cap(K.feat('LP_PA_CBND_BUBUN', 'POINT(' + c.lon + ' ' + c.lat + ')', 1), 15000).catch(function () { throw down(); });
      }).then(function (f) {
        go(); if (!f || !f.length) throw why('이 지점의 지적 자료를 받지 못했습니다 — 지번을 확인해 주세요');
        if (w.KTS_ADDR.sameLot && !w.KTS_ADDR.sameLot(it.q, c, f[0].properties.pnu)) throw why('입력한 지번을 찾지 못했습니다 — 지번을 확인해 다시 담아 주세요');   /* 806 — 옆 동·옆 번지가 대신 담기지 않게 */
        var pr = f[0].properties, rings = [].concat.apply([], A.polys(f[0].geometry)), jb = K.split(pr.jibun), bad = {};
        function got(k, p) { return K.cap(p, 15000).catch(function () { bad[k] = 1; return []; }); }
        var mvP = NEW ? got('move', K.ned('getLandMoveAttr', pr.pnu, 'landMoves', { numOfRows: 60 }, true)) : [];   /* 064 — 01·04 양식의 토지이동 사유(/kakao/ 만) */
        return Promise.all([
          got('land', K.ned('ladfrlList', pr.pnu, 'ladfrlVOList', null, true)),
          got('char', K.ned('getLandCharacteristics', pr.pnu, 'landCharacteristicss', { numOfRows: 30 }, true)),
          got('use', K.ned('getLandUseAttr', pr.pnu, 'landUses', { numOfRows: 200 }, true)),
          got('bldg', K.title(pr.pnu)), mvP
        ]).then(function (r) {
          if (r[3].length) return [r, null];
          return K.cap(K.feat('LT_C_BLDGINFO', 'POINT(' + c.lon + ' ' + c.lat + ')', 5), 15000).catch(function () { bad.bldg = 1; return []; }).then(function (b) { return [r, b[0] && b[0].properties]; });
        }).then(function (x) {   /* 710 — 토지특성·지적도에 공시지가가 없으면 개별공시지가 원자료를 한 번 더 묻는다(/kakao/ 만) */
          if (!K.jigaFull) return x;
          return K.jigaFull(pr.pnu, +pr.jiga || 0, pr.gosi_year || '', x[0][1], !!bad.char, rings).then(function (p) { x[2] = p; return x; });
        }).then(function (x) {
          var r = x[0], L = r[0][0] || {}, CH = r[1].slice().sort(function (a, b) { return String(b.stdrYear || '').localeCompare(String(a.stdrYear || '')); })[0] || {};
          var jp = x[2] || K.jigaPick(+pr.jiga || 0, pr.gosi_year || '', CH.pblntfPclnd, CH.stdrYear), ar = +L.lndpclAr || +CH.lndpclAr || 0, src = ar ? '토지대장' : '';
          if (!ar) { var g = A.ringArea(rings, c.lat); if (g > 1) { ar = g; src = '지적도 계산'; } }
          var uses = ['포함', '저촉'].reduce(function (a, cn) { return a.concat(r[2].filter(function (u) { return String(u.cnflcAtNm || '').trim() === cn && A.lawIsUQ(u); })); }, []).map(A.useName).filter(function (n, i, a) { return n && a.indexOf(n) === i; });
          var t = r[3].slice().sort(function (a, b) { return (+b.totArea || 0) - (+a.totArea || 0); })[0];
          var ask0 = (it.q.match(/(산\s*)?\d+(?:-\d+)?$/) || [''])[0].replace(/\s+/g, '');
          return {
            pnu: pr.pnu, no: jb.no, mok: String(L.lndcgrCodeNm || CH.lndcgrCodeNm || jb.mok || '').trim(), area: ar, src: src,
            jiga: jp.jg || 0, gosi: jp.yr ? String(jp.yr) : '', jigaWhy: jp.why || '', uses: uses, useBad: !!bad.use,
            bldg: t || x[1] ? bldgLine(t, x[1]) : bad.bldg ? '' : '건축물 없음 (나대지·임야)',
            addr: c.addr || it.q, fix: c.fix || null, rings: rings, lat: c.lat, lon: c.lon,
            lad: L, ladMiss: !!bad.land, chars: r[1], moves: UI.movesOf(r[4]), at: Date.now(), hub: r[3].length,
            useAll: UI.uses(r[2], A), bldgList: UI.bldgs(r[3]),   /* 062 — 같은 응답을 표로도 쓴다(새 호출 0) */
            off: ask0 && jb.no.replace(/\s+/g, '') !== ask0 ? jb.no : ''
          };
        });
      });
    }

    /* 064 — 전유부·공용부분: 표제부가 있는 필지만, 다음 필지 조회를 막지 않고 뒤에서 받는다 */
    function units02(r) {
      r.expoWait = true;
      K.cap(K.expo(r.pnu), 30000).then(function (e) { r.expos = e.items; r.expoPart = !e.complete; }, function () { r.expoMiss = true; }).then(function () { r.expoWait = false; if (KM) paint(); });
    }
    /* ---------- 줄 세워 한 필지씩 ----------
       676 — 필지 사이 200ms 쉬고(서버가 끊기면 2배씩), 끊김만 한 번 더 묻고, 연달아 5번 끊기면 멈춰서 묻는다. 중지하면 남은 필지는 '대기'로 둔다 */
    function live() { return KM.items.filter(function (x) { return x.on; }); }
    function halt(M) { clearTimeout(M.t); M.t = 0; M.tk++; if (M.run) { if (M.run.st === 'busy') M.run.st = 'wait'; M.run = null; } }
    function pump() {
      var M = KM, my = M.my; if (M.run || M.t) { paint(); return; }
      var it = live().filter(function (x) { return x.st === 'wait'; })[0];
      if (!it || M.stopped || M.paused) { if (!it) M.stopped = M.paused = 0; paint(); return; }
      if (!it.pre && it.src === 'file' && /^(산\s*)?\d+(-\d+)?$/.test(it.q)) { it.st = 'fail'; it.why = '동·리 이름이 없습니다 — 위 칩을 눌러 넣어 주세요'; pump(); return; }
      it.st = 'busy'; M.run = it; paint();
      var q = it.q, tk = M.tk;
      ask(it, M).then(function (r) { return { r: r }; }, function (e) { return { e: e }; }).then(function (o) {
        if (M.tk !== tk) return;                              /* 중지·다시 열기 뒤에 늦게 온 답은 버린다 */
        M.run = null;
        if (M !== KM || my !== A.cur()) { if (it.st === 'busy') it.st = 'wait'; return; }
        var gap = 0;
        if (it.q !== q) it.st = 'wait';                       /* 조회 중에 칩을 고쳤다 */
        else if (o.r) { it.st = 'ok'; it.r = o.r; M.dn = 0; M.gap = MULTI_GAP_MS; if (NEW && o.r.hub) units02(o.r); }
        else {
          it.dn = o.e.message === 'down'; it.why = o.e.html || esc('조회하지 못했습니다');
          if (it.dn) { M.downs++; M.gap = Math.min(3200, M.gap * 2); }
          if (it.dn && !it.tries) { it.tries = 1; it.st = 'wait'; gap = RETRY_MS; }
          else { it.st = 'fail'; M.dn = it.dn ? M.dn + 1 : 0; if (M.dn >= DOWN_STOP && M.items.some(function (x) { return x.on && x.st === 'wait'; })) { M.paused = 1; M.dn = 0; } }
        }
        if (NEW && !live().some(function (x) { return x.st === 'wait'; })) recent();
        M.t = setTimeout(function () { M.t = 0; if (M === KM && my === A.cur()) pump(); }, Math.max(gap, M.gap)); paint();
      });
    }
    function recent() {   /* 064 — 묶음도 최근 조회에 남긴다: 주소만, 화면에 보일 4필지까지, 첫 필지가 맨 앞 */
      var a = live().filter(function (x) { return x.st === 'ok'; }); if (KM.rec || !a.length || !w.KTSRecentAddr) return; KM.rec = 1;
      a.slice(0, 4).reverse().forEach(function (x) { w.KTSRecentAddr.add({ q: x.r.addr, lat: x.r.lat, lon: x.r.lon }); });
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
    K.multiSum = function () { if (!KM || KM.gone) return null; var s = sums(); return { n: s.n, ok: s.ok.length, fail: s.fail, dup: s.dup, wait: s.wait, area: +s.area.toFixed(2), jiga: Math.round(s.jiga), use: s.use, items: KM.items.map(function (x) { return { q: x.q, st: x.st, on: x.on, addr: x.r ? x.r.addr : '', pnu: x.r ? x.r.pnu : '' }; }), more: KM.more.length, stopped: !!KM.stopped, paused: !!KM.paused, downs: KM.downs, gap: KM.gap }; };
    /* 676 — AI 예상 감정가로 넘길 주소: 성공한 필지가 2개 이상일 때만 ?q=a|b|… (주소창으로만 넘기고 기기에 남기지 않는다) */
    K.multiAppr = function () {
      var m = K.multiSum(), seen = {}, a = m ? m.items.filter(function (x) { if (!x.on || x.st !== 'ok' || !x.addr || seen[x.pnu]) return false; seen[x.pnu] = 1; return true; }).map(function (x) { return x.addr; }) : [];
      return a.length > 1 ? '/appraisal/?q=' + encodeURIComponent(a.join('|')) : '';
    };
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
      var busy = KM.run || (KM.t && s.wait ? live().filter(function (x) { return x.st === 'wait'; })[0] : null), k = s.n - s.wait, out = s.fail + s.noJiga;
      var fl = live().filter(function (x) { return x.st === 'fail'; });
      return '<h2>묶음 요약</h2>' + (s.wait ? '<div class="kmbar" role="progressbar" aria-valuemin="0" aria-valuemax="' + s.n + '" aria-valuenow="' + k + '"><i style="width:' + Math.round(k / Math.max(1, s.n) * 100) + '%"></i></div>' : '')
        + (KM.paused ? '<p class="kmwarn"><b>지도 서버 응답 없음</b> — 연달아 ' + DOWN_STOP + '필지를 받지 못해 멈췄습니다. 남은 ' + s.wait + '필지는 그대로 있습니다</p><div class="kmq"><button type="button" class="btn2" data-m="go">계속</button><button type="button" class="btn2" data-m="stop">중지</button></div>'
          : KM.stopped && s.wait ? '<p class="s">중지했습니다 — ' + k + '/' + s.n + ' 끝남 · 남은 ' + s.wait + '필지 대기</p><div class="kmq"><button type="button" class="btn2" data-m="go">이어서 조회</button></div>'
          : busy ? '<p class="s">조회 중 ' + (k + 1) + '/' + s.n + ' — ' + esc(busy.q) + '</p><div class="kmq"><button type="button" class="btn2" data-m="stop">중지</button></div>' : '')
        + '<div class="grid kmsum">'
        + cell('필지 수', '총 ' + s.n + '필지', '성공 ' + s.ok.length + ' · 실패 ' + s.fail + (s.dup ? ' · 중복 ' + s.dup : '') + (hold ? ' · 확인 대기 ' + hold + '(미포함)' : ''))
        + cell('합계 면적', s.area ? '합계 ' + pyArea(s.area) : W, [s.calc ? '지적도 계산 ' + s.calc + '필지' : '', s.noArea ? '면적 미확인 ' + s.noArea + '필지 제외' : ''].filter(Boolean).join(' · '))
        + cell('공시지가 합계', s.jiga ? num(Math.round(s.jiga)) + '원' : W, [s.jiga ? A.fmt(s.jiga) : '', ys.length === 1 ? ys[0] + ' 기준' : ys.length ? ys.join('·') + ' 기준 (연도 섞임)' : '', s.noJiga ? '공시지가 미확인 ' + s.noJiga + '필지 제외' : ''].filter(Boolean).join(' · '), 1)
        + zoneCell('용도지역', u.filter(isUseZone), W)
        + zoneCell('허가·관리구역', u.filter(notUseZone), s.wait || !u.length ? W : '없음')
        + '</div>'
        + (out ? '<p class="bad">합계에서 빠진 필지 ' + out + '개' + ' (' + [s.fail ? '실패 ' + s.fail : '', s.noArea ? '면적 미확인 ' + s.noArea : '', s.noJiga - s.noArea > 0 ? '공시지가만 미확인 ' + (s.noJiga - s.noArea) : ''].filter(Boolean).join(' · ') + ')</p>' : '')
        + (fl.length ? '<ul class="kmfail">' + fl.map(function (x) { return '<li><b>' + esc(short(x.q)) + '</b> — ' + esc(plain(x.why)) + '</li>'; }).join('') + '</ul>' : '')
        + (s.dup ? '<p class="s">같은 필지로 찾힌 ' + s.dup + '건은 한 번만 더했습니다</p>' : '')
        + (s.fail ? '<button type="button" class="btn2" data-m="again">실패 필지만 다시 조회 (' + s.fail + ')</button>' : '')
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
      if (KM.more.length) w1 += '<p class="kmwarn">입력 ' + KM.total + '필지 중 ' + (KM.total - KM.more.length) + '필지부터 조회합니다 — 남은 ' + KM.more.length + '필지는 아래 버튼으로 이어 붙이거나 <a href="' + esc(areaUrl(KM.more.map(function (x) { return x.q; }))) + '" target="_blank" rel="noopener">/area/ 면적그리기</a>에서 담아 보세요' + (KM.more.length > MULTI_MAX ? '(링크에는 ' + MULTI_MAX + '필지까지)' : '') + '<br><button type="button" class="btn2" data-m="more">이어서 조회</button></p>';
      if (KM.say) w1 += '<p class="kmwarn">' + esc(KM.say) + '</p>';
      if (Object.keys(s.sgg).length > 1) w1 += '<p class="kmwarn"><b>서로 다른 지역 주소로 찾혔습니다 — 주소를 확인해 주세요</b><br>' + s.ok.map(function (x) { return esc(x.r.addr); }).join('<br>') + '</p>';
      put($('#kmWarn'), w1); put($('#kmSum'), sumHtml(s));
      var act = '';
      if (!s.wait && s.ok.length) {
        var first = s.ok[0].r.addr, rest = s.n - 1;
        act = '<div class="kmact' + (NEW ? ' two' : '') + '">' + (NEW ? '' : '<a class="btn2" id="kmArea" href="' + esc(areaUrl(s.ok.map(function (x) { return x.r.addr; }))) + '" target="_blank" rel="noopener">면적그리기</a>')
          + '<button type="button" class="btn2" id="kmHb" data-m="hb">한방발급</button>'
          + '<a class="btn2" id="kmDoc" href="/contract/?addr=' + encodeURIComponent(first) + '&amp;from=' + A.page + '_multi" target="_blank" rel="noopener">계약서</a>' + (!NEW && K.multiAppr() ? '<a class="btn2" id="kmAppr" href="' + esc(K.multiAppr()) + '" target="_blank" rel="noopener">AI 예상 감정가</a>' : '') + (NEW ? '' : sunHtml(L)) + '</div>'
          + '<p class="kmh">계약서에는 첫 필지가 채워집니다' + (rest > 0 ? ' · 나머지 ' + rest + '필지는 계약서 화면의 필지 추가에서' : '') + '</p>';
      }
      put($('#kmAct'), act);
      var ap = NEW && $('#kToAppr'); if (ap) ap.href = K.multiAppr() || '/appraisal/';   /* 관리자 전용 버튼 — 보이고 숨는 규칙은 화면(674) 그대로 */
      var list = $('#kmList');
      Array.prototype.slice.call(list.children).forEach(function (e) { if (!L.some(function (x) { return String(x.id) === e.getAttribute('data-id'); })) e.remove(); });
      L.forEach(function (it, i) {
        var e = list.querySelector('[data-id="' + it.id + '"]');
        if (!e) { e = document.createElement('div'); e.className = 'card kmc'; e.setAttribute('data-id', it.id); }
        if (list.children[i] !== e) list.insertBefore(e, list.children[i] || null);
        put(e, cardHtml(it, i));
      });
      if (NEW) paintNew(s, L);
    }

    /* ---------- 062 — 필지 칩 · 필지 24칸 · 다필지 한 장 요약 (/kakao/ 만) ---------- */
    var BD = null;
    function tail(it) { var m = String(it.r ? it.r.addr : it.q).match(/(산\s*)?\d+(?:-\d+)?$/); return m ? m[0].replace(/^산\s*/, '산 ') : short(it.q); }
    function plain(h) { return String(h || '').replace(/<br>\s*<small>[\s\S]*$/, '').replace(/<[^>]*>/g, ' ').replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(n); }).replace(/\s+/g, ' ').trim(); }
    function unit(it) {   /* 묶음 필지 → 방 엔진이 읽는 모양 */
      var r = it.st === 'ok' ? it.r : null, u = { mode: 'multi', no: short(r ? r.addr : it.q), addr: r ? r.addr : it.q, fmt: A.fmt, dup: !!it.dup, wait: {} };
      if (!r) { u.st = it.st === 'fail' ? 'fail' : 'wait'; u.why = plain(it.why); if (u.st === 'wait') u.wait = { parcel: 1, book: 1, use: 1 }; return u; }
      u.mok = r.mok; u.area = r.area; u.calc = r.src === '지적도 계산'; u.jiga = r.jiga; u.gosi = r.gosi; u.jigaWhy = r.jigaWhy || ''; u.use = r.useAll; u.useMiss = r.useBad;
      u.pnu = r.pnu; u.lad = r.lad || null; u.ladMiss = !!r.ladMiss; u.chars = r.chars || []; u.moves = r.moves || []; u.at = r.at; u.expos = r.expos || []; u.expoMiss = !!r.expoMiss; u.expoWait = !!r.expoWait; u.expoPart = !!r.expoPart;
      u.rings = r.rings; u.ringArea = A.ringArea(r.rings, r.lat); u.ll = !!(r.lat && r.lon);
      u.bldg = { list: r.bldgList, miss: !r.bldg, raw: !r.bldgList.length && !!r.bldg && !/^건축물 없음/.test(r.bldg) };
      return u;
    }
    function ctxM(it) { var c = unit(it); c.group = live().map(unit); return c; }
    /* 683 — 묶음 화면 맨 위 : 지도·지적도(전체 필지) · 면적 그리기 · 경사도. 조회 중에도 눌린다(찾은 필지는 확인된 주소로) */
    function topHtml(s, L) {
      var seen = {}, a = L.filter(function (x) { return x.st !== 'fail' && !x.dup; }).map(function (x) { return x.r ? x.r.addr : x.q; }).filter(function (q) { if (seen[q]) return false; seen[q] = 1; return true; });
      if (!a.length) return '';
      var cur = L.filter(function (x) { return x.id === KM.pick && x.st !== 'fail'; })[0], one = cur ? (cur.r ? cur.r.addr : cur.q) : a[0], u = esc(areaUrl(a)), n = Math.min(a.length, MULTI_MAX), t = ' target="_blank" rel="noopener"';
      return '<a class="go" id="kmMap" href="' + u + '&amp;from=kakao_map"' + t + '>🗺 지도 · 지적도 열기 (' + n + '필지)</a><a class="btn2" id="kmArea" href="' + u + '&amp;from=kakao_area"' + t + '>📐 면적 그리기</a><a class="btn2" id="kmSlope" href="/slope/?q=' + encodeURIComponent(one) + '&amp;from=kakao_slope"' + t + '>⛰ 경사도</a>' + sunHtml(L)
        + '<p>지도에서 위성 ↔ 지적도를 바꿔 볼 수 있습니다' + (a.length > 1 ? ' · 경사도는 한 필지씩 — 지금은 ' + esc(short(one)) : '') + '</p>';
    }
    function paintNew(s, L) {
      put($('#kmTop'), topHtml(s, L));
      var cur = L.filter(function (x) { return x.id === KM.pick; })[0], t = L.map(tail); if (!cur) KM.pick = 0;
      put($('#kmPick'), '<button type="button" data-m="pick" data-p="0" aria-pressed="' + !cur + '">전체</button>' + L.map(function (x, i) { return '<button type="button" data-m="pick" data-p="' + x.id + '" aria-pressed="' + (x === cur) + '"><small>' + (i + 1) + '</small> ' + esc(t.indexOf(t[i]) !== t.lastIndexOf(t[i]) ? short(x.q) : t[i]) + '</button>'; }).join(''));
      $('#kmList').hidden = !!cur; $('#kmPRooms').hidden = !cur;
      if (cur) { $('#kmPRooms').setAttribute('data-id', cur.id); $('#kmPT').textContent = cur.r ? cur.r.addr : cur.q; BD.set(UI.rooms(ctxM(cur))); }
      else BD.drop();
      if (!$('#kmSumPanel').hidden) put($('#kmSumPaper'), paperM(s, L) + UI.acts('sprM'));
      $('#pb').style.width = Math.round((s.n - s.wait) / Math.max(1, s.n) * 100) + '%';
    }
    function paperM(s, L) {
      var u = Object.keys(s.use).sort(function (a, b) { return s.use[b] - s.use[a] || a.localeCompare(b, 'ko'); }), ys = Object.keys(s.yr).sort(), W = s.wait ? '조회 중…' : '미확인';
      function zone(f, none) { var a = u.filter(f); return a.length ? a.slice(0, 4).map(function (x) { return x + ' ' + s.use[x]; }).join(' · ') + (a.length > 4 ? ' · 외 ' + (a.length - 4) : '') : none; }
      var z1 = zone(isUseZone, W), z2 = zone(notUseZone, s.wait || !u.length ? W : '없음'), area = s.area ? pyArea(s.area) : W, jg = s.jiga ? num(Math.round(s.jiga)) + '원' + (ys.length ? ' (' + ys.join('·') + ' 기준)' : '') : W;
      var ck = [];
      L.forEach(function (it) { if (it.st === 'ok' && !it.dup) UI.rooms(unit(it)).rooms.forEach(function (x) { if (x.s === 'bad' || x.s === 'warn') ck.push([it, x]); }); });
      ck.sort(function (a, b) { return (a[1].s === 'bad' ? 0 : 1) - (b[1].s === 'bad' ? 0 : 1); });
      var ad = KM.src === 'text' && KM.raw ? KM.raw : L.length ? (L[0].r ? L[0].r.addr : L[0].q) + (L.length > 1 ? ' 외 ' + (L.length - 1) + '필지' : '') : '';
      return '<h2>1초 진단 한 장 요약 · 묶음 ' + s.n + '필지</h2><p class="addr">' + esc(ad) + ' · 발급 ' + UI.ymd() + ' · 1차 참고용</p>'
        + '<div class="verdict' + (s.fail || (ck[0] && ck[0][1].s === 'bad') ? '' : ' calm') + '"><b>총 ' + s.n + '필지 · 성공 ' + s.ok.length + ' · 실패 ' + s.fail + '</b>합계 ' + area + ' · 공시지가 합계 ' + jg
        + (s.wait ? '<br>조회 중 ' + s.wait + '필지' : '') + (s.fail ? '<br>실패 ' + s.fail + '필지는 합계에서 빠져 있습니다' : '') + (s.dup ? '<br>같은 필지 ' + s.dup + '건은 한 번만 더했습니다' : '') + (s.noArea || s.noJiga ? '<br>면적·공시지가를 못 받은 필지는 그 합계에서 빠져 있습니다' : '') + '</div>'
        + '<div class="head2">' + UI.facts([['필지 수', '총 ' + s.n + '필지'], ['합계 면적', area], ['공시지가 합계', jg], ['용도지역', z1], ['허가·관리구역', z2], ['지적도 계산', s.calc ? s.calc + '필지' : '없음'], ['실패·중복', '실패 ' + s.fail + ' · 중복 ' + s.dup]])
        + UI.rings(L.map(function (it, i) { return { i: i + 1, rings: it.st === 'ok' && !it.dup ? it.r.rings : null }; })) + '</div>'
        + '<h3>용도지역 · 허가·관리구역</h3>' + UI.facts([['용도지역', z1], ['허가·관리구역', z2]])
        + '<h3>필지별 요약</h3><div class="ktblwrap"><table class="sum km"><thead><tr><th>번호</th><th>지번</th><th>지목</th><th class="r">면적(㎡)</th><th class="r">면적(평)</th><th class="r">공시지가(원/㎡)</th><th class="r">공시지가 합계(원)</th><th>상태</th></tr></thead><tbody>'
        + L.map(function (it, i) {
          var r = it.st === 'ok' ? it.r : null, n = '<td class="r">—</td>';
          return '<tr><td>' + (i + 1) + '</td><td>' + esc(r ? r.addr : it.q) + '</td><td>' + esc(r ? r.mok || '미확인' : '—') + '</td>' + (r ? '<td class="r">' + (r.area ? num(r.area, 1) : '미확인') + '</td><td class="r">' + (r.area ? num(r.area / PY, 1) : '미확인') + '</td><td class="r">' + (r.jiga ? num(r.jiga) : '미확인') + '</td><td class="r">' + (r.jiga && r.area ? num(Math.round(r.jiga * r.area)) : '미확인') + '</td>' : n + n + n + n)
            + '<td>' + (r ? (it.dup ? '중복 — 합계 제외' : '성공') + (r.src === '지적도 계산' ? ' · 지적도 계산' : '') : it.st === 'fail' ? '조회 실패(' + esc(plain(it.why)) + ') · 합계 제외' : '조회 중…') + '</td></tr>';
        }).join('') + '</tbody><tfoot><tr><td>합계</td><td>총 ' + s.n + '필지</td><td></td><td class="r">' + (s.area ? num(s.area, 1) : W) + '</td><td class="r">' + (s.area ? num(s.area / PY, 1) : W) + '</td><td></td><td class="r">' + (s.jiga ? num(Math.round(s.jiga)) + '원' : W) + '</td><td>성공 ' + s.ok.length + ' · 실패 ' + s.fail + '</td></tr></tfoot></table></div>'
        + '<h3>확인할 것</h3>' + (ck.length ? UI.sum2(ck.map(function (x) { return [x[1], tail(x[0]) + ' · ' + x[1].name]; })) : s.wait ? '<p class="rest">조회가 끝나면 표시합니다.</p>' : '<p class="rest">자동 조회에서 문제·주의로 표시된 항목은 없습니다 — 다만 경사도·맹지·등기부·실거래는 묶음 조회에서 조회하지 않아 「자료 없음」입니다. 필지 칩에서 그 필지 24칸을 보거나 [이 필지 전체 진단]으로 확인하세요.</p>');
    }
    /* 686 — 3D 일조·지형: 고른 필지가 있으면 그 필지, 없으면 묶음 전체. 1.2km 안에 다 못 들어오면 첫 필지 둘레만 담고 알린다 */
    function sunHtml(L) {
      var a = L.filter(function (x) { return x.st === 'ok' && !x.dup && x.r.rings && x.r.rings.length; }), p = a.filter(function (x) { return x.id === KM.pick; })[0];
      return K.sun3d && a.length ? '<button type="button" class="btn2 km3d" data-m="sun">☀️ 3D 일조·지형 보기 (' + (p ? esc(short(p.r.addr)) : a.length + '필지') + ')</button>' : '';
    }
    function sun() {
      var a = sums().ok.filter(function (x) { return x.r.rings && x.r.rings.length; }), p = a.filter(function (x) { return x.id === KM.pick; })[0]; if (p) a = [p]; if (!a.length) return;
      function bb(L) { return A.bbox([].concat.apply([], L.map(function (x) { return x.r.rings; }))); }
      function far(b, c) { var k = 111320 * Math.cos(c[1] * Math.PI / 180); return Math.max(Math.abs(b.minx - c[0]) * k, Math.abs(b.maxx - c[0]) * k, Math.abs(b.miny - c[1]) * 111132, Math.abs(b.maxy - c[1]) * 111132); }
      function mid(b) { return [(b.minx + b.maxx) / 2, (b.miny + b.maxy) / 2]; }
      var b = bb(a), c = mid(b), n = a.length;
      if (n > 1 && far(b, c) > 560) { c = mid(bb([a[0]])); a = a.filter(function (x, i) { return !i || far(bb([x]), c) <= 560; }); }
      K.sun3d({ addr: a[0].r.addr + (a.length > 1 ? ' 외 ' + (a.length - 1) + '필지' : '') + (a.length < n ? ' (멀리 있는 ' + (n - a.length) + '필지는 따로 골라 보세요)' : ''), lat: c[1], lon: c[0], pnu: a.length === 1 ? a[0].r.pnu : '', rings: [].concat.apply([], a.map(function (x) { return x.r.rings; })), multi: 1 });
    }
    function one(it) { var q = it.q; $('#kAddr').value = q; if (A.push) w.history.pushState({ k: 2 }, ''); A.run(q); }
    function wireNew() {
      BD = UI.board({ host: $('#kmPR'), addr: function () { return $('#kmPT') ? $('#kmPT').textContent : ''; },
        act: function (a) { var it = KM.items.filter(function (x) { return x.id === KM.pick; })[0]; if (a === 'one' && it) one(it); else if (a === 'sun') sun(); } });
      UI.tabWire($('#kmTRooms'), $('#kmTSum'), $('#kmRoomsPanel'), $('#kmSumPanel'), function () { paint(); });
      $('#kmSumPanel').addEventListener('click', function (e) {
        if (e.target.closest('#sprM')) prevM();
      });
    }
    function prevM(now, port) {   /* 089 — 묶음도 같은 미리보기 : 1쪽 묶음 5대 요약 + 필지마다 조서 */
      function left() { var q = sums(); return q.wait && (KM.run || KM.t) && !KM.stopped && !KM.paused ? '필지 조회 중 ' + (q.n - q.wait) + '/' + q.n + ' — 끝나면 지도와 서류를 모두 담습니다' : ''; }
      if (now !== true && left()) return K.preview.hold({ label: '묶음', left: left, open: function (p) { prevM(true, p); } });   /* 683 — 조회 중에 누르면 지도·서류가 빠진 채 나왔다 */
      var L = live(), s = sums(), U = L.map(function (it) { var u = unit(it); u.lat = it.r && it.r.lat; return u; }); if (!U.length) return;
      var c = Object.assign({}, U[0], { mode: 'multi', group: U, st: '', wait: {}, pnu: '' }), all = { ok: 0, info: 0, warn: 0, bad: 0, none: 0 }, ck = [];
      L.forEach(function (it, i) { if (it.st !== 'ok' || it.dup) return; var R = UI.rooms(U[i]); Object.keys(all).forEach(function (k) { all[k] += R.counts[k]; }); R.rooms.forEach(function (x) { if ((x.s === 'bad' || x.s === 'warn') && !(UI.XTRA.indexOf(x.key) >= 0 && UI.isJip(U[i]))) ck.push({ s: x.s, label: x.label, name: tail(it) + ' ' + x.name, todo: x.todo }); }); });
      ck.sort(function (a, b) { return (a.s === 'bad' ? 0 : 1) - (b.s === 'bad' ? 0 : 1); });
      var ad = (L[0].r ? L[0].r.addr : L[0].q) + (L.length > 1 ? ' 외 ' + (L.length - 1) + '필지' : '');
      K.preview.open(c, { counts: all, rooms: [], bad: [], lit: UI.DEF.length }, { addr: ad, label: '묶음', port: port, wait: s.wait, checks: ck,
        verdict: '총 ' + s.n + '필지 · 성공 ' + s.ok.length + ' · 실패 ' + s.fail + (s.dup ? ' · 중복 ' + s.dup + ' (합계 제외)' : '') + '   ·   문제 ' + all.bad + ' · 주의 ' + all.warn + '   ·   경사·도로·등기부·실거래는 필지별 전체 진단에서 확인' });
    }
    if (NEW) K.prevMulti = prevM;
    function show() {
      if (NEW) {
        A.out('<div id="kmBox" class="ks"><button type="button" class="kmbk" data-m="back">← 주소 고치기</button>'
          + (KM.src === 'file' ? '<div class="kmchips" id="kmChips"></div><p class="kmsafe">' + SAFE + '</p>' : '')
          + '<div class="kmtop" id="kmTop"></div><div id="kmWarn"></div><div class="card" id="kmSum"></div>' + UI.tabs('kmTRooms', 'kmTSum', 'kmRoomsPanel', 'kmSumPanel')
          + '<div id="kmRoomsPanel" role="tabpanel" aria-labelledby="kmTRooms"><div id="kmPick" role="group" aria-label="필지 고르기"></div>'
          + '<div id="kmPRooms" hidden><p class="q" id="kmPT"></p><button type="button" class="btn2" data-m="one">이 필지 전체 진단 →</button><div id="kmPR"></div></div><div id="kmAct"></div><div id="kmList"></div></div>'
          + '<div id="kmSumPanel" role="tabpanel" aria-labelledby="kmTSum" hidden><div class="paper" id="kmSumPaper"></div></div>'
          + '<div class="svbar"><div class="svrow"><button type="button" class="svb bk" data-m="back">← 뒤로가기</button><button type="button" class="svb p" data-m="prev">미리보기</button></div></div></div>');
        wireNew();
      } else A.out('<div id="kmBox"><button type="button" class="kmbk" data-m="back">← 주소 고치기</button>'
        + (KM.src === 'file' ? '<div class="kmchips" id="kmChips"></div><p class="kmsafe">' + SAFE + '</p>' : '')
        + '<div id="kmWarn"></div><div class="card" id="kmSum"></div><div id="kmAct"></div><div id="kmList"></div></div>');
      $('#kNote').innerHTML = A.note;
      root.classList.add('kmon');
      paint();
    }
    function make(x) { return { id: ++uid, q: x.q, pre: x.pre || '', un: !!x.un, on: !x.un, src: KM.src, st: 'wait', r: null, why: '' }; }
    function start(list, src, raw, say) {
      list = J.sort(list);   /* 685 — 화면·표·인쇄 모두 번호순 */
      if (KM) halt(KM);
      KM = { id: Date.now(), src: src, raw: raw || '', my: A.next(), items: [], open: {}, run: null, pick: 0, dn: 0, say: say || '', more: list.slice(MULTI_MAX), total: list.length, tk: 0, t: 0, gap: MULTI_GAP_MS, downs: 0, stopped: 0, paused: 0, gone: 0 };
      KM.items = list.slice(0, MULTI_MAX).map(make);
      if (KM.items[0]) KM.open[KM.items[0].id] = 1;
      if (K.saveReset) K.saveReset();
      show(); A.step(2); w.history.pushState({ k: 2, km: KM.id }, ''); pump();
    }
    function restore() {   /* 필지 상세에서 뒤로 → 보던 묶음 그대로 */
      KM.my = A.next(); halt(KM); KM.gone = 0;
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
    function again(it) { it.st = 'wait'; it.r = null; it.why = ''; it.dn = 0; it.tries = 0; KM.dn = 0; }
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
      var m = t.getAttribute('data-m'), it = m === 'back' || m === 'prev' || m === 'hb' || m === 'again' || m === 'pick' || m === 'stop' || m === 'go' || m === 'more' || m === 'sun' ? null : byEl(t);
      if (m === 'back') back(); else if (m === 'prev') prevM();
      else if (m === 'pick') { var pk = t.getAttribute('data-p'); KM.pick = +pk; paint(); var pb = $('#kmPick [data-p="' + pk + '"]'); if (pb) pb.focus({ preventScroll: true }); }
      else if (m === 'tog') { KM.open[it.id] = !KM.open[it.id]; paint(); }
      else if (m === 'rm') { KM.items = KM.items.filter(function (x) { return x !== it; }); if (KM.run === it) halt(KM); if (!KM.items.length) { $('#kAddr').value = ''; K.back1(); return; } pump(); }
      else if (m === 'ed') edit(it, t.closest('.kmchip'));
      else if (m === 'again') { KM.stopped = KM.paused = 0; KM.items.forEach(function (x) { if (x.st === 'fail') again(x); }); pump(); }
      else if (m === 'stop') { halt(KM); KM.stopped = 1; KM.paused = 0; paint(); }
      else if (m === 'go') { KM.stopped = KM.paused = 0; KM.dn = 0; KM.gap = MULTI_GAP_MS; pump(); }
      else if (m === 'more') { KM.items = KM.items.concat(KM.more.splice(0, MULTI_MAX).map(make)); KM.stopped = KM.paused = 0; pump(); }
      else if (m === 'one') { it = it || KM.items.filter(function (x) { return x.id === KM.pick; })[0]; if (it) one(it); }   /* 686 — 고른 필지 단추는 카드 밖에 있어 번호를 KM.pick 에서 읽는다 */
      else if (m === 'sun') sun();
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
          return pdfPages(f, room, stEl).then(function (s) { shots = shots.concat(s); });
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
      var t = e.clipboardData && e.clipboardData.getData('text'); if (!t || oneLine(t) === t.trim()) return;
      e.preventDefault(); ad.setRangeText(oneLine(t), ad.selectionStart, ad.selectionEnd, 'end'); A.ready();
    });

    /* 676 — 두 화면은 100자를 넘는 ?q= 를 말없이 무시한다(필지가 많으면 통째로 사라짐) → 2필지 이상이면 여기서 이어받는다 */
    setTimeout(function () {
      var P = new URLSearchParams(location.search), v = oneLine((A.page === 'diag' ? P.get('addr') || P.get('q') : P.get('q') || P.get('addr'))), a;
      if (v.length <= 100 || KM || ad.value.trim()) return; a = fromQuery(v) || read(v);
      if (a.length > 1) { v = a.map(function (x) { return x.q; }).join(', '); ad.value = v; A.ready(); start(a, 'text', v); }
    }, 0);

    return {
      text: function (v) { var a = fromQuery(v) || read(v); if (a.length < 2) { if (KM) KM.gone = 1; return false; } start(a, 'text', v); return true; },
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
  var NAV_KAKAO = '.kmenu-btn{color:#f4f6fb}.band .kmenu{background:#131c35;border-color:#2a3b62;color:#f4f6fb}.kmenu button+button{border-top-color:#2a3b62}';
  var NAV = {
    multi: [['묶음 요약', '#kmSum'], ['후속 도구', '#kmAct', '#kmAct > *'], ['필지별 상세', '#kmList', '#kmList .card.kmc']],
    /* 062 — /kakao/ 새 구조. 지금 보이는 것만 나온다(탭·칩에 따라) */
    sig: [['4대 공부', '.grp[data-g="0"]'], ['지도·보기', '.grp[data-g="1"]'], ['도로·접근', '.grp[data-g="2"]'], ['규제·용도', '.grp[data-g="3"]'], ['가격·시세', '.grp[data-g="4"]'], ['권리·위험', '.grp[data-g="5"]'], ['한 장 요약', '#kSumPaper']],
    sigM: [['한 장 요약', '#kmSumPaper'], ['묶음 요약', '#kmSum'], ['필지 24칸', '#kmPRooms'], ['후속 도구', '#kmAct', '#kmAct > *'], ['필지별 상세', '#kmList', '#kmList .card.kmc']],
    kakao: [['한눈 판정', '#kVd'], ['공시지가·면적', '.card[data-k="book"]'], ['토지이용계획', '.card[data-k="use"]'], ['참고 실거래가', '.card[data-k="price"]'], ['경사도', '.card[data-k="slope"]'], ['맹지·사도', '.card[data-k="meng"]'], ['지도·3D', '.card[data-k="map"]']],
    diag: [['한눈 판정', '#kVd'], ['권리분석', '.blk[data-blk="right"]'], ['위험도', '.blk[data-blk="risk"]'], ['가치분석', '.blk[data-blk="value"]']]
  };
  function nav(o) {
    var $ = o.$, btn = $('#kMenuBtn'), pan = $('#kMenuPanel'), box = $('#kOut'); if (!btn || !pan || !box) return;
    var band = btn.closest('.band'), to = [];
    var st = document.createElement('style'); st.textContent = NAV_CSS + (o.page === 'diag' ? NAV_DIAG : NAV_KAKAO); document.head.appendChild(st);
    function seen(e) { return !!e && !e.hidden && e.getClientRects().length > 0; }
    function sections() {
      var mb = box.querySelector('#kmBox'), sig = box.querySelector('#kSig');   /* 저장된 조회값 화면(예시)에서는 24칸이 없어 카드 목록으로 */
      return NAV[mb ? (o.page === 'kakao' ? 'sigM' : 'multi') : sig && !sig.hidden ? 'sig' : o.page].map(function (x) { return { t: x[0], el: box.querySelector(x[1]), has: !x[2] || !!box.querySelector(x[2]) }; })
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

  w.KTS_MULTI = { picker: picker, queue: queue, readFiles: readFiles, short: shortQ, attach: attach, nav: nav, ui: UI, clean: UI.clean, maskRRN: UI.maskRRN, rooms: UI.rooms, read: read, oneLine: oneLine, fromQuery: fromQuery, lastCut: lastCut, SAFE: SAFE, GAP: MULTI_GAP_MS, RETRY: RETRY_MS, DOWN_STOP: DOWN_STOP, readPdf: readPdf, rowsToItems: rowsToItems, areaUrl: areaUrl, MAX: MULTI_MAX };
})(window);
