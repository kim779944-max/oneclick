/**
 * KTS 원클릭 — 면적그리기 지번표 사진 여러 장 1방 인식 (054 · 2026-12-24)
 *
 * POST /api/area-ocr
 *   { images:[{ image:"<base64 또는 dataURL>", mimeType:"image/jpeg" }, …1~5장], base?:"경기도 안성시 미양면 구례리", k?:"<기기 id>" }
 *   → { ok:true, model, ms, base:{text},
 *       rows:[{ no, ri, jibun, jm, jmok, areaM2, owner, unread }], unread:[…] }
 *   → { ok:false, code:'no_key'|'bad_request'|'no_image'|'too_large'|'too_many'|'exhausted'|'no_rows'|'bad_ai_json'|'upstream_timeout'|'ai_fail', message, detail }
 * GET /api/area-ocr → { ok:true, key:true|false }
 *
 * 열쇠는 Cloudflare Pages 환경변수에만 둔다. 사진·소유자 글자는 저장도 로그도 하지 않는다 — 읽고 요청한 브라우저에만 돌려준다.
 * 하루 한도는 이미 있는 QUOTA KV 를 quota.js 와 같은 모양의 키로 쓴다(바인딩이 없으면 한도 없이 동작).
 */
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const out = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': 'no-store' } });
const fail = (code, message, s, detail) => out({ ok: false, code, message, detail: detail || '' }, s);

const keyOf = (env) => env && (env.GEMINI_API_KEY || env.GEMINI_KEY || env.GOOGLE_API_KEY || env.GOOGLE_GENAI_API_KEY);
/* rent-table-parse.js 와 같은 목록 */
const MODELS = (env) => [env && env.GEMINI_MODEL,
  'gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest', 'gemini-3-flash-preview', 'gemini-2.5-flash']
  .filter((v, i, a) => v && a.indexOf(v) === i);

const MAX_IMAGES = 5, MAX_ONE = 4 * 1024 * 1024, MAX_ALL = 12 * 1024 * 1024;
const DAY_IP = 20, DAY_DEV = 10, TTL = 172800;

const ROW = {
  type: 'object',
  properties: {
    no: { type: 'integer', nullable: true },
    ri: { type: 'string', nullable: true },
    jibun: { type: 'string' },
    jm: { type: 'string', nullable: true },
    jmok: { type: 'string', nullable: true },
    areaM2: { type: 'number', nullable: true },
    owner: { type: 'string', nullable: true },
    unread: { type: 'boolean' },
  },
  required: ['jibun', 'unread'],
  propertyOrdering: ['no', 'ri', 'jibun', 'jm', 'jmok', 'areaM2', 'owner', 'unread'],
};
const SCHEMA = {
  type: 'object',
  properties: { base: { type: 'string', nullable: true }, rows: { type: 'array', items: ROW }, unread: { type: 'array', items: { type: 'string' } } },
  required: ['rows'],
  propertyOrdering: ['base', 'rows', 'unread'],
};

const PROMPT = `너는 한국 지적공부 '토지조서 표' 사진을 읽는 표 추출기다. 사진에 보이는 것만 읽고, 없는 값은 지어내지 않는다.

1) 모든 사진을 위에서 아래로, 사진 순서대로 이어 한 표로 읽는다. 행을 하나도 빠뜨리지 않는다.
2) NO·연번·순번 열은 지번이 아니다. no 에만 적는다.
3) 지번은 "86-1"·"산11" 형식으로만 적는다. "="·"—"·"~"·"의"는 "-"로 바꾸고, "산" 뒤 공백은 없앤다. 산 지번이면 jm 에 "산", 아니면 "". 지목 글자가 붙어 있으면("86-1답") 떼어 jmok 에 적는다.
4) 면적은 ㎡ 숫자만 적는다(쉼표 제거). 평으로만 적혀 있으면 null.
5) 소유자 칸 글자는 보이는 그대로 owner 에 적는다. 칸이 없으면 "".
6) 흐리거나 잘린 칸은 지어내지 말고 그 행을 unread:true 로 두고, unread 배열에 위치("2번째 사진 12행 지번")를 적는다.
7) 면적·공시지가의 합계·총액·소계 줄은 행으로 만들지 않는다.
8) 표나 제목에 시·군·구, 읍·면, 리·동이 보이면 base 에 "경기도 안성시 미양면 구례리"처럼 적는다. 행마다 리·동이 다르게 적혀 있으면 ri 에 그 리·동 이름만 적는다. 안 보이면 "".
9) 답은 JSON 하나로만 한다. 설명 문장·코드블록 표시 금지.`;

