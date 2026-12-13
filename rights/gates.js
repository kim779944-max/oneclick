/* ==========================================================================
   권리분석 게이트 4 + 산지 3 (020 · 2026-12-13)
   · 판정은 세 값뿐: 통과 / 확인 필요 / 미통과. 모든 판정에 근거(src)와 수치(why)가 붙는다.
   · shared/realty-rules.js(문자 읽기 규칙)와는 다른 파일이다 — 섞지 않는다.
   · 규모 상한은 국토계획법 시행령 제55조제1항의 용도지역별 면적이다.
   · 경사 25° 초과~30°: 2026년부터 지자체별 완화(조례)가 있어 「확인 필요」로 둔다.
   ========================================================================== */
(function (g) {
  'use strict';
  var OK = '통과', ASK = '확인 필요', NO = '미통과';
  var BLOCK = [/임업용\s*산지/, /공익용\s*산지/, /(^|[^준])보전\s*산지/, /개발제한구역/, /상수원보호/, /수변구역/, /문화재|문화유산|국가유산/, /산지전용.*제한/, /통제보호구역/, /농업진흥/, /자연공원|국립공원|도립공원/, /야생생물.*보호|생태.*경관보전/];
  var WATCH = [/토지거래.*허가/, /군사기지|제한보호구역|비행안전/, /성장관리계획/, /가축사육/, /배출시설/, /특별대책/, /역사문화환경/, /도시계획시설|도로저촉|접도구역|하천구역|소하천/, /재해|급경사|사방지|산사태/, /정비구역|재정비|개발행위허가제한/, /비오톱|생태자연도/];
  function inParcel(z) { return (z || []).filter(function (x) { return !/접함/.test(x.cnflc || '') }) }
  function names(P) { return inParcel(P.zones).map(function (x) { return x.nm }) }
  function hit(list, rx) { return list.filter(function (n) { return rx.some(function (r) { return r.test(n) }) }) }
  function num(v, d) { return Number(v).toLocaleString('ko-KR', { maximumFractionDigits: d == null ? 0 : d }) }
  function yongdo(P) { return names(P).filter(function (n) { return /(주거|상업|공업|녹지|관리|농림|자연환경보전)지역$/.test(n) && !/^(도시|비도시)/.test(n) }) }
  function isSan(P) { return /임야|^임$/.test(P.jimok || '') || hit(names(P), [/산지/]).length > 0 || (P.pnu || '').charAt(10) === '2' }
  function limitOf(n) {
    if (/보전녹지|자연환경보전/.test(n)) return 5000;
    if (/녹지|주거|상업/.test(n)) return 10000;
    if (/공업|관리|농림/.test(n)) return 30000;
    return null;
  }
  var RULES = [
    { id: 'slope', name: '경사도', src: '산지관리법 시행령 별표4 제2호 다목1)', eval: function (c) {
      var s = c.P.slope; if (!s) return { v: ASK, why: '경사 계산을 못 했습니다 — 경사도 화면에서 다시 확인' };
      var t = '평균 ' + s.mean.toFixed(1) + '° · 25° 이상 ' + s.over25 + '%', f = '수치지형도 1/5,000 재산출 필요';
      if (s.mean <= 25 && s.over25 <= 40) {
        if (!c.san && s.mean > 15) return { v: ASK, why: t + ' — 산지가 아니어도 시·군 조례의 경사 기준이 따로 있습니다', flag: f };
        return { v: OK, why: t + ' (기준 평균 25° 이하 · 25° 이상 40% 이하)', flag: f };
      }
      if (s.mean <= 30 && s.over25 <= 40) return { v: ASK, why: t + ' — 평균 25° 초과. 조례로 완화한 시·군인지 확인', flag: f };
      return { v: NO, why: t + ' — 기준 평균 25° 이하 · 25° 이상 40% 이하를 넘음', flag: f };
    } },
    { id: 'scale', name: '규모', src: '국토계획법 시행령 제55조제1항', eval: function (c) {
      if (!c.plan) return { v: ASK, why: '면적을 확인하지 못했습니다' };
      var y = yongdo(c.P), lim = null;
      (y.length ? y : [c.P.zoneMain || '']).forEach(function (n) { var l = limitOf(n); if (l && (lim == null || l < lim)) lim = l });
      var t = (c.part ? '개발할 면적 ' : '필지 전체 ') + num(c.plan) + '㎡';
      if (lim == null) return { v: ASK, why: t + ' — 용도지역을 확인하지 못해 상한을 정하지 않았습니다' };
      if (c.plan < lim) return { v: OK, why: t + ' · 개발행위허가 상한 ' + num(lim) + '㎡ 미만' };
      return { v: ASK, why: t + ' · 상한 ' + num(lim) + '㎡ 이상 — 전체 개발은 도시계획시설 결정 등 별도 절차. 일부만 쓰면 [개발할 면적]을 넣어 다시 판정' };
    } },
    { id: 'use', name: '행위제한', src: '국토계획법 제76조 · 산지관리법 제12조 등 개별법', eval: function (c) {
      if (!c.P.zones) return { v: ASK, why: '토지이용계획을 불러오지 못했습니다' };
      var n = names(c.P), b = hit(n, BLOCK), w = hit(n, WATCH).filter(function (x) { return b.indexOf(x) < 0 });
      if (b.length) return { v: NO, why: b.join(' · ') + ' 포함' + (w.length ? ' / 함께 확인: ' + w.join(' · ') : '') };
      if (w.length) return c.noLimit ? { v: OK, why: w.join(' · ') + ' — 이 용도에 저촉 없음을 관청에서 확인함(사용자 체크)' } : { v: ASK, why: w.join(' · ') + ' — 담당 관청에서 저촉 여부 확인' };
      if (c.noLimit) return { v: OK, why: '제한 구역 문구 없음 · 토지이용계획확인서로 「해당 없음」 확인함(사용자 체크)' };
      return { v: ASK, why: '제한 구역 문구는 없음 — 토지이용계획확인서로 「해당 없음」을 확인한 뒤 통과로 바꾸세요' };
    } },
    { id: 'road', name: '진입도로', src: '건축법 제44조 · 국토계획법 시행령 별표1의2', eval: function (c) {
      var P = c.P, t = P.roadTouch, has = t && t.length;
      var near = t == null ? '' : has ? ' · 지적도상 맞닿은 도로 필지 ' + t.length + '건(' + t.slice(0, 2).join(', ') + ')' : ' · 지적도상 맞닿은 도로 필지 없음';
      if (/맹지/.test(P.roadSide || '')) return { v: NO, why: '토지특성 도로접면 「맹지」' + near + (has ? ' — 현황 도로인지 현장 확인' : ''), alt: '대안: 인접 필지 매수 · 토지사용승낙 · 도로 편입 협의' };
      if (P.roadSide && !/지정되지/.test(P.roadSide)) return { v: OK, why: '토지특성 도로접면 「' + P.roadSide + '」' + near };
      if (has) return { v: ASK, why: '토지특성에 접면 정보 없음' + near };
      return { v: ASK, why: '도로 접면 정보를 확인하지 못했습니다' + near };
    } }
  ];
  var EXTRA = [
    { id: 'sanji', name: '산지전용 허가', src: '산지관리법 제14조 · 제18조 · 시행령 별표4', eval: function (c) {
      if (!c.plan) return { v: ASK, why: '면적 미확인' };
      return c.plan >= 30000 ? { v: ASK, why: num(c.plan) + '㎡ — 3만㎡ 이상. 규모별 추가 기준 대상이라 관할 산지 부서 확인' } : { v: ASK, why: num(c.plan) + '㎡ — 3만㎡ 미만. 허가 대상이며 조사서·복구비 확인' };
    } },
    { id: 'elev', name: '표고', src: '산지관리법 시행규칙 별표1의3', eval: function (c) {
      var s = c.P.slope; if (!s || s.ridge == null) return { v: ASK, why: '표고 비율 미확인' };
      return { v: ASK, why: '필지 ' + s.lo + '~' + s.hi + 'm · 반경 1km 최저 ' + s.foot + 'm·최고 ' + s.peak + 'm 대비 ' + s.ridge + '% 높이(참고) — 기준은 50% 미만, 산자락·산정부는 관청 기준으로 다시' };
    } },
    { id: 'timber', name: 'ha당 입목축적', src: '산지관리법 시행규칙 별표1의3', eval: function () { return { v: ASK, why: '미확인 — 산림조사서가 있어야 합니다(추정하지 않습니다)', un: 1 } } },
    { id: 'old', name: '50년생 이상 활엽수림', src: '산지관리법 시행규칙 별표1의3', eval: function () { return { v: ASK, why: '미확인 — 산림조사서·현장 확인', un: 1 } } }
  ];
  function run(P, opt) {
    opt = opt || {};
    var part = +opt.plan > 0, c = { P: P, plan: part ? +opt.plan : (P.area || P.areaMap || null), part: part, noLimit: !!opt.noLimit, san: isSan(P) };
    function ev(r) { var o = r.eval(c); o.id = r.id; o.name = r.name; o.src = r.src; return o }
    var main = RULES.map(ev), extra = c.san ? EXTRA.map(ev) : [], n = names(P);
    var cnt = { ok: 0, ask: 0, no: 0 }; main.forEach(function (x) { cnt[x.v === OK ? 'ok' : x.v === NO ? 'no' : 'ask']++ });
    var sanche = hit(n, [/임업용\s*산지/, /공익용\s*산지/, /보전\s*산지/])[0] || '';
    var bad = [], byId = {}; main.forEach(function (x) { byId[x.id] = x });
    if (/맹지/.test(P.roadSide || '')) bad.push('맹지');
    hit(n, BLOCK).slice(0, 2).forEach(function (x) { bad.push(x) });
    if (byId.slope.v === NO) bad.push('급경사');
    var risk = bad.length ? bad.join(' + ') + ' — 인허가 확인 전 매수 보류' : cnt.ask ? main.filter(function (x) { return x.v === ASK }).map(function (x) { return x.name }).join('·') + ' 확인 전 계약 보류' : '네 관문에서 막히는 항목 없음 — 등기부·현장 확인 후 진행';
    var head = cnt.no ? '미통과 ' + cnt.no + '건 — 현 상태 그대로는 진행 보류' : cnt.ask ? '확인 필요 ' + cnt.ask + '건 — 확인 뒤 판단' : '네 관문 통과 — 공부·현장 확인이 남음';
    return { main: main, extra: extra, cnt: cnt, san: c.san, sanche: sanche, plan: c.plan, part: part, names: n, near: (P.zones || []).filter(function (x) { return /접함/.test(x.cnflc || '') }).map(function (x) { return x.nm }),
      limits: hit(n, BLOCK.concat(WATCH)), risk: risk, head: head, unknown: extra.filter(function (x) { return x.un }).map(function (x) { return x.name }) };
  }
  g.KTS_GATES = { run: run, OK: OK, ASK: ASK, NO: NO, limitOf: limitOf };
})(typeof window !== 'undefined' ? window : globalThis);
