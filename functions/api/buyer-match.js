/**
 * KTS 원클릭 — 매수손님 매칭장 AI (010 · 2026-12-11)
 * POST /api/buyer-match {mode:'split'|'match'|'save'|'load', …}
 * GET  /api/buyer-match → { ok, ai, engines, models, kv }   ← 키 값은 절대 내보내지 않는다
 * 환경변수: GEMINI_API_KEY(필수) · GEMINI_MODEL(선택) · ANTHROPIC_API_KEY(선택·이번엔 쓰지 않음) · BUYER_KV(선택)
 * 저장 없음(무상태) — 자료는 대표님 브라우저에 있다. 번호는 AI로 보내기 전에 가리고, AI 응답의 phone 은 버린다.
 */
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const out = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': 'no-store' } });
/* realty-parse.js 와 같은 모델 폴백 */
const MODELS = (env) => [env && env.GEMINI_MODEL,
  'gemini-3.5-flash-lite', 'gemini-3-flash-preview', 'gemini-2.5-flash-lite', 'gemini-2.5-flash',
  'gemini-2.0-flash', 'gemini-1.5-flash'].filter((v, i, a) => v && a.indexOf(v) === i);
/* realty-parse.js 의 mask() 그대로 */
const mask = (t) => String(t || '')
  .replace(/(01[016789])[-.\s]?\d{3,4}[-.\s]?\d{4}/g, '$1-****-****')
  .replace(/(0[2-6][0-9]?)[-.\s]?\d{3,4}[-.\s]?\d{4}/g, '$1-***-****');
const str = (v) => v == null ? '' : String(v).slice(0, 2000).trim();
const safeUrl = (u) => /^https:\/\//.test(u || '') ? u : '';

const SPLIT = (src, body) => `너는 한국 부동산 중개사무소의 보조야. 아래는 온라인 커뮤니티에서 모은 글들이야. 글마다 성격을 판단해.
- buyers: 부동산을 사거나 빌리려는 사람이 직접 쓴 "구해요" 글
- sellers: 부동산을 팔거나 내놓는 "팝니다" 글 (중개업소 매물 글도 포함)
- 분양 홍보, 단순 질문, 잡담은 버려.
buyers 항목: {"source":"출처","url":"https 주소","postedAt":"작성일","title":"제목","region":"원하는 지역","propType":"아파트|빌라|단독·전원주택|토지|상가|사무실|공장·창고|오피스텔|원룸|기타","deal":"매매|전세|월세|미정","budget":"예산","area":"면적·방 수","purpose":"조건 요약 60자 이내","phone":"글에 적힌 전화번호","contact":"글에 적힌 연락 방법"}
sellers 항목: {"source":"출처","url":"https 주소","postedAt":"작성일","title":"한 줄 이름(지역+종류+핵심)","region":"지역","propType":"위와 같은 목록","deal":"매매|전세|월세|교환","price":"가격","area":"면적","features":"특징 80자 이내","phone":"글에 적힌 연락처"}
글에 없는 정보는 빈 문자열. 지어내지 마. JSON 객체만 답해: {"buyers":[],"sellers":[]}
기본 출처(글에 없을 때): ${src || '모름'}
=== 글 ===
${body}`;

const MATCH = (buyer, pool) => `너는 한국 부동산 중개사무소의 보조야. 손님이 구하는 조건과 "팝니다" 매물 목록을 비교해서, 조건(지역, 종류, 거래, 예산, 면적)이 가장 잘 맞는 매물을 최대 3건 골라. 지역이 크게 다르거나 종류가 다르면 고르지 마. 맞는 게 없으면 빈 배열.
각각 점수(0~100)와 이유(25자 이내)를 붙여. JSON 객체만 답해: {"picks":[{"id":"","score":0,"reason":""}]}
손님: ${JSON.stringify(buyer)}
매물: ${JSON.stringify(pool)}`;

/* Gemini 한 번 — 성공하면 {json}, 실패면 {code} */
async function gem(env, prompt, maxTok) {
  const key = env.GEMINI_API_KEY;
  const body = { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0, maxOutputTokens: maxTok || 4096, responseMimeType: 'application/json' } };
  let code = 'ai_fail', detail = '';
  for (const m of MODELS(env)) {
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent?key=' + encodeURIComponent(key), {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => null);
      if (r.status === 429) { code = 'rate_limited'; detail = 'http_429'; continue; }
      if (!r.ok || !j) { if (code !== 'rate_limited') code = 'ai_fail'; detail = (j && j.error && j.error.message) || ('http_' + r.status); continue; }
      let txt = '';
      try { txt = j.candidates[0].content.parts.map((p) => p.text || '').join(''); } catch (_) { detail = 'empty'; continue; }
      const a = txt.indexOf('{'), b = txt.lastIndexOf('}');
      if (a < 0 || b <= a) { if (code !== 'rate_limited') code = 'bad_ai_json'; continue; }
      try { return { json: JSON.parse(txt.slice(a, b + 1)), model: m }; } catch (_) { if (code !== 'rate_limited') code = 'bad_ai_json'; continue; }
    } catch (e) { detail = String((e && e.message) || e); }
  }
  return { code, detail };
}

/* 6,000자씩, 가능하면 '---' 줄·빈 줄 경계에서 자른다 */
function chunks(t) {
  const res = []; let s = t;
  while (s.length && res.length < 10) {
    if (s.length <= 6000) { res.push(s); break; }
    const w = s.slice(0, 6000);
    let cut = -1;
    const re = /\n\s*---\s*\n/g; let m; while ((m = re.exec(w))) cut = m.index + m[0].length;
    if (cut < 1500) { const k = w.lastIndexOf('\n\n'); if (k > 1500) cut = k + 2; }
    if (cut < 1500) cut = 6000;
    res.push(s.slice(0, cut)); s = s.slice(cut);
  }
  return res;
}

