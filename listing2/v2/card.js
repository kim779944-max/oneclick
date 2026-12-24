/* 통합 매물장 물건표 (2026-12-23)
   물건표 앱(/listing/gold.js)의 그리는 엔진을 그대로 불러 매물장 물건 하나를 그림 한 장으로 만든다. 원래 앱 파일은 고치지 않는다.
   번지 가림이 기본: 주소는 동·리까지만, 지도·좌표는 싣지 않고, 글 속 번지·전화번호·물건 준 사람 이름을 지운다. */
(function (g) {
  'use strict';
  var FILES = ['/shared/gov.js?v=20261218d', '/bizcard/premium.js?v=20261202b', '/listing/gold.js?v=20261223a', '/bizcard/gongbu.js?v=20261202a', '/listing/gb2.js?v=20261203c', '/bizcard/parse.js?v=20261203f'];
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
  function noLoan(l) { return /(?:융자|대출|근저당|채무|담보)\s*(?:금|액)?\s*[:：]?\s*(?:없|無|0\s*원?(?![\d.,억천만])|x(?![a-z]))|무\s*융자|무\s*대출|무\s*담보/i.test([l.raw, l.features, l.info].filter(Boolean).join(' ')); }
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
  function gongbu(addr) {
    if (!addr || !/\d/.test(addr)) return Promise.resolve(null);
    if (GB[addr]) return GB[addr];
    var api = g.KTS_GB2; if (!api) return Promise.resolve(null);
    var p = Promise.race([api.lookup(addr, null, {}), new Promise(function (r) { setTimeout(function () { r(null); }, 25000); })]).catch(function () { return null; })
      .then(function (r) { if (!r || r.st === 'NOT_FOUND') { delete GB[addr]; return null; } return r; });
    return (GB[addr] = p);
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
    var it = {
      id: l._id, title: clean(ed.title || nf(l.title).trim()), addr: addr, kind: l.type || l.kind || p.kind || '',
      areaM2: p.areaM2 || null, landM2: p.landM2 || null, buildM2: p.buildM2 || null,
      price: p.price || G.parseMoney(l.price) || null, deposit: p.deposit || null, monthly: p.monthly || null, loan: p.loan || null, noLoan: noLoan(l), interest: p.interest || null,
      zone: l.zone || p.zone || '', tags: p.tags || [], hosil: p.hosil || [], leases: p.lease && p.lease.length ? p.lease : undefined, point: clean(ed.point || nf(l.features || l.info).trim()).slice(0, 60),
      photos: (o.photos || []).slice(0, 6), gb: gb ? { char: gb.char, bld: gb.bld, use: gb.use, jiga: gb.jiga, toji: gb.toji, st: gb.st } : null, gbSt: gb ? gb.st : 'none'
    };
    if (show && gb) { it.lat = gb.lat; it.lon = gb.lon; it.map = gb.map; it.cad = gb.cad; it.jijukAir = gb.jijukAir; }
    if (!it.photos.length && !(it.lat && it.lon)) it.photos = [plate(maskAddr(addr) || l.region, it.kind)];
    var me = {}; try { me = JSON.parse(localStorage.getItem('kts_bc_me') || '{}') || {}; } catch (e) { }
    if (o.agency) me = { org: o.agency, name: me.name || '김태수', title: me.name ? me.title : '', phone: o.phone || me.phone };
    var M = G.model(it, me), src0 = { it: it, me: me, ov: {} }, deal = String(l.deal || '');
    if (/교환|전세|월세|임대/.test(deal)) M.money.label = /교환/.test(deal) ? '교환가' : deal;
    if (ed.price || (l.price && M.money.value === '—') || /전세|월세|임대/.test(deal)) M.money.value = ed.price || l.price || M.money.value;
    if (ed.area) M.specs[0].val = ed.area; else if (M.specs[0].val === '—' && l.area) M.specs[0].val = l.area;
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
    return boot().then(function () { return o.lookup === false ? null : gongbu(fullAddr(l)); }).then(function (gb) {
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
  g.KTS_CARD = { make: make, link: link, pdf: pdf, shrink: shrink, maskAddr: maskAddr, scrub: scrub, noLoan: noLoan };
})(window);
