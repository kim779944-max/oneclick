// tools/build_land.mjs — /land/ 필지 페이지 생성기 (042 · 563). 의존 0, 같은 입력이면 같은 출력.
//   node tools/build_land.mjs                 (정본: land/data/parcels.json)
//   node tools/build_land.mjs --data <파일>
// 만드는 곳은 land/gyeonggi/ · land/gapyeong/ 뿐이다(/land/ 는 기존 화면이라 건드리지 않는다).
// 값은 parcels.json 에서만 온다. 없으면 「미확인」. 소유자 정보는 넣지 않는다.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ai = process.argv.indexOf('--data');
const P = JSON.parse(readFileSync(ai > 0 ? process.argv[ai + 1] : join(root, 'land/data/parcels.json'), 'utf8'));
const SITE = 'https://autooneclick.com', V = '20261220a';
const EM = ['가평읍', '설악면', '청평면', '상면', '조종면', '북면'];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n = (v, d = 0) => Number(v).toLocaleString('ko-KR', { maximumFractionDigits: d });
const UNK = '미확인';
const py = (m2) => m2 / 3.305785;
function won(v) { const man = Math.round(v / 1e4), e = Math.floor(man / 1e4), r = man % 1e4; return (e ? e + '억' + (r ? ' ' + n(r) + '만' : '') : n(man) + '만') + '원'; }
const ROAD = [
  [/^맹지/, '지적도상 도로에 닿는 면이 없는 것으로 적혀 있습니다'],
  [/^세로.*\(불\)/, '폭 8m 미만 길에 닿고, 자동차 통행은 어려운 길로 적혀 있습니다'],
  [/^세로/, '폭 8m 미만이고 자동차가 다닐 수 있는 길에 닿는 것으로 적혀 있습니다'],
  [/^소로/, '폭 8m 이상 12m 미만 도로에 닿는 것으로 적혀 있습니다'],
  [/^중로/, '폭 12m 이상 25m 미만 도로에 닿는 것으로 적혀 있습니다'],
  [/^광대/, '폭 25m 이상 도로에 닿는 것으로 적혀 있습니다'],
];
const roadText = (p) => (p.roadSide ? (ROAD.find(([re]) => re.test(p.roadSide)) || [0, '공부에 「' + p.roadSide + '」으로 적혀 있습니다'])[1] : '도로에 닿는지는 공공자료에서 확인되지 않았습니다');
const roadCell = (p) => (!p.roadSide ? UNK : /^맹지/.test(p.roadSide) ? '도로에 닿는 면 없음' : p.roadSide);

