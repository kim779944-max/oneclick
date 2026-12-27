#!/usr/bin/env node
/**
 * KTS 원클릭 — 카카오 Be My Agent 플랫폼 호스팅용 MCP 서버 (Streamable HTTP)
 *
 *   POST /mcp      JSON-RPC 2.0: initialize · notifications/initialized · ping · tools/list · tools/call
 *   GET  /health   헬스체크 (200 · JSON)
 *   GET  /mcp      405 (서버발 SSE 스트림 없음) · DELETE /mcp 405 · OPTIONS 204 (CORS)
 *
 * ※ functions/mcp.js 와 동기화 필요 — 도구 정의(이름·설명·입력 스키마)·응답 문구·
 *   서비스 목록은 functions/mcp.js 와 같은 내용이다. 한쪽을 고치면 다른 쪽도 함께 고친다.
 *   (kakao-mcp 쪽은 유료 문구를 제거한 무료·안내 기준만 둔다.)
 *
 * 기존 Cloudflare Pages Functions `functions/mcp.js`(Cloudflare 배포라면 /mcp)와
 * 도구 5종·입출력 스키마·응답 형식이 같은 독립 실행형 서버다.
 * Node.js 내장 모듈만 사용한다 — 의존성 0개, 외부 fetch·네트워크 호출 0회,
 * 데이터베이스·파일 쓰기 없음, 사용자 입력 저장·재전송 없음(완전 읽기 전용 안내 서버).
 * 요청 본문·주소·인자는 로그에 남기지 않는다(경로·상태·시간만 기록).
 *
 * 환경변수: PORT(컨테이너 포트, 기본 8000) · HOST(기본 0.0.0.0)
 */

import http from 'node:http';

const SERVER_NAME = 'kts-oneclick-mcp';
const SERVER_TITLE = 'KTS 원클릭 부동산 도구 안내';
const SERVER_VERSION = '1.1.0';
const SITE = 'https://autooneclick.com';
const PROTOCOLS = ['2025-06-18', '2025-03-26'];
const LATEST_PROTOCOL = PROTOCOLS[0];

const PORT = Number.parseInt(process.env.PORT || process.env.HTTP_PORT || '8000', 10);
const HOST = process.env.HOST || '0.0.0.0';
const MAX_BODY_BYTES = 64 * 1024;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, MCP-Protocol-Version, Mcp-Session-Id, Last-Event-ID',
  'Access-Control-Expose-Headers': 'MCP-Protocol-Version, Mcp-Session-Id',
  'Access-Control-Max-Age': '86400',
};

const NO_STORE = { 'Cache-Control': 'no-store' };

/* ───────────────────────── JSON-RPC 2.0 오류 ───────────────────────── */

function rpcError(id, code, message, data) {
  const error = { code, message };
  if (data !== undefined) error.data = data;
  return { jsonrpc: '2.0', id: id === undefined ? null : id, error };
}

function rpcErr(code, message, data) {
  const e = new Error(message);
  e.rpcError = true;
  e.code = code;
  if (data !== undefined) e.data = data;
  return e;
}

/* ───────────────────────── 주소 정리 · 링크 ───────────────────────── */

function cleanAddress(v) {
  if (typeof v !== 'string') return null;
  const s = v
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s || s.length > 200) return null;
  return s;
}

function requireAddress(args) {
  const raw = args && typeof args === 'object' ? args.address : undefined;
  if (typeof raw !== 'string') {
    throw rpcErr(-32602, 'Invalid params — address(주소 또는 지번) 문자열이 필요합니다.', { field: 'address' });
  }
  const address = cleanAddress(raw);
  if (!address) {
    throw rpcErr(-32602, 'Invalid params — address 는 1~200자의 공백이 아닌 문자열이어야 합니다.', { field: 'address' });
  }
  return address;
}

function urlWithQuery(path, address) {
  return SITE + path + (address ? '?q=' + encodeURIComponent(address) : '');
}

/* ───────────────────────── 안내 도구 내용 ───────────────────────── */

