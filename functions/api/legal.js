/**
 * KTS 원클릭 — 더양식 법률서류 자동 판독·조립 서버 다리
 * POST /api/legal
 *   { docType: "complaint"|"civil_suit"|"answer"|"opinion"|"demand"|"petition"|"tax_explain",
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
  complaint: `[서류] 형사 고소장 — 고소인(피해자) 관점, 증빙으로 확인되는 범위 안에서 피고소인에게 가장 불리한 구성
- purpose = 고소취지: 피고소인 각각의 이름과 주된 죄명·법조(예: 형법 제347조 제1항(사기))를 넣어 한 문단. 증빙이 구성요건을 뒷받침하면 경합 죄명(횡령·배임·공갈·사문서위조 등)을 괄호로 병기.
- facts = 범죄사실: 정확히 5개. label 은 '가','나','다','라','마'. title 은 아래 그대로:
  가. '① 범행의 시점과 장소'
  나. '② 관계 및 알게 된 경위'
  다. '③ 약정·거래 조건'
  라. '④ 범죄라고 인식한 이유 — 기망의 고의, 처음부터 변제·이행할 의사와 능력의 결여, 상습성·계획성, 피해 규모'
  마. '⑤ 현 상태 — 미변제액, 피해 지속, 연락 회피, 추가 피해 우려'
  각 본문 3~7문장. 일자·금액·계좌·문서명은 증빙에서 읽은 그대로 넣고 근거 증빙을 (증 제○호증)으로 인용.
- reasons = 정확히 3개(445 — 대표님 옛 고소장 순서). title 은 그대로:
  1) title '피해 상황' — 항목별 피해 금액 한 줄씩('① ○○ 대금: 금 ○○원 (전혀 지급받지 못함)' 꼴)과 마지막 줄 '총 피해액: 금 ○○원'.
  2) title '⑥ 법률적 평가 및 관련 법리' — '사기죄(형법 제347조) : …' 처럼 죄명·조문 뒤 콜론으로 한 줄씩 성립 이유. 기망행위·편취의 범의·인과관계, 공범 관계, 사회적 위험성(다수 피해자 양산). 판례 사건번호는 첨부 증빙에 그 번호가 그대로 적혀 있을 때만, 아니면 법원·법리만. 조문은 확실한 것만.
  2-1) 이 혐의가 '단순한 민사 분쟁이 아닌 명백한 형사 사기'인 이유를 첫째·둘째·셋째로 정리해도 좋습니다.
  3) title '결론 및 요청사항' — 첫 문단은 편취 사실과 수법 요약, 이어서 '특히,' 다음 줄부터 수사해 달라는 항목을 한 줄씩(계좌 거래 내역, 통신 내역, 자금 흐름, 동일 수법 피해자 여부 등), 마지막 문장은 '…를 철저히 조사하여 범행 전모를 밝혀 주시기를 간곡히 청원합니다.' 또는 '엄정한 형사처벌을 강력히 요청합니다.'`,
  civil_suit: `[서류] 민사 소장
- purpose = 청구취지: "1. 피고는 원고에게 금 ○○원 및 이에 대하여 ... 지급하라. 2. 소송비용은 피고가 부담한다. 3. 제1항은 가집행할 수 있다." 형식.
- facts = 청구원인: 정확히 3개. label '1','2','3', title 은 그대로 '당사자 지위 및 계약·거래 경위' / '피고의 채무불이행 또는 불법행위' / '손해액·청구액 산정'.
- reasons = 정확히 1개, title '입증자료 설명'.`,
  answer: `[서류] 답변서 / 준비서면
- purpose = 답변취지: "1. 원고의 청구를 기각한다. 2. 소송비용은 원고가 부담한다."
- facts = 답변원인: 정확히 2개. label '1','2', title 은 그대로 '원고 청구원인에 대한 인정·부인' / '피고의 항변 사유'.
- reasons = 정확히 1개, title '입증자료 설명'.`,
  opinion: `[서류] 의견서 / 소명서
- purpose = 의견 요지.
- facts = 정확히 1개. label '1', title 은 그대로 '사실관계' (여러 사정은 본문 문단으로 나눠 쓴다).
- reasons = 정확히 1개, title '요청 사항'.`,
  demand: `[서류] 청구서 / 내용증명 — 발신인(피해자) 관점, 증빙으로 확인되는 범위 안에서 수신인에게 가장 불리한 구성
- purpose = 청구 취지: 원금(금 ○○원) + 지연손해금(이행기 다음 날부터, 민법 제390조·제379조 또는 상사법정이율 해당 시 상법 제54조) + 이행 기한(도달일부터 7일 등) + 미이행 시 지급명령·민사소송·형사고소를 예고하는 한 문단.
- facts = 사실관계: 정확히 5개, label 은 '1','2','3','4','5'. title 은 아래 그대로:
  1. '① 약정의 시점과 장소'
  2. '② 관계 및 알게 된 경위'
  3. '③ 약정·거래 조건'
  4. '④ 위법·불이행이라고 인식한 이유 — 기망, 허위 약속, 변제 회피, 상습성, 피해 규모'
  5. '⑤ 현 상태 — 미지급 금액, 최고 이력, 연락 상태'
  각 본문 3~7문장, 일자순, 근거 증빙을 (증빙 ○)으로 인용.
- charge = 내용증명 제목. '○○ 반환 청구 및 법적 조치 예고' 처럼 명사구로('의 건'은 화면이 붙입니다).
- 문체: 수신인은 '귀하'(법인은 '귀사'), 발신인은 '본인'. 예: '귀하는 ○○○○년 ○월 ○일 … 체결하였습니다.' '이에 본인은 귀하에게 다음과 같이 통보합니다.'
- reasons = 정확히 3개(445 — 대표님 옛 내용증명 순서). title 은 그대로:
  1) title '⑥ 위반·불이행 사실과 관련 법리' — 무엇을 어겼는지와 성립 법리(민법 제390조·제544조·제548조, 형법 제347조 등 확실한 것만). 사건번호는 증빙에 있을 때만.
  2) title '요구사항 — 본 통지 도달일로부터 7일 이내' — 금액(합계 굵게 한 줄), 이행 방법, 기한 '본 내용증명 수령 후 7일 이내'.
  3) title '미이행 시 법적 조치 및 비용 청구' — '위 기한 내 이행이 없을 시, 본인은 별도의 추가 통지 없이 즉시 다음 법적 절차를 진행합니다.' 다음 줄부터 '- 형사 고소(사기)', '- 지급명령 신청', '- 통장 및 재산 가압류' 처럼 한 줄씩, 끝에 소송비용·지연이자(연 12%) 등 제반 비용은 수신인 부담.`,
  petition: `[서류] 진정서 — 진정인(피해자) 관점. 수사기관의 무혐의·부실 수사에 이의를 제기하고 재수사를 요청 (445 — 대표님 옛 진정서 결)
- complainants = 진정인, accused = 피진정인(성명·연락처·소속).
- charge = 한 줄 제목. 예: '○○○의 사기 혐의에 대한 무혐의 처분 이의 및 재수사 요청'. 사건번호가 증빙에 있으면 괄호로.
- purpose = 진정 취지: '본인은 피진정인 ○○○을 사기죄(형법 제347조)로 고소하였으나, …' 로 시작해 무엇이 잘못됐고 무엇을 바로잡아 달라는지 2~3문단.
- facts = 정확히 2개. label '1','2', title 은 그대로 '사건 경위' / '쟁점 및 의혹'. 본문은 일자순, 소제목 없이 문단으로.
- reasons = 정확히 2개. title 은 그대로:
  1) '부당한 점 및 근거' — ① ② ③ 번호로 한 줄씩.
  2) '요청 사항' — '…할 것.' 으로 끝나는 개조식 한 줄씩(재수사, 자금 흐름 조사, 관련자 대질 등).`,
  tax_explain: `[서류] 세무 소명이유서
- purpose = 소명 요지(실질과세원칙 등 적용 법령 포함).
- facts = 정확히 3개. label '1','2','3', title 은 그대로 '과세처분 대상이 아닌 이유' / '실질 운영자·귀속자' / '사건 경위 및 사실관계'.
- reasons = 정확히 1개, title '요청 사항'.`,
};

/* 455 — 6대 범죄 모듈 · 문장 스타일 4택 · 관련 사건 */
const CRIME_RULES = {
  fraud: '사기(형법 제347조 제1항) — 범죄사실에 ①기망행위 ②착오 ③처분행위(재물 교부) ④재산상 손해 ⑤고의·불법영득의사를 각각 증빙 번호와 함께 드러내세요.',
  embezzle: '횡령(형법 제355조 제1항) — ①타인의 재물 ②보관자 지위(위탁 관계) ③횡령·반환거부 ④불법영득의사 ⑤고의를 각각 증빙 번호와 함께 드러내세요.',
  breach: '배임(형법 제355조 제2항) — ①타인의 사무처리자 지위 ②임무위배행위 ③재산상 이익 취득 ④본인에게 손해 ⑤고의를 각각 증빙 번호와 함께 드러내세요.',
  defame: '명예훼손(형법 제307조) — ①공연성(전파 가능성) ②사실 또는 허위사실 적시 ③피해자 특정 ④사회적 평가 저하 ⑤고의를 드러내세요. 적시된 표현은 큰따옴표로 그대로 옮기세요.',
  insult: '모욕(형법 제311조) — ①공연성 ②모욕적 표현(큰따옴표로 그대로) ③피해자 특정 ④일시·장소 ⑤고의를 드러내세요.',
  assault: '폭행·상해(형법 제260조 제1항 / 제257조 제1항) — ①유형력 행사 ②신체 부위 ③상해 결과(진단서 기간) ④고의 ⑤인과관계를 드러내세요. 진단서가 없으면 폭행죄로만 쓰세요.'
};
const STYLE_RULES = {
  legal: '문장 스타일: 법률전문형 — 조문·법리 용어를 정확히 쓰고, 문장은 간결하게, 요건마다 결론을 먼저 씁니다.',
  plain: '문장 스타일: 일반형 — 어려운 법률 용어를 줄이고 짧은 문장으로 사실을 시간 순서대로 씁니다. 조문 인용은 한 번만.',
  detail: '문장 스타일: 상세서술형 — 날짜별로 문단을 나눠 경위를 자세히 쓰고, 상대방이 한 말과 금액 흐름을 빠짐없이 옮깁니다.',
  issue: '문장 스타일: 쟁점강조형 — 핵심 쟁점(기망·고의·손해 등)을 앞세우고, 쟁점마다 "쟁점 1." 처럼 묶어 증빙을 붙입니다.'
};
function buildPrompt(docType, memo, opt) {
  opt = opt || {};
  const shape = SHAPES[docType] || SHAPES.complaint;
  const partyHint =
    docType === 'complaint'
      ? 'complainants(고소인) / accused(피고소인) 로 나눠 적으세요.'
      : docType === 'civil_suit'
        ? 'complainants 칸에는 원고를, accused 칸에는 피고를 적으세요.'
        : docType === 'answer'
          ? 'complainants 칸에는 원고를, accused 칸에는 피고(제출인)를 적으세요.'
          : docType === 'petition'
            ? 'complainants 칸에는 진정인을, accused 칸에는 피진정인을 적으세요.'
            : docType === 'demand'
              ? 'complainants 칸에는 발신인(본인)을, accused 칸에는 수신인(귀하)을 적으세요.'
              : 'complainants 칸에는 제출인(청구인)을, accused 칸에는 상대방(피청구인)을 적으세요. 없으면 빈 배열.';

  return `당신은 대한민국 법률·세무 서류를 실제 법원·경찰서·관서에 제출 가능한 수준으로 작성하는 문서 보조자입니다.
첨부한 증빙 사진·PDF와 아래 짧은 메모만으로 서류를 완성해 JSON 으로만 응답하세요.

${shape}

[대표님 메모]
${memo || '(메모 없음 — 증빙만으로 작성)'}
${docType === 'complaint' && CRIME_RULES[opt.crime] ? '[범죄 모듈 — 455] ' + CRIME_RULES[opt.crime] : ''}
${docType === 'complaint' && STYLE_RULES[opt.style] ? '[' + STYLE_RULES[opt.style] + ']' : ''}
${opt.related ? '[관련 사건(대표님 입력) — 본문 사실과 겹치면 그 사실을 다시 만들지 말 것] ' + opt.related : ''}

[작성 규칙]
1. 반드시 증빙과 메모에 실제로 적힌 사실만 쓰세요. 이름·주민번호·계좌·주소·금액·날짜를 절대 지어내지 마세요.
2. 확인할 수 없는 값은 그 자리에 한국어 자리표시자를 넣으세요. 예: "[ 피고소인 1 연락처 기재 ]", "[ 고소인 2 주소 기재 ]".
3. 금액은 '금 100,000,000원' 처럼 콤마와 '원'을 붙이고, 날짜는 '2023. 3. 22.' 형식으로 쓰세요.
4. 문어체는 실제 제출 문서의 정중한 서술체(~하였습니다/~합니다)로. '저는', '제가' 같은 1인칭 대화체 금지.
5. 각 본문에는 날짜·금액·계좌·문서명을 구체적으로 넣고, 근거가 되는 증빙 번호를 괄호로 인용하세요. (예: 증 제1호증)
6. evidence 는 증빙 파일 1개당 1행입니다. no 는 '증 제1호증'부터 순서대로 붙이되, 같은 서류의 여러 장이면 '증 제1호증-1', '증 제1호증-2' 처럼 묶으세요. title 은 서류명(이행각서, 각서, 예금거래내역서, 이체확인증, 분양계약서, 계약서, 영수증, 카카오톡 대화 등), purpose 는 '주요 입증 취지' 한 줄, fileIndex 는 그 사진의 0부터 시작하는 순번입니다. kind 는 증거의 종류(사진·계좌내역·문자·계약서·녹취·진단서 중 하나)입니다. 증 번호는 1부터 빈 번호 없이 이어 붙이세요(455).
13. 판례는 확인된 것만. 확실치 않으면 사건번호 대신 [판례 확인 필요] 라고 쓰세요. '반드시 처벌' 같은 유죄 단정 표현과 변호사·대리인 표기는 쓰지 마세요(455).
7. ${partyHint} 성명·주민번호·계좌·주소·연락처를 증빙에서 읽은 그대로 넣고, 없으면 자리표시자.
8. charge 에는 죄명(형사) 또는 사건명(민사)을 한 줄로.
9. recipient 는 관할 관서·법원·상대방. 알 수 없으면 "[ 관할 경찰서 기재 ]" 같은 자리표시자.
10. notes 에는 대표님이 확인·보완해야 할 항목을 짧게 나열하세요.
12. [대표님 문서체 — 445, 옛 고소장·내용증명·진정서 원본에서 뽑은 결]
   - 종결은 '~하였습니다 / ~입니다 / ~바랍니다' 합니다체. 당사자는 '고소인은 / 피고소인은'(내용증명은 '본인은 / 귀하는', 진정서는 '진정인은 / 피진정인은') 3인칭. '저는·제가' 금지.
   - 상대가 한 말은 큰따옴표로 그대로 옮기고 '…라고 제안하였습니다 / 말하였습니다'로 받습니다. 예: 피고소인은 "계약금만 빌려주면 수익금은 확정적으로 지급하겠다"고 제안하였습니다.
   - 사건이 여러 번이면 본문 안에서 '1) ○○ 사기 (○○○○년 ○월경)' 처럼 번호·시기를 붙여 문단을 나눕니다(이것은 본문 문장이며 title 이 아닙니다).
   - 금액은 '금 ○○만 원' 또는 '금 ○○,○○○,○○○원', 날짜는 '○○○○년 ○월 ○일' 꼴.
   - 자주 쓰는 강조: '처음부터 변제할 의사나 능력이 없었음에도', '단순한 민사 분쟁이 아닌', '조직적·계획적', '다수의 피해자를 양산할 우려', '철저히 수사하여 엄정히 처벌하여 주시기 바랍니다'. 과장·욕설·감정 표현은 쓰지 않습니다.
   - purpose(고소취지)는 '피고소인 ○○○은 … 고소인으로부터 총 금 ○○원을 편취하였습니다. 이는 형법 제347조(사기죄)에 해당하므로 엄정히 수사하여 처벌하여 주시기 바랍니다.' 꼴의 한 문단.
11. facts·reasons 의 title 은 위 [서류]에 적힌 고정 제목만 그대로 쓰세요. 메모의 문장·단어·줄을 제목으로 올리지 말고, 메모 내용은 반드시 body 본문 문장으로 풀어 쓰세요. (446)

[최악 시나리오 원칙 — 고소장·내용증명 공통]
- 우리는 고소인(피해자)·발신인 편입니다. 증빙으로 확인되는 사실의 범위를 넘지 않는 한, 그 사실이 피고소인·수신인에게 가장 불리하게 성립하는 방향으로 서술하세요.
- 다음 4가지를 증빙 근거와 함께 반드시 드러내세요.
  ① 처음부터 기망할 의도가 있었던 정황(허위 설명·과장·담보 외관·선의 가장·신뢰 이용)
  ② 처음부터 변제·이행할 의사나 능력이 없었던 정황(무자력·다중 채무·자금 유용·잠적·연락 두절)
  ③ 상습성·계획성·동종 수법 반복
  ④ 피해 규모와 회복 불가능성
- 근거가 약한 부분은 단정하지 말고 '증빙에 비추어 …한 것으로 보입니다'로 쓰고, 그 문장에 확인할 증빙을 (증 제○호증)으로 지목하세요. 없는 사실을 만들지 않습니다.

[판례·숫자 차단 — 어기면 이 작업은 실패]
- 존재를 확신하지 못하는 판례는 인용하지 마세요. 판례 사건번호(예: 2019다12345)는 증빙 이미지에 그 번호가 실제로 적혀 있을 때만 쓰고, 그 외에는 절대 만들지 마세요. 확신이 없으면 법원·법리·조문만 적으세요.
- 증빙에 없는 날짜·금액·계좌·인물 수·주소를 만들지 말고 [ … 기재 ] 자리표시자를 쓰세요.
- 손글씨 숫자는 월/일이 뒤집혀 보일 수 있습니다(1/7 ↔ 7/1). 확신이 없으면 그 날짜를 [ 날짜 확인 ]으로 남기고 notes에 적으세요.
- 마지막에 notes 에 '확인 필요: …' 목록과 '판례 사건번호는 확인된 것만 기재'를 반드시 넣으세요.`;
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
          kind: { type: 'string' },
        },
        required: ['no', 'title', 'purpose', 'fileIndex'],
        propertyOrdering: ['no', 'title', 'purpose', 'fileIndex', 'kind'],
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

