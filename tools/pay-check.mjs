// tools/pay-check.mjs — 회원·충전·차감·영수증 서버 검사 (731). node tools/pay-check.mjs · 네트워크 0(결제사·문자·발급처는 가짜)
import { DatabaseSync } from 'node:sqlite';
import * as M from '../functions/api/member.js'; import * as C from '../functions/api/credits.js'; import * as I from '../functions/api/issue.js'; import { makeToken } from '../functions/api/_master-token.js';
export function d1() {   /* D1 흉내: batch = 한 덩어리 */
  const s = new DatabaseSync(':memory:');
  const st = (sql, a = []) => ({ bind: (...x) => st(sql, x), run: async () => { const r = s.prepare(sql).run(...a); return { meta: { changes: Number(r.changes) } }; }, first: async () => { const r = s.prepare(sql).get(...a); return r ? { ...r } : null; }, all: async () => ({ results: s.prepare(sql).all(...a).map((r) => ({ ...r })) }), _x: () => s.prepare(sql).run(...a) });
  return { prepare: (q) => st(q), batch: async (L) => { s.exec('BEGIN'); try { L.forEach((x) => x._x()); s.exec('COMMIT'); } catch (e) { s.exec('ROLLBACK'); throw e; } }, raw: s };
}
export const kvOf = () => { const m = new Map(); return { get: async (k, t) => { const v = m.get(k); return v == null ? null : t === 'arrayBuffer' ? v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength) : v; }, put: async (k, v) => { m.set(k, v); }, m }; };
const main = process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop());
if (main) {
  let n = 0, bad = 0; const ok = (t, c, g) => { n++; if (!c) bad++; console.log((c ? 'PASS ' : 'FAIL ') + t + (c ? '' : ' → ' + JSON.stringify(g))); };
  const O = 'https://autooneclick.com', base = () => ({ DB: d1(), QUOTA: kvOf(), PAY_SECRET: 'x'.repeat(40), MASTER_PIN: '1234', TOSS_CLIENT_KEY: 'test_ck_fake0', TOSS_SECRET_KEY: 'test_sk_fake0', SOLAPI_KEY: 'k', SOLAPI_SECRET: 's', SMS_SENDER: '01000000000' });
  const F = { calls: [], toss: {}, mode: 'ok', cancel: 'ok', code: '', pdf: true, deed: 'completed', found: null };
  globalThis.fetch = async (u, o = {}) => {
    u = String(u); F.calls.push(u); const J = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { 'content-type': 'application/json' } });
    if (u.includes('solapi')) { F.code = /(\d{6})/.exec(JSON.parse(o.body).message.text)[1]; return J({}); }
    if (u.endsWith('/confirm')) { const b = JSON.parse(o.body); if (F.mode === 'reject') return J({ code: 'REJECT_CARD', message: '거절' }, 400); if (F.toss[b.paymentKey]) return J({ code: 'ALREADY_PROCESSED_PAYMENT' }, 400); F.toss[b.paymentKey] = { status: 'DONE', orderId: b.orderId, totalAmount: F.mode === 'less' ? 100 : b.amount, receipt: { url: 'https://dashboard.tosspayments.com/receipt/x' } }; if (F.mode === 'cut') { F.mode = 'ok'; throw new Error('cut'); } return J(F.toss[b.paymentKey]); }
    if (u.endsWith('/cancel')) { const k = u.split('/').at(-2); if (F.cancel === 'no') return J({ code: 'NO' }, 400); if (F.cancel === 'cut') return J({}, 500); F.cbody = JSON.parse(o.body); F.toss[k].status = F.cbody.cancelAmount ? 'PARTIAL_CANCELED' : 'CANCELED'; return J(F.toss[k]); }
    if (u.includes('tosspayments')) { if (F.cancel === 'cut') return J({}, 500); const p = F.toss[u.split('/').pop()]; return p ? J(p) : J({ code: 'NOT_FOUND' }, 404); }
    if (u.includes('apick.app')) { F.form = Object.fromEntries(o.body); return J(F.pdf ? { data: { result: { doc: { 발급문서: btoa('%PDF-1.4 ' + 'x'.repeat(300)) } } } } : { data: { success: 0 } }); }
    if (u.endsWith('/property-search')) return J({ results: F.found });
    if (u.endsWith('/inquiries')) { F.inq = JSON.parse(o.body); return J({ inquiry: { id: 'inq-1234' } }); }
    if (u.endsWith('/pdf')) return new Response('%PDF-1.4 ' + 'y'.repeat(300)); if (u.includes('/inquiries/')) return J({ inquiry: { status: F.deed } });
    throw new Error('모르는 호출 ' + u);
  };
  const hit = async (X, env, q, b, ck, h = {}) => { const r = await (b ? X.onRequestPost : X.onRequestGet)({ env, request: new Request(O + '/api/x' + q, { method: b ? 'POST' : 'GET', headers: { ...(b ? { Origin: O, 'Content-Type': 'application/json' } : {}), ...(ck ? { Cookie: ck } : {}), 'CF-Connecting-IP': '1.1.1.1', ...h }, ...(b ? { body: JSON.stringify(b) } : {}) }) }); const t = await r.text(); let j; try { j = JSON.parse(t); } catch (_) { } return { s: r.status, j, t, ck: (r.headers.get('set-cookie') || '').split(';')[0], sc: r.headers.get('set-cookie') || '' }; };
  const login = async (e, p) => { e.DB.raw.exec('CREATE TABLE IF NOT EXISTS zz(a)'); await hit(M, e, ''); e.DB.raw.exec('UPDATE login_codes SET created_at=created_at-61000'); await hit(M, e, '', { action: 'code', phone: p }); return (await hit(M, e, '', { action: 'verify', phone: p, code: F.code })).ck; };
  const charge = async (e, ck, a, key) => { const o = (await hit(C, e, '', { action: 'order', amount: a, agree: true }, ck)).j; return { o, c: await hit(C, e, '', { action: 'confirm', orderId: o.orderId, paymentKey: key, amount: o.total }, ck) }; };
  const bal = async (e, ck) => (await hit(C, e, '?action=balance', 0, ck)).j.balance;
  let e = base(), r, a;
  /* 잠김 */
  for (const x of [{}, { DB: d1() }, { ...base(), PAY_SECRET: 'short' }, { ...base(), DB: undefined }, { ...base(), TOSS_CLIENT_KEY: 'live_ck_1', TOSS_SECRET_KEY: 'live_sk_1' }, { ...base(), TOSS_SECRET_KEY: 'live_sk_1' }]) { r = await hit(C, x, '?action=config'); const p = await hit(C, x, '', { action: 'order', amount: 10000, agree: true }); ok('설정이 모자라면 잠김', r.j.ready === false && r.j.clientKey === '' && p.s === 503, [r.j, p.s]); }
  /* 로그인 */
  r = await hit(M, e, '', { action: 'code', phone: '02-123-4567' }); ok('이상한 번호 거절', r.s === 400);
  r = await hit(M, e, '', { action: 'code', phone: '010-1111-2222' }); ok('문자 보냄 · 번호가 답에 없음', r.j.ok && !r.t.includes(F.code), r.j);
  r = await hit(M, e, '', { action: 'code', phone: '01011112222' }); ok('1분 안 재발송 막음', r.s === 429);
  const good = F.code; for (let i = 0; i < 5; i++) r = await hit(M, e, '', { action: 'verify', phone: '01011112222', code: good === '000000' ? '111111' : '000000' }); ok('틀린 번호 5번', r.j.code === 'code_wrong', r.j);
  r = await hit(M, e, '', { action: 'verify', phone: '01011112222', code: good }); ok('5번 틀리면 맞는 번호도 막힘', r.s === 429, r.j);
  const A = await login(e, '01011112222'), B = await login(e, '01033334444'); ok('로그인 표 2개', A.length > 70 && B.length > 70 && A !== B, [A, B]);
  r = await hit(M, e, '', { action: 'verify', phone: '01033334444', code: F.code }); ok('인증번호 재사용 막음', r.s === 400, r.j);
  ok('전화번호 원문 저장 0', !JSON.stringify(e.DB.raw.prepare('SELECT * FROM members').all()).includes('1111222'));
  r = await hit(M, e, '', { action: 'logout' }, A, { Origin: 'https://evil.com' }); ok('다른 사이트 요청 막음', r.s === 403);
  r = await hit(M, e, '', { action: 'admin' }); ok('관리자 표 없이 admin 막음', r.s === 401); r = await hit(M, e, '', { action: 'admin' }, '', { 'x-kts-master': (await makeToken('1234', 'all')).token }); ok('대표님 시험 로그인 · 쿠키 잠금', r.j.ok && /HttpOnly; Secure; SameSite=Lax/.test(r.sc), r.j);
  r = await hit(M, e, '', { action: 'admin' }, '', { 'x-kts-master': (await makeToken('1234', 'dx')).token }); ok('진단 표로는 안 됨', r.s === 401);
  /* 충전 */
  ok('로그인 없이 주문 막음', (await hit(C, e, '', { action: 'order', amount: 10000, agree: true })).s === 401);
  a = await charge(e, A, 10000, 'pay_aaa1'); ok('충전 1만 → 결제 11,000 · 잔액 10,000', a.o.total === 11000 && a.c.j.ok && await bal(e, A) === 10000, a.c.j);
  const cf = { action: 'confirm', orderId: a.o.orderId, paymentKey: 'pay_aaa1', amount: 11000 };
  await hit(C, e, '', cf, A); await Promise.all([1, 2, 3].map(() => hit(C, e, '', cf, A))); ok('새로고침·동시 승인해도 한 번만 적립', await bal(e, A) === 10000);
  ok('남의 주문 승인 막음', (await hit(C, e, '', cf, B)).s === 404 && await bal(e, B) === 0);
  let o = (await hit(C, e, '', { action: 'order', amount: 50000, agree: true }, B)).j; r = await hit(C, e, '', { action: 'confirm', orderId: o.orderId, paymentKey: 'pay_bbb1', amount: 100 }, B); ok('금액 바꿔치기 막음', r.j.code === 'amount_mismatch' && !F.toss.pay_bbb1);
  F.mode = 'less'; r = await hit(C, e, '', { action: 'confirm', orderId: o.orderId, paymentKey: 'pay_bbb2', amount: o.total }, B); F.mode = 'ok'; ok('결제사 금액이 다르면 적립 0', r.s === 400 && await bal(e, B) === 0, r.j);
  F.mode = 'reject'; a = await charge(e, B, 10000, 'pay_bbb3'); F.mode = 'ok'; ok('카드 거절 → 적립 0', a.c.j.code === 'pg_confirm_failed' && await bal(e, B) === 0, a.c.j);
  F.mode = 'cut'; a = await charge(e, B, 10000, 'pay_bbb4'); ok('승인 뒤 답이 끊겨도 다시 물어 적립', a.c.j.ok && await bal(e, B) === 10000, a.c.j);
  /* 차감 */
  ok('저장·인쇄: 충전 회원만', (await hit(M, e, '', 0, A)).j.paid === true);
  const P = '4155034021100820000', it = (docs, p = P) => ({ pnu: p, addr: '경기도 안성시 미양면 구례리 82', docs });
  const mk = (e2, ck, items, total, key = 'k'.repeat(20) + Math.random().toString(36).slice(2)) => hit(I, e2, '', { action: 'create', key, total, items }, ck);
  r = await mk(e, A, [it(['land', 'land'])], 1); ok('값 속이기 막음 · 겹친 서류 1번만', r.j.code === 'price_changed' && r.j.total === 500, r.j);
  r = await mk(e, A, [it(['land', 'deed_land', 'deed_bldg', 'map', 'bldg']), it(['deed_land', 'deed_bldg'], '4155034021100830000')], 10700); ok('잔액 모자라면 전부 취소', r.s === 402 && await bal(e, A) === 10000 && !e.DB.raw.prepare('SELECT COUNT(*) n FROM issue_items').get().n, r.j);
  const K = 'same-key-same-key-1'; const two = await Promise.all([mk(e, A, [it(['land', 'map'])], 1000, K), mk(e, A, [it(['land', 'map'])], 1000, K)]); ok('두 번 눌러도 한 번만 차감', two[0].j.order.id === two[1].j.order.id && await bal(e, A) === 9000, two.map((x) => x.j));
  const Od = two[0].j.order, i0 = Od.items[0].id;
  ok('남이 내 주문·서류를 못 봄', (await hit(I, e, '?action=order&id=' + Od.id, 0, B)).s === 404 && (await hit(I, e, '', { action: 'run', id: i0 }, B)).s === 404);
  F.calls = []; r = await hit(I, e, '', { action: 'run', id: i0 }, A); ok('시험 발급 완료 · 바깥 업체 호출 0', r.j.item.status === 'done' && !F.calls.length, [r.j, F.calls]);
  const pdf = await hit(I, e, '?action=pdf&id=' + i0, 0, A); ok('PDF 본인만', pdf.t.startsWith('%PDF') && (await hit(I, e, '?action=pdf&id=' + i0, 0, B)).s === 404 && (await hit(I, e, '?action=pdf&id=' + i0)).s === 401);
  e.DB.raw.exec("UPDATE issue_items SET status='working', started_at=1 WHERE id='" + Od.items[1].id + "'"); r = await hit(I, e, '?action=order&id=' + Od.id, 0, A); await hit(I, e, '?action=orders', 0, A); ok('멈춘 발급은 저절로 500원 복원 · 한 번만', r.j.order.items[1].status === 'failed' && await bal(e, A) === 9500, r.j);
  const mo = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 7); r = await hit(C, e, '?action=ledger&month=' + mo, 0, A);
  ok('영수증: 충전·차감·복원 · 잔액이 이어짐', r.j.rows.map((x) => x.kind + x.after).join() === 'restore9500,use9000,charge10000' && r.j.rows[2].total === 11000 && r.j.rows[1].memo.lines.length === 2, r.j.rows);
  ok('남의 영수증 안 보임', !(await hit(C, e, '?action=ledger&month=' + mo, 0, B)).t.includes('구례리'));
  let lock = 0; for (const q of ['UPDATE credit_ledger SET delta=1', 'DELETE FROM credit_ledger']) try { e.DB.raw.exec(q); } catch (_) { lock++; } ok('장부 고치기·지우기 막힘', lock === 2);
  /* 환불 */
  const oid = r.j.rows[2].ref, rt = r.j.rows[2]; ok('일부 쓴 충전: 환불액 = 남은 9,500 + 부가세 950', rt.refundable && rt.refundTotal === 10450, rt);
  F.cancel = 'no'; r = await hit(C, e, '', { action: 'refund', orderId: oid }, A); ok('부분 환불 거절 → 남은 만큼만 되돌림', r.j.code === 'refund_failed' && await bal(e, A) === 9500, r.j);
  F.cancel = 'ok'; r = await hit(C, e, '', { action: 'refund', orderId: oid }, A); await hit(C, e, '', { action: 'refund', orderId: oid }, A); ok('부분 환불 10,450원 · 한 번만 · 잔액 0', r.j.refunded === 10450 && F.cbody.cancelAmount === 10450 && await bal(e, A) === 0, [r.j, F.cbody]);
  { const z = await charge(e, A, 10000, 'pay_zz1'); await mk(e, A, [1, 2, 3, 4, 5].map((k) => it(['land', 'map', 'bldg'], '415503402110' + String(900000 + k).padStart(7, '0'))), 7500); await mk(e, A, [1, 2, 3, 4, 5].map((k) => it(['land'], '415503402110' + String(910000 + k).padStart(7, '0'))), 2500); r = await hit(C, e, '', { action: 'refund', orderId: z.o.orderId }, A); ok('다 쓴 충전은 환불 없음', await bal(e, A) === 0 && r.j.code === 'refund_used', [r.j, await bal(e, A)]); }
  const ob = a.o.orderId; F.cancel = 'no'; r = await hit(C, e, '', { action: 'refund', orderId: ob }, B); ok('카드 취소 실패 → 충전금 되돌림', r.j.code === 'refund_failed' && await bal(e, B) === 10000, r.j);
  F.cancel = 'cut'; r = await hit(C, e, '', { action: 'refund', orderId: ob }, B); ok('취소 답이 끊기면 확인 중 · 그동안 못 씀', r.j.code === 'refund_checking' && await bal(e, B) === 0, r.j);
  F.cancel = 'ok'; r = await hit(C, e, '', { action: 'refund', orderId: ob }, B); await hit(C, e, '', { action: 'refund', orderId: ob }, B); ok('다시 눌러 환불 끝 · 한 번만 · 잠금 복귀', r.j.refunded === 11000 && await bal(e, B) === 0 && (await hit(M, e, '', 0, B)).j.paid === false, r.j);
  /* 실제 모드 */
  e = { ...base(), TOSS_CLIENT_KEY: 'live_ck_1', TOSS_SECRET_KEY: 'live_sk_1', PAY_LIVE_ON: '1', APICK_API_KEY: 'ak', DEUNGGIGO_API_KEY: 'dk' }; const L = await login(e, '01055556666'); await charge(e, L, 20000, 'pay_live1');
  r = await mk(e, L, [it(['land'])], 500); ok('ISSUE_LIVE_ON 전에는 발급 잠김', r.j.code === 'doc_closed', r.j);
  e.ISSUE_LIVE_ON = '1'; r = await mk(e, L, [it(['deed_land'])], 2300); ok('열지 않은 서류 잠김', r.j.code === 'doc_closed');
  const S = '4155034021200150001'; r = await mk(e, L, [{ ...it(['land'], S), addr: '경기도 안성시 미양면 구례리 산 15-1' }], 500); r = await hit(I, e, '', { action: 'run', id: r.j.order.items[0].id }, L); ok('실제 대장 · 산 번지는 임야로 신청', r.j.item.status === 'done' && F.form.ledger === '임야' && F.form.bungi === '15-1' && F.form.san === '1', [r.j, F.form]);
  F.pdf = false; r = await mk(e, L, [it(['map'])], 500); r = await hit(I, e, '', { action: 'run', id: r.j.order.items[0].id }, L); ok('못 떼면 자동 복원', r.j.item.status === 'failed' && r.j.balance === 19500, r.j);
  e.ISSUE_DOCS = 'land,map,deed_land'; const nb = [{ uniqueNo: '1', address: '구례리 82-1' }, { uniqueNo: '2', address: '구례리 산 82' }, { uniqueNo: '3', address: '구례리 182' }];
  F.found = nb; r = await mk(e, L, [it(['deed_land'])], 2300); r = await hit(I, e, '', { action: 'run', id: r.j.order.items[0].id }, L); ok('비슷한 번지 등기부는 신청 안 함 · 복원', r.j.item.status === 'failed' && !F.inq && r.j.balance === 19500, r.j);
  F.found = [...nb, { uniqueNo: '1345-2010-000082', address: '경기도 안성시 미양면 구례리 82' }]; F.deed = 'processing'; r = await mk(e, L, [it(['deed_land'])], 2300); const di = r.j.order.items[0].id; await hit(I, e, '', { action: 'run', id: di }, L); r = await hit(I, e, '', { action: 'run', id: di }, L); const w = r.j.item.status; F.deed = 'completed'; const nq = F.calls.filter((u) => u.endsWith('/inquiries')).length; r = await hit(I, e, '', { action: 'run', id: di }, L); ok('등기부: 맞는 것 하나만 신청 → 기다림 → 완료', w === 'working' && r.j.item.status === 'done' && F.inq.uniqueNo === '1345-2010-000082' && nq === 1, [w, r.j, nq]);
  const all = JSON.stringify([...e.DB.raw.prepare('SELECT * FROM credit_ledger').all()]); ok('장부 합 = 잔액', e.DB.raw.prepare('SELECT SUM(delta) s FROM credit_ledger').get().s === await bal(e, L), all);
  console.log(`${bad ? '실패 ' + bad + ' / ' : '모두 통과 / '}${n}`); process.exit(bad ? 1 : 0);
}