const SERVICES = [
  { name: '종합진단', path: '/diag/', group: '부동산', summary: '주소 하나로 공시지가·면적·지목·건축물, 참고 실거래가, 경사도·맹지·사도, 3D 일조권' },
  { name: '경사도', path: '/slope/', group: '부동산', summary: '지번 한 줄 → 5m 격자 경사(°·%)·화살표 지도, 단면·A4 저장 (중개사 전용 · 평균 경사 숫자만 무료 · 그림 전체/저장/손님용 1장은 별도로 신청·문의해 주세요)' },
  { name: '4대 공부', path: '/gongbu/', group: '부동산', summary: '토지대장·건축물대장·지적도·토지이용계획·개별공시지가 한 화면, A4 가로 PDF·PNG 저장' },
  { name: '권리분석', path: '/rights/', group: '부동산', summary: '공부·규제·경사·진입로 네 관문 판정(통과/확인 필요/미통과), A4 한 장 저장' },
  { name: '면적 그리기', path: '/area/', group: '부동산', summary: '여러 필지 포함·제외를 골라 면적을 ㎡·평으로 합산' },
  { name: '1호 통합', path: '/land/', group: '부동산', summary: '필지 면적·경사도·4대 공부를 한 화면에, A4 1장 저장' },
  { name: '3D 입체 투어', path: '/tour/', group: '부동산', summary: '사진 1~6장으로 둘러보는 실내 3D 입체 투어' },
  { name: '5초 표준계약서', path: '/contract/', group: '부동산', summary: '표준 계약서 원본 양식에 빈칸만 채워 인쇄·PDF, 손가락 서명' },
  { name: '문서 자동작성', path: '/theform/legal.html', group: '부동산', summary: '상황 설명·증빙으로 고소장·소장·내용증명 작성, PDF·이미지·한글(.hwpx) 저장' },
  { name: '사진으로 지번 찾기', path: '/photo-jibeon/', group: '부동산', summary: '사진 한 장으로 그 자리 지번 찾기' },
  { name: '수지분석표', path: '/suji/', group: '부동산', summary: '대지면적·평단가·세대수·분양가 → 수입·지출·사업손익·민감도, PDF·엑셀 저장' },
  { name: '더통역', path: '/thetongyeok/', group: '부동산 밖', summary: '외국인 대면 통역·좌우 분리 대화 자막' },
  { name: 'SayCap 세이캡', path: '/saycap/', group: '부동산 밖', summary: '사진에 말로 자막·단어로 사진 찾기' },
  { name: '동물 번역기', path: '/petmind/', group: '부동산 밖', summary: '강아지·고양이 행동 사진 비교와 교정 1·2·3' },
  { name: '펫 소통', path: '/petmind/talk.html', group: '부동산 밖', summary: '카메라·마이크로 지금 상태 읽기, 실제 동물 소리로 대답' },
  { name: '펫 행동분석', path: '/petmind/analyzer/', group: '부동산 밖', summary: '영상·사진으로 반려견 행동 신호 분석' },
  { name: '더스캔', path: '/thescan/', group: '부동산 밖', summary: '대기 0초 자동 스캐너(연결하기·분리하기)' },
  { name: '더지우개', path: '/theeraser/', group: '부동산 밖', summary: '사진·문서의 불필요한 글씨·얼룩 지우개' },
  { name: '더뷰', path: '/viewer.html', group: '부동산 밖', summary: '한글·엑셀·워드·PDF·사진 만능 뷰어' },
];

const CATEGORIES = ['전체', '부동산', '부동산 밖'];

function textResult(text, structuredContent) {
  const result = { content: [{ type: 'text', text }], isError: false };
  if (structuredContent !== undefined) result.structuredContent = structuredContent;
  return result;
}

