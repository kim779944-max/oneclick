// tools/registry-check.mjs — 등기고 프록시(/api/registry) 계약 검사 (094 · 2026-12-28)
//   node tools/registry-check.mjs
// 등기고 서버를 절대 부르지 않는다 — fetch 를 가짜로 바꿔 끼우고 호출을 센다. 키·주소·이름은 모두 지어낸 것이다.
// 뒷부분은 kakao/index.html 의 regiToDeed(등기고 요약 → ⑤ 등기부)와 gongbu/index.html 의 공시지가(쪽 넘김·연도 우선)를 원본에서 꺼내 검사한다.
import { readFileSync } from 'node:fs';
import { makeToken } from '../functions/api/_master-token.js';
let bad = 0, n = 0; const ok = (t, c, got) => { n++; if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + t + (c ? '' : '  → ' + JSON.stringify(got))); };
const PIN = 'pin-for-test', KEY = 'dgg_test_fake_0000', ADDR = '가상도 가상군 가상면 가상리 1', UNO = '1111-2222-333333';
const all = (await makeToken(PIN, 'all')).token, dx = (await makeToken(PIN, 'dx')).token, U = 'https://oneclick-4ex.pages.dev/api/registry';
const day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const mkv = (o = {}) => { const m = new Map(Object.entries(o)); return { m, get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); } }; };
let calls = [], seen = [], up = null, seq = 0;
globalThis.fetch = async (url, o = {}) => {
  const p = String(url).replace('https://deunggigo.kr/api/v1', ''); calls.push({ p, m: o.method, o });
  if (!up) throw new Error('부르면 안 되는 호출: ' + p);
  const r = await up(p, o); return r instanceof Response ? r : new Response(JSON.stringify(r.b ?? r), { status: r.s || 200, headers: { 'Content-Type': 'application/json' } });
};
for (const k of ['log', 'warn', 'error', 'info']) { const f = console[k].bind(console); console[k] = (...a) => { seen.push(a.join(' ')); f(...a); }; }
/* 상한은 인스턴스 메모리로도 세므로 시험마다 새로 불러온다 */
const fresh = () => import('../functions/api/registry.js?t=' + ++seq);
const INQ = { id: 'inq_1', status: 'pending', cost: 1190, issueType: '1', uniqueNumber: UNO };
const good = (p) => (p === '/credits/balance' ? { creditBalance: 10000 } : p === '/inquiries' ? { message: 'ok', inquiry: INQ } : { s: 500, b: {} });
async function hit({ q, body, tok = all, env = {}, key = KEY, kv = mkv(), up: u = null, origin, M, raw }) {
  calls = []; up = u; M = M || await fresh();
  const h = {}; if (tok) h['x-kts-master'] = tok; if (origin) h.Origin = origin;
  const e = { MASTER_PIN: PIN, QUOTA: kv, ...(key ? { DEUNGGIGO_API_KEY: key } : {}), ...env };
  const r = q != null ? await M.onRequestGet({ request: new Request(U + '?' + q, { headers: h }), env: e }) : await M.onRequestPost({ request: new Request(U, { method: 'POST', headers: h, body: raw ?? JSON.stringify(body) }), env: e });
  const buf = Buffer.from(await r.clone().arrayBuffer()), t = buf.toString('utf8'); seen.push(t, JSON.stringify([...r.headers])); let j = null; try { j = JSON.parse(t); } catch (_) { }
  return { s: r.status, j, h: r.headers, buf, kv, calls: calls.slice(), charged: calls.filter((c) => c.m === 'POST' && c.p === '/inquiries').length };
}
const REQ = { action: 'request', confirm: true, issueType: '1', searchDiv: '2', address: ADDR, kindCls: '2', display: '1', smryYn: 'Y' };
const is = (r, s, code) => r.s === s && r.j && r.j.ok === false && r.j.code === code;
const no = (r) => r.calls.length === 0;
let r;
/* 1 */ r = await hit({ q: 'action=balance', key: '' }); ok('1 키 없음 → 503 고정 문장 · 호출 0', r.s === 503 && r.j.ok === false && r.j.error === 'DEUNGGIGO_API_KEY 미설정' && no(r), r);
/* 2 */ r = await hit({ q: 'action=balance', tok: '' }); ok('2 비로그인 GET → 401', is(r, 401, 'bad_token') && no(r), r);
r = await hit({ body: REQ, tok: '' }); ok('2 비로그인 POST → 401', is(r, 401, 'bad_token') && no(r), r);
r = await hit({ body: REQ, tok: '', key: '' }); ok('2 비로그인 + 키 없음 → 401(키 여부를 알려 주지 않음)', is(r, 401, 'bad_token'), r);
r = await hit({ q: 'action=balance', tok: all.slice(0, -1) + (all.endsWith('0') ? '1' : '0') }); ok('2 위조 토큰 → 401', is(r, 401, 'bad_token') && no(r), r);
r = await hit({ q: 'action=balance&token=' + all, tok: '' }); ok('2 주소창 토큰은 받지 않음 → 401', is(r, 401, 'bad_token'), r);
r = await hit({ q: 'action=balance', env: { QUOTA: { get: async () => { throw 1; } } } }); ok('2 저장 칸 못 읽음 → 503 kv_fail', is(r, 503, 'kv_fail') && no(r), r);
/* 3 */ r = await hit({ q: 'action=balance', tok: dx }); ok('3 진단 표 → 403', is(r, 403, 'forbidden') && no(r), r);
/* 4 */ for (const c of [undefined, false, 'true', 1]) { r = await hit({ body: { ...REQ, confirm: c } }); ok('4 confirm=' + c + ' → 400', is(r, 400, 'confirm_required') && no(r), r); }
/* 5 */ for (const k of [undefined, '0', '9', 2]) { r = await hit({ body: { ...REQ, kindCls: k } }); ok('5 kindCls=' + k + ' → 400', is(r, 400, 'kindcls_required') && no(r), r); }
for (const k of [undefined, '2', 1]) { r = await hit({ body: { ...REQ, issueType: k } }); ok('5 issueType=' + k + ' → 400', is(r, 400, 'bad_issue_type') && no(r), r); }
r = await hit({ body: { ...REQ, searchDiv: '1', uniqueNo: '123' } }); ok('5 고유번호 형식 → 400', is(r, 400, 'bad_unique_no') && no(r), r);
r = await hit({ body: { ...REQ, address: '' } }); ok('5 주소 없음 → 400 missingFields', is(r, 400, 'INVALID_SEARCH_INPUT') && r.j.missingFields[0] === 'address' && no(r), r);
r = await hit({ body: { action: 'execute' } }); ok('5 모르는 action → 400', is(r, 400, 'bad_action') && no(r), r);
r = await hit({ raw: JSON.stringify({ ...REQ, x: 'a'.repeat(9000) }) }); ok('5 큰 본문 → 413', is(r, 413, 'too_big') && no(r), r);
r = await hit({ raw: '{' }); ok('5 깨진 본문 → 400', is(r, 400, 'bad_request') && no(r), r);
/* 6 */ r = await hit({ body: { ...REQ, callbackUrl: 'https://evil.example', bulkId: 'b', dupChk: 'Y' }, up: good });
{ const p = r.calls[1] && JSON.parse(r.calls[1].o.body); ok('6 정상 → 잔액 1번 + 과금 1번, 200', r.s === 200 && r.j.ok && r.j.id === 'inq_1' && r.j.cost === 1190 && r.calls.map((c) => c.m + c.p).join() === 'GET/credits/balance,POST/inquiries', r);
  ok('6 보낸 값', p && p.cache === false && p.kindCls === '2' && p.display === '1' && p.smryYn === 'Y' && p.cmortCheck === 'N' && !('callbackUrl' in p) && !('bulkId' in p) && !('dupChk' in p) && !('confirm' in p), p);
  ok('6 인증 헤더 · 리다이렉트 안 따라감', r.calls.every((c) => c.o.headers.Authorization === 'Bearer ' + KEY && c.o.redirect === 'manual')); }
