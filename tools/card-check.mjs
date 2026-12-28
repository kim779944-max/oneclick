// tools/card-check.mjs — 자동매물장 물건표 회귀 검사 (680 · 2026-12-28)     node tools/card-check.mjs
//   ① 집합건물 한 호실에 건물 전체 면적·평당가·공시지가 총액이 찍히지 않는가  ② 융자·실투자금  ③ 단독건물·토지는 예전 그대로인가
// 이 저장소는 공개다 — 시험 글은 모두 지어낸 것이다(실제 매물 원문은 넣지 않는다).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
export function load(root, files = ['listing/gold.js', 'listing/gb2.js', 'bizcard/parse.js', 'listing2/v2/card.js']) {
  const w = { localStorage: { getItem: () => null, setItem() { } }, location: { hostname: 'autooneclick.com', origin: '' }, setTimeout, clearTimeout, console, Promise, encodeURIComponent, decodeURIComponent };
  w.window = w; vm.createContext(w); for (const f of files) vm.runInContext(readFileSync(join(root, f), 'utf8'), w, { filename: f }); return w;
}
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let bad = 0; const eq = (n, g, e) => { const ok = JSON.stringify(g) === JSON.stringify(e); if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '  → ' + JSON.stringify(g) + ' / 기대 ' + JSON.stringify(e))); };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const w = load(root), P = w.KTS_PARSE, C = w.KTS_CARD, O = { photos: ['x'], names: [] }, uk = 1e8;
  const L = (t) => { const p = P.parse(t); return p.loanFree ? '없음' : p.loan ? p.loan / uk : null; };

  /* ── 융자 ── */
  for (const [t, e] of [
    ['매매 10억 융자9억3천', 9.3], ['매매 10억 융자 3억5', 3.5], ['매매 10억 융자 3억 5,000', 3.5], ['매매 10억 융자 3억5,500만원', 3.55], ['매매 10억 융자금: 300,000,000원', 3], ['매매 10억 융자 30,000만원', 3],
    ['매매 10억 융자 5000', 0.5], ['매매 10억 융자 2천5백만', 0.25], ['매매 10억 융자 1억2천5백', 1.25], ['매매 10억/융자/3억/보증금 5천', 3], ['매매 10억, 융자, 3억', 3], ['매매 10억\n융자\n3억', 3], ['매매 10억 융자 70%', 7], ['매매 10억 대출 65프로', 6.5],
    ['매매 10억 은행대출 4억', 4], ['매매 10억 담보대출 4억', 4], ['매매 10억 대출(농협) 4억', 4], ['매매 10억 국민은행 4억', 4], ['매매 10억 융자승계 3억', 3], ['매매 10억 융자 3억 승계가능', 3], ['매매 10억 융자승계', null], ['매매 10억 3억 융자 승계', 3], ['매매 10억 융자 있음 3억', 3],
    ['매매 10억 채권최고액 3억6천', 3.6], ['매매 10억 근저당 채권최고액 360,000,000원', 3.6], ['매매 10억 융자 3억(채권최고액 3억6천)', 3], ['매매 10억 근저당 설정 2억', 2],
    ['매매 10억 무융자', '없음'], ['매매 10억 융자무', '없음'], ['매매 10억 융자 없음', '없음'], ['매매 10억 대출 전혀 없음', '없음'], ['무융자 3억 매매', '없음'], ['매매 10억 융자 0원', '없음'],
    ['매매 10억 대출 7억 가능', null], ['매매 10억 대출 70%까지 가능', null], ['매매 10억 대출가능 7억', null], ['매매 10억 대출 무이자', null], ['매매 10억 융자 금리 4.5%', null], ['매매 10억 대출이자 300만', null], ['1층 은행 3억/1000 매매 50억', null], ['매매 10억', null],
    ['매매 10억 융자 3억 2천/100', 3], ['매매 10억 융자 3억 201호 비어 있음', 3], ['매매 10억 융자 3억\n500/30', 3], ['공장 45억 융자 30억 교환 가능 (아파트나 상가)', 30], ['융자 3억 매매 10억', 3], ['융자/3억/매매 10억', 3], ['융자 있음 / 3억 매매', null], ['융자 3억, 급매합니다 매매가 10억', 3]]) eq('융자 「' + t.replace(/\n/g, '⏎') + '」', L(t), e);
  eq('융자가 매매가에 더해지지 않는다', P.parse('급매 7억5천 융자 1억8천').price, 7.5e8);
  eq('융자만 적힌 글은 매매가를 만들지 않는다', P.parse('매매 협의, 융자 3억').price, null);
  eq('줄 바뀐 금액 하나는 매매가', [P.parse('상가 융자승계\n3억5천').price, L('상가 융자승계\n3억5천')], [3.5e8, null]);
  eq('사규 고정값(금구리)', (({ price, loan }) => [price, loan])(P.parse('충북 옥천군 옥천읍 금구리 64-28\n매가 7억5천 대출 1억8천')), [7.5e8, 1.8e8]);

  /* ── 물건표 ── 건물 대장은 일부러 큰 값: 대지 12,345㎡ · 연면적 45,678㎡ · 공시지가 1,000,000원/㎡ */
  const GB = (reg, x) => ({ st: 'OK', char: { lndpclAr: '12345', pblntfPclnd: '1000000', lndcgrCodeNm: '대' }, jiga: 1e6, use: [{ nm: '제2종일반주거지역' }], bld: { st: 'OK', items: [{ regstrGbCdNm: reg, platArea: 12345, totArea: 45678, useAprDay: '20030512', mainPurpsCdNm: '공동주택', strctCdNm: '철근콘크리트구조', grndFlrCnt: 5 }] }, ...x });
  const M = (l, gb) => C.model({ _id: 'a', addr: '시험리 1-2', ...l }, { ...O, gb });
  const sp = (m) => m.specs.map((s) => s.lab + '=' + s.val), all = (m) => JSON.stringify([m.specs, m.mkt, m.money, m.sub]);
  const whole = /12,345|45,678|123억|3,734|13,817/;
  const V = '시험리 1-2 가동 301호 빌라 매매\n전용 59.94㎡ / 공급 84.5㎡ / 대지권 32.1㎡\n매매가 2억\n융자/1억2천, 보증금 3천';
  let m = M({ src: '문자', raw: V, type: '빌라', deal: '매매', price: '2억' }, GB('집합'));
  eq('빌라 면적 3종', [sp(m)[0], sp(m)[3], m.specs[3].note], ['전유면적=59.94㎡ (18평)', '공급면적=84.5㎡ (26평)', '대지권 32.1㎡ · 2003년']);
  eq('빌라 공통 스펙은 표제부에서', [m.specs[2].val, m.specs[2].note], ['공동주택 · 철근콘크리트구조', '지상 5층']);
  eq('빌라 공시지가는 단가만', [m.specs[4].val, /약/.test(m.specs[4].note)], ['1,000,000원/㎡', false]);
  eq('빌라 평당가 = 2억 ÷ 18.13평', m.mkt[0], '전유 평당 1,103만 원');
  eq('빌라 융자·실투자금', [m.money.loan, m.money.dep, m.money.realInvest], [1.2e8, 3e7, 5e7]);
  eq('빌라에 통건물 숫자 0', whole.test(all(m)), false);
  m = M({ src: '문자', raw: '시험동 1-2 101동 1203호 아파트 매매 5억', type: '아파트', price: '5억' }, GB('집합', { exposM2: 84.97, gongyuM2: 40.03, expos: { st: 'OK' } }));
  eq('글에 면적이 없으면 전유부', [sp(m)[0], m.specs[0].note, sp(m)[3], whole.test(all(m))], ['전유면적=84.97㎡ (26평)', '건축물대장 전유부 기준', '계약면적=125㎡ (38평)', false]);
  m = M({ src: '문자', raw: '시험동 1-2 101동 1203호 아파트 매매 5억', type: '아파트', price: '5억' }, GB('집합'));
  eq('전유부도 없으면 비워 둔다', [sp(m)[0], sp(m)[3], m.mkt[0], whole.test(all(m))], ['전유면적=—', '공급면적=—', '2003년 준공', false]);
  m = M({ src: '문자', raw: '시험동 아파트 34평 5억', type: '아파트', price: '5억', area: '34평' }, GB('집합')); eq('라벨 없는 평수', [sp(m)[0], m.specs[0].note, m.mkt[0]], ['면적=112.4㎡ (34평)', '전용·공급 구분 확인', '평당 1,471만 원']);
  m = M({ src: '문자', raw: '시험동 1-2 상가 60평 6억5천 융자3억', type: '상가', price: '6억 5천만' }, GB('집합')); eq('상가 — 대장이 집합이면 호실', [m.specs[0].lab, whole.test(all(m)), m.money.realInvest], ['면적', false, 3.5e8]);
  m = M({ src: '문자', raw: '오피스텔 공급/전용 52/26㎡ 매매 1억', type: '오피스텔', price: '1억' }, null); eq('공급/전용 묶음', [sp(m)[0], sp(m)[3]], ['전유면적=26㎡ (8평)', '공급면적=52㎡ (16평)']);
  m = M({ src: '문자', raw: '상가 실평수 23평(2개) 실평수 30평(4개) 매매 16억', type: '상가', price: '16억' }, null); eq('전용면적이 여럿이면 평당가를 만들지 않는다', [m.specs[0].val, m.mkt.length], ['호실별로 다름', 0]);
  eq('대지권 분의 표기', P.unitAreas('대지권 1234.5분의 23.4 전용 18평').land, 23.4);

  /* 전유부 조회 — 가짜 대장으로. 동마다 같은 호가 있고 100줄을 넘는 단지 */
  const row = (d, gb, area) => ({ dongNm: d, hoNm: '1202호', exposPubuseGbCdNm: gb, area }), DB = [];
  for (let d = 1; d <= 40; d++) DB.push(row('' + d, '전유', 50 + d), row('' + d, '공용', 10), row('' + d, '공용', 5));
  const ask = async (dong, broken) => {
    w.fetch = async (u) => { const q = new URL(u).searchParams; if (/kakao/.test(u)) return { ok: true, json: async () => ({ documents: [{ x: 1, y: 1, address_name: 'x', address: { b_code: '1234567890', main_address_no: '1' } }] }) };
      const no = +q.get('pageNo'); if (broken && no > 1) return { json: async () => ({ ok: false }) }; const all = DB.filter((r) => r.hoNm === q.get('hoNm') && (!q.get('dongNm') || r.dongNm === q.get('dongNm')));
      return { json: async () => ({ response: { body: { totalCount: '' + all.length, items: { item: all.slice(no * 100 - 100, no * 100) } } } }) }; };
    const r = await w.KTS_GB2.lookup('시험동 1', null, { unit: { dong, hos: ['1202호'] } }); return [r.exposM2 ?? null, r.gongyuM2 ?? null, r.expos.st]; };
  eq('전유부 — 동·호가 맞는 집만', await ask('12동'), [62, 15, 'OK']); eq('전유부 — 동을 모르면 만들지 않는다', await ask(''), [null, null, 'AMBIG']);
  eq('전유부 — 뒤쪽이 오류면 부분 합계를 쓰지 않는다', await ask('', true), [null, null, 'EMPTY']); eq('전유부 — 없는 동', (await ask('99동'))[0], null);

  /* 저장값 우선 */
  const S = (loan, raw = '토지 100평 매매 10억 융자 5억') => { const x = M({ src: '문자', raw, type: '토지', price: '10억', loan }, null).money; return [x.loan, x.metrics[0].val, x.realInvest]; };
  eq('저장값 「3억」이 글보다 먼저', S('3억'), [3e8, '3억 원', 7e8]); eq('저장값 숫자(원)', S(3e8)[0], 3e8); eq('저장값 숫자(만원)', S(30000)[0], 3e8); eq('저장값 「70%」', S('70%')[0], 7e8); eq('저장값 「없음」', S('없음'), [null, '없음', 1e9]); eq('저장값 빈칸 → 글', S('')[0], 5e8);
  eq('특징 칸 「융자 무」', M({ src: '문자', raw: '토지 100평 매매 10억', type: '토지', price: '10억', features: '융자 무' }, null).money.metrics[0].val, '없음');
  eq('적힌 것이 없으면 미확인', S(undefined, '토지 100평 매매 10억')[1], '미확인');

  /* 통건물·토지는 건물 전체 값 그대로 */
  const T = (l, gb) => { const x = M({ src: '문자', price: '10억', ...l }, gb); return [x.specs[0].lab, x.specs[3].lab, /연면적|대지/.test(x.mkt.join())]; }, W = ['대지면적', '연면적', true];
  eq('단독주택', T({ raw: '시험리 1-2 단독주택 매매 10억', type: '주택' }, GB('일반')), W);
  eq('토지', T({ raw: '시험리 1-2 토지 매매 10억', type: '토지' }, { ...GB('일반'), bld: { items: [] } }), W);
  eq('다가구(호실 여럿)', T({ raw: '시험동 1-2 다가구 매매 10억\n201호 500/35\n202호 500/35', type: '주택' }, GB('일반')), W);
  eq('빌라 통매매', T({ raw: '시험동 1-2 빌라 통매매 10억', type: '빌라' }, GB('집합')), W);
  eq('공장 — 아파트와 교환 원함', T({ raw: '시험리 1-2 공장 매매 10억 교환 가능 (아파트나 상가)', type: '공장' }, GB('일반')), W);
  eq('임야 — 오피스텔과 교환', T({ raw: '시험리 1-2 임야 1637평 매매 10억 오피스텔이나 상가와 교환', type: '임야' }, null), W);
  eq('상가 건물(대장 일반)', T({ raw: '시험동 1-2 상가 건물 매매 10억', type: '상가' }, GB('일반')), W);
  eq('농지전용·전용주거지역은 호실 표기가 아니다', T({ raw: '시험리 1-2 매매 10억 농지전용 300평 제1종전용주거지역', type: '' }, null).slice(0, 2), W.slice(0, 2));

  /* 손대지 않기로 한 것 */
  m = M({ src: '문자', raw: '시험동 1-2 101호 빌라 매매 2억 입금가 1억8천 전용 59㎡', title: '빌라 입금가 1억8천', type: '빌라', price: '2억' }, null);
  eq('입금가·번지 가림', [/입금|1억\s*8/.test(JSON.stringify(m)), m.addr], [false, '시험리']);
  console.log(bad ? '\n실패 ' + bad + '건' : '\n모두 통과'); process.exit(bad ? 1 : 0);
}
