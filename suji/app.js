/* 수지분석 화면 조립 (021) */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s) }, C = KTS_SUJI, V = KTS_SUJI_VIEW, F = C.F, esc = V.esc, KEY = 'kts_suji_last';
  var FLD = ['site', 'zone', 'land', 'landP', 'units', 'price', 'far', 'bcr', 'build', 'ind', 'sell', 'pf', 'rate', 'months', 'rentM', 'acq', 'reg', 'vat', 'floors'], B = null, P = null, AI = null, SEQ = 0;
  function msg(t) { var m = $('#msg'); m.textContent = t || ''; m.className = t ? 'on' : '' }
  /* 세부 항목 칸 만들기 */
  var GN = { land: '토지비', ind: '간접공사비', sale: '분양비', tax: '공과·분담금', etc: '기타 사업추진비', fin: '금융비용' }, last = '';
  $('#items').innerHTML = C.ITEMS.map(function (x) { var h = last !== x[2] ? '<h4>' + GN[x[2]] + '</h4>' : ''; last = x[2]; return h + '<label>' + x[1] + '<input type="text" inputmode="numeric" data-it="' + x[0] + '" placeholder="천원"></label>' }).join('');
  $('#types').innerHTML = [0, 1, 2, 3].map(function (i) { return '<div class="ty" data-ty="' + i + '"><input type="text" data-f="name" aria-label="타입 이름" placeholder="' + ['59A', '84A', '84B', '상가'][i] + '"><input type="text" inputmode="decimal" data-f="m2" aria-label="면적 제곱미터" placeholder="㎡"><input type="text" inputmode="numeric" data-f="n" aria-label="세대수" placeholder="세대"><input type="text" inputmode="numeric" data-f="p" aria-label="평단가" placeholder="천원/평"></div>' }).join('');

  function read() {
    var a = { kind: $('#kind').value, items: {}, types: [] };
    FLD.forEach(function (k) { var v = $('#' + k).value.trim(); a[k] = k === 'site' || k === 'zone' ? v : v.replace(/,/g, '') });
    document.querySelectorAll('[data-it]').forEach(function (e) { var v = C.N(e.value); if (v) a.items[e.dataset.it] = v });
    document.querySelectorAll('[data-ty]').forEach(function (e) { var t = {}; e.querySelectorAll('input').forEach(function (i) { t[i.dataset.f] = i.dataset.f === 'name' ? i.value.trim() : C.N(i.value) }); if (t.m2 && t.n) a.types.push(t) });
    return a;
  }
  function write(a) {
    $('#kind').value = a.kind || 'sale';
    FLD.forEach(function (k) { if (a[k] != null) $('#' + k).value = a[k] });
    document.querySelectorAll('[data-it]').forEach(function (e) { e.value = a.items && a.items[e.dataset.it] || '' });
    document.querySelectorAll('[data-ty]').forEach(function (e, i) { var t = a.types && a.types[i] || {}; e.querySelectorAll('input').forEach(function (x) { x.value = t[x.dataset.f] || '' }) });
    kind();
  }
  function kind() { var r = $('#kind').value === 'rent'; $('#priceL').textContent = r ? '임대료 (천원/평·월)' : '분양가 (천원/평)'; $('#rentB').style.display = r ? '' : 'none' }
  function draw(scroll) {
    var a = read(), m = C.miss(a); kind();
    if (m.length) { B = null; $('#out').className = ''; if (scroll) { msg('빈칸을 채워 주세요: ' + m.join(' · ')); var f = { '대지면적': '#land', '토지 평단가': '#landP', '세대수': '#units' }[m[0]] || '#price'; $(f).focus() } return false }
    msg(''); B = C.full(a); var t = V.tables(B);
    $('#kP').textContent = F(B.profit) + '천원'; $('#kP').className = 'k ' + B.tone; $('#kM').textContent = '매출액 대비 ' + B.margin.toFixed(1) + '%'; $('#kR').textContent = F(B.revTot); $('#kC').textContent = F(B.cost);
    $('#ov').innerHTML = V.overview(B); $('#rv').innerHTML = t.rev; $('#ex').innerHTML = t.exp; $('#sn').innerHTML = V.sens(B);
    var w = []; if (P && P.slope && P.slope.over15 >= 30) w.push('경사 15° 초과 ' + Math.round(P.slope.over15) + '% — 절·성토·옹벽·배수 토목비를 직접공사비에 별도 반영하세요.');
    if (P && /맹지/.test(P.roadSide || '')) w.push('도로접면이 「맹지」입니다 — 진입도로 확보 비용이 빠져 있습니다.');
    if (B.blank) w.push('금액을 넣지 않은 항목 ' + B.blank + '개는 0으로 계산했습니다. 해당하는 것은 [세부 항목]에 넣어 주세요.');
    if (!C.N(B.a.pf)) w.push('PF 금액이 없어 이자가 빠져 있습니다.');
    w.push('부가세 ' + B.a.vat + '%는 표준 양식 기본값입니다. 일반 세율은 10%이고 국민주택 규모 등은 면세일 수 있으니 세무사와 확인하세요.');
    $('#warn').innerHTML = w.map(function (x) { return '<li>' + esc(x) + '</li>' }).join('');
    $('#out').className = 'on'; if (AI) { AI = null; $('#ai').innerHTML = '<p class="note">숫자가 바뀌어 해설을 지웠습니다.</p>' }
    $('#aiGo').style.display = ''; save(); if (scroll) $('#out').scrollIntoView({ behavior: 'smooth', block: 'start' }); return true;
  }
  function slimP() { return P && P.st === 'OK' ? { st: 'OK', short: P.short, jimok: P.jimok, jiga: P.jiga, jigaYear: P.jigaYear, roadSide: P.roadSide, slope: P.slope ? { over15: P.slope.over15, mean: P.slope.mean } : null } : null }
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify({ a: read(), P: slimP(), ai: AI })) } catch (e) { } }

  /* 지번으로 채우기 — rights/parcel.js 한 벌을 같이 쓴다 */
  function parcelLine() {
    if (!P) return; var s = [P.short, P.jimok, P.jiga ? '공시지가 ' + F(P.jiga) + '원/㎡ (' + P.jigaYear + '년 기준 · 시세 아님)' : '', P.slope ? '평균 경사 ' + P.slope.mean.toFixed(1) + '°' : '', P.roadSide ? '도로접면 ' + P.roadSide : ''].filter(Boolean);
    $('#pc').innerHTML = esc(s.join(' · ')) + ' <a href="/rights/?q=' + encodeURIComponent(P.short) + '">권리분석 보기</a>';
  }
  function fill() {
    var q = $('#q').value, seq = ++SEQ, b = $('#qGo'); msg(''); b.disabled = true; b.textContent = '찾는 중'; $('#pc').textContent = '';
    KTS_RP.find(q).then(function (p) {
      if (seq !== SEQ) return; b.disabled = false; b.textContent = '채우기';
      if (p.st !== 'OK') { P = null; msg({ NOADDR: '지번을 넣어 주세요.', NOJIBUN: '번지까지 넣어 주세요. 예: 조종면 신하리 162', NOT_FOUND: '필지를 찾지 못했습니다. 시·군과 동·리, 번지를 다시 확인해 주세요.' }[p.st] || '지금 조회가 되지 않습니다. 숫자를 직접 넣으셔도 됩니다.'); return }
      P = p; $('#site').value = p.short; if (p.area || p.areaMap) $('#land').value = p.area || p.areaMap;
      var z = C.zoneOf(p.zoneMain); $('#zone').value = p.zoneMain || ''; if (z) { $('#far').value = z.far; $('#bcr').value = z.bcr }
      if (p.jiga) { var v = Math.round(p.jiga * 3.3058 * 1.5 / 1000); $('#landP').value = v; $('#landH').textContent = '공시지가 × 1.5로 넣은 임시값입니다. 실제 매입가로 고쳐 주세요.' }
      $('#farH').textContent = z ? z.name + ' 법정 상한입니다. 시·군 조례가 더 낮을 수 있습니다.' : '';
      parcelLine(); draw(false);
    });
  }
  function used() { try { var o = JSON.parse(localStorage.getItem('kts_suji_ai') || '{}'); return o.d === day() ? o.n || 0 : 0 } catch (e) { return 0 } }
  function day() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() }
  function aiPaint() { if (!AI) return; $('#ai').innerHTML = [['시장', AI.market], ['구조', AI.structure], ['위험', AI.risk]].map(function (x) { return x[1] ? '<h3>' + x[0] + '</h3><p>' + esc(x[1]) + '</p>' : '' }).join('') + '<p class="note">참고용 해설입니다. 법률·세무는 변호사·세무사와 확인하세요.' + (AI.cut ? ' 표에 없는 값이 든 문장 ' + AI.cut + '개는 뺐습니다.' : '') + '</p>'; $('#aiGo').style.display = 'none' }
  $('#aiGo').onclick = function () {
    if (!B) return; if (used() >= 3 && window.KTS_MASTER !== true) { $('#ai').innerHTML = '<p class="note">오늘 무료 해설 3건을 다 썼습니다. 표와 저장은 그대로 쓰실 수 있습니다.</p>'; return }
    var b = B, t = this; t.disabled = true; $('#ai').innerHTML = '<p class="note">해설을 쓰는 중입니다…</p>';
    KTS_SUJI_AI.ask(B, P).then(function (o) { if (b !== B) return; AI = o; try { localStorage.setItem('kts_suji_ai', JSON.stringify({ d: day(), n: used() + 1 })) } catch (e) { } aiPaint(); save() }, function () { if (b === B) $('#ai').innerHTML = '<p class="note">해설을 불러오지 못했습니다. 표는 그대로 쓰실 수 있습니다.</p>' }).then(function () { t.disabled = false });
  };
  function b64(s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }
  function un64(s) { return decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))) }
  function lean(a) { var o = {}; Object.keys(a).forEach(function (k) { var v = a[k]; if (v === '' || String(v) === String(C.DEF[k]) || (typeof v === 'object' && !Object.keys(v).length)) return; o[k] = v }); return o }
  $('#link').onclick = function () {
    var u = location.origin + '/suji/?d=' + b64(JSON.stringify(lean(read()))), t = this;
    function ok() { t.textContent = '복사했습니다'; setTimeout(function () { t.textContent = '링크 복사' }, 2000) }
    function old() { var e = document.createElement('textarea'); e.value = u; document.body.appendChild(e); e.select(); try { document.execCommand('copy'); ok() } catch (x) { msg(u) } e.remove() }
    if (navigator.clipboard) navigator.clipboard.writeText(u).then(ok, old); else old();
  };
  $('#xls').onclick = function () { var t = this, b = B; t.disabled = true; V.excel(b).then(function (r) { var a = document.createElement('a'), u = URL.createObjectURL(r.blob); a.href = u; a.download = V.fileName(b) + '.' + r.ext; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u) }, 30000); if (r.ext === 'csv') msg('엑셀 파일을 만들지 못해 CSV로 저장했습니다. 엑셀에서 그대로 열립니다.'); t.disabled = false }) };
  $('#a4').onclick = function () { save(); location.href = '/suji/print.html' };
  $('#fq').onsubmit = function (e) { e.preventDefault(); fill() };
  $('#f').onsubmit = function (e) { e.preventDefault(); draw(true) };
  $('#f').addEventListener('input', function (e) { if (e.target.id === 'landP') $('#landH').textContent = ''; if (B) draw(false) });
  $('#kind').onchange = function () { kind(); if (B) draw(false) };
  $('#ex0').onclick = function () { write(Object.assign({}, C.DEF, { site: '예시 부지', zone: '제2종일반주거지역', land: 660, landP: 6000, units: 16, price: 14500, far: 200, bcr: 60, build: 6500, pf: 3000000, rate: 7, months: 18 })); P = null; $('#pc').textContent = '예시 숫자입니다. 실제 값으로 바꿔 쓰세요.'; draw(true) };
  write(C.DEF);
  var u = new URLSearchParams(location.search), o = null;
  if (u.get('r')) try { o = JSON.parse(sessionStorage.getItem(KEY)) } catch (e) { }
  if (o && o.a) { P = o.P; write(o.a); parcelLine(); var keep = o.ai; draw(false); AI = keep; aiPaint(); save() }
  else if (u.get('d')) { try { write(Object.assign({}, C.DEF, JSON.parse(un64(u.get('d'))))); draw(false) } catch (e) { msg('링크의 숫자를 읽지 못했습니다. 네 칸을 직접 넣어 주세요.') } }
  else if (u.get('q')) { $('#q').value = u.get('q'); fill() }
  window.__SUJI = function () { return { B: B, P: P, AI: AI } };
})();
