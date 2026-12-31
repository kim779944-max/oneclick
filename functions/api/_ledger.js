/**
 * KTS 원클릭 — 회원·충전금 장부 공통부 (731 · 2027-01-01 시야)
 *
 * 필요한 것(Cloudflare Pages 설정 · 값은 저장소에 0건)
 *   DB            D1 바인딩 — 표는 처음 쓸 때 저절로 만들어진다(db/0001_credits.sql 과 같음)
 *   PAY_SECRET    32자 이상 아무 글자 — 전화번호·로그인 표를 알아볼 수 없게 바꾸는 열쇠. 바꾸면 모든 회원이 끊긴다
 *   TOSS_CLIENT_KEY · TOSS_SECRET_KEY   둘 다 test_ 이면 시험, 둘 다 live_ 이면 실결제
 *   PAY_LIVE_ON   '1' 이어야만 live 열쇠로 실제 결제를 받는다(대표님이 여실 때)
 *
 * 돈 규칙
 *   · 장부(credit_ledger)는 더하기만 한다. 고치기·지우기는 DB 방아쇠(trigger)가 막는다. 취소는 새 줄로 남긴다
 *   · UNIQUE(kind, ref) — 같은 주문은 두 번 적립·차감·복원되지 않는다
 *   · CHECK(balance >= 0) — 잔액보다 많이 빠지는 묶음은 통째로 취소된다(batch = 한 덩어리)
 *   · 시험(test)과 실제(live) 잔액은 지갑이 다르다. 시험 돈으로 진짜 서류를 뗄 수 없다
 */
export const HOSTS = ['autooneclick.com', 'www.autooneclick.com', 'oneclick-4ex.pages.dev'];
export const DDL = [
  `CREATE TABLE IF NOT EXISTS members (id TEXT PRIMARY KEY, phone_hash TEXT NOT NULL UNIQUE, last4 TEXT NOT NULL, created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, member_id TEXT NOT NULL, expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS login_codes (id INTEGER PRIMARY KEY AUTOINCREMENT, phone_hash TEXT NOT NULL, ip_hash TEXT NOT NULL, code_hash TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0, used INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS credit_accounts (member_id TEXT NOT NULL, mode TEXT NOT NULL, balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0), PRIMARY KEY (member_id, mode))`,
  `CREATE TABLE IF NOT EXISTS credit_ledger (id INTEGER PRIMARY KEY AUTOINCREMENT, member_id TEXT NOT NULL, mode TEXT NOT NULL, delta INTEGER NOT NULL, kind TEXT NOT NULL, ref TEXT NOT NULL, balance_after INTEGER NOT NULL, memo TEXT NOT NULL, created_at INTEGER NOT NULL, UNIQUE (kind, ref))`,
  `CREATE TABLE IF NOT EXISTS credit_orders (order_id TEXT PRIMARY KEY, member_id TEXT NOT NULL, mode TEXT NOT NULL, supply INTEGER NOT NULL, vat INTEGER NOT NULL, total INTEGER NOT NULL, credit INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', payment_key TEXT, receipt_url TEXT, agreed_at INTEGER NOT NULL, created_at INTEGER NOT NULL, paid_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS issue_orders (id TEXT PRIMARY KEY, member_id TEXT NOT NULL, mode TEXT NOT NULL, client_key TEXT NOT NULL, total INTEGER NOT NULL, created_at INTEGER NOT NULL, UNIQUE (member_id, client_key))`,
  `CREATE TABLE IF NOT EXISTS issue_items (id TEXT PRIMARY KEY, order_id TEXT NOT NULL, member_id TEXT NOT NULL, pnu TEXT NOT NULL, addr TEXT NOT NULL, doc TEXT NOT NULL, price INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'queued', upstream_id TEXT, reason TEXT, started_at INTEGER, done_at INTEGER, created_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_ledger_member ON credit_ledger (member_id, mode, id)`,
  `CREATE INDEX IF NOT EXISTS idx_orders_member ON credit_orders (member_id, mode, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_items_order ON issue_items (order_id)`,
  `CREATE INDEX IF NOT EXISTS idx_items_member ON issue_items (member_id, status)`,
  `CREATE INDEX IF NOT EXISTS idx_codes_phone ON login_codes (phone_hash, created_at)`,
  `CREATE TRIGGER IF NOT EXISTS ledger_no_update BEFORE UPDATE ON credit_ledger BEGIN SELECT RAISE(ABORT, 'ledger_locked'); END`,
  `CREATE TRIGGER IF NOT EXISTS ledger_no_delete BEFORE DELETE ON credit_ledger BEGIN SELECT RAISE(ABORT, 'ledger_locked'); END`,
];
let made = null;
export async function db(env) {
  if (!env.DB || String(env.PAY_SECRET || '').length < 32) return null;
  if (made !== env.DB) { await env.DB.batch(DDL.map((s) => env.DB.prepare(s))); made = env.DB; }
  return env.DB;
}

