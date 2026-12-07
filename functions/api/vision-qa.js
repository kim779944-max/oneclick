/**
 * KTS 원클릭 — 2차 검수(비전 감수) 서버 다리  · POST /api/vision-qa
 *   { image: "<base64 또는 dataURL>", mimeType?: "image/png", goal?: "물건표 7칸" }
 * → { ok, model, verdict: "합격"|"불합격", defects: [{ where, what, why }], fixes: [{ where, what, how }] }
 *   fixes = 고칠 점 3개 이상 필수(424 · 대표님 2026-12-07 04:36). 3개 미만이면 1회 재요청, 그래도 모자라면 code:'no_fixes'.
 *
 * 쓰임: inspector(PC 클로드 코드)가 Playwright 로 찍은 스크린샷을 넘겨
 *       겹침·잘림·표 괘선 소실·사진 왜곡을 판정받는다(422 · 2중 검수 2차).
 * 열쇠는 Cloudflare Pages 환경변수 GEMINI_API_KEY 에만 둔다.
 */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

const MODELS = ['gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-flash-latest'];

const SCHEMA = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['합격', '불합격'] },
    defects: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          where: { type: 'string' },
          what: { type: 'string' },
          why: { type: 'string' },
        },
        required: ['where', 'what', 'why'],
        propertyOrdering: ['where', 'what', 'why'],
      },
    },
    fixes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          where: { type: 'string' }, // 화면 어디 (예: 3쪽 범죄사실 ④ 둘째 문단)
          what: { type: 'string' }, // 지금 무엇이 문제/아쉬운지
          how: { type: 'string' }, // 어떻게 고칠지 (구체적 문구·여백·정렬까지)
        },
        required: ['where', 'what', 'how'],
        propertyOrdering: ['where', 'what', 'how'],
      },
    },
  },
  required: ['verdict', 'defects', 'fixes'],
  propertyOrdering: ['verdict', 'defects', 'fixes'],
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS },
  });
}

function prompt(goal) {
  return `이 화면은 실제 서비스 화면 캡처다. 목표: ${goal || '(상품 화면 전체)'}
다음 결함만 찾아 JSON 으로 답하라. 결함이 없으면 verdict="합격", defects=[].

[판정 기준]
① 글자·표가 겹치거나 잘림(칸 밖으로 넘침, 줄바꿈 깨짐)
② 표 괘선·머리글 바탕색이 지워지거나 끊김
③ 값이 있어야 할 칸이 자리표시자 없이 비어 있음
④ 버튼·미리보기·저장 UI 가 겹치거나 잘려 눌리기 어려움
⑤ 사진이 늘어나거나 찌그러짐(비율 깨짐)
⑥ 한글 깨짐(□, ㅁㄴㅇ, 외계어)

[금지]
- 디자인 취향·색상 선호는 결함이 아니다.
- 화면에 없는 기능을 상상해 결함으로 적지 마라.
- 각 결함은 화면에서 짚을 수 있는 위치(where)와 증상(what), 이유(why)로만 적어라.

[필수 — 대표님 지시 2026-12-07 04:36]
verdict 가 무엇이든, 이 화면에서 **고칠 점·개선할 점을 정확히 3개 이상** 적출해 fixes 에 넣으세요.
'없음', '문제 없음', '개선할 점 없음'은 금지입니다.
눈에 띄는 결함이 2개 이하면, 실전 문서 품질을 높이는 개선으로 3개를 채우세요.
(예: 문단 길이·항목 순서·금액 표기 통일·자리표시자 문구·표 칸 여백·자간·버튼 위치·안내문 위치)
각 항목은 where(화면 위치) / what(지금 상태) / how(고칠 방법)로 구체적으로 쓰세요.`;
}

async function ask(key, model, b64, mime, goal) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt(goal) }, { inlineData: { mimeType: mime, data: b64 } }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: SCHEMA,
      temperature: 0,
      maxOutputTokens: 6144,
    },
  };
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const text = await r.text();
  if (!r.ok) {
    const err = new Error(`upstream_${r.status}`);
    err.detail = text.slice(0, 300);
    err.status = r.status;
    throw err;
  }
  const d = JSON.parse(text);
  const cand = (d.candidates && d.candidates[0]) || {};
  const raw = ((cand.content && cand.content.parts) || []).map((p) => p.text || '').join('');
  if (!raw) throw new Error('empty_answer');
  return JSON.parse(raw.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim());
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const key = env.GEMINI_API_KEY || env.GEMINI_KEY || env.GOOGLE_API_KEY || env.GOOGLE_GENAI_API_KEY;
  if (!key) return json({ ok: false, code: 'no_server_key', message: 'Cloudflare Pages 환경변수 GEMINI_API_KEY 가 필요합니다.' }, 503);

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return json({ ok: false, code: 'bad_request', message: 'JSON 본문이 필요합니다.' }, 400);
  }
  let b64 = String((body && body.image) || '');
  const comma = b64.indexOf(',');
  if (comma >= 0) b64 = b64.slice(comma + 1);
  b64 = b64.replace(/\s+/g, '');
  if (!b64) return json({ ok: false, code: 'no_image', message: 'image(베이스64)가 비었습니다.' }, 400);
  if (b64.length > 14 * 1024 * 1024) return json({ ok: false, code: 'too_large', message: '스크린샷이 너무 큽니다(10MB 초과).' }, 413);
  const mime = /^image\/(png|jpeg|webp)$/.test(body.mimeType || '') ? body.mimeType : 'image/png';

  const realFixes = (arr) =>
    (Array.isArray(arr) ? arr : []).filter(
      (f) => f && String(f.what || '').trim() && String(f.how || '').trim() && !/^(없음|문제 ?없음|개선할 점 없음)$/.test(String(f.what).trim())
    );

  let last = null;
  for (const model of MODELS) {
    try {
      let out = await ask(key, model, b64, mime, body.goal);
      let fixes = realFixes(out.fixes);
      if (fixes.length < 3) {
        // 1회 재요청 — 고칠 점 3개는 필수다
        out = await ask(key, model, b64, mime, (body.goal || '') + ' — 앞선 답에 fixes 가 3개 미만이었다. 반드시 3개 이상 적출하라.');
        fixes = realFixes(out.fixes);
      }
      if (fixes.length < 3) {
        return json(
          { ok: false, code: 'no_fixes', model, verdict: out.verdict, defects: out.defects || [], fixes, message: '고칠 점 3개를 받지 못했습니다(재요청 1회 포함).' },
          502
        );
      }
      return json({ ok: true, model, verdict: out.verdict, defects: out.defects || [], fixes });
    } catch (e) {
      last = e;
      if (e.status === 400 || e.status === 401 || e.status === 403) break;
    }
  }
  return json(
    { ok: false, code: 'upstream_error', message: '비전 감수를 하지 못했습니다.', detail: last ? String(last.message) : '' },
    502
  );
}
