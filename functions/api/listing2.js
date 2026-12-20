/**
 * KTS 원클릭 — 통합 매물장 서버 (048 · 2026-12-20)
 * GET  /api/listing2 → {ok, ready:{kv,pin,ai}}   ← 값은 절대 내보내지 않고 준비 여부만
 * POST /api/listing2 {mode:'load'|'save'|'sent'|'ai', …}  · 머리글 x-kts-master: /api/master 가 준 토큰
 * 저장: KV 한 칸(l2:snapshot = {rev, savedAt, data}) — 사람 이름·연락처는 여기에만 있고 저장소에는 없다.
 * 환경변수: MASTER_PIN · GEMINI_API_KEY · GEMINI_MODEL(선택) / KV: LISTING2 → BUYER_KV → QUOTA 순
 * KV 는 다른 지역에 퍼지는 데 최대 60초가 걸린다 — rev 로 늦은 저장을 막지만 완전한 동시 편집용은 아니다.
 */
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, x-kts-master' };
const out = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': 'no-store' } });
const KEY = 'l2:snapshot', MAX = 20 * 1024 * 1024, COLS = ['listings', 'people', 'links', 'matches'];
const store = (env) => env.LISTING2 || env.BUYER_KV || env.QUOTA || null;
const empty = () => ({ listings: [], people: [], links: [], matches: [], conf: {} });

/* ── 토큰 확인: master.js 와 같은 식 ── */
async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function same(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
async function checkToken(pin, t) {
  const m = /^(\d{13})\.([0-9a-f]{64})$/.exec(String(t || ''));
  if (!m || +m[1] < Date.now()) return false;
  return same(m[2], await hmac(pin, 'm:' + m[1]));
}

/* ── AI 호출 분당 20회(이 인스턴스 메모리) ── */
const HITS = new Map();
function limited(ip) {
  const w = Math.floor(Date.now() / 60000), k = ip + ':' + w, n = (HITS.get(k) || 0) + 1;
  HITS.set(k, n);
  if (HITS.size > 5000) for (const key of HITS.keys()) if (!key.endsWith(':' + w)) HITS.delete(key);
  return n > 20;
}

/* ── 저장 칸 ── */
async function read(kv) {
  const v = await kv.get(KEY);
  if (!v) return { rev: 0, savedAt: 0, data: null };
  const j = JSON.parse(v);   /* 깨졌으면 여기서 던진다 — 빈 값으로 덮어쓰지 않게 */
  return { rev: +j.rev || 0, savedAt: +j.savedAt || 0, data: j.data || null };
}
async function write(kv, rev, data) {
  const savedAt = Date.now();
  await kv.put(KEY, JSON.stringify({ rev, savedAt, data }));
  return { ok: true, rev, savedAt };
}

/* ── Gemini: buyer-match.js 와 같은 모델 폴백 ── */
const MODELS = (env) => [env && env.GEMINI_MODEL,
  'gemini-3.5-flash-lite', 'gemini-3-flash-preview', 'gemini-2.5-flash-lite', 'gemini-2.5-flash',
  'gemini-2.0-flash', 'gemini-1.5-flash'].filter((v, i, a) => v && a.indexOf(v) === i);
async function gem(env, prompt, maxTok) {
  const body = { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0, maxOutputTokens: maxTok || 4096, responseMimeType: 'application/json' } };
  let code = 'ai_fail';
  for (const m of MODELS(env)) {
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => null);
      if (r.status === 429) { code = 'rate_limited'; continue; }
      if (!r.ok || !j) continue;
      let txt = '';
      try { txt = j.candidates[0].content.parts.map((p) => p.text || '').join(''); } catch (_) { continue; }
      const a = txt.indexOf('{'), b = txt.lastIndexOf('}');
      if (a < 0 || b <= a) continue;
      try { return { json: JSON.parse(txt.slice(a, b + 1)), model: m }; } catch (_) { continue; }
    } catch (_) { /* 다음 모델 */ }
  }
  return { code };
}

/* ── 프롬프트 재료: 길이를 자르고 전화번호를 가린다 ── */
const mask = (t) => String(t == null ? '' : t)
  .replace(/(01[016789])[-.\s]?\d{3,4}[-.\s]?\d{4}/g, '$1-****-****')
  .replace(/(0[2-8][0-9]?)[-.\s]?\d{3,4}[-.\s]?\d{4}/g, '$1-***-****')
  .replace(/(1[568]\d\d)[-.\s]?\d{4}(?!\d)/g, '$1-****');
const s = (v, n = 300) => mask(v).slice(0, n).trim();
const arr = (v, n) => (Array.isArray(v) ? v : []).filter((x) => x && typeof x === 'object').slice(0, n);

