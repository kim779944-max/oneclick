/* =============================================================================
   KTS 한방발급 — 손님 화면(index.html)과 관리자 화면(admin.html)이 같이 쓰는 서류·설정 한 벌 (690 · 2026-12-28)
   · 서류 = 등기부등본 + 토지대장 · 임야대장·임야도 · 지적도 · 토지이용계획확인원 · 건축물대장 (6종)
   · 건드리지 않으면 전부(기본 = 전체). 저장된 값에서 false 로 적힌 것만 뺀다.
   · 저장 위치는 이 브라우저(localStorage)뿐 — 서버로 보내지 않는다. 비밀값·키 0건.
     · kts_hanbang_def_v1 : 관리자 화면에서 정한 '제외 기본값'  { exclude: ['land', …] }
     · kts_hanbang_sel_v1 : 이 브라우저에서 손님이 마지막으로 고른 선택
     · kts_hanbang_cfg_v1 : 과다 경고 임계치                 { warnAt: 30 }
     · kts_hanbang_log_v1 : 이 기기에서 만든 발급 목록표 기록 (최근 50건)
   ============================================================================= */
(function (w) {
  'use strict';
  if (w.KTS_HB) return;

  var DOCS = [
    { key: 'deed',    name: '등기부등본',        short: '등기부',     note: '등기사항전부증명서 · 유료', paid: true },
    { key: 'land',    name: '토지대장',          short: '토지대장',   note: '면적·지목·공시지가',      paid: false },
    { key: 'forest',  name: '임야대장·임야도',    short: '임야대장',   note: '임야인 땅의 대장과 도면',   paid: false },
    { key: 'jijeok',  name: '지적도',            short: '지적도',     note: '필지 경계 도면',          paid: false },
    { key: 'useplan', name: '토지이용계획확인원',  short: '이용계획',   note: '용도지역·규제·허가',        paid: false },
    { key: 'bldg',    name: '건축물대장',        short: '건축물대장', note: '건물·집합건물 현황',        paid: false }
  ];

  var DEF_KEY = 'kts_hanbang_def_v1', SEL_KEY = 'kts_hanbang_sel_v1', CFG_KEY = 'kts_hanbang_cfg_v1', LOG_KEY = 'kts_hanbang_log_v1';
  var WARN_AT = 30, WARN_MIN = 1, WARN_MAX = 300;

  function allOn() { var o = {}; DOCS.forEach(function (d) { o[d.key] = true; }); return o; }
  function readJSON(k, d) { try { var v = JSON.parse(w.localStorage.getItem(k)); return v && typeof v === 'object' ? v : d; } catch (e) { return d; } }
  function writeJSON(k, v) { try { w.localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function anyOn(o) { return DOCS.some(function (d) { return o[d.key] !== false; }); }

  /* 관리자 화면의 '제외 기본값' — 없으면 전체 */
  function loadDef() {
    var v = readJSON(DEF_KEY, null), o = allOn();
    if (v && Array.isArray(v.exclude)) DOCS.forEach(function (d) { if (v.exclude.indexOf(d.key) >= 0) o[d.key] = false; });
    return anyOn(o) ? o : allOn();
  }
  /* 관리자 기본값 저장 — 손님 화면의 '마지막 선택'은 지워 새 기본값이 다시 쓰이게 한다 */
  function saveDef(sel) {
    var ex = DOCS.filter(function (d) { return sel && sel[d.key] === false; }).map(function (d) { return d.key; });
    if (ex.length === DOCS.length) ex = [];
    writeJSON(DEF_KEY, { exclude: ex });
    try { w.localStorage.removeItem(SEL_KEY); } catch (e) { }
    return loadDef();
  }
  /* 손님 화면의 처음 선택 — 이 브라우저에 마지막 선택이 있으면 그것, 없으면 관리자 기본값, 그것도 없으면 전체 */
  function loadSel() {
    var v = readJSON(SEL_KEY, null), o = allOn();
    if (v) { DOCS.forEach(function (d) { if (v[d.key] === false) o[d.key] = false; }); return anyOn(o) ? o : allOn(); }
    return loadDef();
  }
  function saveSel(sel) {
    var o = {};
    DOCS.forEach(function (d) { o[d.key] = sel && sel[d.key] !== false; });
    if (!anyOn(o)) o = allOn();
    writeJSON(SEL_KEY, o);
    return o;
  }
  function countOn(sel) { return DOCS.filter(function (d) { return sel && sel[d.key] !== false; }).length; }
  function onDocs(sel) { return DOCS.filter(function (d) { return sel && sel[d.key] !== false; }); }

  /* 과다 경고 임계치 — 기본 30필지 */
  function loadCfg() {
    var v = readJSON(CFG_KEY, {}), n = Number(v.warnAt);
    return { warnAt: Number.isFinite(n) && n >= WARN_MIN ? Math.min(WARN_MAX, Math.round(n)) : WARN_AT };
  }
  function saveCfg(c) {
    var n = Number(c && c.warnAt); if (!Number.isFinite(n)) n = WARN_AT;
    n = Math.max(WARN_MIN, Math.min(WARN_MAX, Math.round(n)));
    writeJSON(CFG_KEY, { warnAt: n });
    return { warnAt: n };
  }

  /* 발급 목록표 기록 — 이 기기에서만. 주소는 첫 필지만 남긴다 */
  function loadLog() { var a = readJSON(LOG_KEY, []); return Array.isArray(a) ? a : []; }
  function addLog(e) {
    var a = loadLog();
    a.unshift({ t: Date.now(), n: +e.n || 0, m: +e.m || 0, docKeys: Array.isArray(e.docKeys) ? e.docKeys.slice(0, 8) : [], addr: String(e.addr || '').slice(0, 60), kind: String(e.kind || '목록표') });
    writeJSON(LOG_KEY, a.slice(0, 50));
    return a;
  }
  function clearLog() { writeJSON(LOG_KEY, []); }

  w.KTS_HB = {
    DOCS: DOCS, DEF_KEY: DEF_KEY, SEL_KEY: SEL_KEY, CFG_KEY: CFG_KEY, LOG_KEY: LOG_KEY,
    WARN_AT: WARN_AT, WARN_MIN: WARN_MIN, WARN_MAX: WARN_MAX,
    allOn: allOn, loadDef: loadDef, saveDef: saveDef, loadSel: loadSel, saveSel: saveSel,
    countOn: countOn, onDocs: onDocs, loadCfg: loadCfg, saveCfg: saveCfg,
    loadLog: loadLog, addLog: addLog, clearLog: clearLog
  };
})(window);