/* ---------- 정제 ---------- */
const half = (s) => String(s == null ? '' : s).replace(/[\uFF01-\uFF5E]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
function numOf(v) {
  if (v === null || v === undefined || v === '') return null;
  const m = half(v).replace(/,/g, '').match(/\d+(?:\.\d+)?/);
  return m ? +m[0] : null;
}
export function cleanJibun(v, jm) {
  const s = half(v).replace(/[\u2010-\u2015\u2212\u30FC\u3163=~\u301C\u223C]/g, '-').replace(/(\d)\s*의\s*(\d)/g, '$1-$2').replace(/\s+/g, '');
  const m = s.match(/^(?:.*?[가-힣](?:리|동|가))?(산)?(\d{1,5}(?:-\d{1,5})?)([가-힣]{0,5})$/);
  if (!m) return null;
  return { no: m[2], jm: m[1] || String(jm || '').trim() === '산' ? '산' : '', jmok: m[3] || '' };
}
export function cleanRows(list) {
  const rows = [], at = {};
  (Array.isArray(list) ? list : []).slice(0, 300).forEach((r) => {
    if (!r) return;
    const c = cleanJibun(r.jibun, r.jm);
    if (!c) return;
    const ri = (half(r.ri).replace(/\s+/g, '').match(/^[가-힣]{1,6}\d{0,2}(?:리|동|가)$/) || [''])[0];
    const owner = half(r.owner).replace(/\s+/g, ' ').trim().slice(0, 60);
    const key = ri + '|' + c.jm + c.no;
    if (at[key]) {                                     /* 같은 지번은 한 건 — 소유자가 다르면 둘 다 남긴다 */
      const o = at[key];
      if (owner && o.owner.split(' / ').indexOf(owner) < 0) o.owner = o.owner ? o.owner + ' / ' + owner : owner;
      if (o.areaM2 == null) o.areaM2 = numOf(r.areaM2);
      return;
    }
    const no = numOf(r.no);
    at[key] = { no, ri, jibun: (c.jm ? '산' : '') + c.no, jm: c.jm, jmok: half(r.jmok).replace(/\s+/g, '').slice(0, 8) || c.jmok, areaM2: numOf(r.areaM2), owner, unread: !!r.unread };
    rows.push(at[key]);
  });
  return rows;
}

/* ---------- 하루 한도 ---------- */
async function spend(kv, ip, dev) {
  const d = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), p = 'q:' + d + ':areaocr:';
  const ik = p + 'ip:' + ip, dk = dev ? p + 'dev:' + dev : '';
  const [a, b] = await Promise.all([kv.get(ik), dk ? kv.get(dk) : null]);
  if ((+a || 0) >= DAY_IP || (+b || 0) >= DAY_DEV) return false;
  await Promise.all([
    kv.put(ik, String((+a || 0) + 1), { expirationTtl: TTL }),
    dk ? kv.put(dk, String((+b || 0) + 1), { expirationTtl: TTL }) : null,
  ]);
  return true;
}

