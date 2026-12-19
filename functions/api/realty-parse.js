/**
 * KTS 원클릭 — 1초 매물 정리기 AI 정밀 파싱 (487 · 2026-12-11)
 *
 * POST /api/realty-parse  { text: "거친 매물 문자/카톡 …" }
 *   → { ok:true, model, items:[ { text, ai:{ type, kind … } } ] }
 *   → { ok:false, code:'no_key' }   : 배포 환경에 GEMINI_API_KEY 가 없음 → 앱은 규칙 파서로 그대로 동작
 *   → { ok:false, code:'bad_text' | 'ai_fail' | 'bad_ai_json' }
 *
 * GET  /api/realty-parse → { ok:true, key:true|false }  (키 연결 여부만 알려 준다 — 키 값은 절대 내보내지 않음)
 *
 * 무료 사용은 앱에서 **하루 2건**으로 막는다(브라우저 저장소 기준 · kts_realty_ai_day).
 *   서버는 상태를 저장하지 않으므로(Cloudflare Functions 무상태) 이 제한은 기기 단위다.
 *   더 쓰려면 열쇠(유료)로 전환한다 — 앱 안내 문구 참고.
 *
 * 환경변수: GEMINI_API_KEY (필수) · GEMINI_MODEL (선택, 기본 gemini-2.5-flash → 실패 시 아래 후보로 재시도)
 * 개인정보: 전화번호는 보내기 전에 가린다(****). 사진·이름은 받지 않는다.
 */
import { KTS_REALTY as R, KTS_JARGON } from './_realty-rules.js';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const out = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': 'no-store' } });
/* 실제 사용 가능한 모델은 키마다 다르다 → 최신 flash 계열부터 차례로 시도 */
const MODELS = (env) => [env && env.GEMINI_MODEL,
  'gemini-3.5-flash-lite', 'gemini-3-flash-preview', 'gemini-2.5-flash-lite', 'gemini-2.5-flash',
  'gemini-2.0-flash', 'gemini-1.5-flash'].filter((v, i, a) => v && a.indexOf(v) === i);

const mask = (t) => String(t || '')
  .replace(/(01[016789])[-.\s]?\d{3,4}[-.\s]?\d{4}/g, '$1-****-****')
  .replace(/(0[2-6][0-9]?)[-.\s]?\d{3,4}[-.\s]?\d{4}/g, '$1-***-****');

