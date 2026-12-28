/* 통합 매물장 물건표 (2026-12-23)
   물건표 앱(/listing/gold.js)의 그리는 엔진을 그대로 불러 매물장 물건 하나를 그림 한 장으로 만든다. 원래 앱 파일은 고치지 않는다.
   번지 가림이 기본: 주소는 동·리까지만, 지도·좌표는 싣지 않고, 글 속 번지·전화번호·물건 준 사람 이름을 지운다. */
(function (g) {
  'use strict';
  var FILES = ['/shared/gov.js?v=20261218d', '/bizcard/premium.js?v=20261202b', '/listing/gold.js?v=20261228u', '/bizcard/gongbu.js?v=20261202a', '/listing/gb2.js?v=20261228u', '/bizcard/parse.js?v=20261228u'];
  var FLOOR = /(?:급\s*[!！]*\s*)?입금\s*가?\s*[:：]?\s*((?:평당\s*)?(?:[\d,.]+\s*억(?:\s*[\d,.]+\s*(?:천\s*만|백\s*만|천|만)?)?|[\d,.]+\s*(?:천\s*만|만)|\d{1,3}(?:,\d{3}){2,}|\d{7,}))(?:\s*원)?(?:\s*이상)?(?!\s*(?:%|프로|퍼센트))/g;
  var ready = null;
  function script(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.async = false; s.onload = ok; s.onerror = function () { no(new Error(src)); }; document.head.appendChild(s); }); }
  function boot() { return ready || (ready = Promise.all(FILES.map(script)).catch(function (e) { ready = null; throw e; })); }

  function maskAddr(a) { a = String(a || '').trim(); var m = a.match(/^(.*?[가-힣])\s*(?:산\s*)?\d/); return (m ? m[1] : a).replace(/\s+산$/, '').trim(); }
  function noPhone(t) { return String(t || '').replace(/0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}/g, '').replace(/1[568]\d\d[-.\s]\d{4}/g, ''); }
  function noJibun(t) {
    return String(t || '')
      .replace(/([동리가])\s*(?:산\s*)?\d{1,4}(?:-\d{1,4})?(?:\s*번지)?(?![\d,.\-~/]|\s*(?:평|㎡|제곱|m|만|억|천|층|호|실|세대|필지|동|%|년|미터|차))/g, '$1')
      .replace(/(^|[\s,(])(?:산\s*)?\d{1,4}-\d{1,4}(?:\s*번지)?(?![\d\-]|\s*(?:층|평|㎡|호|동|억|만|m|미터|차|년|개))/g, '$1')
      .replace(/\d{1,4}\s*번지/g, '');
  }
  /* 680 — 매물장에 저장된 융자 칸(l.loan)이 있으면 글보다 먼저 믿는다. 숫자(원, 백만 미만은 만원)·「3억」·「70%」·「없음」 */
  function storedLoan(l) {
    var v = l.loan, K = g.KTS_PARSE; if (v == null || v === '' || v === '-') return {};
    var t = String(v).trim(), n = /^[\d,]+(?:\.\d+)?\s*원?$/.test(t) ? parseFloat(t.replace(/[,원\s]/g, '')) : NaN;
    if (n === 0 || /^(?:없|無|무(?:융자)?$|x$)/i.test(t)) return { free: true };
    if (n > 0) return { won: Math.round(n < 1e6 ? n * 1e4 : n) };
    return K && K.loanOf ? K.loanOf(/융자|대출|근저당|담보|채무|채권/.test(t) ? t : '융자 ' + t) : {};
  }
  function noLoan(l) {
     if (l.loan != null && l.loan !== '' && l.loan !== '-') return !!storedLoan(l).free;
    if (l.loanFree) return true;
    return /(?:융자|대출|근저당|채무|담보)\s*(?:금|액)?\s*[:：\-(]?\s*(?:전혀\s*|일절\s*)?(?:없|無|무(?![가-힣]|\s*이자|\s*조건)|무(?=입니다|임|이며)|0\s*(?:원|만)?(?![\d.,억천만%])|x(?![a-z]))|무\s*(?:융자|대출|담보|근저당)/i.test([l.raw, l.features, l.info].filter(Boolean).join(' ')); }
  function scrub(t, show, names) {
    t = noPhone(t); if (!show) t = noJibun(t);
    (names || []).forEach(function (n) { if (n && n.length > 1) t = t.split(n).join(''); });
    return t.replace(/[ \t]{2,}/g, ' ').replace(/\s+([,.])/g, '$1').trim();
  }

  /* 사진도 지도도 없을 때 빈칸 대신 넣는 그림 */
  function plate(region, kind) {
    var c = document.createElement('canvas'); c.width = 1200; c.height = 800; var x = c.getContext('2d');
    var gr = x.createLinearGradient(0, 0, 1200, 800); gr.addColorStop(0, '#16294a'); gr.addColorStop(1, '#0b1526'); x.fillStyle = gr; x.fillRect(0, 0, 1200, 800);
    x.textAlign = 'center';
    function line(t, y, size, col) { do { x.font = '800 ' + size + 'px "Noto Sans KR","Malgun Gothic",sans-serif'; size -= 2; } while (x.measureText(t).width > 760 && size > 20); x.fillStyle = col; x.fillText(t, 600, y); }
    line(region || '위치 문의', 375, 76, '#ffffff'); line(kind || '물건', 465, 54, '#ffa347'); line('자세한 위치는 문의해 주세요', 550, 36, '#b9c7db');
    return c.toDataURL('image/jpeg', 0.9);
  }

  var GB = {};   /* 주소별 대장 결과 — 화면을 다시 그려도 또 부르지 않는다 */
  /* 055 — 대장은 지역 + 번지로 찾는다. 번지만 넣으면 이름이 같은 다른 동네 대장이 붙는다 (index.html dxAddr 와 같은 식) */
  function fullAddr(l) {
    var a = String(l.addr || '').replace(/\s+/g, ' ').trim(), r = String(l.region || '').replace(/\s+/g, ' ').trim(); if (!a || !r) return a;
    var A = a.split(' '), G = r.split(' '); if (a.indexOf(r) === 0 || /(?:특별시|광역시|도|시|군)$/.test(A[0])) return a;
    var i = G.indexOf(A[0]); if (i >= 0) return G.slice(0, i).concat(A).join(' ');
    return (/(?:로|길)$/.test(A[0]) ? G.filter(function (x) { return !/(?:동|리)$/.test(x); }) : G).concat(A).join(' ');
  }
  /* 680 — 집합건물의 한 호실인가. 저장된 종류 → 글의 표기 → 건축물대장(집합/일반) 순으로 본다.
     교환으로 「원하는」 물건(아파트·오피스텔과 교환)은 이 물건의 종류가 아니므로 빼고 본다 */
  function unitOf(l, gb) {
    var kind = [l.type, l.kind].filter(Boolean).join(' '), raw = [l.title, l.raw, l.features, l.info].filter(Boolean).join('\n').replace(/[가-힣,·\s]{0,24}(?:과|와|이랑|하고)\s*(?:맞)?교환|(?:맞)?교환\s*(?:가능|희망|원함|조건)?\s*[:：(]?\s*[^\n.]{0,30}/g, ' ');
    var t = kind + '\n' + String(l.addr || '') + '\n' + String(l.area || '') + '\n' + raw;
    var KIND = /아파트|빌라|다세대|연립|오피스텔|아파텔|구분\s*상가|분양\s*상가|단지\s*내\s*상가|도시형\s*생활|생활형?\s*숙박|생숙|지식\s*산업|집합\s*건물|주상\s*복합/;
    var known = kind && !/^(?:기타|상가|상가건물|근린|건물|부동산|주택|주거|\s)+$/.test(kind), strong = KIND.test(known ? kind : kind + ' ' + String(l.title || '') + ' ' + raw);
    var hos = [], m, re = /(?:^|[^\d\-])(?:제\s*)?([A-Za-z]?\d{1,4})\s*호(?!선|기|점|관|봉|텔|수|실)/g, ho = String(l.addr || '') + '\n' + raw;
    while ((m = re.exec(ho))) if (hos.indexOf(m[1] + '호') < 0) hos.push(m[1] + '호');
    m = ho.match(/(?:^|[\s(,])(?:제\s*)?(\d{1,4}|[A-Za-z]|[가나다라마바사아자차카타파하])\s*동\s*(?:제?\s*(?:지하\s*)?\d{1,3}\s*층\s*)?(?:제\s*)?[A-Za-z]?\d{1,4}\s*호/);
    var dong = m ? m[1] + '동' : '';
    var share = /대지권|대지\s*지분/.test(t), words = share || /(?:^|[^가-힣])(?:전용|전유)\s*(?:면적|평수|부분)?\s*[:：=(]?\s*(?:약\s*)?\d|(?:㎡|평)\s*\(\s*전용|공급\s*면적|(?:분양|계약)\s*면적|공급\s*[:：]?\s*\d|실\s*평수/.test(t);
    var land = /토지|대지|임야|농지|과수원|잡종지|^\s*[전답]\s*$|공장|창고/.test(kind) && !KIND.test(kind);
    var whole = /통\s*(?:건물|매매|매각|임대|빌라|상가)|건물\s*(?:전체|통)|(?:한|1)\s*동\s*(?:전체|통|매매|매각)|전\s*세대|(?:세대|호실|가구)\s*(?:전체|일괄)|일괄\s*(?:매매|매각)|다가구|단독\s*주택|상가\s*주택|꼬마\s*빌딩/.test(t)
      || (/대지\s*(?:면적)?\s*[:：]?\s*[\d,.]+\s*(?:평|㎡|m2)/.test(t) && /(?:건평|건물|연면적|건축면적)\s*(?:면적)?\s*[:：]?\s*[\d,.]+\s*(?:평|㎡|m2)/.test(t) && !words);
    var rent = /전세|월세|임대/.test(String(l.deal || '')), items = (gb && gb.bld && gb.bld.items) || [], reg = items.map(function (x) { return x.regstrGbCdNm || ''; }).filter(Boolean);
    var jip = reg.length > 0 && reg.some(function (x) { return x === '집합'; }), ilban = reg.length > 0 && !jip, one = hos.length === 1, yes;
    if (land && !(share && hos.length)) yes = false;
    else if (whole) yes = rent && one;
    else if (gb && gb.exposM2) yes = true;
    else if (words || dong) yes = true;
    else if (ilban) yes = rent && one;
    else if (jip) yes = true;
    else yes = strong || (one && !/건물|빌딩|주택/.test(kind));
    return yes ? { dong: dong, hos: hos } : null;
  }
  /* 호실 면적 — 받은 글이 먼저, 빈 칸만 대장 전유부로 채운다. 건물 표제부의 면적은 쓰지 않는다 */
  function unitInfo(u, l, p, gb) {
    var a = p.unitArea || {}, o = { excl: a.excl || p.exposM2 || p.buildM2 || null, supply: a.supply || p.bunyangM2 || null, contract: a.contract || null, land: a.land || p.landShareM2 || p.landM2 || null, any: a.any || null, src: '글', dong: u.dong };
    if (!o.excl && !o.supply && !o.any && l.area && g.KTS_PARSE && KTS_PARSE.unitAreas) { var b = KTS_PARSE.unitAreas(l.area); ['excl', 'supply', 'contract', 'any'].forEach(function (k) { o[k] = o[k] || b[k]; }); }
    if (gb && gb.exposM2) {
      if (!o.excl) { o.excl = gb.exposM2; o.src = '대장'; }
      if (!o.contract && o.src === '대장' && gb.gongyuM2) o.contract = Math.round((gb.exposM2 + gb.gongyuM2) * 100) / 100;
    }
    if (a.multi) { o.excl = o.supply = o.contract = o.any = null; o.text = '호실별로 다름'; }
    else if (!o.excl && !o.supply && !o.contract && !o.any && l.area) o.text = String(l.area).slice(0, 24);
    return o;
  }
  function lotOnly(a) { return String(a || '').replace(/^(.*?[가-힣]\s*(?:산\s*)?\d{1,4}(?:-\d{1,4})?)(?:\s*번지)?[\s,]+.*\d\s*호.*$/, '$1'); }
  function gongbu(addr, u) {
    if (u && u.hos.length) addr = lotOnly(addr); else u = null;
    if (!addr || !/\d/.test(addr)) return Promise.resolve(null);
    var key = addr + (u ? '|' + u.dong + '|' + u.hos.join() : '');
    if (GB[key]) return GB[key];
    var api = g.KTS_GB2; if (!api) return Promise.resolve(null);
    var p = Promise.race([api.lookup(addr, null, u ? { unit: u } : {}), new Promise(function (r) { setTimeout(function () { r(null); }, 25000); })]).catch(function () { return null; })
      .then(function (r) { if (!r || r.st === 'NOT_FOUND') { delete GB[key]; return null; } return r; });
    return (GB[key] = p);
  }

  /* l: 매물, o: {names:[가릴 이름], agency, phone, photos:[dataURL], gb:대장 결과|null} */
  function model(l, o) {
    var G = g.KTS_GOLD, ed = l.card || {}, show = !!ed.show, gb = o.gb || null;
    /* 입금가(업자끼리 하한선)는 손님이 보는 물건표에 나오면 안 된다 */
    var nf = function (t) { return String(t || '').replace(/(?:급\s*[!！]*\s*)?입금\s*가?\s*[:：]?\s*((?:평당\s*)?(?:[\d,.]+\s*억(?:\s*[\d,.]+\s*(?:천\s*만|백\s*만|천|만)?)?|[\d,.]+\s*(?:천\s*만|만)|\d{1,3}(?:,\d{3}){2,}|\d{7,}))(?:\s*원)?(?:\s*이상)?(?!\s*(?:%|프로|퍼센트))/g, ' '); };
    var src = l.src && l.raw ? nf(l.raw) : [l.addr || l.region, l.type || l.kind, [l.deal, l.price].filter(Boolean).join(' '), l.area, nf(l.features || l.info)].filter(Boolean).join('\n');
    var p = {}; try { p = (g.KTS_PARSE && KTS_PARSE.parse(src)) || {}; } catch (e) { }
    var full = String(l.addr || '').trim(), clean = function (t) { return scrub(t, show, o.names); };
    var addr = ed.addr || (full ? (show ? full : maskAddr(full)) : clean(l.region || ''));
    /* 680 — 융자: 매물장 저장값 → 받은 글 → 특징 칸 */
    var fr = noLoan(l), ln = storedLoan(l), price = p.price || (g.KTS_PARSE && !/[보월]/.test(l.price || '') && KTS_PARSE.parseMoney(l.price)) || G.parseMoney(l.price) || null;
    if (!ln.won && !ln.pct && !ln.free) {
      ln = p.loan ? { won: p.loanPct ? null : p.loan, pct: p.loanPct, max: p.loanMax } : p.loanPct ? { pct: p.loanPct } : {};
      if (!ln.won && !ln.pct && !p.loanFree && g.KTS_PARSE && KTS_PARSE.loanOf) ln = KTS_PARSE.loanOf(nf([l.features, l.info].filter(Boolean).join('\n')));
    }
    var loan = ln.free ? null : ln.won || (ln.pct && price ? Math.round(price * ln.pct / 100) : null);
    var u = unitOf(l, gb), unit = u ? unitInfo(u, l, p, gb) : null; if (unit && ed.area) unit.text = String(ed.area);
    var it = {
      id: l._id, title: clean(ed.title || nf(l.title).trim()), addr: addr, kind: l.type || l.kind || p.kind || '',
      areaM2: p.areaM2 || null, landM2: p.landM2 || null, buildM2: p.buildM2 || null,
      price: price, deposit: p.deposit || null, monthly: p.monthly || null, loan: loan, loanMax: !!(loan && ln.max), noLoan: fr, interest: p.interest || null,
      zone: l.zone || p.zone || '', tags: p.tags || [], hosil: p.hosil || [], leases: p.lease && p.lease.length ? p.lease : undefined, point: clean(ed.point || nf(l.features || l.info).trim()).slice(0, 60),
      photos: (o.photos || []).slice(0, 6), gb: gb ? { char: gb.char, bld: gb.bld, use: gb.use, jiga: gb.jiga, toji: gb.toji, st: gb.st } : null, gbSt: gb ? gb.st : 'none'
    };
    if (unit) it.unit = unit;
    if (show && gb) { it.lat = gb.lat; it.lon = gb.lon; it.map = gb.map; it.cad = gb.cad; it.jijukAir = gb.jijukAir; }
    if (!it.photos.length && !(it.lat && it.lon)) it.photos = [plate(maskAddr(addr) || l.region, it.kind)];
    var me = {}; try { me = JSON.parse(localStorage.getItem('kts_bc_me') || '{}') || {}; } catch (e) { }
    if (o.agency) me = { org: o.agency, name: me.name || '김태수', title: me.name ? me.title : '', phone: o.phone || me.phone };
    var M = G.model(it, me), src0 = { it: it, me: me, ov: {} }, deal = String(l.deal || '');
    if (/교환|전세|월세|임대/.test(deal)) M.money.label = /교환/.test(deal) ? '교환가' : deal;
    if (ed.price || (l.price && M.money.value === '—') || /전세|월세|임대/.test(deal)) M.money.value = ed.price || l.price || M.money.value;
    if (ed.area) M.specs[0].val = ed.area; else if (M.specs[0].val === '—' && l.area && !unit) M.specs[0].val = l.area;
    if (ed.zone) { M.specs[1].val = ed.zone; M.specs[1].note = ''; }
    src0.ov = { label: M.money.label, money: M.money.value, area: M.specs[0].val, zone: M.specs[1].val }; M.src = src0;
    return M;
  }
  /* 손님에게 보낼 링크 — 번지·전화·준 사람·입금가를 뺀 자료만 주소에 담는다. 사진은 싣지 않는다(주소가 길어진다) */
  function link(l, o) {
    o = o || {};
    return boot().then(function () {
      /* 화면에 보이는 물건표와 같은 자료를 쓰되 번지는 항상 가린다 */
      var x = Object.assign({}, l, { card: Object.assign({}, l.card || {}, { show: false }) });
      delete x.card.addr;
      var M = model(x, Object.assign({}, o, { photos: [], gb: null })), it = Object.assign({}, M.src.it);
      ['photos', 'gb', 'gbSt', 'lat', 'lon', 'map', 'cad', 'jijukAir', 'leases'].forEach(function (k) { delete it[k]; });
      it.id = 'guest';
      return location.origin + '/listing/poster.html?m=' + g.KTS_BRIEF.enc({ v: 4, it: it, me: { org: M.src.me.org || '', name: M.src.me.name || '', title: M.src.me.title || '', phone: M.src.me.phone || '' }, ov: M.src.ov }) + '&g=1';
    });
  }
  function make(l, o) {
    o = o || {};
    return boot().then(function () { return o.lookup === false ? null : gongbu(fullAddr(l), unitOf(l, null)); }).then(function (gb) {
      o.gb = gb; var M = model(l, o);
      return g.KTS_GOLD.renderCanvas(M, 'port', 2).then(function (cv) {
        return new Promise(function (ok, no) { cv.toBlob(function (b) { b ? ok({ blob: b, canvas: cv, model: M, gb: !!gb }) : no(new Error('그림')); }, 'image/png'); });
      });
    });
  }

  /* 그림 한 장짜리 PDF */
  function pdf(cv) {
    var bin = atob(cv.toDataURL('image/jpeg', 0.93).split(',')[1]), img = new Uint8Array(bin.length), i; for (i = 0; i < bin.length; i++) img[i] = bin.charCodeAt(i);
    var k = 841.89 / Math.max(cv.width, cv.height), w = (cv.width * k).toFixed(2), h = (cv.height * k).toFixed(2), draw = 'q ' + w + ' 0 0 ' + h + ' 0 0 cm /I Do Q', parts = [], at = 0, xref = [];
    function put(x) { parts.push(x); at += x.length; } function obj(n, b) { xref[n] = at; put(n + ' 0 obj\n' + b); }
    put('%PDF-1.4\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>\nendobj\n'); obj(2, '<</Type/Pages/Kids[3 0 R]/Count 1>>\nendobj\n');
    obj(3, '<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + w + ' ' + h + ']/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>\nendobj\n');
    obj(4, '<</Type/XObject/Subtype/Image/Width ' + cv.width + '/Height ' + cv.height + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + img.length + '>>\nstream\n'); put(img); put('\nendstream\nendobj\n');
    obj(5, '<</Length ' + draw.length + '>>\nstream\n' + draw + '\nendstream\nendobj\n'); var s = at;
    put('xref\n0 6\n0000000000 65535 f \n' + xref.slice(1).map(function (n) { return ('000000000' + n).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n' + s + '\n%%EOF');
    return new Blob(parts, { type: 'application/pdf' });
  }
  function shrink(file) {
    return new Promise(function (ok) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { var s = Math.min(1, 1500 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.86)); };
      im.onerror = function () { URL.revokeObjectURL(u); ok(''); }; im.src = u;
    });
  }
  g.KTS_CARD = { make: make, link: link, pdf: pdf, shrink: shrink, maskAddr: maskAddr, scrub: scrub, noLoan: noLoan, unitOf: unitOf, model: model, boot: boot };
})(window);