r = await hit({ body: { ...REQ, issueType: '0' }, up: (p) => (p === '/inquiries' ? { inquiryId: 'inq_9' } : good(p)) }); ok('6 inquiryId 모양도 읽음 · 없는 금액은 지어내지 않음', r.j.id === 'inq_9' && r.j.cost === null, r.j);
r = await hit({ body: { ...REQ, cache: 'true' }, up: good }); ok('6 cache 는 true 일 때만', JSON.parse(r.calls[1].o.body).cache === false);
/* 7 */ r = await hit({ body: REQ, up: (p) => (p === '/credits/balance' ? { creditBalance: 500 } : good(p)) }); ok('7 잔액 부족 → 402 · 과금 0 · 건수 되돌림', is(r, 402, 'credit_short') && r.j.balance === 500 && r.j.need === 1190 && r.charged === 0 && JSON.parse(r.kv.m.get('rg:' + day)).n === 0, r);
r = await hit({ body: REQ, up: (p) => (p === '/credits/balance' ? { creditBalance: 1500 } : good(p)) }); ok('7 2,000원 미만 → 경고', r.s === 200 && r.j.warn === '잔액 부족 — 충전 필요', r.j);
r = await hit({ body: REQ, up: (p) => (p === '/credits/balance' ? {} : good(p)) }); ok('7 잔액을 못 읽으면 과금 안 함', r.s === 502 && r.charged === 0, r);
/* 8 */ r = await hit({ body: REQ, kv: mkv({ ['rg:' + day]: '{"n":20,"won":20000}' }), up: good }); ok('8 20건 → 429 · 호출 0', is(r, 429, 'daily_cap') && r.j.max === 20 && no(r), r);
r = await hit({ body: REQ, kv: mkv({ ['rg:' + day]: '{"n":19,"won":18000}' }), up: good }); ok('8 19건 + 1 → 통과 20건', r.s === 200 && r.kv.m.get('rg:' + day) === '{"n":20,"won":19190}', [...r.kv.m]);
r = await hit({ body: REQ, kv: mkv({ ['rg:' + day]: '{"n":3,"won":19000}' }), up: good }); ok('8 금액 상한 → 429', is(r, 429, 'daily_cap') && no(r), r);
r = await hit({ body: REQ, env: { REG_DAILY_MAX: '0' }, up: good }); ok('8 상한 0 으로 잠그기', is(r, 429, 'daily_cap'), r);
{ const M = await fresh(), kv = mkv(), R = []; calls = []; up = good; const go = () => M.onRequestPost({ request: new Request(U, { method: 'POST', headers: { 'x-kts-master': all }, body: JSON.stringify(REQ) }), env: { MASTER_PIN: PIN, QUOTA: kv, DEUNGGIGO_API_KEY: KEY } });
  for (const q of await Promise.all([...Array(25)].map(go))) R.push(q.status);
  ok('8 동시 25건 → 금액 상한(20,000원) 안에서 16건만', R.filter((s) => s === 200).length === 16 && calls.filter((c) => c.p === '/inquiries').length === 16, R); }
{ const M = await fresh(), e = { QUOTA: null, REG_DAILY_MAX: '1' }; await hit({ M, body: REQ, env: e, up: good }); r = await hit({ M, body: REQ, env: e, up: good }); ok('8 KV 없으면 메모리로 셈', is(r, 429, 'daily_cap'), r); }
r = await hit({ body: REQ, env: { QUOTA: { get: async () => null, put: async () => { throw new Error('429'); } } }, up: good }); ok('8 사용량을 못 적으면 과금 안 함', is(r, 503, 'kv_fail') && no(r), r);
/* 9 */ const PD = { title_section: [], section_a: [], section_b: [], summary_ownership: [{ name: '가나다', share: '1/1' }], cmort_list_pdf: [], trade_list_pdf: [], extra: 1 };
r = await hit({ q: 'action=status&id=inq_1', up: () => ({ inquiry: { ...INQ, status: 'completed', parsedData: PD, internal: 'x' } }) }); ok('9 상태 → 허용한 칸만', r.s === 200 && r.j.inquiry.status === 'completed' && Object.keys(r.j.inquiry.parsedData).length === 6 && !('internal' in r.j.inquiry), r.j);
for (const id of ['../etc', '', 'a', 'x/../../credits', 'inq_1?x']) { r = await hit({ q: 'action=status&id=' + encodeURIComponent(id) }); ok('9 id "' + id + '" → 400', is(r, 400, 'bad_id') && no(r), r); }
const PDF = Buffer.from([0x25, 0x50, 0x44, 0x46, 0, 255, 128, 10]);
r = await hit({ q: 'action=pdf&id=inq_1', up: () => new Response(PDF, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="a.pdf"' } }) }); ok('9 PDF 바이트 그대로', r.s === 200 && r.h.get('Content-Type') === 'application/pdf' && r.buf.equals(PDF) && r.h.get('Content-Disposition').includes('a.pdf') && r.h.get('Cache-Control') === 'no-store', r);
r = await hit({ q: 'action=pdf&id=inq_1', up: () => ({ s: 404, b: {} }) }); ok('9 PDF 없음 → 404', is(r, 404, 'pdf_not_found'), r);
r = await hit({ q: 'action=pdf&id=inq_1', up: () => new Response('<html>', { headers: { 'Content-Type': 'text/html' } }) }); ok('9 PDF 가 아닌 응답 → 502', is(r, 502, 'upstream_error'), r);
/* 10 */ r = await hit({ q: 'action=ready', origin: 'https://autooneclick.com' }); ok('10 허용 출처', r.h.get('Access-Control-Allow-Origin') === 'https://autooneclick.com' && /Origin/.test(r.h.get('Vary')), [...r.h]);
r = await hit({ q: 'action=ready', origin: 'https://evil.example' }); ok('10 다른 출처 → 헤더 없음', !r.h.has('Access-Control-Allow-Origin'));
{ const M = await fresh(), o = async (g) => M.onRequestOptions({ request: new Request(U, { method: 'OPTIONS', headers: { Origin: g } }), env: {} }), a = await o('https://oneclick-4ex.pages.dev'), b = await o('https://evil.example');
  ok('10 OPTIONS 204', a.status === 204 && a.headers.get('Access-Control-Allow-Origin') === 'https://oneclick-4ex.pages.dev' && /x-kts-master/.test(a.headers.get('Access-Control-Allow-Headers')) && b.status === 204 && !b.headers.has('Access-Control-Allow-Origin')); }
ok("10 소스에 출처 '*' 없음", !/Allow-Origin'\s*:\s*'\*'/.test(readFileSync(new URL('../functions/api/registry.js', import.meta.url), 'utf8')));
/* 12 */ const upErr = (s, b) => (p) => (p === '/credits/balance' ? good(p) : { s, b });
r = await hit({ body: REQ, up: upErr(401, { error: 'bad key ' + KEY }) }); ok('12 401 → 502 upstream_auth', is(r, 502, 'upstream_auth'), r);
r = await hit({ body: REQ, up: upErr(400, { code: 'INVALID_SEARCH_INPUT', missingFields: ['address'] }) }); ok('12 400 → code·missingFields · 건수 되돌림', is(r, 400, 'INVALID_SEARCH_INPUT') && r.j.missingFields[0] === 'address' && JSON.parse(r.kv.m.get('rg:' + day)).n === 0, r);
for (const c of ['SEARCH_NO_RESULT', 'SEARCH_AMBIGUOUS']) { r = await hit({ body: REQ, up: upErr(400, { code: c }) }); ok('12 ' + c, is(r, 400, c), r); }
r = await hit({ body: REQ, up: upErr(402, {}) }); ok('12 402 → credit_short', is(r, 402, 'credit_short'), r);
r = await hit({ body: REQ, up: upErr(409, {}) }); ok('12 409 → duplicate', is(r, 409, 'duplicate'), r);
r = await hit({ body: REQ, up: upErr(429, {}) }); ok('12 429 → upstream_rate', is(r, 502, 'upstream_rate'), r);
r = await hit({ body: REQ, up: upErr(500, {}) }); ok('12 500 → upstream_error · 접수됐을 수 있어 건수 유지', is(r, 502, 'upstream_error') && /잔액/.test(r.j.error) && JSON.parse(r.kv.m.get('rg:' + day)).n === 1, r);
r = await hit({ body: REQ, up: (p) => { if (p === '/credits/balance') return good(p); throw new Error('timeout'); } }); ok('12 끊김 → upstream_error · 다시 보내지 않음', is(r, 502, 'upstream_error') && r.charged === 1, r);
r = await hit({ q: 'action=status&id=inq_1', up: () => new Response(null, { status: 302, headers: { Location: 'https://evil.example' } }) }); ok('12 다른 곳으로 넘김 → 502', is(r, 502, 'upstream_error'), r);
/* 13 */ r = await hit({ q: 'action=ready', tok: '', key: '' }); ok('13 ready:false', r.s === 200 && JSON.stringify(r.j) === '{"ok":true,"ready":false}', r.j);
r = await hit({ q: 'action=ready', tok: '' }); ok('13 ready:true', r.s === 200 && JSON.stringify(r.j) === '{"ok":true,"ready":true}' && no(r), r.j);
r = await hit({ body: { action: 'search', address: ADDR, kindCls: '2' }, up: () => ({ totalCount: 1, results: [{ uniqueNo: UNO, address: ADDR, kindCls: '2', z: 1 }] }) }); ok('+ 검색 중계(무료)', r.s === 200 && r.j.totalCount === 1 && !('z' in r.j.results[0]) && r.charged === 0, r.j);
/* 11 */ { const kv = mkv(), M = await fresh(); await hit({ M, kv, body: { ...REQ, searchDiv: '1', uniqueNo: UNO }, up: (p) => (p === '/inquiries' ? { inquiry: { ...INQ, id: 'clx_abcdefgh' } } : good(p)) }); await hit({ M, kv, body: REQ, up: upErr(400, { code: 'SEARCH_NO_RESULT', error: KEY }) });
  const L = kv.m.get('rg:log'); ok('11 기록 2건 · 주소·고유번호·키 없음 · 번호 가림', JSON.parse(L).length === 2 && !L.includes(ADDR) && !L.includes('가상') && !L.includes(UNO) && !L.includes(KEY) && L.includes('clx_…gh') && !L.includes('abcdefgh'), L); }
r = await hit({ q: 'action=status&id=inq_1', up: () => ({ inquiry: { ...INQ, status: 'failed', errorMessage: 'key ' + KEY } }) }); ok('11 공급사가 되돌린 키도 가림', r.s === 200 && r.j.inquiry.errorMessage === 'key ***', r.j);
ok('11 모든 응답·머리글·로그에 키 0건', !seen.join('\n').includes(KEY));

/* ── E5 · regiToDeed ── */
const cut = (f, a, b) => { const s = readFileSync(new URL(f, import.meta.url), 'utf8'), i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error(f + ' 에서 못 찾음: ' + a); return s.slice(i, j); };
const regi = new Function(cut('../kakao/index.html', '/*regiToDeed:시작*/', '/*regiToDeed:끝*/') + ';return regiToDeed;')();
const row = (rank_no, purpose, rights_notes = '', cancelled = false, received_date = '2024년3월5일 제100호', cause = '') => ({ rank_no, purpose, rights_notes, cancelled, received_date, cause });
{ const R = regi({ title_section: [], summary_ownership: [{ name: '가나다', share: '1/1' }],
    section_a: [row('1', '소유권보존', '소유자 옛주인'), row('2', '소유권이전', '소유자 가나다 000000-*******', false, '2024년3월5일 제100호', '2024년2월1일 매매'), row('3', '압류', '권리자 가상시'), row('4', '가압류', '청구금액 금1,000원', true), row('5', '3번압류등기말소')],
    section_b: [row('1', '근저당권설정', '채권최고액 금480,000,000원\n채무자 가나다\n근저당권자 가상은행'), row('1-1', '1번근저당권변경', '채권최고액 금360,000,000원'), row('2', '근저당권설정', '채권최고액 금99,000,000원\n근저당권자 옛은행', true), row('3', '근저당권설정', '채권최고액 금50,000,000원\n근저당권자 다른은행'), row('4', '주택임차권', '임차보증금 금200,000,000원'), row('5', '전세권설정', '전세금 금10,000,000원'), row('6', '가처분')] });
  ok('E5 소유자·원인', R.owner === '가나다' && R.cause === '매매' && R.ok, R);
  ok('E5 근저당 — 변경은 더하지 않고 바꿈 · 말소 제외', R.mort.length === 2 && R.mort[0].won === 360000000 && R.mort[0].hist.join() === '480000000,360000000' && R.mort[0].who === '가상은행' && R.mortSum === 410000000 && !R.mortNa, R.mort);
  ok('E5 압류 등 — 3번압류는 5번이 말소, 가처분만 남음', R.seize.join() === '가처분', R.seize);
  ok('E5 임차권·전세권', R.lease.length === 1 && R.lease[0].won === 200000000 && R.lease[0].kind === '주택임차권등기' && R.other.includes('전세권') && R.other.includes('임차권'), [R.lease, R.other]); }
{ const R = regi({ section_a: [row('1', '소유권이전', '소유자 라마바 000000-*******')], section_b: [row('1', '근저당권설정', '근저당권자 가상은행')] }); ok('E5 요약이 없으면 갑구에서 소유자 · 금액 못 읽으면 미확인', R.owner === '라마바' && R.mortNa === true && R.mortSum === 0, R); }
{ const R = regi({ section_a: [row('1', '소유권이전', '소유자 라마바'), row('2', '임의경매개시결정')], section_b: [] }); ok('E5 을구 없음 = 근저당 0건 · 경매 읽음', R.mort.length === 0 && !R.mortNa && R.auction === '임의경매개시결정', R); }
{ const R = regi({ section_a: [row('1', '소유권이전', '소유자 라마바')] }); ok('E5 을구 칸 자체가 없는 응답 = 미확인', R.mortNa === true, R); }
ok('E5 빈 응답은 만들지 않음', regi(null) === null && regi({}) === null);

/* ── D2 · /gongbu/ 공시지가 (시험자료 = 지시서 실측: 42행 중 2026년 2행이 2쪽) ── */
{ const src = cut('../gongbu/index.html', 'function nedPrice(pnu)', '/* ---------- 용도지역'), F = [];
  for (let y = 1990; y <= 2025; y++) F.push({ stdrYear: String(y), pblntfPclnd: y === 2025 ? '36100' : y === 2024 ? '40800' : '1000', pblntfDe: y + '-04-30' });
  while (F.length < 40) F.unshift({ stdrYear: '1990', pblntfPclnd: '1000', pblntfDe: '1990-01-01' }); F.push({ stdrYear: '2026', pblntfPclnd: '44900', pblntfDe: '2026-04-30' }, { stdrYear: '2026', pblntfPclnd: '44900', pblntfDe: '2026-04-30' });
  let pages = [], tc = '42', broken = 0; const jsonp = async (u) => { const p = +/pageNo=(\d+)/.exec(u)[1]; pages.push(p); return p === broken ? { __err: 'net' } : { indvdLandPrices: { ...(tc ? { totalCount: tc } : {}), field: F.slice((p - 1) * 40, p * 40) } }; };
  const { nedPrice, jigaOf } = new Function('jsonp', 'arr', 'NED', 'S', 'DOMAIN', src + ';return {nedPrice,jigaOf};')(jsonp, (v) => (Array.isArray(v) ? v : v ? [v] : []), 'x', { key: 'k' }, 'd');
  let p = await nedPrice('1'), g = jigaOf(p, { stdrYear: '2026', pblntfPclnd: '44900' }); ok('D2 2쪽까지 받아 2026 · 직전 2025 · +24.38%', pages.join() === '1,2' && g.unit === 44900 && g.yr === '2026' && g.day === '2026-04-30' && g.prevYr === '2025' && g.prevUnit === 36100 && ((g.unit - g.prevUnit) / g.prevUnit * 100).toFixed(2) === '24.38', [pages, g]);
  broken = 2; pages = []; p = await nedPrice('1'); g = jigaOf(p, { stdrYear: '2026', pblntfPclnd: '44900' }); ok('D2 2쪽이 끊겨도 토지특성 2026 을 씀 · 직전 2025', p.stdrYear === '2025' && g.unit === 44900 && g.yr === '2026' && g.prevYr === '2025' && g.prevUnit === 36100, g);
  broken = 0; tc = ''; pages = []; await nedPrice('1'); ok('D2 totalCount 없으면 1쪽', pages.join() === '1', pages);
  tc = '99999'; pages = []; await nedPrice('1'); ok('D2 끝없이 돌지 않음', pages.length <= 10, pages);
  g = jigaOf({ stdrYear: '2026', pblntfPclnd: '500' }, { stdrYear: '2025', pblntfPclnd: '400' }); ok('D2 토지특성이 옛 연도면 공시지가 우선', g.unit === 500 && g.yr === '2026', g);
  g = jigaOf(null, { stdrYear: '2026', pblntfPclnd: '400' }); ok('D2 공시지가가 없으면 토지특성', g.unit === 400 && g.yr === '2026' && !g.prevUnit, g); g = jigaOf(null, null); ok('D2 둘 다 없으면 0', g.unit === 0 && g.yr === '', g); }
console.log(`\n${n - bad}/${n} 통과 · 등기고 실호출 0건`); process.exit(bad ? 1 : 0);