const SCHEMA_NOTE = `너는 한국 부동산 매물 문자를 읽는 정리기다. 아래 원문만 보고 아래 JSON 하나로만 답한다.
원문에 없는 값은 절대 지어내지 않는다(빈 문자열 또는 null).
- type: 교환/급매/매매/분양/임대/월세/전세 중 하나 (없으면 "")
- kind: 물건 종류 (아파트·상가·상가건물·오피스텔·토지·임야·대지·공장·빌딩·주유소·풀빌라 …) — 원문에 그 낱말이 있을 때만. 짐작해서 채우지 않는다.
- region: 시·도 + 시·군·구 + 읍·면·동 (예: "경기 화성시")
- road: 도로명주소(예: "삼성1로5길5") · building: 건물명(예: "알엔디스테이션") · ho: 호수(예: "203호")
- priceText: 대표 가격 표기 그대로 (예: "12억 1,600만") — 분양가가 있으면 분양가 (priceWon 도 같은 금액으로 채운다)
- priceWon / saleWon / bunyangWon / loanWon / depositWon / monthlyWon: 원 단위 정수 (천 단위 마침표 오타도 보정: "12억1.600만원"=12억 1,600만원=1,216,000,000)
- loanFree: 융자가 "무·없음·0"이면 true
- depositPct: "입금33프로"·"입금 33%" 같은 계약 조건 퍼센트(숫자), 없으면 null
- bunyangPyeong / jeonyongPyeong: 분양 평 / 전용 평 (숫자)
- landM2 / buildM2: 대지·건물 면적(㎡, 숫자)
- floor: "○층"이라고 적혀 있을 때만(숫자). "203호"의 203은 층이 아니다 · phone: 연락처(원문 그대로)
- special: 특이 조건 문자열 배열 (예: ["상권최고"], 최대 5개)
- summary: 기계식 단어 나열·마케팅 상투어 금지. 현업 중개사가 원문을 읽고 동료에게 설명하듯 누가·어디에·무엇을·얼마에·어떤 조건으로를 사람 말 2~3문장으로 쓴다(존댓말). 원문에 없는 장점·전망·단정 금지. 모르는 값은 '미확인'으로 쓴다. summary의 모든 금액은 아래 필드 값과 같은 값만 써라. 새 숫자 금지.
- summaryShort: 한 줄 요약(60자 이내)
- realInvestWon: 실투·실투금·실투자금·인수금·갭(원, 정수). 원문에 적힌 값 그대로 — 계산해서 채우지 않는다.
- keyMoneyWon: 권리금(원). 무권리면 0, 말이 없으면 null · premiumWon: 마피면 음수, 웃돈이면 양수(원) · exchange: 교환·대물 조건 문구
- dealSide: 글쓴이가 파는 쪽이면 "매도", 사려는 쪽이면 "매수", 세놓거나 임차권을 넘기는 글이면 "" · urgent: 급매면 true
- pyeongPriceWon: 「입금평당/매가평당/평당 X만」의 평당가(원/평). 「주변평당·시세평당·인근평당」은 절대 매매가가 아니다 → marketPyeongWon 에 넣는다.
- pyeongSource: "입금" | "매매" | "평당" (어디서 읽었는지)
- marketPyeongWon: {"min":원/평, "max":원/평}  — 주변 시세 평당(범위면 min·max)
- landPyeong: 「대지 80평」의 80 (숫자)
- saleWon: 총액이 직접 적혀 있을 때만. 「평당 X만」만 있으면 saleWon 은 비우고 pyeongPriceWon·landPyeong 만 채운다(총액 계산은 앱이 한다).
- depositFree: 「무보증·깔세·보증금 없음」이면 true (depositWon 은 0)
- leaseNow: {"deposit":만원,"rent":만원} — 「월세 66만 받음」 같은 현재 임대 조건
- zone: 용도지역(「3종일반주거지역」→「제3종일반주거지역」으로 정규화)
- behind: 배후 상권(역세권·먹자골목·상권 등, 40자 이내) · currentUse: 현황(「유료주차장」 등)
[현업 은어 — 이 뜻으로만 읽는다]
${KTS_JARGON.map((x) => '· ' + x).join('\n')}
- deal: 매매가(직접 또는 평당×평수)가 있으면 「매매」. 월세·보증금 문구가 있어도 매매다.
답 형식: {"items":[{"text":"원문 그대로","ai":{...}}]}`;

/* 042 — AI 답을 규칙과 같은 문으로 통과시킨다: 산식 검산(checks) · 요약 숫자 대조. 칸 값은 고치지 않는다 */
const won = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Math.round(Number(v)));
function verify(text, ai) {
  const l = R.parseOne(text, 'AI'), warn = [];
  [['saleWon', 'sale', '매매가'], ['loanWon', 'loan', '융자'], ['depositWon', 'deposit', '보증금'], ['monthlyWon', 'monthly', '월세'], ['keyMoneyWon', 'keyMoney', '권리금'], ['premiumWon', 'premium', '프리미엄']].forEach(([a, b, n]) => {
    const v = won(ai[a]); if (v === null) return;
    if (l[b] == null) { if (v !== 0) l[b] = v; } else if (Math.abs(l[b] - v) > Math.max(Math.abs(l[b]) * 0.01, 1e4)) { warn.push(n + ' 확인 필요: AI ' + (R.wonText(Math.abs(v)) || '0') + ' ↔ 원문 규칙 ' + (R.wonText(Math.abs(l[b])) || '0')); ai[a] = l[b]; }
  });
  const eq = won(ai.realInvestWon); l.invest = l.invest || {};
  if (eq && !l.invest.equity) l.invest.equity = eq;
  R.finish(l, String(ai.summary || ''));
  return { ...ai, summary: l.summaryText, summaryShort: String(ai.summaryShort || l.summaryShort).slice(0, 60), dealSide: l.dealSide || ai.dealSide || '', urgent: !!(l.urgent || ai.urgent), checks: l.checks, warn: [...new Set([...(l.warn || []), ...warn])] };
}