function diagGuide(args) {
  const address = requireAddress(args);
  const url = urlWithQuery('/kakao/', address);
  const sun3dUrl = urlWithQuery('/diag/', address) + '&s3d=1';
  const slopeUrl = urlWithQuery('/slope/', address);
  const gongbuUrl = urlWithQuery('/gongbu/', address);
  const rightsUrl = SITE + '/rights/';

  const text = [
    `KTS 원클릭 1초 토지·건물 종합진단 — ${address}`,
    `바로가기: ${url}`,
    '',
    '한 화면에 보여 주는 것',
    '- 공시지가·면적·지목·건축물 (공개 공부·지적 자료 기반)',
    '- 참고 실거래가 (최근 6개월 유사 면적 거래)',
    '- 경사도·맹지·사도 (필지 경사와 도로 접면)',
    '- 3D 드론뷰와 3D 일조권 (같은 주소로 3D 일조권 열기: ' + sun3dUrl + ')',
    '- 등기부를 올리면 선순위 채권·대항력·최우선변제·낙찰가 안전선 계산(보증금 지킴이)',
    '',
    '이용 방법',
    "- 주소나 지번만 넣고 '1초 진단'을 누르면 됩니다. 예: 장안동 310-4, 포천시 화현리 산 302-3",
    '- 지금은 무료이며 회원가입이 없습니다.',
    '- 등기부 내용은 기기를 떠나지 않고 분석 직후 파기됩니다.',
    '',
    '이어서 보기',
    `- 경사도·맹지 정밀분석: ${slopeUrl}`,
    `- 4대 공부: ${gongbuUrl}`,
    `- 토지의 권리분석: ${rightsUrl}`,
    '',
    '참고: 공개 지형·지적·공부 자료 기반 1차 참고용이며 측량·법률 판단이 아닙니다.',
  ].join('\n');

  return textResult(text, {
    service: 'diag',
    title: '1초 토지·건물 종합진단',
    address,
    url,
    sun3dUrl,
    relatedUrls: { slope: slopeUrl, gongbu: gongbuUrl, rights: rightsUrl },
    shows: ['공시지가·면적·지목·건축물', '참고 실거래가', '경사도·맹지·사도', '3D 드론뷰·3D 일조권', '등기부 요약(보증금 지킴이)'],
    pricing: '지금은 무료 · 회원가입 없음',
    note: '공개 지형·지적·공부 자료 기반 1차 참고용 · 측량·법률 판단 아님',
  });
}

function slopeGuide(args) {
  const address = requireAddress(args);
  const url = urlWithQuery('/slope/', address);

  const text = [
    `KTS 지번·경사도 지도 — ${address}`,
    `바로가기: ${url}`,
    '',
    '보여 주는 것',
    '- 필지 위치·경계와 5m 격자 경사(°) 색·화살표(물이 흐르는 방향): 흰색 0~5° → 연두 5~10° → 진노랑 10~15° → 주황 15~25° → 빨강 25° 이상',
    '- 평균 경사(반경), 가장 급한 곳(상위 5%), 15°·25° 넘는 땅 비율, 표고·고저차·사면 방향(향)',
    '- 동–서·남–북 단면(±150m), A4 인쇄·이미지 저장',
    '- 3D·건축 규제 참고(평균경사도 기준 15°·20°·25° — 최종은 지자체 조례·고시와 토지이음 확인)',
    '',
    '요금',
    '- 중개사 전용 · 평균 경사 숫자만 무료',
    '- 그림 전체·저장·손님용 1장은 별도로 신청·문의해 주세요',
    '',
    '참고',
    '- 공개 수치표고(SRTM 계열 30m)를 5m 격자로 다시 계산한 그림이라 5m 실측 등고와 100% 같지는 않습니다. 인허가·설계·매매 판단의 최종 수치는 5m 수치지형도 도엽으로 확인하세요.',
    '- 법정 기준 참고용이며 측량·법률 판단이 아닙니다.',
  ].join('\n');

  return textResult(text, {
    service: 'slope',
    title: 'KTS 지번·경사도 지도',
    address,
    url,
    pricing: { audience: '중개사 전용', free: '평균 경사 숫자만', other: '그림 전체/저장/손님용 1장은 별도로 신청·문의해 주세요' },
    features: ['5m 격자 경사(°·%)', '경사 화살표(물이 흐르는 방향)', '표고·고저차·향', '동–서·남–북 단면(±150m)', 'A4 인쇄·이미지 저장', '3D·건축 규제 참고'],
    note: '공개 수치표고(30m)를 5m 격자로 재계산한 1차 참고용 그림 · 측량·법률 판단 아님',
  });
}