const TASK = {
  compose: { tok: 800, make: (p) => { const l = p.listing || {}; return `너는 부동산 중개인 본인이 되어 손님에게 매물 소개 메시지를 쓴다. 아래 '내 말투'를 그대로 흉내 내라(어미, 길이, 이모티콘, 줄바꿈 습관까지). 첫머리에 호칭 "${s(p.hon, 60)}"을 그대로 쓴다. 3~5줄. 과장·지어낸 정보 금지, 매물 정보에 있는 것만. 지인·기존 손님에게 1:1로 보내는 안내 글이다. 광고 표기나 수신거부 번호는 넣지 마라. 맨 끝의 보내는 곳(중개법인 이름·대표번호)은 따로 붙이니 쓰지 마라. 중개보조원 개인 이름·번호는 넣지 마라.
내 말투: ${s(p.tone, 1500) || '짧고 편한 존댓말, "~요" 체, 핵심만'}
매물: ${JSON.stringify({ 제목: s(l.제목), 정보: s(l.정보), 특징: s(l.특징) })}
손님 조건: ${s(p.want)}
JSON만: {"text":""}`; },
    /* 끝줄은 AI 에 번호를 주지 않고 서버가 그대로 붙인다 */
    done: (j, p) => {
      const body = String((j && j.text) || '').split('\n').filter((x) => !/수신\s*거부/.test(x)).join('\n').replace(/[(\[]\s*광고\s*[)\]]\s*/g, '').trim().slice(0, 700);
      if (!body) return null;
      const end = [String(p.agency || '소속 중개법인').slice(0, 60).trim(), String(p.phone || '').slice(0, 30).trim()].filter(Boolean).join(' ');
      return { text: body + '\n' + end };
    } },
  intake: { tok: 4096, make: (p) => `한국 부동산 중개 보조. 아래 글에서 매물을 나눠 정리하고, 각 매물에 0~100 점수와 이유(30자 이내)를 매겨라. 경매·공매 물건은 빼라. 점수 기준: 시세 대비 싼 정도(임대가 있으면 연 임대 ÷ 목표 수익률로 본 적정가 대비), 도로·경사·용도 같은 실사용성, 급매·교환 여부. 사장님이 전에 내린 판단을 참고해 기준을 맞춰라. 글에 없는 값은 빈칸, 지어내지 마라.
같은 물건 판단: 아래 '이미 있는 매물' 중 지번이 같거나, 지역·종류가 같고 면적 차이 5% 이내·가격 차이 15% 이내면 같은 물건이다. 그때 same에 그 id를 넣어라.
글에 "계약완료", "거래완료", "보류", "빠졌" 같은 말이 있으면 status를 "완료"로, "가격 조정", "인하" 등은 새 가격을 price에 넣어라.
그리고 각 매물이 조건에 맞는 손님 id를 골라라(지역·종류·예산이 맞을 때만).
사장님 판단 예: ${JSON.stringify(arr(p.liked, 20).map((x) => ({ 물건: s(x.물건), 판단: s(x.판단, 10) })))}
이미 있는 매물: ${JSON.stringify(arr(p.known, 200).map((x) => ({ id: s(x.id, 64), t: s(x.t), i: s(x.i), addr: s(x.addr, 80) })))}
손님: ${JSON.stringify(arr(p.buyers, 800).map((x) => ({ id: s(x.id, 64), 조건: s(x.조건) })))}
글: ${s(p.text, 30000)}
JSON만: {"items":[{"same":"","status":"유효|완료","title":"지역+종류+핵심 한 줄","region":"","addr":"지번 주소(동·리+번지, 글에 있으면 그대로, 없으면 빈칸)","type":"토지|아파트|단독·전원주택|상가|공장·창고|빌라|오피스텔|기타","deal":"매매|전세|월세|교환","price":"","area":"","features":"80자 이내","url":"글에 있는 https 원문 주소","score":0,"reason":"","match":["손님id"]}]}` },
  group: { tok: 1024, make: (p) => `부동산 중개인의 매물 출처 관계를 추정한다. 같은 물건(주소·면적·가격이 거의 같은 것)이 서로 다른 사람에게서 들어왔으면 그 두 사람은 서로 소통하는 사이일 가능성이 높다. 이미 기록된 관계는 다시 제안하지 마라. 근거가 약하면 제안하지 마라.
사람: ${JSON.stringify(arr(p.people, 800).map((x) => ({ id: s(x.id, 64), 이름: s(x.이름, 60) })))}
기록된 관계: ${JSON.stringify(arr(p.links, 2000).map((x) => [s(x[0], 64), s(x[1], 64)]))}
매물(받은 사람 id): ${JSON.stringify(arr(p.listings, 300).map((x) => ({ from: s(x.from, 64), t: s(x.t), i: s(x.i) })))}
JSON만: {"pairs":[{"a":"id","b":"id","why":"25자 이내 근거"}]}` },
  tone: { tok: 1024, make: (p) => `아래는 한 부동산 중개인이 실제로 보낸 카톡·문자다. 이 사람의 말투를 다른 AI가 흉내 낼 수 있게 정리해라: 호칭 쓰는 법, 어미, 문장 길이, 맞춤법·띄어쓰기 습관, 이모티콘·물결표, 자주 쓰는 표현, 매물 소개 순서. 8줄 이내, 예시 문장 2개 포함.
${s(p.samples, 8000)}
JSON만: {"tone":""}` },
};

