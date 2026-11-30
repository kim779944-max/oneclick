/* ============================================================================
   KTS 법정서식 호출 — 공인중개사법 시행규칙 별지 제14호 · 제15호 · 제20호[Ⅰ] · 제20호의3[Ⅲ]
   원본 HWP를 그대로 찍은 종이 위에, 지금 입력한 4대 공부·계약 내용을 빈칸에 앉힌다.
   · 평소 화면에는 없다 — [법정서식 호출]을 눌렀을 때만 열린다.
   · 값은 손으로 고칠 수 있고, A4 인쇄 · PDF 저장 · 사진(PNG) 저장까지 이 화면에서 끝난다.
   ========================================================================== */
(function (g) {
  'use strict';
  var FORMS = [{"id":"f14","name":"일반중개계약서","pages":[{"pg":1,"img":"f14_1.png","fields":[{"key":"valid.y","page":1,"box":[23.19,37.97,8.53,1.43],"fs":0,"al":"r"},{"key":"valid.m","page":1,"box":[33.34,37.97,4.62,1.43],"fs":0,"al":"r"},{"key":"valid.d","page":1,"box":[39.59,37.97,4.62,1.43],"fs":0,"al":"r"},{"key":"fee.pct","page":1,"box":[49.67,44.39,4.22,1.43],"fs":0,"al":"r"},{"key":"fee.won","page":1,"box":[59.07,44.39,8.89,1.43],"fs":0,"al":"r"},{"key":"date.y","page":1,"box":[64.81,68.88,6.64,1.31],"fs":0,"al":"r"},{"key":"date.m","page":1,"box":[72.92,68.88,4.85,1.31],"fs":0,"al":"r"},{"key":"date.d","page":1,"box":[79.25,68.88,4.85,1.31],"fs":0,"al":"r"},{"key":"a.addr","page":1,"box":[25.05,75.37,29.92,3.53],"fs":0,"al":""},{"key":"a.name","page":1,"box":[63.52,75.37,13.1,3.53],"fs":0,"al":""},{"key":"a.birth","page":1,"box":[25.05,78.91,29.92,3.54],"fs":0,"al":""},{"key":"a.tel","page":1,"box":[63.52,78.91,22.31,3.54],"fs":0,"al":""},{"key":"c.addr","page":1,"box":[25.05,82.45,29.92,3.53],"fs":0,"al":""},{"key":"c.name","page":1,"box":[63.52,82.45,13.1,3.53],"fs":0,"al":""},{"key":"c.office","page":1,"box":[25.05,85.98,29.92,3.53],"fs":0,"al":""},{"key":"c.reg","page":1,"box":[63.52,85.98,22.31,3.53],"fs":0,"al":""},{"key":"c.birth","page":1,"box":[25.05,89.52,29.92,3.54],"fs":0,"al":""},{"key":"c.tel","page":1,"box":[63.52,89.52,22.31,3.54],"fs":0,"al":""}],"marks":[{"key":"chk.sell","page":1,"box":[7.47,14.92,2.52]},{"key":"chk.buy","page":1,"box":[16.11,14.92,2.52]},{"key":"chk.lease","page":1,"box":[27.82,14.92,2.52]},{"key":"chk.rent","page":1,"box":[39.54,14.92,2.52]}]},{"pg":2,"img":"f14_2.png","fields":[{"key":"owner.name","page":2,"box":[22.48,24.91,30.36,2.86],"fs":0,"al":""},{"key":"owner.birth","page":2,"box":[59.69,24.91,26.13,2.86],"fs":0,"al":""},{"key":"owner.addr","page":2,"box":[22.48,27.77,63.35,2.86],"fs":0,"al":""},{"key":"bld.addr","page":2,"box":[28.99,30.64,38.5,2.86],"fs":0,"al":""},{"key":"bld.year","page":2,"box":[73.74,30.64,12.09,2.86],"fs":0,"al":""},{"key":"bld.area","page":2,"box":[27.54,33.5,9.83,2.86],"fs":0,"al":""},{"key":"bld.struct","page":2,"box":[49.62,33.5,17.87,2.86],"fs":0,"al":""},{"key":"bld.use","page":2,"box":[71.01,33.5,14.81,2.86],"fs":0,"al":""},{"key":"land.addr","page":2,"box":[28.99,36.36,38.5,2.86],"fs":0,"al":""},{"key":"land.area","page":2,"box":[27.54,39.22,9.83,2.86],"fs":0,"al":""},{"key":"land.zone","page":2,"box":[50.98,39.22,16.5,2.86],"fs":0,"al":""},{"key":"land.jimok","page":2,"box":[71.69,36.36,14.13,2.86],"fs":0,"al":""},{"key":"land.nowuse","page":2,"box":[74.42,39.22,11.41,2.86],"fs":0,"al":""},{"key":"debt","page":2,"box":[19.22,43.94,73.91,3.8],"fs":0,"al":""},{"key":"right.rel","page":2,"box":[18.65,47.84,67.17,2.86],"fs":0,"al":""},{"key":"right.limit","page":2,"box":[18.65,50.7,67.17,2.88],"fs":0,"al":""},{"key":"ask.price","page":2,"box":[18.65,53.58,67.17,2.86],"fs":0,"al":""},{"key":"etc","page":2,"box":[18.65,56.44,67.17,2.86],"fs":0,"al":""},{"key":"want.kind","page":2,"box":[18.65,68.56,33.71,2.86],"fs":0,"al":""},{"key":"want.price","page":2,"box":[18.65,71.42,33.71,2.86],"fs":0,"al":""},{"key":"want.region","page":2,"box":[18.65,74.29,33.71,2.86],"fs":0,"al":""},{"key":"want.cond","page":2,"box":[18.65,77.15,67.17,2.86],"fs":0,"al":""}],"marks":[{"key":"chk.sell","page":2,"box":[19.16,23.45,1.65]},{"key":"chk.buy","page":2,"box":[19.16,64.24,1.65]},{"key":"chk.lease","page":2,"box":[28.26,23.45,1.65]},{"key":"chk.rent","page":2,"box":[28.26,64.24,1.65]}]}]},{"id":"f15","name":"전속중개계약서","pages":[{"pg":1,"img":"f15_1.png","fields":[{"key":"valid.y","page":1,"box":[27.95,48.59,8.53,1.43],"fs":0,"al":"r"},{"key":"valid.m","page":1,"box":[38.1,48.59,4.62,1.43],"fs":0,"al":"r"},{"key":"valid.d","page":1,"box":[44.35,48.59,4.62,1.43],"fs":0,"al":"r"},{"key":"fee.pct","page":1,"box":[55.27,53.58,2.31,1.43],"fs":0,"al":"r"},{"key":"fee.won","page":1,"box":[62.91,53.58,2.82,1.43],"fs":0,"al":"r"},{"key":"date.y","page":1,"box":[69.57,71.26,6.64,1.31],"fs":0,"al":"r"},{"key":"date.m","page":1,"box":[77.68,71.26,4.85,1.31],"fs":0,"al":"r"},{"key":"date.d","page":1,"box":[84.01,71.26,4.85,1.31],"fs":0,"al":"r"},{"key":"a.addr","page":1,"box":[30.29,75.41,29.45,2.75],"fs":0,"al":""},{"key":"a.name","page":1,"box":[68.28,75.41,13.1,2.75],"fs":0,"al":""},{"key":"a.birth","page":1,"box":[30.29,78.16,29.45,2.75],"fs":0,"al":""},{"key":"a.tel","page":1,"box":[68.28,78.16,22.31,2.75],"fs":0,"al":""},{"key":"c.addr","page":1,"box":[30.29,80.91,29.45,2.75],"fs":0,"al":""},{"key":"c.name","page":1,"box":[68.28,80.91,13.1,2.75],"fs":0,"al":""},{"key":"c.office","page":1,"box":[30.29,83.66,29.45,2.75],"fs":0,"al":""},{"key":"c.reg","page":1,"box":[68.28,83.66,22.31,2.75],"fs":0,"al":""},{"key":"c.birth","page":1,"box":[30.29,86.41,29.45,2.75],"fs":0,"al":""},{"key":"c.tel","page":1,"box":[68.28,86.41,22.31,2.75],"fs":0,"al":""}],"marks":[{"key":"chk.sell","page":1,"box":[12.23,13.74,2.52]},{"key":"chk.buy","page":1,"box":[20.87,13.74,2.52]},{"key":"chk.lease","page":1,"box":[32.58,13.74,2.52]},{"key":"chk.rent","page":1,"box":[44.3,13.74,2.52]}]},{"pg":2,"img":"f15_2.png","fields":[{"key":"owner.name","page":2,"box":[27.24,22.09,33.21,2.86],"fs":0,"al":""},{"key":"owner.birth","page":2,"box":[67.3,22.09,23.28,2.86],"fs":0,"al":""},{"key":"owner.addr","page":2,"box":[27.24,24.95,63.35,2.86],"fs":0,"al":""},{"key":"bld.addr","page":2,"box":[33.75,27.81,38.5,2.86],"fs":0,"al":""},{"key":"bld.year","page":2,"box":[78.5,27.81,12.09,2.86],"fs":0,"al":""},{"key":"bld.area","page":2,"box":[32.98,30.68,9.83,2.86],"fs":0,"al":""},{"key":"bld.struct","page":2,"box":[55.06,30.68,17.19,2.86],"fs":0,"al":""},{"key":"bld.use","page":2,"box":[76.45,30.68,14.13,2.86],"fs":0,"al":""},{"key":"land.addr","page":2,"box":[33.75,33.54,38.5,2.86],"fs":0,"al":""},{"key":"land.area","page":2,"box":[32.98,36.4,9.83,2.86],"fs":0,"al":""},{"key":"land.zone","page":2,"box":[55.74,36.4,16.5,2.86],"fs":0,"al":""},{"key":"land.jimok","page":2,"box":[76.45,33.54,14.13,2.86],"fs":0,"al":""},{"key":"land.nowuse","page":2,"box":[79.18,36.4,11.41,2.86],"fs":0,"al":""},{"key":"debt","page":2,"box":[24.15,41.23,77.27,4.75],"fs":0,"al":""},{"key":"right.rel","page":2,"box":[23.41,45.02,67.17,2.86],"fs":0,"al":""},{"key":"right.limit","page":2,"box":[23.41,47.88,67.17,2.88],"fs":0,"al":""},{"key":"ask.price","page":2,"box":[21.99,51.46,34.92,1.41],"fs":0,"al":"r"},{"key":"etc","page":2,"box":[23.41,53.62,67.17,2.86],"fs":0,"al":""},{"key":"want.kind","page":2,"box":[23.41,65.83,33.71,2.95],"fs":0,"al":""},{"key":"want.price","page":2,"box":[23.41,68.78,33.71,2.95],"fs":0,"al":""},{"key":"want.region","page":2,"box":[23.41,71.73,33.71,2.95],"fs":0,"al":""},{"key":"want.cond","page":2,"box":[23.41,74.67,67.17,2.95],"fs":0,"al":""}],"marks":[{"key":"chk.sell","page":2,"box":[23.92,20.63,1.65]},{"key":"chk.buy","page":2,"box":[23.92,61.42,1.65]},{"key":"chk.lease","page":2,"box":[33.02,20.63,1.65]},{"key":"chk.rent","page":2,"box":[33.02,61.42,1.65]}]}]},{"id":"f20","name":"중개대상물 확인·설명서[Ⅰ] 주거용","pages":[{"pg":1,"img":"f20_1.png","fields":[{"key":"addr","page":1,"box":[40.76,40.48,50.34,2.75],"fs":0,"al":"","mid":1},{"key":"land","page":1,"box":[40.76,43.23,14.02,4.15],"fs":0,"al":"","mid":1},{"key":"jimok","page":1,"box":[54.72,45.3,7.56,1.75],"fs":0,"al":"","mid":1},{"key":"jimokBook","page":1,"box":[74.8,43.23,16.29,2.08],"fs":0,"al":"","mid":1},{"key":"useActual","page":1,"box":[74.8,45.3,16.29,2.08],"fs":0,"al":"","mid":1},{"key":"bldgArea","page":1,"box":[40.76,47.38,21.54,2.08],"fs":0,"al":"","mid":1},{"key":"landShare","page":1,"box":[74.8,47.38,16.29,2.08],"fs":0,"al":"","mid":1},{"key":"builtYear","page":1,"box":[40.76,49.46,14.02,4.15],"fs":0,"al":"","mid":1},{"key":"useBook","page":1,"box":[74.8,49.46,16.29,2.08],"fs":0,"al":"","mid":1},{"key":"useNow","page":1,"box":[74.8,51.53,16.29,2.08],"fs":0,"al":"","mid":1},{"key":"struct","page":1,"box":[40.76,53.61,14.02,3.04],"fs":0,"al":"","mid":1},{"key":"zone","page":1,"box":[39.81,81.85,30.71,2.08],"fs":0,"al":"","mid":1},{"key":"zone2","page":1,"box":[39.81,83.93,30.71,2.08],"fs":0,"al":"","mid":1},{"key":"zone3","page":1,"box":[39.81,86.01,30.71,2.08],"fs":0,"al":"","mid":1}],"marks":[{"key":"chk.house1","page":1,"box":[33.12,13.41,2.02],"mid":1},{"key":"chk.house2","page":1,"box":[47.02,13.41,2.02],"mid":1},{"key":"chk.house3","page":1,"box":[60.93,13.41,2.02],"mid":1},{"key":"chk.deal","page":1,"box":[33.12,15.17,2.02],"mid":1},{"key":"chk.lease","page":1,"box":[41.46,15.17,2.02],"mid":1}]},{"pg":2,"img":"f20_2.png","fields":[],"marks":[]},{"pg":3,"img":"f20_3.png","fields":[],"marks":[]},{"pg":4,"img":"f20_4.png","fields":[{"key":"date.y","page":4,"box":[68.37,33.69,6.64,1.31],"fs":0,"al":"r"},{"key":"date.m","page":4,"box":[76.48,33.69,4.58,1.31],"fs":0,"al":"r"},{"key":"date.d","page":4,"box":[82.54,33.69,4.58,1.31],"fs":0,"al":"r"},{"key":"a.addr","page":4,"box":[30.4,35.98,27.03,4.52],"fs":0,"al":""},{"key":"a.name","page":4,"box":[65.96,35.98,4.76,4.52],"fs":0,"al":""},{"key":"a.birth","page":4,"box":[30.4,40.5,27.03,4.52],"fs":0,"al":""},{"key":"a.tel","page":4,"box":[70.72,40.5,19.55,4.52],"fs":0,"al":""},{"key":"b.addr","page":4,"box":[30.4,45.01,27.03,4.52],"fs":0,"al":""},{"key":"b.name","page":4,"box":[65.96,45.01,4.76,4.52],"fs":0,"al":""},{"key":"b.birth","page":4,"box":[30.4,49.53,27.03,4.52],"fs":0,"al":""},{"key":"b.tel","page":4,"box":[70.72,49.53,19.55,4.52],"fs":0,"al":""},{"key":"c.reg","page":4,"box":[30.4,54.05,27.03,4.58],"fs":0,"al":""},{"key":"c.name","page":4,"box":[70.72,54.05,19.55,4.58],"fs":0,"al":""},{"key":"c.office","page":4,"box":[30.4,58.63,27.03,4.58],"fs":0,"al":""},{"key":"c.sub","page":4,"box":[70.72,58.63,19.55,4.58],"fs":0,"al":""},{"key":"c.addr","page":4,"box":[30.4,63.21,27.03,4.58],"fs":0,"al":""},{"key":"c.tel","page":4,"box":[70.72,63.21,19.55,4.58],"fs":0,"al":""}],"marks":[]}]},{"id":"f203","name":"중개대상물 확인·설명서[Ⅲ] 토지","pages":[{"pg":1,"img":"f203_1.png","fields":[{"key":"addr","page":1,"box":[32.93,34.65,55.28,2.05],"mid":1,"fs":0,"al":""},{"key":"land","page":1,"box":[32.93,39.55,18.58,1.84],"mid":1,"fs":0,"al":""},{"key":"jimok","page":1,"box":[51.45,39.55,6.89,1.84],"mid":1,"fs":0,"al":""},{"key":"zone","page":1,"box":[32.93,54.0,35.01,1.8],"mid":1,"fs":0,"al":""},{"key":"dealPrice","page":1,"box":[38.2,82.7,50.0,1.8],"mid":1,"fs":0,"al":""}],"marks":[{"key":"chk.deal","page":1,"box":[34.74,9.89,2.02]},{"key":"chk.lease","page":1,"box":[53.02,9.89,2.02]}]},{"pg":2,"img":"f203_2.png","fields":[],"marks":[]}]}];
  var BASE = (function () {
    var s = (document.currentScript && document.currentScript.src) || '';
    if (!s) { var a = document.querySelectorAll('script[src*="legal.js"]'); s = a.length ? a[a.length - 1].src : ''; }
    return s ? s.replace(/[^/]*$/, '') : '';
  })();

  var LABEL = {
    'valid.y': '유효기간 년', 'valid.m': '유효기간 월', 'valid.d': '유효기간 일',
    'fee.pct': '중개보수 요율(%)', 'fee.won': '중개보수 금액(원)',
    'date.y': '작성일 년', 'date.m': '작성일 월', 'date.d': '작성일 일',
    'a.addr': '중개의뢰인(갑) 주소', 'a.name': '중개의뢰인(갑) 성명', 'a.birth': '중개의뢰인(갑) 생년월일', 'a.tel': '중개의뢰인(갑) 전화',
    'b.addr': '매수인(임차인) 주소', 'b.name': '매수인(임차인) 성명', 'b.birth': '매수인(임차인) 생년월일', 'b.tel': '매수인(임차인) 전화',
    'c.addr': '중개사무소 주소', 'c.name': '중개사 대표 성명', 'c.office': '중개사무소 명칭', 'c.reg': '중개사무소 등록번호',
    'c.birth': '중개사 대표 생년월일', 'c.tel': '중개사무소 전화', 'c.sub': '소속공인중개사',
    'owner.name': '소유자 성명', 'owner.birth': '소유자 생년월일', 'owner.addr': '소유자 주소',
    'bld.addr': '건축물 소재지', 'bld.year': '건축연도', 'bld.area': '건축물 면적(㎡)', 'bld.struct': '건축물 구조', 'bld.use': '건축물 용도',
    'land.addr': '토지 소재지', 'land.area': '토지 면적(㎡)', 'land.zone': '지역·지구', 'land.jimok': '지목', 'land.nowuse': '현재 용도',
    'addr': '소재지', 'land': '면적(㎡)', 'jimok': '지목', 'jimokBook': '공부상 지목', 'useActual': '실제 이용 상태',
    'bldgArea': '전용면적(㎡)', 'landShare': '대지지분(㎡)', 'builtYear': '준공(증개축)년도',
    'useBook': '건축물대장상 용도', 'useNow': '실제 용도', 'struct': '구조',
    'zone': '용도지역', 'zone2': '용도지구', 'zone3': '용도구역', 'dealPrice': '거래예정금액',
    'debt': '은행융자·권리금·보증금·월세 등', 'right.rel': '권리관계', 'right.limit': '거래규제 및 공법상 제한사항',
    'ask.price': '중개의뢰 금액', 'etc': '그 밖의 사항',
    'want.kind': '희망물건의 종류', 'want.price': '취득 희망가격', 'want.region': '희망 지역', 'want.cond': '그 밖의 희망조건'
  };
  var MONEY = { 'fee.won': 1, 'ask.price': 1, 'want.price': 1, 'dealPrice': 1 };

  var S = { form: 0, vals: {}, root: null, editing: '' };

  function $(s, r) { return (r || document).querySelector(s); }
  function toast(m) { try { if (typeof window.toast === 'function') return window.toast(m); } catch (e) {} }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function money(v) { var n = +String(v == null ? '' : v).replace(/[^\d]/g, ''); return n ? n.toLocaleString('ko-KR') : ''; }
  function show(key) {
    var v = S.vals[key];
    if (v == null || String(v).trim() === '') return '';
    if (MONEY[key]) { var m = money(v); return m || String(v); }
    return String(v);
  }

  function form() { return FORMS[S.form]; }

  /* ---------------- 화면 ---------------- */
  function build() {
    var d = el('div', 'ktsl');
    d.innerHTML =
      '<div class="ktsl-hd"><b>법정서식</b><em>공인중개사법 시행규칙 별지</em><button type="button" class="ktsl-zoom" data-ktsl-zoom="1">확대</button><button type="button" class="ktsl-x" data-ktsl-x="1" aria-label="닫기">✕</button></div>'
      + '<div class="ktsl-duo" id="ktslDuo"></div>'
      + '<div class="ktsl-tabs" id="ktslTabs"></div>'
      + '<div class="ktsl-body" id="ktslBody"></div>'
      + '<div class="ktsl-ft">'
      + '<button type="button" class="k1" data-ktsl-fill="1">✎ 빈칸 채우기</button>'
      + '<button type="button" class="k2" data-ktsl-print="1">A4 인쇄 · PDF</button>'
      + '<button type="button" class="k3" data-ktsl-png="1">사진(PNG)</button>'
      + '</div>'
      + '<div class="ktsl-edit" id="ktslEdit" hidden><label id="ktslEditL"></label>'
      + '<div class="row"><input id="ktslEditI" autocomplete="off"><button type="button" data-ktsl-ok="1">넣기</button></div></div>'
      + '<div class="ktsl-fill" id="ktslFill" hidden><div class="ktsl-fillhd"><b id="ktslFillT">빈칸 채우기</b><button type="button" data-ktsl-fx="1">닫기</button></div><div id="ktslFillList"></div></div>';
    document.body.appendChild(d);
    S.root = d;
    d.addEventListener('click', onClick);
    return d;
  }

  function css() {
    if (document.getElementById('ktslCss')) return;
    var st = el('style'); st.id = 'ktslCss';
    st.textContent = [
      '.ktsl{position:fixed;inset:0;z-index:9000;background:#0A1128;color:#F3F6FA;display:flex;flex-direction:column;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif}',
      '.ktsl-hd{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid #26375F;background:#0E1B3A}',
      '.ktsl-hd b{font-size:16px;font-weight:900;letter-spacing:-.5px}',
      '.ktsl-hd em{font-style:normal;font-size:10.5px;color:#9FB0C8;font-weight:700}',
      '.ktsl-x{margin-left:auto;font-size:18px;color:#F3F6FA;background:none;border:0;padding:4px 6px}',
      '.ktsl-tabs{display:flex;gap:6px;overflow-x:auto;padding:8px 12px;border-bottom:1px solid #1D2C4C;background:#0C1730}',
      '.ktsl-tabs button{flex:0 0 auto;font-size:12px;font-weight:900;color:#C9D6E6;border:1px solid #2E4370;background:#0F1B33;border-radius:999px;padding:7px 11px;white-space:nowrap}',
      '.ktsl-tabs button.on{background:#FF6B00;border-color:#FF6B00;color:#0A1224}',
      '.ktsl-body{flex:1;overflow:auto;padding:10px 8px 120px;background:#0B1729}',
      '.kpage{position:relative;max-width:820px;margin:0 auto 12px;background:#fff;box-shadow:0 2px 12px rgba(0,0,0,.45)}',
      '.kpage img{display:block;width:100%;height:auto}',
      '.kv{position:absolute;font-weight:700;color:#0B1A3A;line-height:1;white-space:nowrap;overflow:hidden;display:flex;align-items:flex-end;padding-bottom:2px}',
      '.kv i{font-style:normal;display:block;width:100%;overflow:hidden;text-overflow:clip}',
      '.kv.tap{outline:none;background:transparent}',
      '.kv.tap:active{outline:1px dashed rgba(255,107,0,.9);background:rgba(255,107,0,.12)}',
      '.km{position:absolute;font-weight:900;color:#0B3D91;display:flex;align-items:center;justify-content:center}',
      '.kpg{position:absolute;right:0;top:0;background:rgba(10,17,40,.52);color:#fff;font-size:9px;font-weight:800;padding:2px 6px;border-radius:0 0 0 6px}',
      '.ktsl-body.zz .kpage{max-width:none;width:780px}',
      '.ktsl-zoom{margin-left:auto;font-size:11px;font-weight:900;color:#FFC08A;border:1px solid #2E4370;background:#0F1B33;border-radius:8px;padding:6px 9px}',
      '.ktsl-ft{position:absolute;left:0;right:0;bottom:0;display:flex;gap:6px;padding:9px 10px;background:rgba(10,17,40,.98);border-top:1px solid #26375F}',
      '.ktsl-ft button{flex:1;font-size:12.5px;font-weight:900;border-radius:10px;padding:12px 4px;border:1px solid #2E4370;background:#0F1B33;color:#F3F6FA}',
      '.ktsl-ft .k2{background:#FF6B00;border-color:#FF6B00;color:#0A1224;flex:1.3}',
      '.ktsl-edit{position:absolute;left:0;right:0;bottom:64px;background:#0F1B33;border-top:1px solid #2E4370;padding:10px 12px}',
      '.ktsl-edit label{display:block;font-size:11px;font-weight:900;color:#FFC08A;margin-bottom:6px}',
      '.ktsl-edit .row{display:flex;gap:6px}',
      '.ktsl-edit input{flex:1;background:#0B1729;border:1px solid #2E4370;border-radius:8px;color:#F3F6FA;padding:10px;font-size:14px}',
      '.ktsl-edit button{background:#FF6B00;color:#0A1224;font-weight:900;border:0;border-radius:8px;padding:0 14px}',
      '.ktsl-fill{position:absolute;inset:44px 0 56px;background:#0B1729;overflow:auto;padding:12px 12px 30px}',
      '.ktsl-fillhd{display:flex;align-items:center;gap:8px;margin-bottom:8px}',
      '.ktsl-fillhd b{font-size:14px;font-weight:900}.ktsl-fillhd button{margin-left:auto;background:#22335A;color:#F3F6FA;border:0;border-radius:8px;padding:6px 10px;font-size:12px;font-weight:800}',
      '.kfl{display:grid;grid-template-columns:1fr;gap:4px;padding:8px 0;border-bottom:1px solid #1D2C4C}',
      '.kfl label{font-size:11.5px;font-weight:800;color:#C9D6E6}',
      '.kfl input{background:#0F1B33;border:1px solid #2E4370;border-radius:8px;color:#F3F6FA;padding:9px 10px;font-size:14px}',
      '.kfl.chk{grid-template-columns:1fr auto;align-items:center}',
      '.kfl.chk input{width:22px;height:22px}',
      '.ktsl-duo{display:none;flex-direction:column;gap:3px;padding:8px 14px;background:#0B1729;border-bottom:1px solid #26375F}',
      '.ktsl-duo.on{display:flex}',
      '.ktsl-duo i{font-style:normal;font-size:10.5px;font-weight:900;color:#FFC08A;flex:0 0 52px}',
      '.ktsl-duo div{display:flex;gap:6px;font-size:10.5px;font-weight:800;color:#F3F6FA;line-height:1.4}',
      '.ktsl-duo span{word-break:break-all}'
    ].join('');
    document.head.appendChild(st);
  }

  function renderTabs() {
    var t = $('#ktslTabs', S.root);
    t.innerHTML = FORMS.map(function (f, i) { return '<button type="button" data-ktsl-form="' + i + '" class="' + (i === S.form ? 'on' : '') + '">' + esc(f.name) + '</button>'; }).join('');
    /* 344 — 좁은 화면에서도 지금 열린 서식 탭이 보이게 */
    setTimeout(function () {
      var on = t.querySelector('button.on');
      if (on && t.scrollWidth > t.clientWidth) t.scrollLeft = Math.max(0, on.offsetLeft - 12);
    }, 30);
  }

  /* 344 — 교환은 갑·을 물건을 모달 위에 함께 보여 준다 */
  function renderDuo() {
    var box = $('#ktslDuo', S.root); if (!box) return;
    var d = S.duo || [];
    if (!d.length) { box.className = 'ktsl-duo'; box.innerHTML = ''; return; }
    box.className = 'ktsl-duo on';
    box.innerHTML = d.map(function (x) { return '<div><i>' + esc(x.label) + '</i><span>' + esc(x.text) + '</span></div>'; }).join('');
  }

  function renderPages() {
    var f = form(), b = $('#ktslBody', S.root);
    b.innerHTML = f.pages.map(function (pg) {
      var im = '<img src="' + BASE + 'legal/' + pg.img + '" alt="' + esc(f.name) + ' ' + pg.pg + '쪽">';
      var vals = pg.fields.map(function (fd) { return valHtml(fd); }).join('');
      var marks = pg.marks.filter(function (mk) { return !!S.vals[mk.key]; }).map(function (mk) {
        var w = mk.box[2] * 1.7, h = w * 1.45;
        return '<span class="km" style="left:' + (mk.box[0] - mk.box[2] * 0.35) + '%;top:' + (mk.box[1] - h / 2) + '%;width:' + w + '%;height:' + h + '%">'
          + '<svg viewBox="0 0 10 10" preserveAspectRatio="xMidYMid meet"><text x="5" y="8.2" text-anchor="middle" font-size="10" font-weight="900" fill="#0B3D91">✓</text></svg></span>';
      }).join('');
      return '<div class="kpage">' + im + '<span class="kpg">' + f.name + ' · ' + pg.pg + '쪽</span>' + vals + marks + '</div>';
    }).join('');
    b.querySelectorAll('.kv[data-k]').forEach(function (sp) {
      sp.addEventListener('click', function (e) { e.stopPropagation(); openEdit(sp.dataset.k); });
    });
    fitVals();
  }

  function valHtml(fd) {
    var v = show(fd.key);
    var al = fd.al === 'r' ? 'flex-end' : 'flex-start';
    return '<span class="kv' + (v ? ' tap' : '') + '" data-k="' + fd.key + '" data-h="' + fd.box[3] + '" style="left:' + fd.box[0] + '%;top:' + fd.box[1] + '%;width:' + fd.box[2] + '%;height:' + fd.box[3] + '%;justify-content:' + al + ';' + ((fd.al === 'r' || fd.mid) ? 'align-items:center;' : '') + '">'
      + '<i>' + esc(v) + '</i></span>';
  }
  /* 글자 크기는 종이 폭에 맞춰 — 화면 폭이 바뀌어도 칸 안에 앉게 */
  function fitVals() {
    if (!S.root) return;
    S.root.querySelectorAll('.kpage').forEach(function (pg) {
      var h = pg.clientHeight || 1, pw = pg.clientWidth || 390;
      var body = pw * 0.0158;            /* 종이 본문 9pt에 맞춘 기준 크기 */
      pg.querySelectorAll('.kv[data-h]').forEach(function (sp) {
        var bh = h * (+sp.dataset.h) / 100;
        var fs = Math.max(4.5, Math.min(bh * 0.62, body));
        sp.style.fontSize = fs + 'px';
        var i = sp.querySelector('i');
        if (i && i.scrollWidth > sp.clientWidth + 1) {
          var k = Math.max(.5, (sp.clientWidth - 2) / i.scrollWidth);
          i.style.transform = 'scaleX(' + k + ')'; i.style.transformOrigin = (sp.style.justifyContent === 'flex-end' ? 'right' : 'left') + ' center';
        } else if (i) { i.style.transform = ''; }
      });
    });
  }

  function openEdit(key) {
    S.editing = key;
    var e = $('#ktslEdit', S.root), i = $('#ktslEditI', S.root);
    $('#ktslEditL', S.root).textContent = LABEL[key] || key;
    i.value = MONEY[key] ? money(S.vals[key]) : (S.vals[key] == null ? '' : S.vals[key]);
    e.hidden = false;
    $('#ktslFill', S.root).hidden = true;
    setTimeout(function () { i.focus(); }, 30);
  }
  function applyEdit() {
    if (!S.editing) return;
    S.vals[S.editing] = $('#ktslEditI', S.root).value.trim();
    $('#ktslEdit', S.root).hidden = true;
    S.editing = '';
    renderPages();
  }

  function renderFill() {
    var f = form(), box = $('#ktslFillList', S.root);
    $('#ktslFillT', S.root).textContent = f.name + ' · 빈칸 채우기';
    var html = '';
    f.pages.forEach(function (pg) {
      if (!pg.fields.length) return;
      html += '<div class="kfl" style="border:0;padding:10px 0 2px"><label style="color:#FFC08A;font-size:12px">' + pg.pg + '쪽</label></div>';
      var seen = {};
      pg.fields.forEach(function (fd) {
        if (seen[fd.key]) return; seen[fd.key] = 1;
        var v = S.vals[fd.key] == null ? '' : S.vals[fd.key];
        html += '<div class="kfl"><label>' + esc(LABEL[fd.key] || fd.key) + '</label><input data-kf="' + fd.key + '" value="' + esc(MONEY[fd.key] ? money(v) : v) + '"></div>';
      });
    });
    var mk = [];
    f.pages.forEach(function (pg) { pg.marks.forEach(function (m) { if (mk.indexOf(m.key) < 0) mk.push(m.key); }); });
    if (mk.length) {
      html += '<div class="kfl" style="border:0;padding:12px 0 2px"><label style="color:#FFC08A;font-size:12px">해당 칸에 ✓</label></div>';
      mk.forEach(function (k) {
        var nm = { 'chk.sell': '매도', 'chk.buy': '매수', 'chk.lease': '임대', 'chk.rent': '임차', 'chk.house1': '단독주택', 'chk.house2': '공동주택', 'chk.house3': '주거용 오피스텔', 'chk.deal': '매매·교환' }[k] || k;
        html += '<div class="kfl chk"><label>' + nm + '</label><input type="checkbox" data-km="' + k + '"' + (S.vals[k] ? ' checked' : '') + '></div>';
      });
    }
    box.innerHTML = html;
    box.querySelectorAll('[data-kf]').forEach(function (inp) {
      inp.addEventListener('input', function () { S.vals[inp.dataset.kf] = inp.value; renderPages(); });
    });
    box.querySelectorAll('[data-km]').forEach(function (inp) {
      inp.addEventListener('change', function () { S.vals[inp.dataset.km] = inp.checked ? 1 : 0; renderPages(); });
    });
  }

  function onClick(e) {
    var t = e.target.closest('button, [data-ktsl-x]');
    if (!t) return;
    if (t.dataset.ktslX) return close();
    if (t.dataset.ktslZoom) {
      var bd = $('#ktslBody', S.root); bd.classList.toggle('zz');
      t.textContent = bd.classList.contains('zz') ? '화면 폭' : '확대';
      setTimeout(fitVals, 30); return;
    }
    if (t.dataset.ktslForm != null) { S.form = +t.dataset.ktslForm; renderTabs(); renderPages(); return; }
    if (t.dataset.ktslFill) { var f = $('#ktslFill', S.root); var on = f.hidden; f.hidden = !on; $('#ktslEdit', S.root).hidden = true; if (on) renderFill(); return; }
    if (t.dataset.ktslFx) { $('#ktslFill', S.root).hidden = true; return; }
    if (t.dataset.ktslOk) return applyEdit();
    if (t.dataset.ktslPrint) return doPrint();
    if (t.dataset.ktslPng) return doPng();
  }

  /* ---------------- A4 인쇄용 종이 만들기 ---------------- */
  function canvasOf(pg, scale) {
    return new Promise(function (res) {
      var im = new Image();
      im.onload = function () {
        var W = im.naturalWidth || 1654, H = im.naturalHeight || 2339;
        var k = scale || Math.min(2, 2480 / W);
        var cv = document.createElement('canvas'); cv.width = Math.round(W * k); cv.height = Math.round(H * k);
        var x = cv.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
        x.drawImage(im, 0, 0, cv.width, cv.height);
        x.fillStyle = '#0B1A3A'; x.textBaseline = 'alphabetic';
        var FONT = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
        pg.fields.forEach(function (fd) {
          var v = show(fd.key); if (!v) return;
          var bx = fd.box[0] / 100 * cv.width, by = fd.box[1] / 100 * cv.height,
            bw = fd.box[2] / 100 * cv.width, bh = fd.box[3] / 100 * cv.height;
          var fs = Math.max(11, Math.min(bh * 0.66, 40));
          x.font = '700 ' + fs + 'px ' + FONT;
          var tw = x.measureText(v).width, pad = fs * 0.12;
          while (tw > bw - pad * 2 && fs > 8) { fs -= .5; x.font = '700 ' + fs + 'px ' + FONT; tw = x.measureText(v).width; }
          var sx = tw > bw - pad * 2 ? Math.max(.45, (bw - pad * 2) / tw) : 1;
          var base = by + bh * 0.5 + fs * 0.36;
          x.save();
          x.beginPath(); x.rect(bx - 1, by, bw + 2, bh); x.clip();
          x.textAlign = 'left';
          var tx = fd.al === 'r' ? bx + bw - pad - tw * sx : bx + pad;
          x.translate(tx + tw * sx, base);
          x.scale(sx, 1);
          x.fillText(v, -tw, 0);
          x.restore();
        });
        pg.marks.forEach(function (mk) {
          if (!S.vals[mk.key]) return;
          var cx = mk.box[0] / 100 * cv.width, cy = mk.box[1] / 100 * cv.height, s = mk.box[2] / 100 * cv.width;
          x.font = '900 ' + Math.max(12, s * 1.25) + 'px ' + FONT;
          x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#0B3D91';
          x.fillText('✓', cx, cy);
          x.textBaseline = 'alphabetic';
        });
        res(cv);
      };
      im.onerror = function () { res(null); };
      im.src = BASE + 'legal/' + pg.img;
    });
  }
  async function canvases(scale) {
    var f = form(), out = [];
    for (var i = 0; i < f.pages.length; i++) { var c = await canvasOf(f.pages[i], scale); if (c) out.push(c); }
    return out;
  }
  function ensurePrintCss(){
    var st = document.getElementById('ktslPrintCss');
    if (st) return;
    st = document.createElement('style'); st.id = 'ktslPrintCss';
    st.textContent = [
      '#printArea{display:none}',
      '@media print{',
      '@page{size:A4;margin:0}',
      'body>*:not(#printArea){display:none!important}',
      '#printArea{display:block!important}',
      '#printArea .kpp{position:relative;width:210mm;height:297mm;overflow:hidden;break-after:page;page-break-after:always;background:#fff}',
      '#printArea .kpp:last-child{break-after:auto;page-break-after:auto}',
      '#printArea .kpb{position:absolute!important;left:0!important;top:0!important;width:210mm!important;height:297mm!important;display:block;break-after:auto!important;page-break-after:auto!important}',
      '#printArea .kpt{position:absolute;font-weight:700;color:#0B1A3A;white-space:nowrap;line-height:1;display:flex;align-items:center;overflow:hidden}',
      '#printArea .kpt i{font-style:normal;white-space:nowrap;display:block}',
      '#printArea .kpm{position:absolute;display:flex;align-items:center;justify-content:center}',
      '#printArea .kpm svg{width:100%;height:100%}',
      '}'
    ].join('');
    document.head.appendChild(st);
  }
  /* A4 인쇄 — 종이 그림 위에 글자를 얹은 DOM 쪽으로 만든다(글자가 진짜 글자라 인쇄가 선명하다) */
  function doPrint() {
    var f = form();
    var meas = document.createElement('canvas').getContext('2d');
    var FONT = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
    var pages = f.pages.map(function (pg) {
      var inner = '<img class="kpb" src="' + BASE + 'legal/' + pg.img + '" alt="">';
      pg.fields.forEach(function (fd) {
        var v = show(fd.key); if (!v) return;
        var bh = fd.box[3] / 100 * 297, bw = fd.box[2] / 100 * 210;
        meas.font = '700 100px ' + FONT;
        var w100 = meas.measureText(v).width || 1;
        var fs = Math.min(bh * 0.66, 3.3, (bw - 1.0) * 100 / w100);
        fs = Math.max(1.5, fs);
        var left = fd.box[0] / 100 * 210, top = fd.box[1] / 100 * 297;
        var st = 'left:' + left.toFixed(2) + 'mm;top:' + top.toFixed(2) + 'mm;width:' + bw.toFixed(2) + 'mm;height:' + bh.toFixed(2) + 'mm;font-size:' + fs.toFixed(2) + 'mm;'
          + (fd.al === 'r' ? 'justify-content:flex-end;' : '');
        inner += '<span class="kpt" style="' + st + '"><i>' + esc(v) + '</i></span>';
      });
      pg.marks.forEach(function (mk) {
        if (!S.vals[mk.key]) return;
        var w = mk.box[2] / 100 * 210 * 1.25;
        inner += '<span class="kpm" style="left:' + (mk.box[0] / 100 * 210 - w / 3).toFixed(2) + 'mm;top:' + (mk.box[1] / 100 * 297 - w / 2).toFixed(2) + 'mm;width:' + w.toFixed(2) + 'mm;height:' + w.toFixed(2) + 'mm">'
          + '<svg viewBox="0 0 10 10" preserveAspectRatio="xMidYMid meet"><text x="5" y="8.2" text-anchor="middle" font-size="10" font-weight="900" fill="#0B3D91">✓</text></svg></span>';
      });
      return '<div class="kpp">' + inner + '</div>';
    }).join('');
    var area = document.getElementById('printArea');
    if (!area) { area = document.createElement('div'); area.id = 'printArea'; document.body.appendChild(area); }
    area.innerHTML = pages;
    ensurePrintCss();
    setTimeout(function () { window.print(); }, 350);
  }
  async function doPng() {
    var f = form(), cvs;
    try { cvs = await canvases(2); } catch (e) { toast('사진 저장은 이 화면에서 막혔습니다 — [A4 인쇄·PDF]로 저장해 주세요'); return; }
    cvs.forEach(function (c, i) {
      var a = document.createElement('a');
      a.href = c.toDataURL('image/png');
      a.download = '법정서식_' + f.name.replace(/[^\w가-힣]+/g, '') + '_' + (i + 1) + 'p.png';
      document.body.appendChild(a); a.click(); a.remove();
    });
  }

  window.addEventListener('resize', function () { fitVals(); });
  function close() { if (S.root) S.root.remove(); S.root = null; if (typeof S.onClose === 'function') S.onClose(); }

  function open(opt) {
    opt = opt || {};
    css();
    if (S.root) S.root.remove();
    S.vals = {};
    var d = opt.data || {};
    Object.keys(d).forEach(function (k) { if (d[k] != null && String(d[k]).trim() !== '') S.vals[k] = d[k]; });
    S.form = 0;
    if (opt.form) FORMS.forEach(function (f, i) { if (f.id === opt.form) S.form = i; });
    S.onClose = opt.onClose;
    S.duo = opt.duo || null;
    build();
    renderTabs(); renderPages(); renderDuo();
    if (opt.fill) { $('#ktslFill', S.root).hidden = false; renderFill(); }
    return S;
  }
  function update(data) {
    if (!S.root || !data) return;
    Object.keys(data).forEach(function (k) { if (data[k] != null && String(data[k]).trim() !== '') S.vals[k] = data[k]; });
    renderPages();
    if (!$('#ktslFill', S.root).hidden) renderFill();
  }
  function setDuo(d){ S.duo = d || null; if (S.root) renderDuo(); }

  g.KTS_LEGAL = { open: open, update: update, close: close, setDuo: setDuo, FORMS: FORMS, base: null };
})(window);