function gongbuGuide(args) {
  const address = requireAddress(args);
  const url = urlWithQuery('/gongbu/', address);

  const text = [
    `KTS 4대 공부 — ${address}`,
    `바로가기: ${url}`,
    '',
    '5개 탭',
    '1. 토지대장 — 지목·면적·공시지가 등 토지 요약 (소유자 개인정보는 공개 자료에 없음)',
    '2. 건축물대장 — 표제부·층별개요·전유부',
    '3. 지적도 — 필지 경계·지번',
    '4. 토지이용계획 — 용도지역·지구·구역',
    '5. 개별공시지가 — 기준연도·㎡당 단가·참고 총액',
    '',
    '이용 방법',
    '- 주소나 지번을 한 번 넣으면 5개 탭을 한 화면에 모아 보여 줍니다.',
    '- A4 가로 1장 미리보기로 확인한 뒤 PDF·이미지(PNG)로 저장합니다.',
    '- 토지대장·지적도·토지이용계획·개별공시지가와 건축물대장은 공개 자료(브이월드·공공데이터포털)로 조회합니다.',
    '',
    '주의',
    '- 참고용 요약이며 법적 효력이 없습니다. 공부 원본은 담당 관청에서 발급받아 확인하세요.',
    '- 경계는 지적도 참고용이며 법적 경계·면적은 지적공부 원본과 담당 관청 확인이 기준입니다.',
    '- 소유자 성명·주민번호 등 개인정보는 공개 자료에 없어 원본에서 확인해야 합니다.',
  ].join('\n');

  return textResult(text, {
    service: 'gongbu',
    title: 'KTS 4대 공부',
    address,
    url,
    tabs: ['기본정보', '토지대장', '건축물대장', '토지이용계획', '개별공시지가'],
    saveFormats: ['A4 가로 PDF', '이미지(PNG)'],
    note: '참고용 요약 · 법적 효력 없음 · 공부 원본은 담당 관청 발급본 기준',
  });
}

function rightsGuide(args) {
  const raw = args && typeof args === 'object' ? args.address : undefined;
  let address = null;
  if (raw !== undefined) {
    if (typeof raw !== 'string') {
      throw rpcErr(-32602, 'Invalid params — address(주소 또는 지번)는 문자열이어야 합니다.', { field: 'address' });
    }
    if (raw.trim() !== '') {
      address = cleanAddress(raw);
      if (!address) {
        throw rpcErr(-32602, 'Invalid params — address 는 1~200자의 문자열이어야 합니다.', { field: 'address' });
      }
    }
  }
  const url = SITE + '/rights/';

  const text = [
    `KTS 토지의 권리분석${address ? ' — ' + address : ''}`,
    `바로가기: ${url}  (열어서 주소·지번을 입력칸에 넣으세요)`,
    '',
    '네 관문 — 판정은 통과 / 확인 필요 / 미통과, 판정마다 근거·수치·법조문이 붙습니다',
    '1. 경사도 — 평균 경사 25° 이하, 25° 이상 비율 40% 이하 기준 (산지관리법 시행령 별표4)',
    '2. 규모 — 용도지역별 개발행위허가 면적 상한 (국토계획법 시행령 제55조 제1항)',
    '3. 행위제한 — 개발제한구역·보전산지·상수원보호구역 등 제한 구역 해당 여부',
    '4. 진입도로 — 토지특성 도로접면과 지적도상 맞닿은 도로 필지 (건축법 제44조)',
    '',
    '더 보여 주는 것',
    '- 공부 요약(토지대장·공시지가·이용계획), 경사 실측, 위치·경사도 지도·4대 공부·드론뷰 연결',
    '- 산지면 산지 관련 항목(산지전용 허가·표고·ha당 입목축적·50년생 이상 활엽수림)이 추가됩니다.',
    '- 개발할 면적을 일부만 넣거나 관청 확인 체크를 켜면 판정이 다시 계산됩니다.',
    '- AI 해설은 표의 값만 풀어 씁니다.',
    '- A4 한 장으로 보고 저장할 수 있습니다.',
    '',
    '주의: 참고용 사전검토입니다. 법적 판단은 공부(公簿)와 담당 관청 확인이 기준이며, 공시지가는 시세가 아닙니다.',
  ].join('\n');

  const structured = {
    service: 'rights',
    title: '토지의 권리분석',
    url,
    gates: [
      { id: 'slope', name: '경사도', basis: '산지관리법 시행령 별표4 제2호 다목1)' },
      { id: 'scale', name: '규모', basis: '국토계획법 시행령 제55조제1항' },
      { id: 'use', name: '행위제한', basis: '국토계획법 제76조 · 산지관리법 제12조 등' },
      { id: 'road', name: '진입도로', basis: '건축법 제44조' },
    ],
    verdicts: ['통과', '확인 필요', '미통과'],
    note: '참고용 사전검토 · 법적 판단은 공부와 담당 관청 확인이 기준 · 공시지가는 시세가 아님',
  };
  if (address) structured.address = address;
  return textResult(text, structured);
}