export async function onRequestOptions() { return new Response(null, { status: 204, headers: CORS }); }

export async function onRequestGet({ env }) {
  env = env || {};
  return out({ ok: true, ready: { kv: !!store(env), pin: !!env.MASTER_PIN, ai: !!env.GEMINI_API_KEY } });
}

export async function onRequestPost({ request, env }) {
  env = env || {};
  let b; try { b = await request.json(); } catch (_) { b = null; }
  if (!b || typeof b !== 'object') return out({ ok: false, code: 'bad_data' }, 400);
  if (!env.MASTER_PIN) return out({ ok: false, code: 'no_pin' });
  if (!(await checkToken(String(env.MASTER_PIN), request.headers.get('x-kts-master') || b.token))) return out({ ok: false, code: 'bad_token' }, 401);

  if (b.mode === 'ai') {
    const t = Object.prototype.hasOwnProperty.call(TASK, b.task) ? TASK[b.task] : null;
    if (!t) return out({ ok: false, code: 'bad_task' }, 400);
    if (!env.GEMINI_API_KEY) return out({ ok: false, code: 'no_key', msg: 'AI 열쇠가 서버에 없습니다.' });
    if (limited(request.headers.get('CF-Connecting-IP') || 'x')) return out({ ok: false, code: 'rate_limited', msg: '1분에 20번까지예요.' });
    const p = b.payload && typeof b.payload === 'object' ? b.payload : {};
    const r = await gem(env, t.make(p), t.tok);
    const json = r.json && t.done ? t.done(r.json, p) : r.json;
    if (!json) return out({ ok: false, code: r.code || 'ai_fail', msg: r.code === 'rate_limited' ? 'AI 사용량이 잠시 막혔어요.' : 'AI 답을 읽지 못했어요.' });
    return out({ ok: true, json, model: r.model });
  }

  if (!['load', 'save', 'sent'].includes(b.mode)) return out({ ok: false, code: 'bad_mode' }, 400);
  const kv = store(env);
  if (!kv) return out({ ok: false, code: 'kv_missing', msg: '서버 저장이 연결되지 않았어요.' });
  try {
    if (b.mode === 'load') return out({ ok: true, ...(await read(kv)) });

    if (b.mode === 'save') {
      const d = b.data;
      if (!d || typeof d !== 'object' || !COLS.every((k) => Array.isArray(d[k]))) return out({ ok: false, code: 'bad_data' }, 400);
      const data = { listings: d.listings, people: d.people, links: d.links, matches: d.matches, conf: d.conf && typeof d.conf === 'object' ? d.conf : {} };
      if (new TextEncoder().encode(JSON.stringify(data)).length > MAX) return out({ ok: false, code: 'too_long' }, 413);
      const cur = await read(kv);
      if ((+b.baseRev || 0) !== cur.rev) return out({ ok: false, code: 'stale', ...cur }, 409);
      return out(await write(kv, cur.rev + 1, data));
    }

    /* sent — PC 발송기가 돌려준 결과(번호 배열) */
    const nums = (v) => new Set((Array.isArray(v) ? v : []).map(Number).filter(Boolean));
    const ok = nums(b.sent), bad = nums(b.failed), rep = nums(b.reply);
    const cur = await read(kv), data = cur.data || empty(), now = Date.now(), M = data.matches || [];
    let n = 0;
    for (const m of M) {
      const no = +m.no;
      if (rep.has(no)) {
        Object.assign(m, { status: '답장', replyAt: now }); n++;
        for (const x of M) if (x !== m && x.pid === m.pid && x.status === '예약') Object.assign(x, { status: '대기', why: '답장 온 손님 — 직접 응대' });
      } else if (ok.has(no) && !['보냄', '답장'].includes(m.status)) { Object.assign(m, { status: '보냄', sentAt: now, why: '' }); n++; }
      else if (bad.has(no) && !['보냄', '답장'].includes(m.status)) { Object.assign(m, { status: '대기', why: '발송 실패' }); n++; }
    }
    if (!n) return out({ ok: true, rev: cur.rev, updated: 0 });
    const w = await write(kv, cur.rev + 1, data);
    return out({ ok: true, rev: w.rev, updated: n });
  } catch (_) {
    return out({ ok: false, code: 'kv_fail', msg: '서버 저장에 실패했어요.' });
  }
}
