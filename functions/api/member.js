/**
 * KTS 원클릭 — 휴대폰 번호 로그인 (731 · 2027-01-01 시야)
 *   GET  /api/member                          → {ok, ready, login, last4, mode, balance, paid}
 *   POST /api/member {action:'code', phone}   → 인증번호 문자
 *   POST /api/member {action:'verify', phone, code}
 *   POST /api/member {action:'admin'}  + x-kts-master  → 대표님 시험용 로그인(문자 없이)
 *   POST /api/member {action:'logout'}
 * · 전화번호 자체는 저장하지 않는다. 알아볼 수 없게 바꾼 값과 끝 4자리만 남긴다
 * · 문자: SOLAPI_KEY·SOLAPI_SECRET·SMS_SENDER 가 있으면 솔라피, 없으면 알리고(ALIGO_KEY·ALIGO_ID·ALIGO_SENDER)
 * · 문자값 폭탄 막기: 번호당 1분 1통·하루 5통, 같은 인터넷 주소 하루 10통, 전체 하루 SMS_DAILY_MAX(기본 200)통
 */
import { db, reply, no, sameSite, body, mac, rand, payMode, whoami, openSession, closeSession, setCookie, balance, isPaid } from './_ledger.js';
import { tokenScope } from './_master-token.js';
const DAY = 864e5, LIFE = 5 * 60e3;
const phoneOf = (v) => { const d = String(v || '').replace(/\D/g, ''); return /^010\d{8}$/.test(d) ? d : ''; };
const smsReady = (env) => !!((env.SOLAPI_KEY && env.SOLAPI_SECRET && env.SMS_SENDER) || (env.ALIGO_KEY && env.ALIGO_ID && env.ALIGO_SENDER));

