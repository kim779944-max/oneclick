/* ==========================================================================
   물건표 · 권리분석 — 단독 입구 1화면 완결 (387·390·397)
   · 명함(bizcard)을 거치지 않고 이 화면 하나로 끝난다.
     들어간 그 자리에서 매물 문자/주소를 붙여넣고 사진을 넣으면,
     페이지 이동 없이 바로 아래에 물건표(4대 공부 · 임대차 · 권리분석 · 사진 · 내 명함)가 선다.
   · bizcard/#/new 에서 ?item= / ?id= 로 넘어오는 경로도 같은 엔진을 쓴다.
   · 글자를 톡 누르면 그 자리에서 고치고, 저장하면 화면이 그대로 새로 그려진다.
   · 미리보기에서 확대(핀치·버튼) → 글자 터치 수정 → 이미지(PNG)·PDF 저장.
   ========================================================================== */
(function () {
  'use strict';
  var G = window.KTS_GOLD;
  var $ = function (s) { return document.querySelector(s); };
  var STATE = 'kts_poster_last';
  var IT = null, M = null, orient = 'land', scale = 1, zoom = 1, pvOpen = false, busy = false;
  var view = 'input', lastIn = null, shareFile = null;

  function LS(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function LSSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function qs(k) { var m = location.search.match(new RegExp('[?&]' + k + '=([^&]*)')); return m ? decodeURIComponent(m[1]) : ''; }
  function toast(msg, ms) {
    var t = $('#toast'); if (!t) return;
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, ms || 2600);
  }
  function note(msg, kind) {
    var n = $('#enNote'); if (!n) return;
    n.textContent = msg || '';
    n.className = 'en-note' + (kind ? ' ' + kind : '');
  }
  /* 손님 링크(?m=) — 주소에 담긴 자료로만 그린다. 이 기기의 매물·명함은 읽지도 고치지도 않는다 */
  var GUEST = null;
  function guestOf(code) {
    var d = null; try { d = KTS_BRIEF.dec(code); } catch (e) { }
    if (!d || typeof d !== 'object') return null;
    if (d.v === 4 && d.it) return { it: d.it, me: d.me || {}, ov: d.ov || {} };
    var m = d.money || {}, c = d.broker || {};   /* 전자명함이 이미 보낸 옛 링크 */
    return { it: { id: 'guest', title: d.title || '', addr: d.addr || '', point: d.point || '', price: m.sale || m.exchange || null, loan: m.loan || null, deposit: m.deposit || null, photos: [], gb: null, gbSt: 'none' },
      me: { org: c.org || '', name: c.name || '', title: c.title || '', phone: c.phone || '' }, ov: { spec: (d.specs || []).map(function (x) { return [x[0], x[1]]; }), money: '', label: String(m.label || '').replace(/\s/g, '') } };
  }
  function plate(a, b) {
    var c = document.createElement('canvas'); c.width = 1200; c.height = 800; var x = c.getContext('2d'); x.fillStyle = '#13233f'; x.fillRect(0, 0, 1200, 800); x.textAlign = 'center';
    [[a || '위치 문의', 375, 72, '#fff'], [b || '물건', 465, 54, '#ffa347'], ['자세한 위치는 문의해 주세요', 550, 36, '#b9c7db']].forEach(function (t) { var z = t[2]; do { x.font = '800 ' + z + 'px "Noto Sans KR","Malgun Gothic",sans-serif'; z -= 2; } while (x.measureText(t[0]).width > 1000 && z > 20); x.fillStyle = t[3]; x.fillText(t[0], 600, t[1]); });
    return c.toDataURL('image/jpeg', 0.9);
  }
  function guestBoot() {
    GUEST = qs('m') ? guestOf(qs('m')) : null;
    if (!GUEST) return false;
    IT = GUEST.it; IT.photos = [plate(IT.addr, IT.kind)];
    document.documentElement.classList.add('guest');
    var st = document.createElement('style'); st.textContent = '.guest .entry,.guest #entry,.guest #btnTools,.guest #hint,.guest #btnBack,.guest .kts-bb,.guest #enNote,.guest #pvNote{display:none!important}'; document.head.appendChild(st);
    var en = document.getElementById('enNote'); if (en && en.closest('section')) en.closest('section').style.display = 'none';
    return true;
  }
  function me() {
    if (GUEST) return GUEST.me;
    try { return (window.KTSProfile && KTSProfile.me()) || LS('kts_bc_me', {}) || {}; } catch (e) { return LS('kts_bc_me', {}) || {}; }
  }
  function saveMe(p) { LSSet('kts_bc_me', p); }

  /* ---------------- 매물 읽기·저장 ---------------- */
  function items() { return LS('kts_bc_items', []) || []; }
  function findItem(id) { var l = items(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function saveItem(it) {
    it = it || IT;
    if (!it || GUEST) return;
    var l = items(), hit = -1;
    for (var i = 0; i < l.length; i++) if (l[i].id === it.id) hit = i;
    if (hit >= 0) l[hit] = it; else l.unshift(it);
    LSSet('kts_bc_items', l.slice(0, 200));
  }

  /* ---------------- 그리기 ---------------- */
  function buildModel() {
    if (IT && IT.photos) IT.photos = IT.photos.filter(Boolean).slice(0, 6);
    M = IT ? G.model(IT, me()) : null;
    if (GUEST && M) {
      var o = GUEST.ov;
      if (o.label) M.money.label = o.label;
      if (o.money) M.money.value = o.money;
      if (o.area) M.specs[0].val = o.area;
      if (o.zone) { M.specs[1].val = o.zone; M.specs[1].note = ''; }
      (o.spec || []).forEach(function (x) { M.specs.forEach(function (y) { var k = y.lab || ''; if (y.val === '—' && x[1] && k && String(x[0]).replace(/\s/g, '') === String(k).replace(/\s/g, '')) y.val = x[1]; }); });
    }
  }
  function render() {
    var pwrap = $('#pwrap');
    shareFile = null;                                  /* 내용이 바뀌면 공유용 그림도 새로 만든다 */
    $('#acts').hidden = !IT;
    if (!IT) {
      pwrap.style.width = ''; pwrap.style.height = '';
      pwrap.innerHTML = '<div class="blank"><b>매물 문자 또는 주소를 붙여넣으세요</b>'
        + '<p>위 칸에 매물 문자를 그대로 넣거나 주소만 넣고 <b>[물건표 만들기]</b>를 누르면<br>이 자리에 4대 공부 · 임대차 · 권리분석 · 사진이 한 장으로 섭니다.</p>'
        + '<p class="sm">사진은 0~6장 — 없으면 지적항공도와 일반지도로 칸을 채웁니다.</p></div>';
      $('#hint').textContent = '명함을 거치지 않고 여기서 바로 만듭니다';
      return;
    }
    buildModel();
    var P = G.plan(M, orient);
    pwrap.innerHTML = G.dom(M, orient);
    var paper = pwrap.firstChild;
    var avail = Math.max(280, ($('#stage').clientWidth || 380) - 20);
    scale = Math.min(1, avail / P.W);
    paper.style.transform = 'scale(' + scale + ')';
    paper.style.transformOrigin = 'top left';
    pwrap.style.width = Math.round(P.W * scale) + 'px';
    pwrap.style.height = Math.round(P.H * scale) + 'px';
    $('#hint').textContent = '글자를 누르면 그 자리에서 고칠 수 있어요 · 사진은 1~6장, 없으면 지도로 마감';
    bindEdits(pwrap);
    bindSlots(pwrap);
    if (pvOpen) renderPv();
  }
  function renderPv() {
    var stage = $('#pvStage');
    if (!stage || !M) return;
    var P = G.plan(M, orient);
    stage.innerHTML = G.dom(M, orient);
    var avail = Math.max(240, ($('#pvScroll').clientWidth || 380) - 20);
    var s = (avail / P.W) * zoom;
    var paper = stage.firstChild;
    paper.style.transform = 'scale(' + s + ')';
    paper.style.transformOrigin = 'top left';
    stage.style.width = Math.round(P.W * s) + 'px';
    stage.style.height = Math.round(P.H * s) + 'px';
    $('#pvPct').textContent = Math.round(zoom * 100) + '%';
    bindEdits(stage);
  }

  /* ---------------- 글자 그 자리 수정 ---------------- */
  function fieldOf(key) {
    if (!IT) return '';
    if (key === 'title') return IT.title || '';
    if (key === 'addr') return IT.addr || '';
    if (key === 'point') return IT.point || (IT.tags || []).join(' · ');
    if (key === 'price') return IT.price ? G.won(IT.price) : '';
    if (key === 'loan') return IT.loan ? G.won(IT.loan) : '';
    if (key === 'deposit') return IT.deposit ? G.won(IT.deposit) : '';
    if (key === 'monthly') return IT.monthly ? G.won(IT.monthly) : '';
    if (key === 'invest') return IT.realInvest ? G.won(IT.realInvest) : '';
    if (key === 'interest') return IT.interest ? G.won(IT.interest) : '';
    if (key === 'phone') return me().phone || '';
    if (key === 'lease') {
      if (IT.leaseText) return IT.leaseText;
      var L = G.leasesOf(IT);
      return L.rows.map(function (r) { return r.room + ' ' + r.deposit + '/' + (r.rent || '-'); }).join('\n');
    }
    return '';
  }
  function applyField(key, v) {
    if (!IT) return;
    var money = G.parseMoney(v);
    if (key === 'title') IT.title = v.trim();
    else if (key === 'addr') {
      var old = IT.addr;
      IT.addr = v.trim();
      if (old !== IT.addr) { IT.gb = null; IT.gbSt = 'none'; IT.lat = null; IT.lon = null; IT.map = ''; IT.cad = ''; IT.jijukAir = ''; }
    }
    else if (key === 'point') IT.point = v.trim();
    else if (key === 'price') { if (money) IT.price = money; else if (!v.trim()) IT.price = null; IT.realInvest = null; }
    else if (key === 'loan') { IT.loan = money || null; IT.noLoan = !money && /없|무융자|^\s*0/.test(v) ? 1 : 0; IT.realInvest = null; IT.interest = null; }   /* 「없음」이라고 넣으면 대출 없는 물건으로 본다 */
    else if (key === 'deposit') { IT.deposit = money || null; IT.realInvest = null; }
    else if (key === 'monthly') { IT.monthly = money || null; }
    else if (key === 'invest') { IT.realInvest = money || null; }
    else if (key === 'interest') { IT.interest = money || null; }
    else if (key === 'phone') { var p = me(); p.phone = v.trim(); saveMe(p); }
    else if (key === 'lease') {
      IT.leaseText = v;
      delete IT.leases;
      var T = (window.KTS_PARSE && KTS_PARSE.lease) ? KTS_PARSE.lease(v) : null;
      var rows = T ? T.rows : [];
      if (rows.length) { IT.deposit = Math.round(T.sumDep * 1e4); IT.monthly = Math.round(T.sumRent * 1e4) || null; }
      IT.realInvest = null;
    }
    saveItem();
  }
  var edKey = null;
  function bindEdits(root) {
    if (GUEST) return;
    Array.prototype.forEach.call(root.querySelectorAll('[data-edit]'), function (el) {
      el.addEventListener('click', function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        openEditor(el, el.getAttribute('data-edit'));
      });
    });
  }
  function openEditor(el, key) {
    var r = el.getBoundingClientRect();
    var box = $('#edov'), ta = $('#edta'), hint = $('#edHint');
    var P = G.plan(M, orient);
    var s = pvOpen ? (zoom * (($('#pvScroll').clientWidth - 20) / P.W)) : scale;
    var fs = Math.max(13, Math.min(26, parseFloat(getComputedStyle(el).fontSize) * s));
    var w = Math.max(180, Math.min(window.innerWidth - 24, Math.max(r.width, 220) + 8));
    var multi = (key === 'lease');
    var h = multi ? Math.min(window.innerHeight * 0.42, 190) : Math.max(40, Math.min(window.innerHeight * 0.3, r.height + 16));
    ta.value = fieldOf(key);
    ta.style.fontSize = fs + 'px';
    ta.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left - 4)) + 'px';
    ta.style.top = Math.max(8, Math.min(window.innerHeight - h - 60, r.top - 4)) + 'px';
    ta.style.width = w + 'px';
    ta.style.height = h + 'px';
    box.hidden = false;
    hint.textContent = multi
      ? '줄마다 「호실 보증금/월세」(만원) — 예) 201호 500/35 · 203호 전세 6,000 · 바깥을 누르면 저장됩니다'
      : (/(price|loan|deposit|monthly|invest|interest)/.test(key) ? '금액은 「7억 5,000만」처럼 쓰거나 「75000」(만원)으로 써도 됩니다' : '고친 뒤 바깥을 누르면 저장되고 미리보기가 바로 새로 그려집니다');
    edKey = key;
    ta.focus();
    try { ta.select(); } catch (e) { }
    ta.oninput = function () {
      applyField(key, ta.value);
      clearTimeout(openEditor._t);
      openEditor._t = setTimeout(function () { redraw(false); }, 220);
    };
    ta.onblur = closeEditor;
    ta.onkeydown = function (e) {
      if (e.key === 'Escape') { e.preventDefault(); ta.onblur = null; closeEditor(); }
      if (e.key === 'Enter' && !e.shiftKey && !multi) { e.preventDefault(); ta.blur(); }
    };
    box.onclick = function (e) { if (e.target === box) ta.blur(); };
  }
  function closeEditor() {
    var box = $('#edov'); if (!box || box.hidden) return;
    var ta = $('#edta');
    if (edKey) applyField(edKey, ta.value);
    ta.oninput = ta.onblur = ta.onkeydown = null;
    box.hidden = true; edKey = null;
    redraw(true);
  }
  function redraw(saved) {
    var sc = $('#pvScroll') ? $('#pvScroll').scrollTop : 0;
    render();
    if (pvOpen) { try { $('#pvScroll').scrollTop = sc; } catch (e) { } }
    if (saved) toast('고친 내용으로 다시 그렸습니다');
  }

  /* ---------------- 사진 칸 눌러 바꾸기 ---------------- */
  function bindSlots(root) {
    if (GUEST) return;
    Array.prototype.forEach.call(root.querySelectorAll('.pb-slot'), function (el) {
      el.style.cursor = 'pointer';
      el.addEventListener('click', function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        var slot = el.getAttribute('data-slot');
        var inp = document.createElement('input');
        inp.type = 'file'; inp.accept = 'image/*';
        inp.addEventListener('change', function () {
          var f = inp.files && inp.files[0]; if (!f) return;
          shrink(f, function (data) {
            IT.photos = IT.photos || [];
            if (/^photo:/.test(slot)) {
              var i = parseInt(slot.split(':')[1], 10) || 0;
              while (IT.photos.length <= i) IT.photos.push('');
              IT.photos[i] = data;
              IT.photos = IT.photos.slice(0, 6);
            } else if (slot === 'cad') { IT.cad = data; }
            else if (slot === 'jijukair') { IT.jijukAir = data; }
            saveItem(); redraw(); toast('그림을 바꿨습니다');
          });
        });
        inp.click();
      });
    });
  }
  function shrink(file, cb) {
    var fr = new FileReader();
    fr.onload = function () {
      var im = new Image();
      im.onload = function () {
        var max = 1500, s = Math.min(1, max / Math.max(im.width, im.height));
        var c = document.createElement('canvas');
        c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        var data = fr.result;
        try { data = c.toDataURL('image/jpeg', 0.86); } catch (e) { }
        cb(data);
      };
      im.onerror = function () { cb(fr.result); };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  /* 389번 — 사진은 줄이는 시간이 제각각이라, 끝난 순서가 아니라 고른 순서 자리에 넣는다 */
  function shrinkAll(files, max, done) {
    var list = Array.prototype.slice.call(files || []).slice(0, Math.max(0, max));
    var out = new Array(list.length), left = list.length;
    if (!left) { done([]); return; }
    list.forEach(function (f, i) {
      shrink(f, function (data) {
        out[i] = data || '';
        if (--left <= 0) done(out.filter(Boolean));
      });
    });
  }

  /* ---------------- 이미지 · PDF ---------------- */
  function fileName() {
    var t = String((IT && IT.title) || '물건표').replace(/[\\/:*?"<>|]/g, '').slice(0, 24);
    return t + (orient === 'port' ? '_세로' : '_가로');
  }
  function canvas() { return G.renderCanvas(M, orient, 2); }
  function download(blob, ext) {
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = fileName() + ext;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }
  function pngBlob() {
    return canvas().then(function (cv) {
      return new Promise(function (ok, no) { cv.toBlob(function (b) { if (b) ok(b); else no(new Error('toBlob')); }, 'image/png'); });
    });
  }
  function failed() { toast('만들지 못했습니다 — 사진을 줄여 다시 시도해 주세요', 3600); }
  function savePng() {
    if (!M) { toast('먼저 물건표를 만들어 주세요'); return; }
    toast('이미지를 만드는 중…', 4000);
    pngBlob().then(function (b) {
      download(b, '.png');
      toast('PNG를 저장했습니다 — 카톡·문자로 그대로 보내세요', 3400);
    }).catch(failed);
  }
  /* 물건표 한 장을 담은 PDF 파일 — 인쇄 창·팝업 없이 바로 저장된다 */
  function pdfBlob(cv) {
    var bin = atob(cv.toDataURL('image/jpeg', 0.93).split(',')[1]);
    var img = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) img[i] = bin.charCodeAt(i);
    var long = 841.89, k = long / Math.max(cv.width, cv.height);
    var w = (cv.width * k).toFixed(2), h = (cv.height * k).toFixed(2);
    var draw = 'q ' + w + ' 0 0 ' + h + ' 0 0 cm /I Do Q';
    var parts = [], at = 0, xref = [];
    function put(x) { parts.push(x); at += x.length; }
    function obj(n, body) { xref[n] = at; put(n + ' 0 obj\n' + body); }
    put('%PDF-1.4\n');
    obj(1, '<</Type/Catalog/Pages 2 0 R>>\nendobj\n');
    obj(2, '<</Type/Pages/Kids[3 0 R]/Count 1>>\nendobj\n');
    obj(3, '<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + w + ' ' + h + ']/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>\nendobj\n');
    obj(4, '<</Type/XObject/Subtype/Image/Width ' + cv.width + '/Height ' + cv.height + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + img.length + '>>\nstream\n');
    put(img); put('\nendstream\nendobj\n');
    obj(5, '<</Length ' + draw.length + '>>\nstream\n' + draw + '\nendstream\nendobj\n');
    var start = at;
    put('xref\n0 6\n0000000000 65535 f \n' + xref.slice(1).map(function (n) { return ('000000000' + n).slice(-10) + ' 00000 n \n'; }).join('')
      + 'trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n' + start + '\n%%EOF');
    return new Blob(parts, { type: 'application/pdf' });
  }
  function savePdf() {
    if (!M) { toast('먼저 물건표를 만들어 주세요'); return; }
    toast('PDF를 만드는 중…', 4000);
    canvas().then(function (cv) {
      download(pdfBlob(cv), '.pdf');
      toast('PDF를 저장했습니다', 3000);
    }).catch(failed);
  }
  function share() {
    if (!M) { toast('먼저 물건표를 만들어 주세요'); return; }
    if (shareFile) { sendShare(shareFile); return; }
    toast('공유할 이미지를 만드는 중…', 4000);
    pngBlob().then(function (b) {
      shareFile = new File([b], fileName() + '.png', { type: 'image/png' });
      sendShare(shareFile);
    }).catch(failed);
  }
  function sendShare(f) {
    if (!(navigator.share && navigator.canShare && navigator.canShare({ files: [f] }))) {
      download(f, '.png');
      toast('이 브라우저는 바로 공유가 안 돼 이미지로 저장했습니다 — 카톡에 붙여 보내세요', 3800);
      return;
    }
    navigator.share({ files: [f], title: (IT && IT.title) || '물건표' }).catch(function (e) {
      if (e && e.name === 'AbortError') return;          /* 사용자가 공유 창을 닫음 */
      /* 이미지를 만드는 사이 누름이 만료된 폰 — 그림은 준비됐으니 다시 누르면 바로 열린다 */
      toast('이미지가 준비됐습니다 — [공유하기]를 한 번 더 눌러 주세요', 4000);
    });
  }

  /* ---------------- 미리보기 ---------------- */
  function openPv() {
    if (!M) { toast('먼저 물건표를 만들어 주세요'); return; }
    go('pv');
  }
  function paintZoom() {
    if (!M) return;
    var P = G.plan(M, orient);
    var avail = Math.max(240, ($('#pvScroll').clientWidth || 380) - 20);
    var s = (avail / P.W) * zoom;
    var paper = $('#pvStage').firstChild;
    if (!paper) return;
    paper.style.transform = 'scale(' + s + ')';
    $('#pvStage').style.width = Math.round(P.W * s) + 'px';
    $('#pvStage').style.height = Math.round(P.H * s) + 'px';
    $('#pvPct').textContent = Math.round(zoom * 100) + '%';
  }

  /* ---------------- 화면 단계 (401) ----------------
     입력·목록 → 결과 → 미리보기. 단계마다 브라우저 기록을 하나씩 쌓아
     화면의 [← 이전]과 폰의 뒤로가기가 똑같이 한 단계씩만 돌아간다. */
  function go(v) {
    if (!history.state || history.state.kts !== v) history.pushState({ kts: v }, '');
    paint(v);
  }
  function paint(v) {
    if (!IT) v = 'input';
    var from = view;
    view = v;
    pvOpen = v === 'pv';
    $('#pv').hidden = !pvOpen;
    document.body.classList.toggle('v-input', v === 'input' && !!IT);
    $('#entry').classList.toggle('fold', v !== 'input');
    $('#enFold').textContent = v === 'input' ? '접기' : '펼치기';
    if (v === 'input') {
      if (lastIn && IT && lastIn.id === IT.id && !$('#enRaw').value && !entryPhotos.length) {
        $('#enRaw').value = lastIn.text; entryPhotos = lastIn.photos.slice(); paintThumbs();
      }
      paintList();
    }
    if (pvOpen) zoom = 1;
    render();
    if (pvOpen) $('#pvScroll').scrollTop = 0;
    else if (from !== 'pv') window.scrollTo(0, 0);
  }
  function onPop(e) {
    /* 수정 칸·도구 시트가 떠 있으면 그것만 닫고 단계는 그대로 둔다 */
    if (!$('#edov').hidden || !$('#sheet').hidden) {
      if (!$('#edov').hidden) closeEditor();
      closeTools();
      history.pushState({ kts: view }, '');
      return;
    }
    paint((e.state && e.state.kts) || 'input');
  }
  function leave() {
    var t = setTimeout(function () { location.href = '../bizcard/#/list'; }, 500);   /* 돌아갈 화면이 없을 때만 */
    window.addEventListener('pagehide', function () { clearTimeout(t); }, { once: true });
    if (document.referrer.indexOf(location.origin + '/') === 0) history.back();
  }
  function clearEntry() {
    lastIn = null; entryPhotos = []; $('#enRaw').value = ''; paintThumbs();
  }
  function openItem(id) {
    IT = findItem(id);
    if (!IT) { toast('매물을 찾지 못했습니다'); return; }
    LSSet(STATE, id);
    go('result');
    if (IT.addr && (!IT.gb || !IT.gb.char) && !busy) lookup(false);
  }
  function paintList() {
    var l = items().slice(0, 30), box = $('#enList');
    box.hidden = !l.length;
    box.innerHTML = '<b>만든 물건표</b>' + l.map(function (it) {
      return '<button type="button" data-id="' + G.esc(it.id) + '"><span>' + G.esc(it.title || '매물') + '</span><small>' + G.esc(it.addr || '주소 미입력') + '</small></button>';
    }).join('');
    Array.prototype.forEach.call(box.querySelectorAll('button'), function (b) {
      b.addEventListener('click', function () { openItem(b.getAttribute('data-id')); });
    });
  }

  /* ---------------- 입구 (그 자리 1화면) ---------------- */
  var entryPhotos = [];
  function paintThumbs() {
    var box = $('#enThumbs'); if (!box) return;
    box.innerHTML = entryPhotos.map(function (s, i) {
      return '<span class="en-th"><img src="' + s + '" alt=""><i data-i="' + i + '">✕</i><b>' + (i + 1) + '</b></span>';
    }).join('');
    Array.prototype.forEach.call(box.querySelectorAll('i'), function (b) {
      b.addEventListener('click', function () { entryPhotos.splice(+b.getAttribute('data-i'), 1); paintThumbs(); });
    });
    var c = $('#enPhCnt');
    if (c) c.textContent = entryPhotos.length ? ('사진 ' + entryPhotos.length + '장 · 첫 장이 대표컷') : '사진 0장 · 없으면 지적항공도로 마감';
  }
  function bindEntry() {
    var ph = $('#enPhoto');
    if (ph) ph.addEventListener('change', function () {
      var inp = this;
      shrinkAll(inp.files, 6 - entryPhotos.length, function (list) {
        entryPhotos = entryPhotos.concat(list).slice(0, 6);
        paintThumbs();
        try { inp.value = ''; } catch (e) { }
      });
    });
    var go = $('#enGo');
    if (go) go.addEventListener('click', make);
    bindRoadview();
    var fold = $('#enFold');
    if (fold) fold.addEventListener('click', function () {
      var en = $('#entry');
      en.classList.toggle('fold');
      fold.textContent = en.classList.contains('fold') ? '펼치기' : '접기';
    });
  }

  /* 470 마무리(007) — 물건표에도 [로드뷰 바로가기] → 내장 위성·필지 경계 → 사진 칸(6칸) */
  function rvAddr() {
    var raw = (($('#enRaw') && $('#enRaw').value) || '').trim();
    if (raw) {                                                   /* 지금 넣은 문자가 먼저(새 매물) */
      var p = null; if (window.KTS_PARSE && KTS_PARSE.parse) { try { p = KTS_PARSE.parse(raw); } catch (e) { } }
      return (p && p.addr) || raw.split(/\n+/)[0].trim();         /* 주소만 넣은 한 줄 */
    }
    return (IT && IT.addr) || '';                                /* 이미 만든 물건 */
  }
  function bindRoadview() {
    if (!window.KTSRoadview || !$('#rvBtn')) return;
    var rvUpd = KTSRoadview.init({
      btn: $('#rvBtn'), getAddr: rvAddr, maxNote: '6개',
      canAdd: function () { return entryPhotos.length < 6; },
      addPhoto: function (d, nm) {
        if (entryPhotos.length >= 6) { toast('사진은 6장까지입니다'); return; }
        entryPhotos.push(d); paintThumbs();
        toast('로드뷰 캡처를 사진 ' + entryPhotos.length + '칸에 넣었습니다 · ' + nm);
      }
    });
    var raw0 = $('#enRaw'); if (raw0 && rvUpd) raw0.addEventListener('input', rvUpd);   /* 주소 넣으면 버튼이 살아남 */
    window.__ktsRvUpd = rvUpd;
  }

  /* 문자·주소 → 매물 한 건. 4대 공부는 따로 받아 오므로 화면은 먼저 선다. */
  function make() {
    var raw = (($('#enRaw') && $('#enRaw').value) || '').trim();
    var addrIn = (($('#enAddr') && $('#enAddr').value) || '').trim();
    var text = raw || addrIn;
    if (!text) { toast('매물 문자나 주소를 넣어 주세요'); note('매물 문자나 주소를 넣어 주세요', 'warn'); return; }

    /* 뒤로 왔다가 그대로 다시 누르면 같은 물건표를 연다(중복으로 쌓지 않는다) */
    if (lastIn && lastIn.text === text && lastIn.photos.join() === entryPhotos.join() && findItem(lastIn.id)) { openItem(lastIn.id); return; }
    if (busy) return;

    var p = { addr: '', tags: [] };
    if (window.KTS_PARSE) { try { p = KTS_PARSE.parse(text); } catch (e) { } }
    /* 주소만 넣은 경우 — 한 줄이고 매물 표지가 없으면 그 줄이 곧 주소 */
    if (!p.addr) {
      var one = text.split(/\n+/).filter(function (x) { return x.trim(); });
      if (one.length === 1) p.addr = one[0].trim();
    }
    if (addrIn) p.addr = addrIn;

    var it = {
      id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      createdAt: Date.now(), starred: false, demo: 0,
      title: p.title || '', addr: p.addr || '', kind: p.kind || '',
      areaM2: p.areaM2 || null, areaP: p.areaP || null, landM2: p.landM2 || null, buildM2: p.buildM2 || null,
      price: p.price || null, deposit: p.deposit || null, monthly: p.monthly || null, loan: p.loan || null,
      interest: p.interest || null, realInvest: p.invest || null, zone: p.zone || '', sender: p.sender || '',
      tags: p.tags || [], hosil: p.hosil || [], raw: text,
      photos: entryPhotos.slice(0, 6), lat: null, lon: null, gb: null, gbSt: 'none'
    };

    /* 391·397 — 문자 속 임대차 줄을 표준 파서로 골라 층별 표와 합계를 채운다.
       leaseText 가 비어도 raw 로 같은 일을 한다(파서 통일) */
    var lines = (window.KTS_PARSE && KTS_PARSE.leaseLines) ? KTS_PARSE.leaseLines(text) : [];
    var T = (lines.length && window.KTS_PARSE && KTS_PARSE.lease) ? KTS_PARSE.lease(lines.join('\n')) : null;
    if (T && T.rows.length) {
      it.leaseText = lines.join('\n');
      it.deposit = Math.round(T.sumDep * 1e4) || null;
      it.monthly = Math.round(T.sumRent * 1e4) || null;
      it.realInvest = null;
    } else if (p.lease && p.lease.length) {
      it.leases = p.lease;
    }

    IT = it; saveItem(); LSSet(STATE, IT.id);
    lastIn = { id: it.id, text: text, photos: entryPhotos };
    entryPhotos = []; paintThumbs();
    if (($('#enRaw') || {}).value) $('#enRaw').value = '';
    if ((window.innerWidth || 390) < 620) setOrient('port');
    go('result');
    toast('물건표를 세웠습니다 — 4대 공부를 채우는 중…', 3200);
    note('주소로 좌표·4대 공부를 받는 중…');
    setTimeout(function () { try { $('#stage').scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { } }, 80);

    lookup(false).then(function (ok) {
      if (ok) note('완성됐습니다 — 글자를 톡 누르면 그 자리에서 고칩니다. 위 칸을 펼치면 다음 매물도 바로 만듭니다.', 'ok');
    });
  }

  /* ---------------- 4대 공부 (카카오 좌표 + 공공데이터 · 브이월드 2중화) ---------------- */
  function lookup(force) {
    if (!IT || !IT.addr) { note('주소를 먼저 넣어 주세요', 'warn'); return Promise.resolve(false); }
    var GB = window.KTS_GB2 || window.KTS_GB;
    if (!GB || !GB.lookup) return Promise.resolve(false);
    busy = true;
    var it = IT;                                       /* 받는 동안 다른 물건표로 옮겨도 섞이지 않게 */
    var btn = $('#enGo'); if (btn) btn.disabled = true;
    note('4대 공부·좌표를 받는 중… (브이월드가 느리면 좌표·건축물대장부터 먼저 채웁니다)');
    var cached = (!force && IT.lat && IT.lon) ? { lat: IT.lat, lon: IT.lon } : null;
    return GB.lookup(it.addr, cached, { hosil: it.hosil || [], pnu: it.pnu || '', cache: !force })
      .then(function (gb) {
        if (gb) {
          if (IT && IT.id === it.id) it = IT;
          it.gb = gb; it.gbSt = gb.st || 'none';
          if (gb.lat) it.lat = gb.lat;
          if (gb.lon) it.lon = gb.lon;
          if (gb.pnu) it.pnu = gb.pnu;
          if (gb.map) it.map = gb.map;
          if (gb.cad) it.cad = gb.cad;
          if (gb.jijukAir) it.jijukAir = gb.jijukAir;
          if (gb.exposM2) it.exposM2 = gb.exposM2;
          if (gb.hosil && gb.hosil.length) it.hosil = gb.hosil;
          if (!it.kind && gb.char && gb.char.lndcgrCodeNm) it.kind = gb.char.lndcgrCodeNm;
          if (!it.title) {
            var bn = (gb.bld && gb.bld.items && gb.bld.items[0] && String(gb.bld.items[0].bldNm || '').trim()) || '';
            if (bn) it.title = bn;
            else if (gb.char && gb.char.lndcgrCodeNm) it.title = (String(gb.addr || it.addr).split(' ').slice(-2).join(' ') || '') + ' ' + gb.char.lndcgrCodeNm;
          }
          saveItem(it);
          if (!IT || IT.id !== it.id) return false;
          redraw();
          if (gb.st !== 'OK' || !$('#entry') || $('#entry').classList.contains('fold')) {
            toast(gb.st === 'OK' ? '4대 공부·권리분석까지 채웠습니다' : '일부 칸은 정부 서버 점검 중입니다 — 나머지는 그대로 완성됐습니다', 3000);
          }
          note(gb.st === 'OK' ? '4대 공부·지적항공도를 채웠습니다.'
            : (gb.st === 'PARTIAL' ? '좌표와 건축물대장은 채웠습니다 — 브이월드(토지대장·공시지가·이용계획)가 응답하지 않아 그 칸은 「정부 서버 일시 점검 중」으로 남겼습니다. [⋯] → 「4대 공부 다시 받기」로 다시 시도할 수 있습니다.'
              : '주소는 읽었지만 대장 정보가 비어 있습니다.'), gb.st === 'OK' ? 'ok' : 'warn');
          return gb.st !== 'NOT_FOUND';
        }
        note('주소를 읽지 못했습니다 — 지번(예: 신하리 162-9)까지 넣어 주세요', 'warn');
        return false;
      }).catch(function () { note('4대 공부를 받지 못했습니다 — 잠시 뒤 [⋯] → 「4대 공부 다시 받기」', 'warn'); return false; })
      .then(function (ok) { busy = false; if (btn) btn.disabled = false; return ok; });
  }

  /* ---------------- 도구 시트 ---------------- */
  function openTools() {
    if (!IT) { toast('먼저 물건표를 만들어 주세요'); return; }
    var b = $('#shBody');
    var h = '';
    /* 410 — 가독성: 글자 크기를 한 번에 키우거나 줄인다(저장본도 같은 배율) */
    var tsc = G.textScale ? G.textScale() : 1;
    h += '<div class="grp"><b>글자 크기 · 가독성 (410)</b><div class="row">'
      + '<button class="btn sm' + (tsc < 1.06 ? ' main' : '') + '" data-ts="1">보통</button>'
      + '<button class="btn sm' + (tsc >= 1.06 && tsc < 1.18 ? ' main' : '') + '" data-ts="1.12">크게</button>'
      + '<button class="btn sm' + (tsc >= 1.18 ? ' main' : '') + '" data-ts="1.24">아주 크게</button>'
      + '</div><p class="note">아이콘도 같이 커지고 또렷해집니다. 화면·이미지 저장·PDF가 모두 같은 크기로 나옵니다.</p></div>';
    h += '<div class="grp"><b>사진 (0~6장 · 앞의 1장이 대표)</b><div class="row">'
      + '<label class="btn sm file">사진 넣기<input type="file" id="tPhoto" accept="image/*" multiple></label>'
      + ((IT.photos && IT.photos.length) ? '<button class="btn sm" id="tPhotoClear">사진 비우기</button>' : '')
      + '</div><p class="note">올린 사진은 여백 없이 칸을 꽉 채웁니다(비율이 다르면 가장자리만 살짝 잘립니다). 0장이면 지적항공도 + 일반지도로 마감합니다.</p></div>';

    h += '<div class="grp"><b>임대차 직접 입력 (382)</b>'
      + '<div class="two">'
      + '<div class="inp"><span>보증금 총액(만원)</span><input id="tDep" type="number" inputmode="numeric" value="' + (IT.deposit ? Math.round(IT.deposit / 1e4) : '') + '"></div>'
      + '<div class="inp"><span>월세 총액(만원)</span><input id="tMon" type="number" inputmode="numeric" value="' + (IT.monthly ? Math.round(IT.monthly / 1e4) : '') + '"></div>'
      + '</div>'
      + '<div class="inp"><span>층별 임대차 (줄바꿈으로 한 줄에 한 실) — 예) 201호 500/35 · 203호 전세 6,000</span>'
      + '<textarea id="tLease" placeholder="1층 상가 500/30 2&#10;201 500/35&#10;203 6000만원 전세&#10;지하(옷공장) 보-천만월-100만">' + G.esc(fieldOf('lease')) + '</textarea></div>'
      + '<div class="row"><button class="btn sm main" id="tLeaseSave">임대차 저장</button></div>'
      + '<p class="note">층별 표가 없어도 보증금·월세 총액만 있으면 03 에 반드시 표시됩니다.</p></div>';

    h += '<div class="grp"><b>가격 · 융자 · 이자</b><div class="two">'
      + '<div class="inp"><span>매매가(만원)</span><input id="tSale" type="number" inputmode="numeric" value="' + (IT.price ? Math.round(IT.price / 1e4) : '') + '"></div>'
      + '<div class="inp"><span>융자 승계(만원)</span><input id="tLoan" type="number" inputmode="numeric" value="' + (IT.loan ? Math.round(IT.loan / 1e4) : '') + '"></div>'
      + '<div class="inp"><span>이자(만원/월) — 비우면 융자 연 4.5% 추정</span><input id="tInt" type="number" inputmode="numeric" value="' + (IT.interest ? Math.round(IT.interest / 1e4) : '') + '"></div>'
      + '</div><p class="note">권리분석의 부채비율·실투자금·월 순수익이 이 값으로 다시 계산됩니다.</p></div>';

    h += '<div class="grp"><b>4대 공부 · 위치 그림 (374·392)</b><div class="row">'
      + '<button class="btn sm" id="tGongbu">4대 공부 다시 받기</button>'
      + '<button class="btn sm" id="tCad">지적도 다시 받기</button>'
      + '<button class="btn sm" id="tSat">위성사진 다시 받기</button></div>'
      + '<p class="note">' + (IT.gb && IT.gb.char ? ('지금 ' + G.esc(IT.gb.char.lndcgrCodeNm || '토지') + ' · ' + G.esc((IT.gb.char.lndpclAr || '') + '㎡')) : '아직 4대 공부를 받지 않았습니다') + '</p></div>';

    var list = items();
    if (list.length) {
      h += '<div class="grp"><b>매물장에서 가져오기</b><div class="inp"><select id="tItem"><option value="">— 매물 고르기 —</option>';
      list.forEach(function (it) {
        h += '<option value="' + G.esc(it.id) + '"' + (it.id === IT.id ? ' selected' : '') + '>' + G.esc((it.title || '매물') + ' · ' + (it.addr || '')) + '</option>';
      });
      h += '</select></div></div>';
    }

    h += '<div class="grp"><div class="row"><button class="btn sm" id="tNew">새 매물 (문자·주소)</button></div></div>';
    b.innerHTML = h;

    /* 410 — 글자 크기 버튼 */
    Array.prototype.forEach.call(b.querySelectorAll('[data-ts]'), function (btn) {
      btn.addEventListener('click', function () {
        var z = parseFloat(btn.getAttribute('data-ts')) || 1;
        if (G.setTextScale) G.setTextScale(z);
        LSSet('kts_poster_textsize', z);
        redraw(); openTools();
        toast('글자 크기 ' + (z < 1.06 ? '보통' : z < 1.18 ? '크게' : '아주 크게') + '로 바꿨습니다');
      });
    });

    var tp = $('#tPhoto');
    if (tp) tp.addEventListener('change', function () { addPhotos(this.files); });
    var pc = $('#tPhotoClear');
    if (pc) pc.addEventListener('click', function () { IT.photos = []; saveItem(); redraw(); openTools(); });
    var sv = $('#tLeaseSave');
    if (sv) sv.addEventListener('click', function () {
      var d = parseFloat(($('#tDep').value || '').replace(/[^\d.]/g, ''));
      var m = parseFloat(($('#tMon').value || '').replace(/[^\d.]/g, ''));
      var txt = $('#tLease').value;
      IT.leaseText = txt;
      delete IT.leases;
      var T = (window.KTS_PARSE && KTS_PARSE.lease) ? KTS_PARSE.lease(txt) : null;
      IT.deposit = isFinite(d) && d > 0 ? Math.round(d) * 1e4 : null;
      IT.monthly = isFinite(m) && m > 0 ? Math.round(m) * 1e4 : null;
      if (T && T.rows.length) { IT.deposit = Math.round(T.sumDep * 1e4) || IT.deposit; IT.monthly = Math.round(T.sumRent * 1e4) || IT.monthly; }
      IT.realInvest = null;
      saveItem(); redraw(); toast('임대차를 저장했습니다 — 02·03·04에 바로 반영됐습니다', 3000); openTools();
    });
    ['tSale', 'tLoan', 'tInt'].forEach(function (id) {
      var el = $('#' + id);
      if (!el) return;
      el.addEventListener('change', function () {
        var n = parseFloat(el.value);
        var v = isFinite(n) && n > 0 ? Math.round(n) * 1e4 : null;
        if (id === 'tSale') IT.price = v;
        if (id === 'tLoan') IT.loan = v;
        if (id === 'tInt') IT.interest = v;
        IT.realInvest = null;
        saveItem(); redraw();
      });
    });
    var gbBtn = $('#tGongbu');
    if (gbBtn) gbBtn.addEventListener('click', function () { closeTools(); lookup(true); });
    var cadB = $('#tCad');
    if (cadB) cadB.addEventListener('click', function () {
      if (!IT.lat || !IT.lon) { toast('주소로 좌표를 먼저 받아 주세요'); return; }
      IT.cad = KTS_GB.cadUrl(IT.lat, IT.lon); IT.map = KTS_GB.mapUrl(IT.lat, IT.lon);
      IT.jijukAir = KTS_GB.jijukAirUrl(IT.lat, IT.lon, 1400, 940, 17);
      saveItem(); redraw(); toast('지적도·지적항공도를 다시 받았습니다');
    });
    var satB = $('#tSat');
    if (satB) satB.addEventListener('click', function () {
      if (!IT.lat || !IT.lon) { toast('주소로 좌표를 먼저 받아 주세요'); return; }
      IT.map = KTS_GB.mapUrl(IT.lat, IT.lon);
      saveItem(); redraw(); toast('위성사진을 다시 받았습니다');
    });
    var sel = $('#tItem');
    if (sel) sel.addEventListener('change', function () {
      if (!this.value) return;
      var it = findItem(this.value);
      if (!it) { toast('매물을 찾지 못했습니다'); return; }
      IT = it; LSSet(STATE, IT.id);
      closeTools(); redraw(); toast('매물을 불러왔습니다');
    });
    $('#tNew').addEventListener('click', function () {
      closeTools(); clearEntry(); history.back();      /* 결과 → 입력 단계 */
    });
    $('#sheet').hidden = false;
  }
  function closeTools() { $('#sheet').hidden = true; }
  function addPhotos(files) {
    IT.photos = (IT.photos || []).filter(Boolean);
    var room = 6 - IT.photos.length;
    if (room <= 0 || !(files && files.length)) { toast('사진은 6장까지 넣습니다'); return; }
    shrinkAll(files, room, function (list) {
      IT.photos = IT.photos.concat(list).slice(0, 6);
      saveItem(); redraw(); openTools();
      toast('사진을 넣었습니다 — ' + IT.photos.length + '장 배치로 자동 정리됐습니다');
    });
  }

  /* ---------------- 시작 ---------------- */
  function setOrient(o) {
    orient = o === 'port' ? 'port' : 'land';
    Array.prototype.forEach.call(document.querySelectorAll('#oswitch button'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-o') === orient);
    });
    LSSet('kts_poster_orient', orient);
    redraw();
  }
  function boot() {
    /* 487 — /realty/ 1초 정리기에서 [물건 포스터]로 넘어온 매물을 그 자리에서 바로 물건표로 만든다 */
    var HAND = null;
    try { HAND = JSON.parse(sessionStorage.getItem('kts_poster_hand') || 'null'); if (HAND) sessionStorage.removeItem('kts_poster_hand'); } catch (e) { }
    /* 388 — bizcard 는 ?item=, 매물장은 ?id= 로 연다 — 둘 다 받는다 */
    var guest = guestBoot();
    if (!guest && qs('m')) toast('링크가 잘렸거나 올바르지 않아요 — 보내 주신 분께 다시 받아 주세요', 6000);
    var id = guest ? '' : qs('id') || qs('item');
    var L = items();
    if (!guest) IT = qs('m') ? null : id ? findItem(id) : null;
    if (id && !IT) toast('넘어온 매물을 이 기기에서 찾지 못했습니다 — 아래에 새로 만들어 주세요', 4200);
    if (!IT && !qs('m')) {
      var last = LS(STATE, '');
      IT = last ? findItem(last) : null;
    }
    if (!IT && !qs('m')) {
      var star = L.filter(function (x) { return x.starred; });
      IT = star[0] || null;
    }

    orient = LS('kts_poster_orient', (window.innerWidth || 390) < 620 ? 'port' : 'land');
    /* 410 — 지난번에 고른 글자 크기를 그대로 복원 */
    if (G.setTextScale) G.setTextScale(LS('kts_poster_textsize', 1));
    bindEntry();
    setOrient(orient);
    if (HAND && (HAND.raw || HAND.address)) {
      var txt = String(HAND.raw || '').trim();
      if (!txt) {
        txt = [HAND.address, HAND.title, HAND.price && HAND.price.note].filter(Boolean).join('\n');
      }
      if (txt && $('#enRaw')) {
        $('#enRaw').value = txt;
        setTimeout(function () { var g = $('#enGo'); if (g && !g.disabled) g.click(); }, 80);
      }
    }
    if (IT && !guest) {
      LSSet(STATE, IT.id);
      /* 주소는 있는데 4대 공부가 비어 있으면 조용히 한 번 채운다 */
      if (IT.addr && (!IT.gb || !IT.gb.char)) setTimeout(function () { lookup(false); }, 500);
    }

    $('#btnBack').addEventListener('click', function () {
      if (view === 'input') leave(); else history.back();
    });
    Array.prototype.forEach.call(document.querySelectorAll('#oswitch button'), function (b) {
      b.addEventListener('click', function () { setOrient(b.getAttribute('data-o')); });
    });
    $('#btnPv').addEventListener('click', openPv);
    $('#btnTools').addEventListener('click', openTools);
    $('#shX').addEventListener('click', closeTools);
    $('#sheet').addEventListener('click', function (e) { if (e.target === this) closeTools(); });
    $('#pvClose').addEventListener('click', function () { history.back(); });
    $('#pvIn').addEventListener('click', function () { zoom = Math.min(3, zoom + 0.2); paintZoom(); });
    $('#pvOut').addEventListener('click', function () { zoom = Math.max(0.5, zoom - 0.2); paintZoom(); });
    $('#pvFit').addEventListener('click', function () { zoom = 1; paintZoom(); });
    [['Png', savePng], ['Pdf', savePdf], ['Share', share]].forEach(function (a) {
      $('#pv' + a[0]).addEventListener('click', a[1]);
      $('#ac' + a[0]).addEventListener('click', a[1]);
    });
    $('#enClear').addEventListener('click', clearEntry);
    window.addEventListener('popstate', onPop);
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (!$('#edov').hidden) { $('#edta').blur(); return; }
      if (!$('#sheet').hidden) closeTools();
      else if (pvOpen) history.back();
    });
    window.addEventListener('resize', function () {
      clearTimeout(boot._rz);
      boot._rz = setTimeout(function () { redraw(); if (pvOpen) paintZoom(); }, 180);
    });
    var pinch = { d0: 0, z0: 1 };
    var sc = $('#pvScroll');
    sc.addEventListener('touchstart', function (e) {
      if (e.touches.length === 2) {
        pinch.d0 = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        pinch.z0 = zoom;
      }
    }, { passive: true });
    sc.addEventListener('touchmove', function (e) {
      if (e.touches.length === 2 && pinch.d0 > 0) {
        var d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        zoom = Math.max(0.5, Math.min(3, pinch.z0 * d / pinch.d0));
        paintZoom();
        e.preventDefault();
      }
    }, { passive: false });

    paintThumbs();
    /* 새로 들어온 화면이면 결과 아래에 「입력」 단계를 깔아 둔다 — 뒤로가 쇼룸으로 튕기지 않는다(401) */
    var st = history.state && history.state.kts;
    if (!st) {
      history.replaceState({ kts: 'input' }, '');
      if (IT) history.pushState({ kts: 'result' }, '');
      st = IT ? 'result' : 'input';
    }
    paint(st);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
