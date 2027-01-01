/**
 * KTS 원클릭 — 충전·장부·영수증 (096 골격 → 731 실제 동작 · 2027-01-01 시야)
 *   GET  ?action=config            준비 상태·판매가 (인증 없음 · 비밀값 0)
 *   GET  ?action=balance           내 잔액
 *   GET  ?action=ledger&month=2027-01   그 달 영수증 전부
 *   POST {action:'order', amount, agree:true}               충전 주문
 *   POST {action:'confirm', paymentKey, orderId, amount}    카드 승인 → 적립
 *   POST {action:'refund', orderId}                          7일 안·안 쓴 만큼 환불(771: 일부 썼으면 남은 금액만 카드 부분취소)
 * 순서 고정: 준비 → 로그인 → 주문 주인 → 금액 대조 → 승인 → 적립(한 덩어리). 설정은 _ledger.js 머리말
 */
import { db, reply, no, sameSite, body, rand, modeOf, payMode, whoami, balance, entry, isDup, isShort, isPaid } from './_ledger.js';
export { modeOf };
export const PRICE = { read: 2000, issue: 2300, readVat: 2200, issueVat: 2530 };
export const MIN = 10000, UNIT = 1000, MAX = 1000000;
const TOSS = 'https://api.tosspayments.com/v1/payments/', WEEK = 7 * 864e5;
export const maxOrder = (env) => { const n = Number(env && env.CREDIT_MAX_ORDER); return Number.isInteger(n) && n >= MIN ? n : MAX; };
/** 공급가액 → 부가세·결제 금액·적립 크레딧. /billing/ 화면과 같은 식(tools/credits-check.mjs 가 대조한다) */
export const calc = (supply) => { const vat = Math.round(supply * 0.1); return { supply, vat, total: supply + vat, credit: supply }; };
/** 틀리면 오류 코드, 맞으면 '' */
export const amountError = (n, max = MAX) => (!Number.isInteger(n) || n < MIN || n % UNIT ? 'amount_invalid' : n > max ? 'amount_too_large' : '');

/** → {ok, j} · 거절 {ok:false, status, j} · 끊김 {ok:false, net:true} */
async function toss(env, method, path, b, idem) {
  try {
    const r = await fetch(TOSS + path, { method, redirect: 'manual', signal: AbortSignal.timeout(20000), headers: { Authorization: 'Basic ' + btoa(env.TOSS_SECRET_KEY + ':'), 'Content-Type': 'application/json', ...(idem ? { 'Idempotency-Key': idem } : {}) }, ...(b ? { body: JSON.stringify(b) } : {}) });
    const j = await r.json().catch(() => null);
    return j && r.ok ? { ok: true, j } : r.status >= 500 || !j ? { ok: false, net: true } : { ok: false, status: r.status, j };
  } catch (_) { return { ok: false, net: true }; }
}
const receiptOf = (o) => ({ orderId: o.order_id, supply: o.supply, vat: o.vat, total: o.total, credit: o.credit, mode: o.mode, paidAt: o.paid_at, receiptUrl: o.receipt_url || '' });

export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams, a = q.get('action'), mode = payMode(env);
  try {
    if (a === 'config') {
      const ready = mode !== 'off' && !!(await db(env));
      return reply({ ok: true, pg: 'toss', ready, mode: ready ? mode : 'off', clientKey: ready ? env.TOSS_CLIENT_KEY : '', price: PRICE, minCharge: MIN, unit: UNIT, maxOrder: maxOrder(env) });
    }
    if (a !== 'balance' && a !== 'ledger') return no(400, 'bad_action', '알 수 없는 요청이에요.');
    const D = mode === 'off' ? null : await db(env); if (!D) return no(503, 'not_live', '카드 결제를 준비 중입니다.');
    const me = await whoami(env, D, request); if (!me) return no(401, 'login', '로그인해 주세요.');
    const bal = await balance(D, me.id, mode);
    if (a === 'balance') return reply({ ok: true, mode, balance: bal, paid: await isPaid(D, me.id, mode) });
    const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(q.get('month') || ''); if (!m) return no(400, 'bad_month', '달을 골라 주세요.');
    const from = Date.UTC(+m[1], +m[2] - 1, 1) - 9 * 36e5, to = Date.UTC(+m[1], +m[2], 1) - 9 * 36e5;   /* 우리나라 시각 기준 한 달 */
    const L = (await D.prepare('SELECT l.id, l.delta, l.kind, l.ref, l.balance_after, l.memo, l.created_at, o.supply, o.vat, o.total, o.receipt_url, o.status, o.paid_at FROM credit_ledger l LEFT JOIN credit_orders o ON l.kind=\'charge\' AND o.order_id=l.ref WHERE l.member_id=? AND l.mode=? AND l.created_at>=? AND l.created_at<? ORDER BY l.id DESC LIMIT 1000').bind(me.id, mode, from, to).all()).results;
    return reply({ ok: true, mode, last4: me.last4, balance: bal, month: m[0], rows: L.map((r) => ({ no: r.id, kind: r.kind, delta: r.delta, after: r.balance_after, at: r.created_at, ref: r.ref, memo: JSON.parse(r.memo), ...(r.kind === 'charge' ? { supply: r.supply, vat: r.vat, total: r.total, receiptUrl: r.receipt_url || '', refundable: r.status === 'paid' && Date.now() - r.paid_at < WEEK && bal > 0, refundTotal: backTotal(r, Math.min(bal, r.supply)) } : {}) })) });
  } catch (_) { return no(503, 'no_store', '저장 칸이 응답하지 않아요. 잠시 뒤 다시 해 주세요.'); }
}