const BUY_K = ['source', 'url', 'postedAt', 'title', 'region', 'propType', 'deal', 'budget', 'area', 'purpose', 'contact'];
const SELL_K = ['source', 'url', 'postedAt', 'title', 'region', 'propType', 'deal', 'price', 'area', 'features'];
const pick = (o, ks) => { const r = {}; ks.forEach((k) => { r[k] = str(o[k]); }); r.url = safeUrl(r.url); return r; };   /* phone 은 넣지 않는다 */

export async function onRequestOptions() { return new Response(null, { status: 204, headers: CORS }); }

export async function onRequestGet({ env }) {
  const ai = !!(env && env.GEMINI_API_KEY);
  return out({ ok: true, ai, engines: ai ? ['gemini'] : [], models: MODELS(env || {}), kv: !!(env && env.BUYER_KV) });
}

export async function onRequestPost({ request, env }) {
  let b; try { b = await request.json(); } catch (_) { return out({ ok: false, code: 'bad_text', msg: '요청을 읽지 못했어요.' }, 400); }
  const mode = String((b && b.mode) || '');

  if (mode === 'save' || mode === 'load') {
    if (!env.BUYER_KV) return out({ ok: false, code: 'kv_missing', msg: '서버 저장이 연결되지 않았어요.' });
    if (mode === 'load') { const v = await env.BUYER_KV.get('bm:snapshot'); return out({ ok: true, data: v ? JSON.parse(v) : null }); }
    const d = b.data; if (!d || !Array.isArray(d.buyers) || !Array.isArray(d.sells)) return out({ ok: false, code: 'bad_data' }, 400);
    const s = JSON.stringify(d); if (s.length > 20000000) return out({ ok: false, code: 'too_long' }, 413);
    await env.BUYER_KV.put('bm:snapshot', s); return out({ ok: true, savedAt: Date.now() });
  }

  if (!env.GEMINI_API_KEY) return out({ ok: false, code: 'no_key', msg: 'GEMINI_API_KEY 가 배포 환경에 없습니다.' });

  if (mode === 'split') {
    const text = String(b.text || '').trim();
    if (!text) return out({ ok: false, code: 'bad_text', msg: '붙여넣은 글이 없어요.' }, 400);
    if (text.length > 60000) return out({ ok: false, code: 'too_long', msg: '한 번에 60,000자까지 읽습니다.' }, 400);
    const src = str(b.defaultSource).slice(0, 100);
    const buyers = [], sellers = [], seen = new Set(); let okAny = false, last = 'ai_fail', rl = false;
    for (const c of chunks(text)) {
      const r = await gem(env, SPLIT(src, mask(c)), 4096);
      if (!r.json) { if (r.code === 'rate_limited') { rl = true; break; } last = r.code; continue; }
      okAny = true;
      const bs = Array.isArray(r.json.buyers) ? r.json.buyers : [], ss = Array.isArray(r.json.sellers) ? r.json.sellers : [];
      bs.forEach((o) => { if (!o || typeof o !== 'object') return; const x = pick(o, BUY_K); const k = 'b|' + (x.url || x.title + '|' + x.postedAt); if (seen.has(k)) return; seen.add(k); buyers.push(x); });
      ss.forEach((o) => { if (!o || typeof o !== 'object') return; const x = pick(o, SELL_K); const k = 's|' + (x.url || x.title + '|' + x.postedAt); if (seen.has(k)) return; seen.add(k); sellers.push(x); });
    }
    if (!okAny) return out({ ok: false, code: rl ? 'rate_limited' : last, msg: rl ? 'AI 사용량이 잠시 막혔어요.' : 'AI가 글을 나누지 못했어요.' });
    return out({ ok: true, buyers, sellers, partial: rl });
  }

  if (mode === 'match') {
    const bu = b.buyer && typeof b.buyer === 'object' ? b.buyer : {};
    const buyer = {}; ['지역', '종류', '거래', '예산', '면적', '조건'].forEach((k) => { buyer[k] = mask(str(bu[k]).slice(0, 300)); });
    const pool = (Array.isArray(b.sells) ? b.sells : []).slice(0, 150).filter((s) => s && s.id).map((s) => {
      const o = { id: String(s.id).slice(0, 64) }; ['t', 'r', 'k', 'd', 'p', 'a', 'f'].forEach((k) => { o[k] = mask(str(s[k]).slice(0, 300)); }); return o; });
    if (!pool.length) return out({ ok: true, picks: [] });
    const r = await gem(env, MATCH(buyer, pool), 1024);
    if (!r.json) return out({ ok: false, code: r.code, msg: r.code === 'rate_limited' ? 'AI 사용량이 잠시 막혔어요.' : 'AI가 후보를 고르지 못했어요.' });
    const ids = new Set(pool.map((p) => p.id));
    const picks = (Array.isArray(r.json.picks) ? r.json.picks : []).filter((p) => p && ids.has(String(p.id))).slice(0, 3)
      .map((p) => ({ id: String(p.id), score: Math.max(0, Math.min(100, Math.round(+p.score || 0))), reason: str(p.reason).slice(0, 60) }));
    return out({ ok: true, picks });
  }

  return out({ ok: false, code: 'bad_mode', msg: "mode 는 'split' 또는 'match' 입니다." }, 400);
}