function servicesList(args) {
  const raw = args && typeof args === 'object' ? args.category : undefined;
  let category = '전체';
  if (raw !== undefined) {
    if (typeof raw !== 'string' || CATEGORIES.indexOf(raw) < 0) {
      throw rpcErr(-32602, 'Invalid params — category 는 "전체", "부동산", "부동산 밖" 중 하나여야 합니다.', { field: 'category' });
    }
    category = raw;
  }
  const items = (category === '전체' ? SERVICES : SERVICES.filter((s) => s.group === category)).map((s) => ({
    ...s,
    url: SITE + s.path,
  }));

  const lines = [`KTS 원클릭 서비스 목록 (${category} · ${items.length}개) — ${SITE}/`, ''];
  let group = '';
  for (const s of items) {
    if (s.group !== group) {
      group = s.group;
      lines.push(`[${group}]`);
    }
    lines.push(`- ${s.name} — ${s.summary}`);
    lines.push(`  ${s.url}`);
  }
  lines.push('', '모든 도구는 회원가입 없이 열리는 공개 화면입니다. 경사도는 중개사 전용 · 평균 경사 숫자만 무료 · 그림 전체/저장/손님용 1장은 별도로 신청·문의해 주세요.');

  return textResult(lines.join('\n'), {
    service: 'services',
    site: SITE,
    category,
    count: items.length,
    services: items,
  });
}

/* ───────────────────────── 도구 목록 (tools/list) ───────────────────────── */

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

const ADDRESS_SCHEMA = {
  type: 'object',
  properties: {
    address: {
      type: 'string',
      minLength: 1,
      maxLength: 200,
      description: "주소 또는 지번 (예: '장안동 310-4', '포천시 화현리 산 302-3')",
    },
  },
  required: ['address'],
  additionalProperties: false,
};

const TOOLS = [
  {
    name: 'kts_address_diag',
    title: '주소 1초 종합진단 안내',
    description:
      "주소나 지번 하나로 공시지가·면적·지목·건축물, 참고 실거래가, 경사도·맹지·사도, 3D 드론뷰·3D 일조권, 등기부 요약(보증금 지킴이)을 한 화면에 보여 주는 KTS 원클릭 1초 종합진단 페이지(/diag/)의 구성과 이용 안내, 주소별 바로가기 링크를 돌려줍니다. 사이트를 대신 조회하지 않는 읽기 전용 안내 도구입니다.",
    inputSchema: ADDRESS_SCHEMA,
    annotations: { title: '주소 1초 종합진단 안내', ...READ_ONLY },
    run: diagGuide,
  },
  {
    name: 'kts_slope_map',
    title: '경사도 지도 링크 안내',
    description:
      "지번·주소 하나로 필지 경계와 주변 경사도(°·%)·표고·향·단면을 5m 격자 그림으로 보여 주는 경사도 지도 페이지(/slope/)의 이용 안내와 주소별 바로가기 링크를 돌려줍니다. 중개사 전용 · 평균 경사 숫자만 무료 · 그림 전체/저장/손님용 1장은 별도로 신청·문의해 주세요. 읽기 전용 안내 도구입니다.",
    inputSchema: ADDRESS_SCHEMA,
    annotations: { title: '경사도 지도 링크 안내', ...READ_ONLY },
    run: slopeGuide,
  },
  {
    name: 'kts_gongbu_guide',
    title: '4대 공부 가이드',
    description:
      '주소 하나로 토지대장·건축물대장·지적도·토지이용계획·개별공시지가를 한 화면에 모아 보여 주는 KTS 4대 공부 페이지(/gongbu/)의 5개 탭 구성, 이용 방법, A4 가로 PDF·PNG 저장 안내와 주소별 바로가기 링크를 돌려줍니다. 읽기 전용 안내 도구입니다.',
    inputSchema: ADDRESS_SCHEMA,
    annotations: { title: '4대 공부 가이드', ...READ_ONLY },
    run: gongbuGuide,
  },
  {
    name: 'kts_rights_check',
    title: '토지 권리분석 안내',
    description:
      '지번 하나로 공부·규제·경사·진입로를 모아 네 관문(경사도·규모·행위제한·진입도로)을 통과/확인 필요/미통과로 판정하는 토지의 권리분석 페이지(/rights/)의 관문 구성과 이용 안내를 돌려줍니다. 주소를 주면 안내에 함께 표시합니다(페이지 입력칸에 붙여넣기). 읽기 전용 안내 도구입니다.',
    inputSchema: {
      type: 'object',
      properties: {
        address: {
          type: 'string',
          maxLength: 200,
          description: "선택 — 주소 또는 지번 (예: '포천시 소흘읍 이동교리 산99')",
        },
      },
      additionalProperties: false,
    },
    annotations: { title: '토지 권리분석 안내', ...READ_ONLY },
    run: rightsGuide,
  },
  {
    name: 'kts_services_list',
    title: 'KTS 원클릭 서비스 목록',
    description:
      'KTS 원클릭(autooneclick.com)에서 회원가입 없이 바로 쓸 수 있는 공개 서비스 목록과 링크를 돌려줍니다. 부동산 도구와 부동산 밖 도구로 나뉘며 category 로 "전체"(기본), "부동산", "부동산 밖"만 고를 수 있습니다. 읽기 전용 안내 도구입니다.',
    inputSchema: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          enum: CATEGORIES,
          default: '전체',
          description: '볼 서비스 분류 (기본: 전체)',
        },
      },
      additionalProperties: false,
    },
    annotations: { title: 'KTS 원클릭 서비스 목록', ...READ_ONLY },
    run: servicesList,
  },
];