export async function onRequestPost({ request, env }) {
  if (!sameSite(request)) return no(403, 'bad_origin', '우리 화면에서만 쓸 수 있어요.');
  const mode = payMode(env); if (mode === 'off') return no(503, 'not_live', '카드 결제를 준비 중입니다.');
  const b = await body(request, 8192); if (!b) return no(400, 'bad_request', '보낸 내용을 읽지 못했어요.');
  try {
    const D = await db(env); if (!D) return no(503, 'not_live', '카드 결제를 준비 중입니다.');
    const me = await whoami(env, D, request); if (!me) return no(401, 'login', '로그인해 주세요.');
    if (b.action === 'order') return order(env, D, me, mode, b);
    if (b.action === 'confirm') return confirm(env, D, me, mode, b);
    if (b.action === 'refund') return refund(env, D, me, mode, b);
    return no(400, 'bad_action', '알 수 없는 요청이에요.');
  } catch (_) { return no(503, 'no_store', '저장 칸이 응답하지 않아요. 잠시 뒤 다시 해 주세요.'); }
}

async function order(env, D, me, mode, b) {
  const e = amountError(b.amount, maxOrder(env)); if (e) return no(400, e, '충전 금액을 확인해 주세요.');
  if (b.agree !== true) return no(400, 'bad_request', '환불 규정 동의가 필요해요.');
  const c = calc(b.amount), id = 'kts-' + new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10).replace(/-/g, '') + '-' + rand(16), now = Date.now();
  await D.prepare('INSERT INTO credit_orders (order_id, member_id, mode, supply, vat, total, credit, agreed_at, created_at) VALUES (?,?,?,?,?,?,?,?,?)').bind(id, me.id, mode, c.supply, c.vat, c.total, c.credit, now, now).run();
  return reply({ ok: true, orderId: id, ...c, mode });
}

async function confirm(env, D, me, mode, b) {
  const get = () => D.prepare('SELECT * FROM credit_orders WHERE order_id=? AND member_id=? AND mode=?').bind(String(b.orderId || ''), me.id, mode).first();
  const o = await get(), key = String(b.paymentKey || '');
  if (!o) return no(404, 'order_not_found', '충전 주문을 찾지 못했어요.');
  if (!/^[A-Za-z0-9_=-]{6,200}$/.test(key)) return no(400, 'bad_request', '결제 번호를 확인해 주세요.');
  if (b.amount !== o.total) return no(400, 'amount_mismatch', '결제 금액이 주문과 달라요.');
  if (o.status === 'paid') return reply({ ok: true, receipt: receiptOf(o) });   /* 새로고침 — 같은 영수증만, 적립 0 */
  if (o.status !== 'pending') return no(409, 'order_closed', '이미 처리된 주문이에요.');
  let r = await toss(env, 'POST', 'confirm', { paymentKey: key, orderId: o.order_id, amount: o.total }, 'cf-' + o.order_id);
  if (!r.ok) {   /* 이미 승인됐거나 답이 끊긴 것일 수 있다 — 결제사에 다시 물어 사실만 따른다 */
    const g = await toss(env, 'GET', encodeURIComponent(key));
    if (g.ok && g.j.status === 'DONE') r = g;
    else if (r.net || g.net) return no(502, 'pg_upstream', '결제사 응답이 없어요. 잠시 뒤 다시 확인해 주세요.');
    else return no(400, 'pg_confirm_failed', '카드 승인이 완료되지 않았어요.', { pgCode: String(r.j.code || '').slice(0, 60), pgMessage: String(r.j.message || '').slice(0, 200) });
  }
  const p = r.j;
  if (p.status !== 'DONE' || p.orderId !== o.order_id || p.totalAmount !== o.total) return no(400, 'amount_mismatch', '결제사 금액이 주문과 달라 적립하지 않았어요. 고객센터로 알려 주세요.');
  const url = /^https:\/\/[a-z0-9.-]+\.tosspayments\.com\//i.test((p.receipt || {}).url || '') ? p.receipt.url : '';
  try {
    await D.batch([...entry(D, { id: me.id, mode, delta: o.credit, kind: 'charge', ref: o.order_id, memo: { title: '충전' } }),
      D.prepare("UPDATE credit_orders SET status='paid', payment_key=?, receipt_url=?, paid_at=? WHERE order_id=? AND status='pending'").bind(key, url, Date.now(), o.order_id)]);
  } catch (e) { if (!isDup(e)) throw e; }   /* 동시에 두 번 — 먼저 것이 적립했다 */
  return reply({ ok: true, receipt: receiptOf(await get()) });
}