/* ── 상태 ── */
export const modeOf = (env) => {
  const k = (v, t) => (new RegExp('^(test|live)_g?' + t + '_').exec(String(v || '')) || [])[1] || '';
  const c = k(env.TOSS_CLIENT_KEY, 'ck'), s = k(env.TOSS_SECRET_KEY, 'sk');
  return c && c === s ? c : 'off';
};
/** 실제로 쓸 지갑. live 열쇠라도 PAY_LIVE_ON 이 아니면 off */
export const payMode = (env) => { const m = modeOf(env); return m === 'live' && env.PAY_LIVE_ON !== '1' ? 'off' : m; };

/* ── 암호 ── */
const enc = (s) => new TextEncoder().encode(s);
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
export const rand = (n = 16) => hex(crypto.getRandomValues(new Uint8Array(n)));
export async function mac(env, what) {
  const k = await crypto.subtle.importKey('raw', enc(String(env.PAY_SECRET)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc(what)));
}

/* ── 요청·응답 ── */
export function reply(o, status = 200, head = {}) {
  return new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...head } });
}
export const no = (status, code, error, more) => reply({ ok: false, code, error, ...more }, status);
/** 다른 사이트에서 몰래 누르게 하는 것을 막는다 — 우리 화면에서 온 JSON 만 받는다 */
export function sameSite(request) {
  const o = request.headers.get('Origin'); let h = '';
  try { h = new URL(o).host; } catch (_) { return false; }
  return h === new URL(request.url).host && /^application\/json/i.test(request.headers.get('Content-Type') || '');
}
export async function body(request, max = 65536) {
  if (+(request.headers.get('content-length') || 0) > max) return null;
  try { const t = await request.text(); if (t.length > max) return null; const b = JSON.parse(t); return b && typeof b === 'object' && !Array.isArray(b) ? b : null; } catch (_) { return null; }
}

/* ── 로그인 표 ── */
const COOKIE = '__Host-kts_m', DAYS = 30;
export const setCookie = (t, sec) => `${COOKIE}=${t}; Path=/; Max-Age=${sec}; HttpOnly; Secure; SameSite=Lax`;
const cookieOf = (request) => (new RegExp('(?:^|;\\s*)' + COOKIE + '=([0-9a-f]{64})').exec(request.headers.get('Cookie') || '') || [])[1] || '';
export async function openSession(env, D, memberId) {
  const t = rand(32), now = Date.now();
  await D.prepare('INSERT INTO sessions (token_hash, member_id, expires_at) VALUES (?,?,?)').bind(await mac(env, 's:' + t), memberId, now + DAYS * 864e5).run();
  return setCookie(t, DAYS * 86400);
}
export async function closeSession(env, D, request) { const t = cookieOf(request); if (t) await D.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await mac(env, 's:' + t)).run(); }
export async function whoami(env, D, request) {
  const t = cookieOf(request); if (!t) return null;
  return D.prepare('SELECT m.id, m.last4 FROM sessions s JOIN members m ON m.id=s.member_id WHERE s.token_hash=? AND s.expires_at>?').bind(await mac(env, 's:' + t), Date.now()).first();
}

/* ── 장부 ── */
export async function balance(D, id, mode) { const r = await D.prepare('SELECT balance FROM credit_accounts WHERE member_id=? AND mode=?').bind(id, mode).first(); return r ? r.balance : 0; }
/** 장부 한 줄 + 잔액. 반드시 batch 로 묶어 쓴다 */
export const entry = (D, { id, mode, delta, kind, ref, memo }) => [
  D.prepare('INSERT INTO credit_accounts (member_id, mode, balance) VALUES (?,?,0) ON CONFLICT(member_id, mode) DO NOTHING').bind(id, mode),
  D.prepare('UPDATE credit_accounts SET balance = balance + ? WHERE member_id=? AND mode=?').bind(delta, id, mode),
  D.prepare('INSERT INTO credit_ledger (member_id, mode, delta, kind, ref, balance_after, memo, created_at) SELECT ?,?,?,?,?,balance,?,? FROM credit_accounts WHERE member_id=? AND mode=?').bind(id, mode, delta, kind, ref, JSON.stringify(memo), Date.now(), id, mode),
];
export const isDup = (e) => /UNIQUE/i.test(String((e && e.message) || e));
export const isShort = (e) => /CHECK/i.test(String((e && e.message) || e));
/** 등기회원 = 충전한 적이 있고 그 충전을 환불받지 않은 사람 → 저장·인쇄가 열린다 */
export async function isPaid(D, id, mode) { return !!(await D.prepare("SELECT 1 AS y FROM credit_orders WHERE member_id=? AND mode=? AND status='paid' LIMIT 1").bind(id, mode).first()); }