async function ask(key, model, images, base, quick) {
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(key);
  const parts = [{ text: PROMPT + (base ? '\n\n[참고 — 손님이 적은 기준 주소] ' + base : '') }]
    .concat(images.map((i) => ({ inlineData: { mimeType: i.mime, data: i.b64 } })));
  const generationConfig = { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0, maxOutputTokens: 8192 };
  /* 표 옮겨 적기라 깊은 추론이 필요 없다 — 3 계열만 생각 단계를 줄여 응답을 앞당긴다 */
  if (quick) generationConfig.thinkingConfig = { thinkingLevel: 'low' };
  const r = await fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(60000),
    body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig }),
  });
  const text = await r.text();
  if (r.status === 400 && quick) return ask(key, model, images, base, false);      /* 이 설정을 모르는 모델이면 빼고 한 번 더 */
  if (!r.ok) { const e = new Error('upstream_' + r.status); e.detail = text; e.status = r.status; throw e; }
  const d = JSON.parse(text);
  const raw = (((d.candidates && d.candidates[0] && d.candidates[0].content) || {}).parts || []).map((p) => p.text || '').join('');
  const m = /\{[\s\S]*\}/.exec(raw);
  if (!m) throw new Error('bad_ai_json');
  try { return JSON.parse(m[0]); } catch (_) { throw new Error('bad_ai_json'); }
}

export async function onRequestOptions() { return new Response(null, { status: 204, headers: CORS }); }
export async function onRequestGet({ env }) { return out({ ok: true, key: !!keyOf(env) }); }

export async function onRequestPost({ request, env }) {
  const key = keyOf(env);
  if (!key) return fail('no_key', '사진 인식이 준비되지 않았습니다.', 503);

  let body;
  try { body = await request.json(); } catch (_) { return fail('bad_request', 'JSON 본문이 필요합니다.', 400); }
  const src = body && Array.isArray(body.images) ? body.images : [];
  if (src.length > MAX_IMAGES) return fail('too_many', '사진은 한 번에 5장까지입니다.', 400);
  const images = [];
  let all = 0;
  for (const it of src) {
    let b64 = String((it && it.image) || '');
    b64 = b64.slice(b64.indexOf(',') + 1).replace(/\s+/g, '');
    if (!b64) continue;
    all += b64.length;
    if (b64.length > MAX_ONE || all > MAX_ALL) return fail('too_large', '사진이 너무 큽니다.', 413);
    images.push({ b64, mime: /^image\/(png|jpeg|webp)$/.test(it.mimeType || '') ? it.mimeType : 'image/jpeg' });
  }
  if (!images.length) return fail('no_image', '사진이 비었습니다.', 400);
  const base = String((body && body.base) || '').replace(/\s+/g, ' ').trim().slice(0, 80);

  if (env.QUOTA) {
    const dev = String((body && body.k) || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
    let ok = true;
    try { ok = await spend(env.QUOTA, request.headers.get('CF-Connecting-IP') || 'x', dev.length >= 6 ? dev : ''); } catch (_) {}
    if (!ok) return fail('exhausted', '오늘 사진 인식 횟수를 다 썼습니다.', 429);
  }

  const t0 = Date.now();
  let lastErr = '';
  for (const model of MODELS(env)) {
    try {
      const ai = await ask(key, model, images, base, /^gemini-3/.test(model));
      const rows = cleanRows(ai.rows);
      if (!rows.length) { lastErr = 'no_rows'; continue; }
      return out({
        ok: true, model, ms: Date.now() - t0,
        base: { text: half(ai.base).replace(/\s+/g, ' ').trim().slice(0, 80) },
        rows, unread: (Array.isArray(ai.unread) ? ai.unread : []).map((x) => String(x).slice(0, 80)).slice(0, 20),
      });
    } catch (e) {
      lastErr = String((e && (e.detail || e.message)) || e).split(key).join('***').slice(0, 300);
      if (e && (e.status === 400 || e.status === 401 || e.status === 403)) break;
    }
  }
  const code = lastErr === 'no_rows' || lastErr === 'bad_ai_json' ? lastErr : /timeout|aborted/i.test(lastErr) ? 'upstream_timeout' : 'ai_fail';
  return fail(code, '사진에서 표를 읽지 못했습니다.', 502, lastErr);
}
