/**
 * KTS 원클릭 — 더양식 법률서류 자동 판독·조립 서버 다리
 * POST /api/legal
 *   { docType: "complaint"|"civil_suit"|"answer"|"opinion"|"demand"|"tax_explain",
 *     memo: "짧은 메모",
 *     files: [{ mimeType: "image/jpeg", data: "<base64>" }, ...] }
 * → { ok: true, model, doc: { title, recipient, charge, complainants[], accused[],
 *     purpose, facts[], reasons[], evidence[], notes[] } }
 *
 * 열쇠는 Cloudflare Pages 환경변수 GEMINI_API_KEY 에만 둔다.
 * 이 파일에는 열쇠를 절대 쓰지 않는다(공개 저장소).
 */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

const MODELS = ['gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-flash-latest'];

const MAX_FILES = 8;
const MAX_TOTAL = 26 * 1024 * 1024; // base64 합계 26MB (Gemini 인라인 한도 20MB + 여유)

const SHAPES = {
  complaint: `[서류] 형사 고소장
- purpose = 고소취지: 피고소인 각각의 이름과 죄명·법조(예: 형법 제347조 제1항(사기))를 넣어 한 문단.
- facts = 범죄사실: 정확히 4개. label 은 '가','나','다','라', title 은 '당사자의 지위 및 배경','기망행위','범의 및 변제능력 결여','재물 편취'. 각 본문 2~6문장.
- reasons = 고소이유: 3개(① 약정 체결 및 담보 제공의 외관 형성 ② 약정 기한 도과 및 전면 불이행 ③ 수사의 필요성). 본문에 증 제○호증을 인용.`,
  civil_suit: `[서류] 민사 소장
- purpose = 청구취지: "1. 피고는 원고에게 금 ○○원 및 이에 대하여 ... 지급하라. 2. 소송비용은 피고가 부담한다. 3. 제1항은 가집행할 수 있다." 형식.
- facts = 청구원인: 3~4개 항목(label '1','2','3'…, title 은 '당사자 지위 및 계약 경위','채무불이행 사실','손해액 산정' 등).
- reasons = 입증 및 보충 설명 2~3개.`,
  answer: `[서류] 답변서 / 준비서면
- purpose = 답변취지: "1. 원고의 청구를 기각한다. 2. 소송비용은 원고가 부담한다."
- facts = 답변원인: 2~4개 항목(인정·부인, 항변 사유).
- reasons = 보충 설명.`,
  opinion: `[서류] 의견서 / 소명서
- purpose = 의견 요지.
- facts = 상세 의견 및 사실관계 2~4개 항목.
- reasons = 근거·요청 사항.`,
  demand: `[서류] 청구서 / 내용증명
- purpose = 청구 요지(금액·이행 기한 포함).
- facts = 사실관계 및 발생 경위 2~4개 항목(일자순).
- reasons = 최고 사항 및 미이행 시 조치 예고.`,
  tax_explain: `[서류] 세무 소명이유서
- purpose = 소명 요지(실질과세원칙 등 적용 법령 포함).
- facts = 소명 이유 3~4개 항목(과세처분 대상이 아닌 이유, 실질 귀속자, 자금·거래 경위, 사실관계 요약).
- reasons = 추가 소명·요청 사항.`,
};

function buildPrompt(docType, memo) {
  const shape = SHAPES[docType] || SHAPES.complaint;
  const partyHint =
    docType === 'complaint'
      ? 'complainants(고소인) / accused(피고소인) 로 나눠 적으세요.'
      : docType === 'civil_suit'
        ? 'complainants 칸에는 원고를, accused 칸에는 피고를 적으세요.'
        : docType === 'answer'
          ? 'complainants 칸에는 원고를, accused 칸에는 피고(제출인)를 적으세요.'
          : 'complainants 칸에는 제출인(청구인)을, accused 칸에는 상대방(피청구인)을 적으세요. 없으면 빈 배열.';

  return `당신은 대한민국 법률·세무 서류를 실제 법원·경찰서·관서에 제출 가능한 수준으로 작성하는 문서 보조자입니다.
첨부한 증빙 사진·PDF와 아래 짧은 메모만으로 서류를 완성해 JSON 으로만 응답하세요.

${shape}

[대표님 메모]
${memo || '(메모 없음 — 증빙만으로 작성)'}

[작성 규칙]
1. 반드시 증빙과 메모에 실제로 적힌 사실만 쓰세요. 이름·주민번호·계좌·주소·금액·날짜를 절대 지어내지 마세요.
2. 확인할 수 없는 값은 그 자리에 한국어 자리표시자를 넣으세요. 예: "[ 피고소인 1 연락처 기재 ]", "[ 고소인 2 주소 기재 ]".
3. 금액은 '금 100,000,000원' 처럼 콤마와 '원'을 붙이고, 날짜는 '2023. 3. 22.' 형식으로 쓰세요.
4. 문어체는 실제 제출 문서의 정중한 서술체(~하였습니다/~합니다)로. '저는', '제가' 같은 1인칭 대화체 금지.
5. 각 본문에는 날짜·금액·계좌·문서명을 구체적으로 넣고, 근거가 되는 증빙 번호를 괄호로 인용하세요. (예: 증 제1호증)
6. evidence 는 증빙 파일 1개당 1행입니다. no 는 '증 제1호증'부터 순서대로 붙이되, 같은 서류의 여러 장이면 '증 제1호증-1', '증 제1호증-2' 처럼 묶으세요. title 은 서류명(이행각서, 각서, 예금거래내역서, 이체확인증, 분양계약서, 계약서, 영수증, 카카오톡 대화 등), purpose 는 '주요 입증 취지' 한 줄, fileIndex 는 그 사진의 0부터 시작하는 순번입니다.
7. ${partyHint} 성명·주민번호·계좌·주소·연락처를 증빙에서 읽은 그대로 넣고, 없으면 자리표시자.
8. charge 에는 죄명(형사) 또는 사건명(민사)을 한 줄로.
9. recipient 는 관할 관서·법원·상대방. 알 수 없으면 "[ 관할 경찰서 기재 ]" 같은 자리표시자.
10. notes 에는 대표님이 확인·보완해야 할 항목을 짧게 나열하세요.`;
}