const TOOL_MAP = Object.create(null);
for (const t of TOOLS) TOOL_MAP[t.name] = t;

/* ───────────────────────── JSON-RPC 2.0 처리 ───────────────────────── */

function initializeResult(params) {
  const requested = params && typeof params === 'object' ? params.protocolVersion : undefined;
  const protocolVersion = PROTOCOLS.indexOf(requested) >= 0 ? requested : LATEST_PROTOCOL;
  return {
    protocolVersion,
    capabilities: { tools: { listChanged: false } },
    serverInfo: {
      name: SERVER_NAME,
      title: SERVER_TITLE,
      version: SERVER_VERSION,
      websiteUrl: SITE + '/',
    },
    instructions:
      'KTS 원클릭(autooneclick.com)의 공개 읽기 전용 안내 도구 5개를 제공합니다. 주소·지번을 넣으면 종합진단, 경사도, 4대 공부, 권리분석 페이지의 설명과 바로가기 링크를 돌려주고, 서비스 목록을 볼 수 있습니다. 사이트를 대신 조회하거나 데이터를 저장·전송하지 않습니다.',
  };
}

function callTool(params) {
  if (!params || typeof params !== 'object' || Array.isArray(params)) {
    throw rpcErr(-32602, 'Invalid params — tools/call 에는 name 과 arguments 가 필요합니다.');
  }
  const name = params.name;
  if (typeof name !== 'string' || !name) {
    throw rpcErr(-32602, 'Invalid params — tools/call 의 name 은 문자열이어야 합니다.', { field: 'name' });
  }
  const tool = TOOL_MAP[name];
  if (!tool) {
    throw rpcErr(-32602, `Unknown tool: ${name}`, { tool: name });
  }
  const args = params.arguments === undefined ? {} : params.arguments;
  if (args === null || typeof args !== 'object' || Array.isArray(args)) {
    throw rpcErr(-32602, 'Invalid params — arguments 는 객체여야 합니다.', { field: 'arguments' });
  }
  try {
    return tool.run(args);
  } catch (e) {
    if (e && e.rpcError) throw e;
    return {
      content: [{ type: 'text', text: '도구 실행 중 오류가 났습니다: ' + (e && e.message ? e.message : String(e)) }],
      isError: true,
    };
  }
}

