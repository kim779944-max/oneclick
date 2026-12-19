/**
 * KTS 원클릭 — 펫행동분석기 서버 프록시 (040 · 2026-12-20)
 * GET  /api/petanalyzer → { ok:true, key:true|false, models:[…] }   (열쇠 연결 여부만. 열쇠 값은 절대 내보내지 않는다)
 * POST /api/petanalyzer { parts:[…], json:true|false, model:"gemini-flash-latest", k:"기기id(선택)" }
 *   → { ok:true, model, text, left? }
 *   → { ok:false, code:"no_key"|"quota"|"net"|"empty"|"rejected", … } 도 200 (콘솔 빨간 에러 0)
 *   형식이 틀리면 400, 본문이 크면 413.
 *
 * parts 는 generateContent 의 contents[0].parts 모양. 허용하는 것은 세 가지뿐:
 *   { text } · { inlineData:{mimeType,data} } · { fileData:{fileUri} } — fileUri 는 유튜브 영상 주소만(유튜브 분석이 이 모양을 쓴다).
 * 공개 주소이므로: 본문 25MB · IP 분당 12회(메모리) · 하루 기기 20회/IP 80회(KV QUOTA 가 있을 때).
 * 열쇠는 Cloudflare Pages 환경변수에만 둔다. 영상·사진·글은 저장하지 않는다.
 */
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};
const MODELS = ['gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-pro-latest', 'gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-2.5-flash'];
const DEFAULT_MODEL = 'gemini-flash-latest';
const BACKUP = ['gemini-3.5-flash', 'gemini-2.5-flash'];   /* 고른 모델이 바쁘거나(429·503) 없을 때(404) 차례로 */
const MAX_BODY = 25 * 1024 * 1024;
const MAX_PARTS = 20;
const PER_MIN = 12;
const DAY_DEV = 20, DAY_IP = 80, TTL = 172800;
const YT = /^https:\/\/(?:www\.youtube\.com\/watch\?v=|youtu\.be\/)[\w-]{11}$/;
const MIME = /^(?:image|video)\/[\w.+-]+$|^application\/pdf$/;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS },
  });
}
const keyOf = (env) => env.GEMINI_API_KEY || env.GEMINI_KEY || env.GOOGLE_API_KEY || env.GOOGLE_GENAI_API_KEY;

/* IP당 분당 — isolate 안 메모리(intake.js 와 같은 방식) */
const HITS = new Map();
function limited(ip) {
  const w = Math.floor(Date.now() / 60000), k = ip + ':' + w;
  const n = (HITS.get(k) || 0) + 1; HITS.set(k, n);
  if (HITS.size > 5000) for (const key of HITS.keys()) if (!key.endsWith(':' + w)) HITS.delete(key);
  return n > PER_MIN;
}

/* 하루 횟수 — 성공한 분석만 센다. 저장소가 없거나 고장이면 조용히 넘어간다(분당 제한은 그대로) */
async function dayRead(kv, dev, ip) {
  if (!kv) return null;
  const d = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const ik = `q:${d}:petmind:ip:${ip}`, dk = dev ? `q:${d}:petmind:${dev}` : '';
  try {
    const [a, b] = await Promise.all([dk ? kv.get(dk) : null, kv.get(ik)]);
    return { dk, ik, dev: +a || 0, ip: +b || 0 };
  } catch (e) { return null; }
}
const dayLeft = (u) => Math.max(0, Math.min(u.dk ? DAY_DEV - u.dev : DAY_IP, DAY_IP - u.ip));
async function dayAdd(kv, u) {
  u.dev += 1; u.ip += 1;
  try {
    await Promise.all([
      u.dk ? kv.put(u.dk, String(u.dev), { expirationTtl: TTL }) : null,
      kv.put(u.ik, String(u.ip), { expirationTtl: TTL }),
    ]);
  } catch (e) { /* 같은 칸을 1초 안에 두 번 쓰면 거절될 수 있다 — 분석 결과는 그대로 돌려준다 */ }
}