/** 돌려줄 카드 금액 = 안 쓴 충전금 + 그 부가세. 하나도 안 썼으면 결제한 금액 그대로 */
const backTotal = (o, back) => (back >= o.supply ? o.total : back + Math.round(o.vat * back / o.supply));
/** 먼저 장부에서 빼고 → 카드 취소. 취소가 거절되면 되돌린다. 답이 끊기면 빼 둔 채 '확인 중'으로 두고 다시 누르면 이어서 확인한다 */
async function refund(env, D, me, mode, b) {
  const get = () => D.prepare('SELECT * FROM credit_orders WHERE order_id=? AND member_id=? AND mode=?').bind(String(b.orderId || ''), me.id, mode).first();
  const o = await get(); if (!o) return no(404, 'order_not_found', '충전 주문을 찾지 못했어요.');
  if (o.status === 'refunded') return reply({ ok: true, refunded: o.total });
  if (o.status !== 'paid' && o.status !== 'refunding') return no(409, 'order_closed', '환불할 수 없는 주문이에요.');
  if (o.status === 'paid') {
    if (Date.now() - o.paid_at >= WEEK) return no(400, 'refund_late', '결제 7일이 지나 바로 환불할 수 없어요. 고객센터로 연락해 주세요.');
    const n = (await D.prepare("SELECT COUNT(*) AS n FROM credit_ledger WHERE kind='refund' AND ref LIKE ?").bind(o.order_id + ':%').first()).n;
    const back = Math.min(await balance(D, me.id, mode), o.credit); if (back <= 0) return no(400, 'refund_used', '충전금을 모두 써서 환불할 금액이 없어요.');
    try {
      await D.batch([...entry(D, { id: me.id, mode, delta: -back, kind: 'refund', ref: o.order_id + ':' + n, memo: { title: back < o.credit ? '남은 충전금 환불' : '충전 환불', orderId: o.order_id, total: backTotal(o, back) } }),
        D.prepare("UPDATE credit_orders SET status='refunding' WHERE order_id=? AND status='paid'").bind(o.order_id)]);
    } catch (e) {
      if (isShort(e)) return no(409, 'busy', '방금 충전금을 써서 금액이 달라졌어요. 다시 눌러 주세요.');
      if (!isDup(e)) throw e;
      return no(409, 'busy', '환불을 처리하고 있어요. 잠시 뒤 다시 확인해 주세요.');
    }
  }
  const n = (await D.prepare("SELECT COUNT(*) AS n FROM credit_ledger WHERE kind='refund' AND ref LIKE ?").bind(o.order_id + ':%').first()).n - 1;
  const row = await D.prepare("SELECT delta, memo FROM credit_ledger WHERE kind='refund' AND ref=?").bind(o.order_id + ':' + n).first(), back = -row.delta, amt = JSON.parse(row.memo).total, done = (s) => s === 'CANCELED' || (amt < o.total && s === 'PARTIAL_CANCELED');
  let r = await toss(env, 'POST', encodeURIComponent(o.payment_key) + '/cancel', { cancelReason: '고객 요청 · 미사용 충전 환불', ...(amt < o.total ? { cancelAmount: amt } : {}) }, 'rf-' + o.order_id + '-' + n);
  if (!r.ok) { const g = await toss(env, 'GET', encodeURIComponent(o.payment_key)); if (g.ok && done(g.j.status)) r = g; else if (r.net || g.net) return no(502, 'refund_checking', '카드사 답을 기다리고 있어요. 잠시 뒤 다시 눌러 확인해 주세요.'); }
  if (r.ok && done(r.j.status)) { await D.prepare("UPDATE credit_orders SET status='refunded' WHERE order_id=? AND status='refunding'").bind(o.order_id).run(); return reply({ ok: true, refunded: amt }); }
  try {
    await D.batch([...entry(D, { id: me.id, mode, delta: back, kind: 'refund_undo', ref: o.order_id + ':' + n, memo: { title: '환불 실패 · 되돌림', orderId: o.order_id } }),
      D.prepare("UPDATE credit_orders SET status='paid' WHERE order_id=? AND status='refunding'").bind(o.order_id)]);
  } catch (e) { if (!isDup(e)) throw e; }
  return no(400, 'refund_failed', '카드 취소가 되지 않아 충전금을 그대로 돌려놨어요. 고객센터로 연락해 주세요.');
}
