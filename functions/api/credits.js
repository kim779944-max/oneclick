/**
 * KTS 원클릭 — 자체 크레딧 원장 : 설계 초안 + 골격 (지시서큐 096 · 678·679 · 2026-12-28)
 *
 *   GET /api/credits?action=config → 200 준비 상태·판매가·충전 한도 (인증 없음 · 비밀값 0)
 *   그 밖의 모든 요청               → 503 not_live (action 도, 저장 칸도, 키도 보기 전에 막는다)
 *
 * ★ 이 파일은 돈을 받지도, 적립·차감하지도 않는다. 외부 호출 0 · 저장 쓰기 0.
 *   실오픈은 대표님 승인 뒤: 손님 식별 방식 · D1(권장) 또는 Durable Object · 가맹점 키가 먼저 정해져야 한다.
 *
 * ── 실오픈 때 지킬 순서 ──────────────────────────────────────────────
 *   order   : calc() 로 서버가 다시 계산 → 주문 pending → {orderId, supply, vat, total, credit}
 *             orderId = 'kts-' + 날짜 + 무작위 16바이트 이상(6~64자 · 영문 숫자 - _ =) · 동의 시각 agreeAt 도 남긴다
 *   confirm : 주문 소유자 · pending · amount === order.total 확인 → 승인 API(POST /v1/payments/confirm, Basic base64(시크릿+':'))
 *             → status DONE · totalAmount === order.total → live 일 때만 원장 +credit → paid. test 는 적립 0
 *             이미 paid 면 같은 영수증만 돌려주고 적립 0. 결제 요청 뒤 10분이 지나면 승인할 수 없다
 *   deduct / restore / refund : 서버 내부 또는 관리자 토큰만. 환불은 7일 이내 · 미사용 확인 → 결제 취소 → 원장 -
 *
 * ── 저장소: KV 로 하지 않는다 ────────────────────────────────────────
 *   KV 는 조건부 쓰기가 없고 지역 사이에 최대 60초 이상 늦게 퍼진다. 두 요청이 같은 잔액을 읽고 둘 다 쓰면
 *   이중 적립·이중 차감·유실이 난다(093 실측). 아래는 D1 스키마 초안이다(바인딩·migration 은 아직 없음).
 *
 *   -- (초안) credit_accounts : 손님 지갑 (customer_id 는 §4-6 에서 확정)
 *   CREATE TABLE credit_accounts (
 *     customer_id  TEXT PRIMARY KEY,
 *     balance      INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
 *     updated_at   TEXT NOT NULL
 *   );
 *   -- (초안) credit_ledger : 모든 증감의 정본 · append-only
 *   CREATE TABLE credit_ledger (
 *     id            INTEGER PRIMARY KEY AUTOINCREMENT,
 *     customer_id   TEXT NOT NULL,
 *     delta         INTEGER NOT NULL,                 -- +충전/복원, -차감/환불
 *     kind          TEXT NOT NULL,                    -- charge | use_read | use_issue | restore | refund | adjust
 *     ref           TEXT NOT NULL,                    -- orderId / 조회 id / 환불 id
 *     balance_after INTEGER NOT NULL,
 *     created_at    TEXT NOT NULL,
 *     UNIQUE (kind, ref)                              -- 같은 참조로 두 번 적립·차감 금지(멱등)
 *   );
 *   -- (초안) credit_orders : 충전 주문
 *   CREATE TABLE credit_orders (
 *     order_id    TEXT PRIMARY KEY,
 *     customer_id TEXT NOT NULL,
 *     supply      INTEGER NOT NULL,
 *     vat         INTEGER NOT NULL,
 *     total       INTEGER NOT NULL,
 *     credit      INTEGER NOT NULL,
 *     status      TEXT NOT NULL DEFAULT 'pending',    -- pending | paid | failed | canceled | refunded
 *     payment_key TEXT,
 *     mode        TEXT NOT NULL,                      -- test | live
 *     created_at  TEXT NOT NULL,
 *     paid_at     TEXT
 *   );
 *   -- (초안) credit_refunds : 환불 기록
 *   CREATE TABLE credit_refunds (
 *     refund_id   TEXT PRIMARY KEY,
 *     order_id    TEXT NOT NULL,
 *     customer_id TEXT NOT NULL,
 *     amount      INTEGER NOT NULL,
 *     reason      TEXT,
 *     status      TEXT NOT NULL DEFAULT 'pending',
 *     created_at  TEXT NOT NULL
 *   );
 *   CREATE INDEX idx_ledger_customer ON credit_ledger (customer_id, created_at);
 *   CREATE INDEX idx_orders_customer ON credit_orders (customer_id, created_at);
 *
 *   정합성: balance === SUM(delta) · 차감은 UPDATE … WHERE balance >= ? 가 1행일 때만(0행 → 402 credit_short)
 *           적립·복원은 UNIQUE(kind, ref) 로 한 번만 · pending→paid 는 WHERE status='pending' 조건부 · 한 묶음은 batch()
 */
const ORIGINS = ['https://autooneclick.com', 'https://oneclick-4ex.pages.dev'];
export const PRICE = { read: 2000, issue: 2300, readVat: 2200, issueVat: 2530 };
export const MIN = 10000, UNIT = 1000, MAX = 1000000;

export const maxOrder = (env) => { const n = Number(env && env.CREDIT_MAX_ORDER); return Number.isInteger(n) && n >= MIN ? n : MAX; };
/** 공급가액 → 부가세·결제 금액·적립 크레딧. /billing/ 화면과 같은 식(tools/credits-check.mjs 가 대조한다) */
export const calc = (supply) => { const vat = Math.round(supply * 0.1); return { supply, vat, total: supply + vat, credit: supply }; };
/** 틀리면 오류 코드, 맞으면 '' */
export const amountError = (n, max = MAX) => (!Number.isInteger(n) || n < MIN || n % UNIT ? 'amount_invalid' : n > max ? 'amount_too_large' : '');
/** 클라이언트·시크릿 키가 둘 다 있고 같은 환경(test/live)일 때만 켠다. 섞이거나 모르는 모양이면 off */
export const modeOf = (env) => {
  const k = (v) => (/^(test|live)_/.exec(String(v || '')) || [])[1] || '';
  const c = k(env.TOSS_CLIENT_KEY), s = k(env.TOSS_SECRET_KEY);
  return c && c === s ? c : 'off';
};

function reply(request, env, status, o) {
  const origin = request.headers.get('Origin');
  const h = { 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (ORIGINS.includes(origin)) Object.assign(h, { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, x-kts-master', 'Access-Control-Max-Age': '600' });
  if (o === null) return new Response(null, { status, headers: h });
  let s = JSON.stringify(o);
  for (const k of [env.TOSS_SECRET_KEY, env.DEUNGGIGO_API_KEY]) if (k) s = s.split(k).join('***');   /* 비밀값은 어떤 응답에도 실리지 않는다 */
  return new Response(s, { status, headers: h });
}

export function onRequest({ request, env }) {
  if (request.method === 'OPTIONS') return reply(request, env, 204, null);
  if (request.method === 'GET' && new URL(request.url).searchParams.get('action') === 'config') {
    const mode = modeOf(env), ready = mode !== 'off';
    return reply(request, env, 200, { ok: true, pg: 'toss', ready, mode, clientKey: ready ? env.TOSS_CLIENT_KEY : '', price: PRICE, minCharge: MIN, unit: UNIT, maxOrder: maxOrder(env) });
  }
  return reply(request, env, 503, { ok: false, code: 'not_live', error: '카드 결제를 준비 중입니다.' });   /* ★ 돈 문은 여기서 끝난다 */
}