function facts(p) {
  const total = p.areaM2 && p.gongsiPrice ? p.areaM2 * p.gongsiPrice : null;
  return {
    name: `${p.eupmyeon} ${p.ri} ${p.jibun}`, jimok: p.jimok || UNK, total,
    area: p.areaM2 ? `${n(p.areaM2, 1)}㎡ (약 ${n(py(p.areaM2), 1)}평)` : UNK,
    price: p.gongsiPrice ? `${n(p.gongsiPrice)}원/㎡ (${p.gongsiYear ? p.gongsiYear + '년' : '기준연도 미확인'})` : UNK,
    totalT: total ? won(total) : UNK, zone: p.zone.length ? p.zone.join(' · ') : UNK,
    slope: p.slopeAvg != null ? `평균 ${p.slopeAvg}° · 최대 ${p.slopeMax}°` : UNK,
  };
}
function faq(p, f) {
  return [
    ['면적은 몇 평인가요?', p.areaM2 ? `토지대장 기준 ${n(p.areaM2, 1)}㎡, 약 ${n(py(p.areaM2), 1)}평입니다.` : '면적은 공공자료에서 확인되지 않았습니다.'],
    ['공시지가는 얼마인가요?', p.gongsiPrice ? `${p.gongsiYear ? p.gongsiYear + '년 ' : ''}개별공시지가는 ㎡당 ${n(p.gongsiPrice)}원입니다. 면적을 곱하면 약 ${f.totalT}이고, 실제 거래 가격과는 다릅니다.` : '공시지가는 공공자료에서 확인되지 않았습니다.'],
    ['도로에 접하나요?', `${roadText(p)}. 실제 길의 폭과 통행 가능 여부는 현장에서 확인해야 합니다.`],
    ['무엇을 지을 수 있나요?', `용도지역은 ${f.zone}입니다. 지을 수 있는 건물의 종류와 크기는 용도지역과 다른 규제를 함께 봐야 정해집니다. 개발 가능 여부는 인허가청 확인이 필요합니다.`],
  ];
}
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
function page({ path, title, desc, body, head = '', crumb = '' }) {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${path}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE}${path}">
<meta name="theme-color" content="#0b1526">
<link rel="icon" href="/favicon.ico">
<link rel="stylesheet" href="/land/land.css?v=${V}">
${head}</head>
<body>
<header class="top"><a class="brand" href="/">KTS 원클릭</a><nav aria-label="위치">${crumb}</nav></header>
<main>
${body}
</main>
</body>
</html>
`;
}
const form = (type, p, h, lead, btn) => `<form class="lead" data-type="${type}" novalidate>
<h2>${h}</h2>
<p>${lead}</p>
<label>이름<input name="name" autocomplete="name" maxlength="30" required></label>
<label>전화번호<input name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="16" placeholder="010-0000-0000" required></label>
<label>${type === 'owner' ? '알려 주실 내용' : '문의 내용'} <small>(선택 · 500자까지)</small><textarea name="message" maxlength="500" rows="3"></textarea></label>
<input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
<label class="agree"><input type="checkbox" name="consent"><span>개인정보 수집에 동의합니다 — 이름·전화번호·적어 주신 내용을 상담 목적으로만 쓰고, 받은 날부터 90일 안에 파기합니다.</span></label>
<button type="submit">${btn}</button>
<p class="msg" role="status" aria-live="polite"></p>
</form>`;
const NOTE = (p) => `현장조사 전 참고용입니다. 공공데이터 기준(기준일: ${p.updated})이며 법적 판단·인허가 결과가 아닙니다. 소유자 정보는 공개하지 않습니다.`;

function parcel(p) {
  const f = facts(p), path = `/land/gapyeong/${p.slug}/`, q = encodeURIComponent(p.address), F = faq(p, f);
  const sum = `${p.address}의 지목은 ${f.jimok}, 면적은 ${f.area}입니다. 개별공시지가는 ${f.price}, 경사는 ${f.slope}입니다.`;
  const rows = [['지번', p.address], ['지목', f.jimok], ['면적', f.area], ['개별공시지가', f.price], ['공시지가 총액(참고)', f.totalT], ['용도지역', f.zone], ['도로 접면(공부상)', roadCell(p)], ['경사도', f.slope]];
  const body = `<h1>${esc(f.name)}</h1>