async function askGemini(key, model, parts, schema) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
  const body = {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: schema || SCHEMA,
      temperature: 0.15,
      maxOutputTokens: 24576,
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

// 검증되지 않은 판례 사건번호를 지운다 — 지어낸 판례가 서류에 박히는 것을 막는다(424).
const CASE_NO = /(\d{2,4})\s*(가합|가단|구합|구단|카합|재다|다|도|나|누|두|허|그|므|스|초|오|모)\s*(\d{1,6})/g;
function stripFakeCaseNos(doc, evidenceText) {
  let hit = 0;
  const ev = String(evidenceText || '').replace(/\s+/g, '');
  const scrub = (s) => String(s || '').replace(CASE_NO, (m) => {
    if (ev && ev.includes(m.replace(/\s+/g, ''))) return m; // 증빙(메모)에 실제로 있으면 유지
    hit++;
    return '[ 판례번호 확인 필요 ]';
  });
  doc.purpose = scrub(doc.purpose);
  (doc.facts || []).forEach((f) => { f.title = scrub(f.title); f.body = scrub(f.body); });
  (doc.reasons || []).forEach((r) => { r.title = scrub(r.title); r.body = scrub(r.body); });
  if (hit) doc.notes = [...(doc.notes || []), `판례 사건번호 ${hit}건은 확인되지 않아 자동 제거했습니다. 확인된 번호만 직접 기재하세요.`];
  return { doc, hit };
}

const REGI_PROMPT = `첨부한 부동산 매매계약서 사진에서 아래 값만 그대로 읽어 JSON 으로만 답하세요. 사진에 없는 값은 빈 문자열. 절대 지어내지 마세요.
주민등록번호는 앞 6자리와 뒷자리 첫 1자리까지만(예: 800101-1******). 금액은 숫자만(원 단위, 콤마 없이). 날짜는 YYYY-MM-DD.`;
const S = { type: 'string' };
const REGI_SCHEMA = { type: 'object', properties: {
  address: S, jibun: S, jimok: S, areaM2: S, building: S, buildingArea: S, contractDate: S, price: S, share: S,
  sellerName: S, sellerRrn: S, sellerAddr: S, buyerName: S, buyerRrn: S, buyerAddr: S }, required: ['address'] };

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

  /* 456 — 매매계약서 사진 → 소유권이전등기 신청서 칸(값만 읽는다. 없으면 빈칸) */
  if (docType === 'regi') {
    const rp = [{ text: REGI_PROMPT }];
    let n = 0;
    for (const f of files) { const b64 = cleanBase64(f && f.data); if (!b64) continue; rp.push({ inlineData: { mimeType: safeMime(f && f.mimeType), data: b64 } }); n++; }
    if (!n) return json({ ok: false, code: 'no_files', message: '계약서 사진을 먼저 넣어 주세요.' }, 400);
    let le = null;
    for (const model of MODELS) {
      try { const doc = await askGemini(key, model, rp, REGI_SCHEMA); return json({ ok: true, model, doc }); }
      catch (e) { le = e; if (e.status === 400 || e.status === 401 || e.status === 403) break; }
    }
    return json({ ok: false, code: 'upstream_error', message: '계약서를 읽지 못했습니다. 손으로 입력해 주세요.', detail: le ? String(le.message) : '' }, 502);
  }
  const opt455 = { crime: String((body && body.crime) || '').slice(0, 20), style: String((body && body.style) || '').slice(0, 20), related: String((body && body.related) || '').slice(0, 600) };
  const parts = [{ text: buildPrompt(docType, memo, opt455) }];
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
      const raw = await askGemini(key, model, parts);
      const { doc, hit } = stripFakeCaseNos(raw, memo);
      return json({ ok: true, model, files: count, doc, guard: { caseNosRemoved: hit } });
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