async function sms(env, to, text) {
  try {
    if (env.SOLAPI_KEY && env.SOLAPI_SECRET && env.SMS_SENDER) {
      const date = new Date().toISOString(), salt = rand(16), e = new TextEncoder();
      const k = await crypto.subtle.importKey('raw', e.encode(env.SOLAPI_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const sig = [...new Uint8Array(await crypto.subtle.sign('HMAC', k, e.encode(date + salt)))].map((x) => x.toString(16).padStart(2, '0')).join('');
      const r = await fetch('https://api.solapi.com/messages/v4/send', { method: 'POST', signal: AbortSignal.timeout(10000), headers: { 'Content-Type': 'application/json', Authorization: `HMAC-SHA256 apiKey=${env.SOLAPI_KEY}, date=${date}, salt=${salt}, signature=${sig}` }, body: JSON.stringify({ message: { to, from: String(env.SMS_SENDER).replace(/\D/g, ''), text } }) });
      return r.ok;
    }
    const f = new FormData();
    Object.entries({ key: env.ALIGO_KEY, user_id: env.ALIGO_ID, sender: env.ALIGO_SENDER, receiver: to, msg: text, msg_type: 'SMS' }).forEach(([k, v]) => f.set(k, v));
    const r = await fetch('https://apis.aligo.in/send/', { method: 'POST', body: f, signal: AbortSignal.timeout(10000) }), j = await r.json();
    return String(j.result_code) === '1';
  } catch (_) { return false; }
}

export async function onRequestGet({ request, env }) {
  const mode = payMode(env);
  try {
    const D = await db(env); if (!D) return reply({ ok: true, ready: false, login: false, mode: 'off' });
    const me = await whoami(env, D, request);
    if (!me) return reply({ ok: true, ready: true, sms: smsReady(env), login: false, mode });
    return reply({ ok: true, ready: true, sms: smsReady(env), login: true, last4: me.last4, mode, balance: mode === 'off' ? 0 : await balance(D, me.id, mode), paid: mode !== 'off' && await isPaid(D, me.id, mode) });
  } catch (_) { return no(503, 'store_fail', '저장 칸을 읽지 못했어요. 잠시 뒤 다시 해 주세요.'); }
}

export async function onRequestPost({ request, env }) {
  if (!sameSite(request)) return no(403, 'bad_origin', '우리 화면에서만 쓸 수 있어요.');
  const b = await body(request, 4096); if (!b) return no(400, 'bad_request', '보낸 내용을 읽지 못했어요.');
  try {
    const D = await db(env); if (!D) return no(503, 'not_live', '회원 기능을 준비하고 있어요.');
    if (b.action === 'logout') { await closeSession(env, D, request); return reply({ ok: true }, 200, { 'Set-Cookie': setCookie('', 0) }); }
    if (b.action === 'admin') {
      if ((await tokenScope(env, request.headers.get('x-kts-master'))) !== 'all') return no(401, 'bad_token', '관리자 로그인이 필요해요.');
      return enter(env, D, await mac(env, 'p:admin'), '관리자');
    }
    const phone = phoneOf(b.phone); if (!phone) return no(400, 'bad_phone', '010으로 시작하는 휴대폰 번호를 넣어 주세요.');
    const ph = await mac(env, 'p:' + phone), now = Date.now();
    if (b.action === 'code') {
      if (!smsReady(env)) return no(503, 'sms_off', '문자 인증을 준비하고 있어요.');
      const ip = await mac(env, 'i:' + (request.headers.get('CF-Connecting-IP') || '-')), since = now - DAY;
      const c = await D.prepare('SELECT COUNT(*) AS all_n, COALESCE(SUM(phone_hash=?),0) AS p, COALESCE(SUM(ip_hash=?),0) AS i, COALESCE(MAX(CASE WHEN phone_hash=? THEN created_at END),0) AS last FROM login_codes WHERE created_at>?').bind(ph, ip, ph, since).first();
      if (now - c.last < 60e3) return no(429, 'wait', '1분 뒤에 다시 받을 수 있어요.');
      if (c.p >= 5 || c.i >= 10) return no(429, 'too_many', '오늘은 더 보낼 수 없어요. 내일 다시 해 주세요.');
      if (c.all_n >= (+env.SMS_DAILY_MAX || 200)) return no(429, 'too_many', '지금은 문자를 보낼 수 없어요. 잠시 뒤 다시 해 주세요.');
      const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
      await D.prepare('INSERT INTO login_codes (phone_hash, ip_hash, code_hash, created_at) VALUES (?,?,?,?)').bind(ph, ip, await mac(env, 'c:' + ph + ':' + code), now).run();
      if (!(await sms(env, phone, `[KTS 원클릭] 인증번호 ${code} (5분 안에 입력)`))) return no(502, 'sms_fail', '문자를 보내지 못했어요. 잠시 뒤 다시 해 주세요.');
      return reply({ ok: true });
    }
    if (b.action === 'verify') {
      const row = await D.prepare('SELECT id, code_hash FROM login_codes WHERE phone_hash=? AND used=0 AND created_at>? ORDER BY id DESC LIMIT 1').bind(ph, now - LIFE).first();
      if (!row) return no(400, 'code_expired', '인증번호를 다시 받아 주세요.');
      const t = await D.prepare('UPDATE login_codes SET tries=tries+1 WHERE id=? AND tries<5 AND used=0').bind(row.id).run();   /* 먼저 세고 맞춰 본다 — 동시에 여러 번 찍어도 5번까지 */
      if (!t.meta.changes) return no(429, 'too_many', '여러 번 틀렸어요. 인증번호를 다시 받아 주세요.');
      if (!/^\d{6}$/.test(String(b.code || '')) || row.code_hash !== await mac(env, 'c:' + ph + ':' + b.code)) return no(400, 'code_wrong', '인증번호가 맞지 않아요.');
      const u = await D.prepare('UPDATE login_codes SET used=1 WHERE id=? AND used=0').bind(row.id).run();
      if (!u.meta.changes) return no(400, 'code_expired', '인증번호를 다시 받아 주세요.');
      return enter(env, D, ph, phone.slice(-4));
    }
    return no(400, 'bad_action', '알 수 없는 요청이에요.');
  } catch (_) { return no(503, 'store_fail', '저장 칸이 응답하지 않아요. 잠시 뒤 다시 해 주세요.'); }
}
async function enter(env, D, ph, last4) {
  await D.prepare('INSERT INTO members (id, phone_hash, last4, created_at) VALUES (?,?,?,?) ON CONFLICT(phone_hash) DO NOTHING').bind('m' + rand(12), ph, last4, Date.now()).run();
  const m = await D.prepare('SELECT id FROM members WHERE phone_hash=?').bind(ph).first();
  return reply({ ok: true, last4 }, 200, { 'Set-Cookie': await openSession(env, D, m.id) });
}