const PARTY = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    rrn: { type: 'string' },
    account: { type: 'string' },
    address: { type: 'string' },
    contact: { type: 'string' },
  },
  required: ['name', 'rrn', 'account', 'address', 'contact'],
  propertyOrdering: ['name', 'rrn', 'account', 'address', 'contact'],
};

const SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    recipient: { type: 'string' },
    charge: { type: 'string' },
    complainants: { type: 'array', items: PARTY },
    accused: { type: 'array', items: PARTY },
    purpose: { type: 'string' },
    facts: {
      type: 'array',
      items: {
        type: 'object',
        properties: { label: { type: 'string' }, title: { type: 'string' }, body: { type: 'string' } },
        required: ['label', 'title', 'body'],
        propertyOrdering: ['label', 'title', 'body'],
      },
    },
    reasons: {
      type: 'array',
      items: {
        type: 'object',
        properties: { title: { type: 'string' }, body: { type: 'string' } },
        required: ['title', 'body'],
        propertyOrdering: ['title', 'body'],
      },
    },
    evidence: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          no: { type: 'string' },
          title: { type: 'string' },
          purpose: { type: 'string' },
          fileIndex: { type: 'integer' },
        },
        required: ['no', 'title', 'purpose', 'fileIndex'],
        propertyOrdering: ['no', 'title', 'purpose', 'fileIndex'],
      },
    },
    notes: { type: 'array', items: { type: 'string' } },
  },
  required: ['title', 'recipient', 'charge', 'complainants', 'accused', 'purpose', 'facts', 'reasons', 'evidence', 'notes'],
  propertyOrdering: ['title', 'recipient', 'charge', 'complainants', 'accused', 'purpose', 'facts', 'reasons', 'evidence', 'notes'],
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS },
  });
}

function cleanBase64(s) {
  if (typeof s !== 'string' || !s) return '';
  const i = s.indexOf(',');
  return (i >= 0 ? s.slice(i + 1) : s).replace(/\s+/g, '');
}

function safeMime(m) {
  if (m === 'image/png' || m === 'image/webp' || m === 'image/jpeg' || m === 'application/pdf') return m;
  return 'image/jpeg';
}

async function askGemini(key, model, parts) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
  const body = {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: SCHEMA,
      temperature: 0.15,
      maxOutputTokens: 16384,
    },
  };
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await r.text();
  if (!r.ok) {
    const err = new Error(`upstream_${r.status}`);
    err.detail = text.slice(0, 400);
    err.status = r.status;
    throw err;
  }
  const d = JSON.parse(text);
  const cand = (d.candidates && d.candidates[0]) || {};
  const raw = ((cand.content && cand.content.parts) || []).map((p) => p.text || '').join('');
  if (!raw) {
    const err = new Error('empty_answer');
    err.detail = 'finishReason=' + (cand.finishReason || '?');
    throw err;
  }
  return JSON.parse(raw.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim());
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const key = env.GEMINI_API_KEY || env.GEMINI_KEY || env.GOOGLE_API_KEY || env.GOOGLE_GENAI_API_KEY;
  if (!key) {
    return json(
      {
        ok: false,
        code: 'no_server_key',
        message:
          '서버에 GEMINI_API_KEY 가 아직 등록되지 않았습니다. Cloudflare Pages → oneclick → Settings → Environment variables 에 GEMINI_API_KEY 를 넣고 다시 배포하면 바로 동작합니다.',
      },
      503
    );
  }

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return json({ ok: false, code: 'bad_request', message: 'JSON 본문이 필요합니다.' }, 400);
  }

  const docType = String((body && body.docType) || 'complaint');
  const memo = String((body && body.memo) || '').slice(0, 4000);
  const files = Array.isArray(body && body.files) ? body.files.slice(0, MAX_FILES) : [];

  const parts = [{ text: buildPrompt(docType, memo) }];
  let total = 0;
  let count = 0;
  for (const f of files) {
    const b64 = cleanBase64(f && f.data);
    if (!b64) continue;
    total += b64.length;
    if (total > MAX_TOTAL) return json({ ok: false, code: 'too_large', message: '증빙 사진이 너무 많습니다. 한 번에 8장, 20MB 까지입니다.' }, 413);
    parts.push({ text: `[사진 ${count}]` });
    parts.push({ inlineData: { mimeType: safeMime(f && f.mimeType), data: b64 } });
    count++;
  }
  if (!count) return json({ ok: false, code: 'no_files', message: '증빙 사진·PDF를 먼저 넣어 주세요.' }, 400);

  const wanted = (env.GEMINI_MODEL || '').trim();
  const models = wanted ? [wanted, ...MODELS.filter((m) => m !== wanted)] : MODELS;

  let lastErr = null;
  for (const model of models) {
    try {
      const doc = await askGemini(key, model, parts);
      return json({ ok: true, model, files: count, doc });
    } catch (e) {
      lastErr = e;
      if (e.status === 400 || e.status === 401 || e.status === 403) break;
    }
  }

  return json(
    {
      ok: false,
      code: 'upstream_error',
      message: 'AI가 서류를 작성하지 못했습니다. 잠시 뒤 다시 시도해 주세요.',
      detail: lastErr ? String(lastErr.message) + ' ' + String(lastErr.detail || '') : '',
    },
    502
  );
}