export async function onRequestOptions() { return new Response(null, { status: 204, headers: CORS }); }

export async function onRequestGet({ env, request }) {
  const key = env && env.GEMINI_API_KEY;
  const sp = new URL(request.url).searchParams;
  /* ?models=1 — 이 키로 쓸 수 있는 모델 이름만 돌려준다(키 값은 내보내지 않음) */
  if (sp.get('models') && key) {
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?key=' + encodeURIComponent(key) + '&pageSize=200');
      const j = await r.json();
      const names = (j && j.models || []).filter((m) => (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0)
        .map((m) => String(m.name || '').replace(/^models\//, ''));
      return out({ ok: r.ok, count: names.length, models: names });
    } catch (e) { return out({ ok: false, detail: String((e && e.message) || e) }, 502); }
  }
  return out({ ok: true, key: !!key, freePerDay: 2, models: MODELS(env) });
}

export async function onRequestPost({ request, env }) {
  const key = env && env.GEMINI_API_KEY;
  if (!key) return out({ ok: false, code: 'no_key', msg: 'GEMINI_API_KEY 가 배포 환경에 없습니다. 규칙 파서로 그대로 동작합니다.' });
  let b;
  try { b = await request.json(); } catch (_) { return out({ ok: false, code: 'bad_text' }, 400); }
  const text = String((b && b.text) || '').trim();
  if (!text) return out({ ok: false, code: 'bad_text', msg: '정리할 문자가 없습니다.' }, 400);
  if (text.length > 6000) return out({ ok: false, code: 'too_long', msg: '한 번에 6,000자까지 읽습니다.' }, 400);

  const body = {
    contents: [{ role: 'user', parts: [{ text: SCHEMA_NOTE + '\n\n[원문]\n' + mask(text) }] }],
    generationConfig: { temperature: 0, maxOutputTokens: 2048, responseMimeType: 'application/json' },
  };

  let lastErr = null;
  for (const m of MODELS(env)) {
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent?key=' + encodeURIComponent(key), {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j) { lastErr = (j && j.error && j.error.message) || ('http_' + r.status); continue; }
      let txt = '';
      try { txt = j.candidates[0].content.parts[0].text; } catch (_) { lastErr = 'empty'; continue; }
      const mm = /\{[\s\S]*\}/.exec(txt);
      if (!mm) { lastErr = 'bad_ai_json'; continue; }
      let parsed;
      try { parsed = JSON.parse(mm[0]); } catch (_) { lastErr = 'bad_ai_json'; continue; }
      const items = Array.isArray(parsed.items) ? parsed.items : (Array.isArray(parsed) ? parsed : []);
      if (!items.length) { lastErr = 'empty'; continue; }
      return out({
        ok: true, model: m,
        items: items.slice(0, 20).map((it) => { const tx = String(it.text || text).slice(0, 2000); return { text: tx, ai: verify(tx, it.ai || it) }; }),
      });
    } catch (e) { lastErr = String((e && e.message) || e); }
  }
  return out({ ok: false, code: 'ai_fail', msg: 'AI 정밀 정리를 마치지 못했습니다. 잠시 뒤 다시 시도해 주세요.', detail: lastErr }, 502);
}
