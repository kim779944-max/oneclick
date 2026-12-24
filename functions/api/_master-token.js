/**
 * 대표님 로그인 표(토큰) — master.js 와 listing2.js 가 같이 쓴다 (2026-12-24 시야)
 *  · 전체 표  m2.<만든때>.<만료>.<서명>  — 매물장 전체. 1년
 *  · 진단 표  d2.<만든때>.<만료>.<서명>  — 물건 주소 목록 받기·진단 결과 넣기만. 1년
 *  · 옛 표    <만료>.<서명>              — 이미 나간 30일짜리. 만료될 때까지 그대로 받는다
 *  · 모든 기기 잠그기 = 저장 칸 'l2:cut' 에 시각을 적는다. 그 전에 만든 표는 모두 못 쓴다
 *  · 번호(MASTER_PIN)를 바꾸면 서명이 달라져 역시 모든 표가 못 쓰게 된다
 */
const DAY = 86400e3, OLD_DAYS = 30, CUT = 'l2:cut';
export const TTL_DAYS = 365;
export const cutStore = (env) => env.LISTING2 || env.BUYER_KV || env.QUOTA || env.VISITS || null;

async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export function same(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
export async function makeToken(pin, scope, iat) {
  const k = scope === 'dx' ? 'd2' : 'm2', at = iat || Date.now(), exp = at + TTL_DAYS * DAY;
  return { token: `${k}.${at}.${exp}.${await hmac(String(pin), `${k}:${at}:${exp}`)}`, exp };
}
/** 맞으면 'all' 또는 'dx', 아니면 ''. 저장 칸을 못 읽으면 던진다 — 잠근 기기를 잘못 열어 주지 않게 */
export async function tokenScope(env, t) {
  const pin = String(env.MASTER_PIN || ''); t = String(t || '');
  if (!pin) return '';
  let iat, scope;
  let m = /^(m2|d2)\.(\d{13})\.(\d{13})\.([0-9a-f]{64})$/.exec(t);
  if (m) {
    if (+m[3] < Date.now() || !same(m[4], await hmac(pin, `${m[1]}:${m[2]}:${m[3]}`))) return '';
    iat = +m[2]; scope = m[1] === 'd2' ? 'dx' : 'all';
  } else {
    m = /^(\d{13})\.([0-9a-f]{64})$/.exec(t);
    if (!m || +m[1] < Date.now() || !same(m[2], await hmac(pin, 'm:' + m[1]))) return '';
    iat = +m[1] - OLD_DAYS * DAY; scope = 'all';
  }
  const kv = cutStore(env), cut = kv ? +(await kv.get(CUT)) || 0 : 0;
  return iat > cut ? scope : '';
}
/** 지금까지 나간 표를 모두 막고, 누른 기기에만 새 표를 준다 */
export async function lockAll(env) {
  const kv = cutStore(env); if (!kv) return null;
  const now = Date.now(); await kv.put(CUT, String(now));
  return makeToken(env.MASTER_PIN, 'all', now + 1);
}
