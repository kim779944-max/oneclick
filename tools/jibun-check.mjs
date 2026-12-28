// tools/jibun-check.mjs — 지번 읽기 회귀 (682 · 2026-12-28)   node tools/jibun-check.mjs
// 네트워크 0 · 화면 0. shared/jibun-bulk.js(파서)와 shared/multi-parcel.js(붙여넣기)를 그대로 불러 읽힌 목록을 맞춰 본다.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const root = new URL('../', import.meta.url), load = (f) => readFileSync(new URL(f, root), 'utf8');
const el = () => ({ style: {}, setAttribute() { }, appendChild() { }, getContext: () => ({ measureText: () => ({ width: 0 }) }) });
const w = { document: { createElement: el, head: el(), body: el(), addEventListener() { }, getElementById: () => null, querySelector: () => null }, location: { hostname: 'x', search: '' }, addEventListener() { }, KTS_VISION: {}, setTimeout, clearTimeout, console };
w.window = w; vm.createContext(w); for (const f of ['shared/jibun-bulk.js', 'shared/multi-parcel.js']) vm.runInContext(load(f), w);
const Z = '경기도 양주시 광적면 효촌리', J = w.KTS_JIBUN, M = w.KTS_MULTI; let bad = 0, n = 0;
const show = (a) => a.map((x) => x.q.replace(Z + ' ', '')).join(' | ');
function eq(name, got, want) { n++; const ok = got === want; if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '\n   나온 값 ' + got + '\n   맞는 값 ' + want)); }
const both = (t, want) => { const s = t.replace(/\n/g, ' ⏎ '); eq('붙여넣기 ' + s, show(M.read(t)), want); eq('파서     ' + s, show(J.parse(t).items), want); };
const read = (t, want) => eq('붙여넣기 ' + t.replace(/\n/g, ' ⏎ '), show(M.read(t)), want);
/* 실전 원문 — 줄바꿈 그대로 / 주소창에 붙어 쉼표로 바뀐 꼴 */
const raw = '시험농협건\n경기도 양주시 광적면\n효촌리 510-1,2,\n510-1,2\n계획관리 전\n776평';
both(raw, '510-1 | 510-2'); both(raw.replace(/\n/g, ', '), '510-1 | 510-2'); both(raw.replace(/\n/g, ' '), '510-1 | 510-2');
/* 이어받기 */
for (const [t, r] of [['510-1,2', '510-1 | 510-2'], ['510-1, 2, 3', '510-1 | 510-2 | 510-3'], ['산12-1,2', '산 12-1 | 산 12-2'], ['산 12-1, 2', '산 12-1 | 산 12-2'], ['510-1·2·3', '510-1 | 510-2 | 510-3'], ['510-1ㆍ2', '510-1 | 510-2'], ['510-1/2/3', '510-1 | 510-2 | 510-3'],
  ['510-1,2번지', '510-1 | 510-2'], ['510-9,10,11', '510-9 | 510-10 | 510-11'], ['510-1,2, 515-3,4', '510-1 | 510-2 | 515-3 | 515-4'], ['510-1, 2, 산12-1, 2', '510-1 | 510-2 | 산 12-1 | 산 12-2'], ['12-1,2', '12-1 | 12-2'], ['산46-74,73', '산 46-74 | 산 46-73'], ['510의1,2', '510-1 | 510-2']]) both(Z + ' ' + t, r);
/* 새 본번 · 새 동·리 · 산 */
read(Z + ' 162, 163', '162 | 163'); read(Z + ' 510-1, 512', '510-1 | 512'); read(Z + ' 510-1, 2, 512, 513', '510-1 | 510-2 | 512 | 513'); read(Z + ' 510-1,2,123', '510-1 | 510-2 | 123'); read(Z + ' 510-1, 산5', '510-1 | 산 5');
read(Z + ' 510-1, 비암리 2-1, 3', '510-1 | 경기도 양주시 광적면 비암리 2-1 | 경기도 양주시 광적면 비암리 2-3'); read(Z + ' 75-70,175-232', '75-70 | 175-232'); read(Z + ' 510-1, ' + Z + ' 2', '510-1 | 2');
/* 면적·금액·층·호·동은 지번이 아니다 */
for (const t of ['776평', '3층', '2층 상가', '5억', '2,500만', '2 억', '3동', '12㎡', '2필지', '1.5억', '2차선 접', '2종 일반', '2~3층']) read(Z + ' 510-1, ' + t, '510-1');
read(Z + ' 510-1,2, 776평', '510-1 | 510-2'); read(Z + ' 510-1,2 전 776평', '510-1 | 510-2'); read(Z + ' 510-1\n010-1234-5678, 2', '510-1');
both(Z + ' 510-1,2\n계획관리 전\n510-3', '510-1 | 510-2 | 510-3'); both(Z + ' 510-1\n9', '510-1 | 9'); read(Z + ' 510-1; 9', '510-1 | 9');
/* /area/ 검색칸은 제 토막내기를 쓴다 — 같은 규칙을 거치는지 */
const split = new Function('KTS_JIBUN', load('area/index.html').match(/function splitTokens\(q\)\{[\s\S]*?\n\}/)[0] + ';return splitTokens')(J);
for (const [t, r] of [['510-1,2', '510-1 | 510-2'], ['162, 163', '162 | 163'], ['산12-1,2', '산12-1 | 산 12-2']]) eq('/area/ 검색칸 ' + t, show(split(Z + ' ' + t)), r);
/* 확정 목록 · 되돌리기 · 두 번 돌려도 같음 */
eq('?q= 확정 목록은 그대로', show(M.fromQuery(Z + ' 510-1|' + Z + ' 2')), '510-1 | 2');
for (const L of [['510-1', '2'], ['510-1', '510-2', '3', '4'], ['162', '163']]) { const q = decodeURIComponent(M.areaUrl(L.map((x) => Z + ' ' + x)).split('?q=')[1]); eq('면적그리기로 넘긴 목록이 그대로 돌아옴 ' + L, show(M.read(q)), L.join(' | ')); }
for (const t of [raw, Z + ' 510-1·2·3, 512']) eq('두 번 펼쳐도 같음', J.sub(J.sub(t)), J.sub(t));
const many = Z + ' 7-1' + Array.from({ length: 119 }, (_, i) => ',' + (i + 2)).join(''); eq('이어받은 120필지', M.read(many).length + '/' + M.read(many)[119].q.slice(-5), '120/7-120');
console.log((bad ? '실패 ' + bad : '모두 통과') + ' / ' + n); process.exit(bad ? 1 : 0);