<p class="sum">${esc(sum)}</p>
<a class="cta" href="/kakao/?addr=${q}&amp;from=kakao_land">1초 진단으로 이 필지 이어서 보기</a>
<section><h2>핵심 정보</h2>
<table><tbody>
${rows.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${esc(b)}</td></tr>`).join('\n')}
</tbody></table>
<p class="foot">현장조사 전 참고용 · 총액은 면적 × ㎡당 공시지가이며 거래 가격이 아닙니다. 경사도는 공개 지형 높이 자료로 계산해 실제 측량과 다를 수 있습니다.</p></section>
<section><h2>토지이용계획에 적힌 내용</h2>
<p>용도지역: <b>${esc(f.zone)}</b></p>
${p.useLimit.length ? `<ul>${p.useLimit.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p>그 밖의 지역·지구는 공공자료에서 확인되지 않았습니다.</p>'}
<p class="foot">「포함」은 필지가 구역 안에, 「저촉」은 일부가 걸쳐, 「접함」은 경계가 닿아 있다는 뜻입니다. 개발 가능 여부는 인허가청 확인이 필요합니다.</p></section>
<section><h2>자주 묻는 질문</h2>
${F.map(([a, b]) => `<details open><summary>${a}</summary><p>${esc(b)}</p></details>`).join('\n')}</section>
<section class="two">
${form('consult', p, '이 필지 상담 요청', '활용 방법·서류·매매가 궁금하시면 남겨 주세요. 1~2일 안에 연락드립니다.', '상담 요청하기')}
${form('owner', p, '이 필지 소유주·관계자이신가요?', '현장 정보나 매도·교환 조건을 알려 주시면 확인 뒤 반영합니다. 제보 내용은 검증 전에 자동으로 게시하지 않습니다.', '정보 보내기')}
</section>
<p class="legal">${esc(NOTE(p))}<br>자료: ${esc(p.source)}</p>
<script src="/land/land.js?v=${V}" defer></script>`;
  const head = ld({ '@context': 'https://schema.org', '@type': 'Place', name: f.name, url: SITE + path, address: { '@type': 'PostalAddress', addressCountry: 'KR', addressRegion: '경기도', addressLocality: '가평군', streetAddress: f.name }, geo: { '@type': 'GeoCoordinates', latitude: p.lat, longitude: p.lng } }) + '\n'
    + ld({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: F.map(([a, b]) => ({ '@type': 'Question', name: a, acceptedAnswer: { '@type': 'Answer', text: b } })) }) + '\n';
  return [path, page({ path, head, body, title: `${f.name} ${f.jimok} — 면적·지목·공시지가·경사도 | KTS 원클릭`, desc: sum + ' 현장조사 전 참고용.', crumb: '<a href="/land/gyeonggi/">경기도 필지</a> › <a href="/land/gapyeong/">가평군</a>' })];
}
const pages = P.map(parcel), upd = P.map((p) => p.updated).sort().pop();
const groups = EM.map((e) => [e, P.filter((p) => p.eupmyeon === e)]).filter(([, a]) => a.length);
pages.push(['/land/gapyeong/', page({
  path: '/land/gapyeong/', title: '가평군 필지 정보 — 읍·면별 면적·공시지가 | KTS 원클릭', desc: `가평군 ${P.length}개 필지의 면적·지목·공시지가·용도지역·경사도를 공공데이터로 정리했습니다. 현장조사 전 참고용.`, crumb: '<a href="/land/gyeonggi/">경기도 필지</a>',
  body: `<h1>가평군 필지 정보</h1>
<p class="sum">공공데이터로 정리한 ${P.length}개 필지입니다. 지번을 누르면 면적·공시지가·용도지역·경사도를 볼 수 있습니다.</p>
${groups.map(([e, a]) => `<section><h2>${e}</h2><ul class="list">${a.map((p) => { const f = facts(p); return `<li><a href="/land/gapyeong/${p.slug}/"><b>${esc(p.ri + ' ' + p.jibun)}</b><span>${esc(f.jimok)} · ${esc(f.area)} · ${esc(f.price)}</span></a></li>`; }).join('')}</ul></section>`).join('\n')}
<p class="legal">현장조사 전 참고용입니다. 공공데이터 기준(기준일: ${upd})이며 법적 판단·인허가 결과가 아닙니다. 소유자 정보는 공개하지 않습니다.</p>` })]);
pages.push(['/land/gyeonggi/', page({
  path: '/land/gyeonggi/', title: '경기도 필지 정보 — 지번별 면적·공시지가·경사도 | KTS 원클릭', desc: '경기도 필지의 면적·지목·공시지가·용도지역·경사도를 지번별로 정리했습니다. 가평군부터 시작합니다. 현장조사 전 참고용.', crumb: '',
  body: `<h1>경기도 필지 정보</h1>
<p class="sum">지번 하나하나의 면적·지목·공시지가·용도지역·경사도를 공공데이터 그대로 정리합니다.</p>
<section><h2>시·군 고르기</h2><ul class="list"><li><a href="/land/gapyeong/"><b>가평군</b><span>${groups.map(([e, a]) => e + ' ' + a.length).join(' · ')}</span></a></li></ul></section>
<section><h2>찾는 지번이 없나요?</h2><p>주소를 넣으면 같은 공공데이터로 바로 확인해 드립니다.</p><a class="cta" href="/kakao/">1초 진단 열기</a></section>
<p class="legal">현장조사 전 참고용입니다. 공공데이터 기준(기준일: ${upd})이며 법적 판단·인허가 결과가 아닙니다. 소유자 정보는 공개하지 않습니다. <a href="/land/gapyeong/sitemap-gapyeong.xml">가평군 전체 목록(XML)</a></p>` })]);
/* /land/index.html 은 기존 1호 통합 화면(면적·경사도·4대 공부)이다 — 절대 덮어쓰지 않는다 */
if (pages.some(([p]) => !/^\/land\/(?:gyeonggi|gapyeong)\//.test(p))) throw new Error('생성 범위를 벗어난 경로');
for (const [path, html] of pages) { const d = join(root, path); mkdirSync(d, { recursive: true }); writeFileSync(join(d, 'index.html'), html); }
writeFileSync(join(root, 'land/gapyeong/sitemap-gapyeong.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + pages.map(([p]) => `<url><loc>${SITE}${p}</loc><lastmod>${upd}</lastmod></url>`).join('\n') + '\n</urlset>\n');
console.log(`필지 ${P.length} · 허브 2 · 사이트맵 1`);