/* 허용한 모양만 새로 만들어 넘긴다(모르는 칸은 400) */
function cleanParts(parts) {
  if (!Array.isArray(parts) || !parts.length || parts.length > MAX_PARTS) return null;
  const out = [];
  for (const p of parts) {
    const ks = p && typeof p === 'object' ? Object.keys(p) : [];
    if (ks.length !== 1) return null;
    if (ks[0] === 'text' && typeof p.text === 'string') { out.push({ text: p.text }); continue; }
    const v = p[ks[0]];
    if (!v || typeof v !== 'object') return null;
    if (ks[0] === 'inlineData') {
      const { mimeType: m, data: b } = v;
      if (Object.keys(v).length !== 2 || typeof m !== 'string' || !MIME.test(m) || typeof b !== 'string' || !b) return null;
      /* 큰 영상 전체를 훑지 않고 앞·뒤만 본다(나머지는 제미나이가 거른다) */
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b.length > 2048 ? b.slice(0, 1024) + b.slice(-1024) : b)) return null;
      out.push({ inlineData: { mimeType: m, data: b } }); continue;
    }
    if (ks[0] === 'fileData') {
      if (Object.keys(v).length !== 1 || typeof v.fileUri !== 'string' || !YT.test(v.fileUri)) return null;
      out.push({ fileData: { fileUri: v.fileUri } }); continue;
    }
    return null;
  }
  return out;
}

async function ask(key, model, payload) {
  let r, d;
  try {
    r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: payload,
    });
    d = await r.json();
  } catch (e) { return { code: 'net' }; }
  if (r.ok) {
    const c = (d.candidates && d.candidates[0]) || {};
    const text = ((c.content && c.content.parts) || []).map((p) => (p.thought ? '' : p.text || '')).join('');
    return text ? { text } : { code: 'empty' };
  }
  const er = (d && d.error) || {}, msg = String(er.message || '');
  if (r.status === 429 || er.status === 'RESOURCE_EXHAUSTED') return { code: 'quota', next: true };
  if (r.status === 401 || r.status === 403 || /API key/i.test(msg)) return { code: 'no_key' };
  if (r.status === 404) return { code: 'net', next: true };
  if (r.status >= 500) return { code: 'net', next: true };
  return { code: 'rejected' };   /* 비공개·삭제된 영상, 못 읽는 파일 등 */
}

export async function onRequestOptions() { return new Response(null, { status: 204, headers: CORS }); }

export async function onRequestGet({ env }) {
  return json({ ok: true, key: !!keyOf(env), models: MODELS });
}

export async function onRequestPost({ request, env }) {
  if (+(request.headers.get('Content-Length') || 0) > MAX_BODY) return json({ ok: false, code: 'too_large' }, 413);
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  if (limited(ip)) return json({ ok: false, code: 'quota', scope: 'minute', retryAfter: 60 - Math.floor(Date.now() / 1000) % 60 });
  const key = keyOf(env);
  if (!key) return json({ ok: false, code: 'no_key' });

  let b;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY) return json({ ok: false, code: 'too_large' }, 413);
    b = JSON.parse(raw);
  } catch (e) { return json({ ok: false, code: 'bad_request' }, 400); }
  const parts = cleanParts(b && b.parts);
  if (!parts) return json({ ok: false, code: 'bad_request' }, 400);

  const kv = env.QUOTA;
  const use = await dayRead(kv, String((b && b.k) || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64), ip);
  if (use && dayLeft(use) <= 0) return json({ ok: false, code: 'quota', scope: 'day', left: 0 });

  const generationConfig = { temperature: 0.2 };
  if (b.json !== false) generationConfig.responseMimeType = 'application/json';
  const payload = JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig });
  const first = MODELS.includes(b.model) ? b.model : DEFAULT_MODEL;

  let last = 'net';
  for (const model of [first, ...BACKUP.filter((m) => m !== first)]) {
    const a = await ask(key, model, payload);
    if (a.text) {
      if (use) await dayAdd(kv, use);
      return json({ ok: true, model, text: a.text, ...(use ? { left: dayLeft(use) } : {}) });
    }
    last = a.code;
    if (!a.next) break;
  }
  return json({ ok: false, code: last, ...(last === 'quota' ? { scope: 'ai' } : {}) });
}
