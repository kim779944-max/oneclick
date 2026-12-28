// tools/print-check.mjs — 5대 서류 출력 3종·문서 고르기 계약 검사 (677 · 2026-12-28)
//   node tools/print-check.mjs      (playwright 의 크로미움이 있어야 한다)
// 네트워크 0 · 등기고 호출 0 — 저장소 파일만 읽어 빈 화면에서 돌린다. 지번·건물·이름은 모두 지어낸 것이다.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../', import.meta.url), outside = [];
const b = await chromium.launch(), p = await b.newPage();
await p.route('**/*', (r) => {
  const u = new URL(r.request().url()); if (['blob:', 'data:'].includes(u.protocol)) return r.continue();
  if (u.hostname !== 'test.local') { outside.push(u.hostname); return r.abort(); }
  if (u.pathname === '/') return r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><meta charset="utf-8"><body></body>' });
  try { return r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: readFileSync(new URL('.' + u.pathname, root)) }); } catch { return r.fulfill({ status: 404, body: '' }); }
});
await p.goto('http://test.local/');
for (const s of ['v/ktspdf.js', 'shared/print-kit.js', 'shared/multi-parcel.js']) await p.addScriptTag({ url: '/' + s });
const R = await p.evaluate(async () => {
  const out = [], ok = (t, c, got) => out.push([!!c, t, got === undefined ? '' : JSON.stringify(got)]), P = KTS_PRINT, UI = KTS_MULTI.ui;
  UI.init({});
  const every = (v) => Object.fromEntries(P.DOCS.map((d) => [d.key, v])), only = (...k) => Object.assign(every(false), Object.fromEntries(k.map((x) => [x, true])));
  /* ---- 1 filter ---- */
  const pg = [...P.DOCS.map((d) => ({ doc: d.key })), { doc: 'law' }, {}];
  for (const d of P.DOCS) {
    ok('1 filter 해제 ' + d.key, !P.filter(pg, { ...every(true), [d.key]: false }, every(true)).some((x) => x.doc === d.key));
    ok('1 filter 없음 ' + d.key, !P.filter(pg, every(true), { ...every(true), [d.key]: false }).some((x) => x.doc === d.key));
  }
  ok('1 law 는 거르지 않음', P.filter(pg, every(false), every(false)).some((x) => x.doc === 'law'));
  ok('라벨·순서', P.DOCS.map((d) => d.label).join('|') === '⑤ 등기부|① 토지대장|② 건축물대장|③ 토지이용계획|④ 지적도|개별공시지가|묶음 요약 표');
  /* ---- 시험자료 ---- */
  const ring = [[[127, 37], [127.001, 37], [127.001, 37.001], [127, 37.001], [127, 37]]];
  const unit = (n, o) => Object.assign({ no: '가상리 ' + n, pnu: '99' + n, mok: '대', area: 300, jiga: 100000, gosi: '2026', rings: ring, use: [{ law: '국토법', cn: '포함', nm: '자연녹지지역' }, { law: '기타법률', cn: '포함', nm: '가상보호구역' }], lad: { regstrSeCodeNm: '토지대장', posesnSeCodeNm: '개인', ldCodeNm: '가상도 가상군 가상리', mnnmSlno: String(n) }, chars: [], bldg: { list: [{ purps: '단독주택', strct: '벽돌구조', up: 2, dn: 0, area: 180, archArea: 90, apr: '20100101', gb: '1', id: 'B1' }] } }, o);
  const ctx = (o) => Object.assign(unit(1), { mode: 'one', wait: {}, addr: '가상도 가상군 가상리 1', txList: [], flrs: [{ flrGbCdNm: '지상', flrNo: 1, flrNoNm: '1층', strctCdNm: '벽돌구조', mainPurpsCdNm: '단독주택', area: 90, mgmBldrgstPk: 'B1' }], fmt: String, kind: '토지' }, o);
  const res = { counts: { bad: 0, warn: 0, none: 0 }, rooms: [], bad: [], lit: 23 };
  const deed = { mort: [], mortSum: 0, seize: [], lease: [], other: [] };
  let words = [], tables = [], marks = 0; const ft = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t) { words.push(String(t)); return ft.apply(this, arguments); };
  const mapOf = async () => { const cv = document.createElement('canvas'); cv.width = cv.height = 10; return { cv, mode: 'line' }; };
  async function go(c, o, port) { words = []; const P1 = UI.pagesOf(c, res, port, mapOf, o || {}), cvs = []; for (const x of P1) cvs.push(await x.draw()); return { P: P1, t: words.join('\n'), cvs }; }
  const BAN = ['등기부 미첨부', '건축물대장 없음', '건축물대장이 없습니다', '층별 개요 자료가 없습니다', '토지이용계획 자료 없음', '지도를 그리지 못했습니다', '토지이음 원본 확인'];
  const clean = (t) => BAN.filter((x) => t.includes(x));
  /* ---- 2 pagesOf ---- */
  const full = ctx({ deed, owner: '가상인' }); let a = await go(full, { adm: true }), n0 = a.P.length;
  ok('2 고르기 없음 → 요약 1 + 조서 1', n0 === 2 && a.P[0].doc === 'sum' && a.P[1].doc === 'law', a.P.map((x) => x.name));
  for (const w of ['① 토지대장', '② 건축물대장 (표제부)', '③ 층별 현황', '⑥ 토지이용계획', '⑦ 개별공시지가', '⑤-2 등기부 요약', '⑤ 지적도']) ok('2 전부 켜면 ' + w, a.t.includes(w));
  a = await go(full, { sel: { ...every(true), deed: false } }); ok('2 등기부 해제 → ⑤·⑤-2 0', !/등기부 요약|⑤ 등기부/.test(a.t));
  a = await go(full, { sel: { ...every(true), bldg: false } }); ok('2 건축물 해제 → ②③④호 0', !/② 건축물대장|③ 층별|④ 고른/.test(a.t));
  a = await go(full, { sel: { ...every(true), sum: false } }); ok('2 요약 해제 → 요약 쪽 0', a.P.length === 1 && !a.t.includes('5대 요약'));
  a = await go(full, { sel: only('deed', 'land') }); ok('2 등기부+토지대장만', a.P.length === 1 && a.t.includes('① 토지대장') && a.t.includes('⑤-2') && !/② |③ |⑥ |⑦ |지적도\n|위성 지도/.test(a.t.replace(/자료 · .*/g, '')), a.t.match(/[①-⑨][^\n]*/g));
  a = await go(full, { sel: only('jiga') }); ok('2 공시지가만 → 다른 표 0', a.t.includes('⑦ 개별공시지가') && !/[①②③⑤⑥⑧] /.test(a.t), a.t.match(/[①-⑨][^\n]*/g));
  for (const port of [false, true]) { a = await go(full, {}, port); ok('4-1 쪽 크기 ' + (port ? '1587×2245' : '2245×1587'), a.cvs.every((c) => c.width === (port ? 1587 : 2245) && c.height === (port ? 2245 : 1587)));
    ok('4-1 테두리 8mm 밖 픽셀 0 · ' + (port ? '세로' : '가로'), a.cvs.every((c) => { const g = c.getContext('2d'), m = 56, W = c.width, H = c.height; return [[0, 0, W, m], [0, H - m, W, m], [0, 0, m, H], [W - m, 0, m, H]].every((r) => g.getImageData(...r).data.every((v) => v === 255)); })); }
  /* ---- 3 빈 문서 ---- */
  const bare = ctx({ bldg: { list: [] }, flrs: [], deed: null });
  for (const adm of [true, false]) { a = await go(bare, { adm }); ok('3 나대지·등기부 없음 자리표시 0 (관리자 ' + adm + ')', !clean(a.t).length && !/② 건축물대장|③ 층별|⑤ 등기부|⑤-2/.test(a.t), clean(a.t)); }
  let v = UI.docAvail(bare); ok('3 나대지 목록에 ②·⑤ 없음', !v.bldg && !v.deed && v.land && v.sum, v);
  const none = ctx({ rings: null, use: [], jiga: 0, gosi: '', bldg: { miss: true }, deed: null }); a = await go(none, { adm: true }); v = UI.docAvail(none);
  ok('3 경계·이용계획·공시지가 없음 → 자리표시 0', !clean(a.t).length && !/지적도\n|⑥|⑦ |③ 토지|④ 개별/.test(a.t.replace(/자료 · .*/g, '')) && !v.jijeok && !v.useplan && !v.jiga, [clean(a.t), v]);
  /* ---- 4 빈 쪽 ---- */
  a = await go(bare, { sel: only('bldg') }); ok('4 담을 것이 없으면 0쪽', a.P.length === 0, a.P.length);
  /* ---- 묶음 12필지(하나 실패, 넷만 건물 — 요약 표는 089 규칙대로 3줄까지 보이고 나머지는 '외 N건') ---- */
  const many = Object.assign(ctx({ mode: 'multi', deed: null }), { parcels: null }); many.group = [...Array(12)].map((_, i) => unit(100 + i, i === 1 ? { st: 'fail', why: '시험 실패', area: 0, jiga: 0 } : i < 5 ? {} : { bldg: { list: [] } }));
  a = await go(many, {}); ok('묶음 12필지 → 요약 1 + 조서 11', a.P.length === 12, a.P.length); ok('묶음 자리표시 0', !clean(a.t).length, clean(a.t)); ok('묶음 실패 필지를 숨기지 않음', a.t.includes('시험 실패'));
  ok('묶음 쪽수 표기', a.t.includes('(총 12쪽 중 제12쪽)'));
  a = await go(many, { sel: only('bldg') }); ok('묶음 건물만 → 건물 있는 4필지만', a.P.length === 4 && a.t.includes('(총 4쪽 중 제4쪽)'), a.P.length);
  /* ---- 등기부 원문 ---- */
  let drew = 0; const doc = { n: 2, draw: async () => { drew++; const c = document.createElement('canvas'); c.width = 1587; c.height = 2245; return c; } };
  a = await go(bare, { deedPdf: doc }); ok('8 원문 2쪽이 끝에', a.P.length === 4 && a.P.slice(-2).every((x) => x.doc === 'deed' && x.w === 1587 && x.h === 2245) && drew === 2);
  ok('8 원문만 있어도 목록에 ⑤', UI.docAvail(bare, { deedPdf: doc }).deed === true); a = await go(bare, { deedPdf: doc, sel: { ...every(true), deed: false } }); ok('8 해제 → 0쪽', a.P.length === 2);
  /* ---- 5 기억 ---- */
  localStorage.clear(); ok('5 처음은 전부', Object.values(P.load()).every(Boolean)); P.save(only('land', 'deed')); ok('5 왕복', JSON.stringify(P.load()) === JSON.stringify(only('deed', 'land')));
  localStorage.setItem(P.KEY, '{깨짐'); ok('5 깨진 값 → 전부', Object.values(P.load()).every(Boolean));
  ok('5 마지막 하나는 못 끈다', P.toggle(only('land'), every(true), 'land', false) === null && P.toggle(only('land', 'jiga'), every(true), 'land', false).jiga === true);
  ok('5 골라 둔 문서가 여기 없으면 있는 것 전부 · 기억은 그대로', P.pick(only('deed'), { land: true, sum: true }).land === true && P.toggle(only('deed'), { land: true, sum: true }, 'sum', false).deed === true);
  /* ---- 6 PDF ---- */
  const saved = [], ck = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { saved.push(this.download); }; let built = null; const bd = KTS_PDF.build; KTS_PDF.build = (l, o) => { built = l; return bd(l, o); };
  const say = []; const fake = (w, h) => ({ w, h, draw: async () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); return c; } }), S = { say: (t) => say.push(t) }, three = [fake(2245, 1587), fake(2245, 1587), fake(1587, 2245)];
  let n = await P.savePdf(three, '시험', S); ok('6 PDF 3쪽 · 방향 · JPEG', n === 3 && built.length === 3 && built[0].ptW === KTS_PDF.A4H && built[2].ptW === KTS_PDF.A4W && built.every((x) => x.bytes[0] === 0xff && x.bytes[1] === 0xd8) && saved.join() === '시험.pdf', saved);
  saved.length = say.length = 0; n = await P.savePdf([three[0], { draw: async () => { throw new Error('x'); } }], '시험', S); ok('6 한 장 실패 → 저장 0 · 안내', n === 0 && !saved.length && say[0] === 'PDF를 만들지 못했습니다 — 이미지(PNG)로 저장해 주세요', say);
  saved.length = 0; await Promise.all([P.savePdf(three, '시험', S), P.savePdf(three, '시험', S)]); ok('6 연달아 눌러도 한 번', saved.length === 1, saved);
  saved.length = 0; await P.savePng(three, '시험', S); ok('6 PNG 쪽마다', saved.join() === '시험_1쪽.png,시험_2쪽.png,시험_3쪽.png', saved); saved.length = 0; await P.savePng([three[0]], '시험', S); ok('6 PNG 1쪽은 번호 없음', saved.join() === '시험.png');
  const K0 = KTS_PDF; window.KTS_PDF = null; say.length = 0; await P.savePdf(three, '시험', S); ok('6 PDF 도구 없음 → 안내', say.length === 1); window.KTS_PDF = K0; HTMLAnchorElement.prototype.click = ck;
  /* ---- 인쇄 ---- */
  let pr = 0; window.print = () => { pr++; }; await P.print(three, '시험', { ...S, targetId: 'kPrint' }); ok('4 인쇄 쪽수·방향', pr === 1 && document.querySelectorAll('#kPrint .kpg').length === 3 && document.querySelectorAll('#kPrint .kpg.port').length === 1);
  /* ---- 7 htmlPages ---- */
  const rows = [...Array(300)].map((_, i) => '<tr><td>줄' + i + '</td><td>값</td></tr>').join(''), html = '<div class="sheet"><div class="sh">머리</div><div class="card"><h2>표</h2><table><thead><tr><th>이름</th><th>값</th></tr></thead><tbody>' + rows + '</tbody></table></div><div class="card"><h2>목록</h2><ul>' + [...Array(120)].map((_, i) => '<li>항목' + i + '</li>').join('') + '</ul></div></div>';
  for (const port of [true, false]) {
    const L = await P.htmlPages(html, { port, name: '시험' }), c = [await L[0].draw(), await L[L.length - 1].draw()];
    ok('7 htmlPages ' + (port ? '세로' : '가로') + ' ' + L.length + '쪽 · 크기', L.length > 5 && c.every((x) => x.width === (port ? 1587 : 2245) && x.height === (port ? 2245 : 1587)));
  }
  let seen = []; const h0 = window.html2canvas; window.html2canvas = (el, o) => { seen.push({ t: el.textContent, h: el.scrollHeight, head: !!el.querySelector('.sh'), th: !el.querySelector('table') || !!el.querySelector('thead') }); return h0(el, o); };
  const L = await P.htmlPages(html, { port: true }); for (const x of L) await x.draw(); const all = seen.map((x) => x.t).join('');
  ok('7 머리·표 머리 반복 · 넘침 0', seen.every((x) => x.head && x.th && x.h <= 1030), seen.map((x) => x.h));
  ok('7 줄 빠짐·겹침 0', [...Array(300)].every((_, i) => all.split('줄' + i + '값').length === 2) && [...Array(120)].every((_, i) => (all.match(new RegExp('항목' + i + '(?!\\d)', 'g')) || []).length === 1));
  return out;
});
await b.close();
let bad = 0; for (const [c, t, g] of R) { if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + t + (c ? '' : '  → ' + g)); }
if (outside.length) { bad++; console.log('FAIL 외부 호출 ' + outside.join()); } else console.log('PASS 외부 호출 0 (등기고 포함)');
console.log((bad ? '실패 ' + bad : '모두 통과') + ' / ' + (R.length + 1)); process.exit(bad ? 1 : 0);