function dispatch(method, params) {
  switch (method) {
    case 'initialize':
      return initializeResult(params);
    case 'ping':
      return {};
    case 'notifications/initialized':
      return {};
    case 'tools/list':
      return { tools: TOOLS };
    case 'tools/call':
      return callTool(params);
    default:
      throw rpcErr(-32601, `Method not found: ${method}`);
  }
}

function processMessage(msg) {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
    return { body: rpcError(null, -32600, 'Invalid Request — JSON-RPC 객체가 필요합니다.'), status: 400 };
  }
  const hasId = Object.prototype.hasOwnProperty.call(msg, 'id');
  const id = hasId ? msg.id : null;
  if (hasId && id !== null && typeof id !== 'string' && typeof id !== 'number') {
    return { body: rpcError(null, -32600, 'Invalid Request — id 는 문자열 또는 숫자여야 합니다.'), status: 400 };
  }
  if (msg.jsonrpc !== '2.0' || typeof msg.method !== 'string' || !msg.method) {
    return { body: rpcError(id, -32600, 'Invalid Request — jsonrpc "2.0"과 method 문자열이 필요합니다.'), status: 400 };
  }
  /* id 가 없는 메시지는 JSON-RPC 알림(notification) — 응답 본문 없이 202 */
  if (!hasId) return { notification: true };

  try {
    const result = dispatch(msg.method, msg.params);
    return { body: { jsonrpc: '2.0', id, result }, status: 200 };
  } catch (e) {
    if (e && e.rpcError) {
      const err = { code: e.code, message: e.message };
      if (e.data !== undefined) err.data = e.data;
      return { body: { jsonrpc: '2.0', id, error: err }, status: 200 };
    }
    return { body: rpcError(id, -32603, 'Internal error'), status: 200 };
  }
}

/* ───────────────────────── HTTP 서버 ───────────────────────── */

function sendJson(res, status, body, extra = {}) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    ...CORS,
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(text),
    ...NO_STORE,
    ...extra,
  });
  res.end(res.req && res.req.method === 'HEAD' ? undefined : text);
}

function sendEmpty(res, status, extra = {}) {
  res.writeHead(status, { ...CORS, ...NO_STORE, ...extra });
  res.end();
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on('data', (c) => {
      if (tooLarge) return;
      size += c.length;
      if (size > MAX_BODY_BYTES) {
        tooLarge = true;
        chunks.length = 0;
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve({ tooLarge, raw: tooLarge ? '' : Buffer.concat(chunks).toString('utf8') }));
    req.on('error', () => resolve({ tooLarge: false, raw: '', failed: true }));
  });
}

async function handleMcpPost(req, res) {
  const protoHeader = req.headers['mcp-protocol-version'];
  const protoStr = Array.isArray(protoHeader) ? protoHeader[0] : protoHeader;
  if (protoStr && PROTOCOLS.indexOf(protoStr) < 0) {
    sendJson(
      res,
      400,
      rpcError(null, -32600, `Unsupported MCP-Protocol-Version: ${protoStr} (지원: ${PROTOCOLS.join(', ')})`),
      { 'MCP-Protocol-Version': LATEST_PROTOCOL }
    );
    return;
  }
  const proto = protoStr || LATEST_PROTOCOL;
  const baseHeaders = { 'MCP-Protocol-Version': proto };

  const { tooLarge, raw, failed } = await readBody(req);
  if (tooLarge) {
    sendJson(res, 413, rpcError(null, -32600, 'Payload Too Large — 요청 본문은 64KB 이하여야 합니다.'), baseHeaders);
    return;
  }
  if (failed) {
    sendJson(res, 400, rpcError(null, -32700, 'Parse error — 요청 본문을 읽을 수 없습니다.'), baseHeaders);
    return;
  }
  if (!raw || !raw.trim()) {
    sendJson(res, 400, rpcError(null, -32700, 'Parse error — 요청 본문이 비어 있습니다.'), baseHeaders);
    return;
  }
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch (e) {
    sendJson(res, 400, rpcError(null, -32700, 'Parse error — JSON 본문을 읽을 수 없습니다.'), baseHeaders);
    return;
  }

  if (Array.isArray(payload)) {
    if (payload.length === 0) {
      sendJson(res, 400, rpcError(null, -32600, 'Invalid Request — 빈 batch 입니다.'), baseHeaders);
      return;
    }
    const out = [];
    for (const item of payload) {
      const r = processMessage(item);
      if (!r.notification) out.push(r.body);
    }
    if (!out.length) {
      sendEmpty(res, 202, baseHeaders);
      return;
    }
    sendJson(res, 200, out, baseHeaders);
    return;
  }

  const r = processMessage(payload);
  if (r.notification) {
    sendEmpty(res, 202, baseHeaders);
    return;
  }
  const headers = { ...baseHeaders };
  if (r.body && r.body.result && typeof r.body.result.protocolVersion === 'string') {
    headers['MCP-Protocol-Version'] = r.body.result.protocolVersion;
  }
  sendJson(res, r.status, r.body, headers);
}

