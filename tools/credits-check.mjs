// tools/credits-check.mjs — 자체 크레딧 골격(/api/credits)·충전 화면·규정 문서 계약 검사 (096 · 2026-12-28)
//   node tools/credits-check.mjs
// 네트워크 0 — fetch 와 저장 칸을 가짜로 바꿔 끼우고 호출을 센다. 키는 모두 지어낸 것이다.
import { readFileSync } from 'node:fs';
import { onRequest, calc, amountError, PRICE, modeOf, maxOrder } from '../functions/api/credits.js';
let bad = 0, n = 0; const ok = (t, c, got) => { n++; if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + t + (c ? '' : '  → ' + JSON.stringify(got))); };
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
let net = 0, io = 0; globalThis.fetch = async () => { net++; throw new Error('부르면 안 되는 호출'); };
const trap = () => new Proxy({}, { get: () => () => { io++; return null; } });
const U = 'https://oneclick-4ex.pages.dev/api/credits', DGG = 'dgg_test_fake_0000', CK = 'test_ck_fake_0000', SK = 'test_sk_fake_0000';
const hit = async (q, o = {}, env = {}) => { const r = await onRequest({ request: new Request(U + q, o), env: { QUOTA: trap(), LISTING2: trap(), DB: trap(), DEUNGGIGO_API_KEY: DGG, ...env } }), t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (_) { } return { s: r.status, j, t, h: r.headers }; };
let r;
/* 1 계산 */
for (const [a, v, t] of [[10000, 1000, 11000], [30000, 3000, 33000], [50000, 5000, 55000], [100000, 10000, 110000]]) { r = calc(a); ok('계산 ' + a, r.vat === v && r.total === t && r.credit === a && r.supply === a && !amountError(a), r); }
for (const a of [0, 9000, 9999, 10500, NaN, '10000', -10000, 10000.5]) ok('금액 거절 ' + a, amountError(a) === 'amount_invalid', amountError(a));
ok('상한 1,000,000 까지', amountError(1000000) === '' && amountError(1001000) === 'amount_too_large');
ok('CREDIT_MAX_ORDER 로 상한 변경 · 이상한 값은 무시', maxOrder({ CREDIT_MAX_ORDER: '500000' }) === 500000 && maxOrder({ CREDIT_MAX_ORDER: 'x' }) === 1000000 && maxOrder({ CREDIT_MAX_ORDER: '5' }) === 1000000);
ok('판매가와 부가세 포함가', PRICE.read === 2000 && PRICE.issue === 2300 && PRICE.readVat === calc(2000).total && PRICE.issueVat === calc(2300).total, PRICE);
/* 2 config */
const cfg = (env) => hit('?action=config', {}, env);
r = await cfg({}); ok('키 없음 → 200 · off', r.s === 200 && r.j.ok && r.j.ready === false && r.j.mode === 'off' && r.j.clientKey === '' && r.j.minCharge === 10000 && r.j.unit === 1000 && r.j.maxOrder === 1000000, r.j);
r = await cfg({ TOSS_CLIENT_KEY: CK }); ok('클라이언트 키만 → 잠김', r.j.ready === false && r.j.clientKey === '', r.j);
r = await cfg({ TOSS_SECRET_KEY: SK }); ok('시크릿 키만 → 잠김', r.j.ready === false && !r.t.includes(SK), r.j);
r = await cfg({ TOSS_CLIENT_KEY: CK, TOSS_SECRET_KEY: SK }); ok('둘 다 테스트 → test · 시크릿 0', r.j.ready && r.j.mode === 'test' && r.j.clientKey === CK && !r.t.includes(SK) && !r.t.includes(DGG), r.j);
r = await cfg({ TOSS_CLIENT_KEY: 'live_ck_fake_0000', TOSS_SECRET_KEY: 'live_sk_fake_0000' }); ok('둘 다 라이브 → live · 시크릿 0', r.j.mode === 'live' && !r.t.includes('live_sk'), r.j);
ok('테스트·라이브가 섞이면 잠김', modeOf({ TOSS_CLIENT_KEY: CK, TOSS_SECRET_KEY: 'live_sk_fake_0000' }) === 'off' && modeOf({ TOSS_CLIENT_KEY: 'abc', TOSS_SECRET_KEY: 'abc' }) === 'off');
r = await cfg({ TOSS_CLIENT_KEY: SK, TOSS_SECRET_KEY: SK }); ok('시크릿을 클라이언트 칸에 잘못 넣어도 가린다', !r.t.includes(SK), r.t);
/* 3 돈 문 — 키가 다 있어도 전부 503 */
for (const env of [{}, { TOSS_CLIENT_KEY: CK, TOSS_SECRET_KEY: SK }]) {
  for (const a of ['order', 'confirm', 'balance', 'ledger', 'deduct', 'restore', 'refund', 'config', '모르는것']) {
    const p = await hit('', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: a, amount: 10000, paymentKey: 'fake', orderId: 'kts-fake' }) }, env), g = a === 'config' ? p : await hit('?action=' + encodeURIComponent(a), {}, env);
    ok('503 not_live — ' + a + (env.TOSS_SECRET_KEY ? ' (키 있음)' : ''), [p, g].every((x) => x.s === 503 && x.j.ok === false && x.j.code === 'not_live'), [p.s, g.s]);
  }
}
r = await hit('', { method: 'POST', body: '{깨진' }); ok('깨진 본문도 503', r.s === 503, r.s);
r = await hit(''); ok('action 없음 → 503', r.s === 503, r.s);
r = await hit('', { method: 'OPTIONS', headers: { Origin: 'https://autooneclick.com' } }); ok('OPTIONS 204 · 우리 출처 허용', r.s === 204 && r.h.get('access-control-allow-origin') === 'https://autooneclick.com', r.s);
r = await hit('?action=config', { headers: { Origin: 'https://example.com' } }); ok('다른 출처에는 CORS 허용 안 함', !r.h.get('access-control-allow-origin'));
ok('외부 호출 0 · 저장 칸 접근 0', net === 0 && io === 0, { net, io });
/* 4 /billing/ */
const B = read('billing/index.html'), R = read('refund/index.html'), T = read('terms.html'), V = read('privacy.html'), K = read('kakao/index.html');
const all = (s, L) => L.filter((x) => !s.includes(x)), none = (s, L) => L.filter((x) => s.includes(x));
const BIZ = ['케이티에스', '김태수', '619-59-00840', '경기도 하남시 조정대로 45 미사센텀비즈 F동 803호', '010-2002-2899', 'kim779944@gmail.com', '케이뱅크 100-301-702201 (예금주: 케이티에스(김태수))', '간이과세자 면제 확인 필요 (PG 심사 시 확인)'];
r = all(B, ['>10,000원<', '>30,000원<', '>50,000원<', '>100,000원<', '직접 입력', '최소 10,000원부터 1,000원 단위로 충전할 수 있습니다.', '2,000원', '2,300원', '부가세 포함 2,200원', '부가세 포함 2,530원', '>카드로 충전하기<', '결제 준비 중', '결제 후 크레딧이 즉시 지급되며, 크레딧을 조회에 사용하면 청약철회가 제한됩니다.', '크레딧 잔액은 정식 오픈 후 표시됩니다.', '(입금만으로 자동 적립되지 않습니다.)', 'href="/refund/"', 'href="/terms.html"', 'href="/privacy.html"', ...BIZ]); ok('충전 화면 문구 정본', !r.length, r);
ok('충전 화면에 원가·공급사 이름 0', !none(B, ['등기고', '1,190', '1,490', '원가', '마진', 'SECRET']).length, none(B, ['등기고', '1,190', '1,490', '원가', '마진', 'SECRET']));
ok('동의 체크박스 1개 · 결제 단추는 잠긴 채 시작', (B.match(/<input type="checkbox"/g) || []).length === 1 && /id="bPay"[^>]* disabled>/.test(B));
const f = new Function(B.split('/*calc:시작*/')[1].split('/*calc:끝*/')[0] + ';return calc')(); ok('화면 계산식 = 서버 계산식', Array.from({ length: 991 }, (_, i) => 10000 + i * 1000).every((x) => JSON.stringify(f(x)) === JSON.stringify(calc(x))));
ok('토스 SDK 는 미리 싣지 않는다', !/<script[^>]+tosspayments/.test(B));
/* 5 규정 문서 */
const H = ['크레딧이란', '충전 금액', '사용(차감)', '실패 시 자동 복원', '취소', '미사용 크레딧 환불', '환불 방법', '청약철회 제한', '회사의 귀책', '요금·규정 변경', '증빙', '유효기간'];
r = H.filter((h, i) => !R.includes('<h2>' + (i + 1) + '. ' + h + '</h2>')); ok('환불 규정 12조', !r.length, r);
r = all(R, ['10,000원', '7일', '2,000원', '2,300원', '자동으로 복원', '청약철회', '확정 전', ...BIZ]); ok('환불 규정 핵심 문구·사업자 정보', !r.length, r);
for (const [t, s] of [['환불 규정', R], ['이용약관', T], ['개인정보', V]]) ok(t + '에 원가 0', !none(s, ['1,190', '1,490', '등기고 원가', '마진']).length);
ok('이용약관 7장·개정 시행일·기존 시행일', !all(T, ['<h2>7. 크레딧 충전·사용·환불</h2>', '개정 시행일 2027년 1월 4일', '시행일 2026년 12월 8일', '토스페이먼츠 결제창', '카드 정보를 회사가 직접 받지 않습니다.', '/billing/', '/refund/']).length && (T.match(/<h2>/g) || []).length === 7);
ok('개인정보 추가 문장·개정 시행일·기존 문장', !all(V, ['토스페이먼츠(주) — 카드 결제 처리·결제 취소', '개정 시행일 2027년 1월 4일', '시행일 2026년 12월 18일', '소비자 불만·분쟁처리 기록 3년', '회사는 회원가입을 받지 않으며']).length && (V.match(/<h2>/g) || []).length === 5);
/* 6 1초 진단 이동 단추 */
r = all(K, ['id="kNav"', 'id="kNavBack"', 'id="kNavHome"', 'function goHome(', 'function backStep(', 'guard: 1', '한 번 더 뒤로가기를 누르면 이 화면을 나갑니다.', 'id="kSvBack"', 'id="kSvBack2"', 'id="kPvBack"', 'id="hbBack"', 'if (!same) put({ k: n })']); ok('이동 단추·가드·기존 단추 유지', !r.length, r);
ok('popstate 처리기 1개', (K.match(/addEventListener\('popstate'/g) || []).length === 1);
ok('.hwpx 0', !none(B + R, ['.hwpx']).length);
console.log((bad ? '실패 ' + bad + ' / ' : '모두 통과 / ') + n + ' · 외부 호출 ' + net + '건'); process.exit(bad ? 1 : 0);