function handleRequest(req, res) {
  const started = process.hrtime.bigint();

  const pathname = (() => {
    try {
      return new URL(req.url || '/', 'http://localhost').pathname;
    } catch (e) {
      return '/';
    }
  })();

  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - started) / 1e6;
    /* 요청 본문·주소·쿼리·헤더는 기록하지 않는다 (입력 미저장) — 경로 이름·상태·시간만 */
    process.stdout.write(`[kakao-mcp] ${req.method} ${pathname} -> ${res.statusCode} (${ms.toFixed(1)}ms)\n`);
  });

  if (req.method === 'OPTIONS') {
    sendEmpty(res, 204, { 'Content-Length': '0' });
    return;
  }

  if (pathname === '/health') {
    if (req.method === 'GET' || req.method === 'HEAD') {
      sendJson(res, 200, {
        ok: true,
        status: 'ok',
        name: SERVER_NAME,
        title: SERVER_TITLE,
        version: SERVER_VERSION,
        tools: TOOLS.length,
        mode: 'read-only',
        storage: 'none',
        time: new Date().toISOString(),
      });
    } else {
      sendJson(res, 405, { error: 'Method Not Allowed' }, { Allow: 'GET, HEAD' });
    }
    return;
  }

  if (pathname === '/mcp') {
    if (req.method === 'POST') {
      handleMcpPost(req, res).catch(() => {
        if (!res.headersSent) sendJson(res, 500, rpcError(null, -32603, 'Internal error'));
        else res.end();
      });
      return;
    }
    if (req.method === 'GET') {
      sendJson(
        res,
        405,
        rpcError(null, -32000, 'Method Not Allowed — 이 MCP 서버는 POST /mcp (Streamable HTTP, JSON-RPC)로 요청을 받습니다. 서버발 SSE 스트림(GET)은 제공하지 않습니다.'),
        { Allow: 'POST, OPTIONS' }
      );
      return;
    }
    if (req.method === 'DELETE') {
      sendJson(
        res,
        405,
        rpcError(null, -32000, 'Method Not Allowed — 세션 상태를 두지 않는 서버라 DELETE 를 지원하지 않습니다.'),
        { Allow: 'POST, OPTIONS' }
      );
      return;
    }
    sendJson(res, 405, rpcError(null, -32000, 'Method Not Allowed'), { Allow: 'POST, OPTIONS' });
    return;
  }

  if (pathname === '/' || pathname === '') {
    if (req.method === 'GET' || req.method === 'HEAD') {
      sendJson(res, 200, {
        name: SERVER_NAME,
        title: SERVER_TITLE,
        version: SERVER_VERSION,
        description: 'KTS 원클릭 — 읽기 전용 안내 MCP 서버 (Streamable HTTP)',
        endpoints: { mcp: 'POST /mcp', health: 'GET /health' },
        site: SITE + '/',
      });
      return;
    }
  }

  sendJson(res, 404, { error: 'Not Found', path: pathname });
}

const server = http.createServer(handleRequest);
server.headersTimeout = 15000;
server.requestTimeout = 30000;
server.keepAliveTimeout = 65000;

function shutdown(signal) {
  process.stdout.write(`[kakao-mcp] ${signal} — 종료합니다\n`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

server.on('error', (err) => {
  process.stderr.write(`[kakao-mcp] 서버 오류: ${err && err.message ? err.message : String(err)}\n`);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  process.stdout.write(`[kakao-mcp] ${SERVER_NAME} v${SERVER_VERSION} — http://${HOST}:${PORT} (POST /mcp · GET /health)\n`);
});
