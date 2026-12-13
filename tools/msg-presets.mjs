/* 023 — 추천 문구 100개(5분류 × 4채널 × 5상황) + 공통 12종 → buyer-match/data/msg-presets.json
   실행: node tools/msg-presets.mjs   (JSON 을 손으로 고치지 않는다)
   공통 12종은 muse_out/community_100_templates.md 에서 읽는다. 그 문서에 「msg-분류-채널-상황」 제목(### msg-…)이 있으면 그 칸만 바꾼다. */
import fs from 'node:fs';
const CATS = [['pro', '부동산 전문 카페'], ['land', '전원·귀농'], ['mom', '맘카페'], ['band', '밴드·직거래'], ['dangn', '당근·동네']];
const CHS = [['comment', '댓글'], ['note', '쪽지'], ['sms', '문자'], ['kakao', '카톡']];
const SIT = [['first', '첫 인사'], ['help', '도움 댓글'], ['pick', '매물 추천'], ['ask', '조건 확인'], ['again', '재안내']];
/* [인사, 근거, 마무리] — 밴드 근거의 「중개 없이」는 중개사무소가 쓰면 사실과 달라 뺐다 */
const W = {
  pro: ['부동산스터디 글 잘 보고 있습니다.', '실투자금·임대료 기준으로 숫자를 맞춰 봤습니다.', '필요하시면 도면·임대차 표 보내드릴게요.'],
  land: ['전원 살이 준비 중이시라고 해서요.', '전원주택은 허가·진입로·농지 여부가 관건입니다.', '현장 사진과 진입로 모습 보내드릴 수 있어요.'],
  mom: ['아이 학교 때문에 알아보신다고 해서요.', '통학 시간·학군 기준으로 정리해 봤습니다.', '아이 키우시는 입장에서 궁금한 점 알려 주세요.'],
  band: ['직거래 밴드 글 보고 연락드립니다.', '말씀하신 조건만 맞춰 정리해 봤습니다.', '사진·지번 먼저 보시고 결정하세요.'],
  dangn: ['동네에서 보고 계신 매물과 견줘 봤어요.', '가까운 거리 위주로 골랐습니다.', '보시고 괜찮으면 편하게 답 주세요.']
};
/* 댓글은 인사 1문장 + 상황 1문장(두 문장을 넘기지 않는다) */
const B = {
  comment: {
    first: '{지역} {종류} 구하시는 거면 제가 아는 범위에서 도와드릴 수 있어요.',
    help: '{예산} 안에서 {지역} {종류}는 {면적} 정도면 몇 건 있으니, 꼭 지키셔야 하는 조건이 있으면 알려 주세요.',
    pick: '말씀하신 조건에 가까운 물건이 {n}건 있는데, 쪽지로 자세히 보내드려도 될까요?',
    ask: '{지역} 안에서 어느 동네까지 보시는지, {거래}로만 보시는지 궁금합니다.',
    again: '지난번에 말씀하신 조건 그대로 보고 있는데, 새로 나온 물건이 있어 댓글 남깁니다.' },
  note: {
    first: '안녕하세요, {부동산}입니다.\n{지역} {종류} 구하신다고 올리신 글 보고 연락드립니다.',
    help: '조건({지역}·{종류}·{예산})에 맞춰 보고 있는데, {면적}까지 보시는지 궁금합니다.',
    pick: '조건에 맞는 물건 {n}건입니다.\n{매물}\n보실 만한 게 있으면 말씀해 주세요.',
    ask: '혹시 {거래} 말고 다른 방식(교환·전세)도 보시는지요?',
    again: '지난번 물건 이후로 조건에 맞는 것이 더 나와 다시 연락드립니다.\n{매물}' },
  sms: {
    first: '{지역} {종류} 구하신다기에 연락드립니다. 맞는 물건이 있으면 문자로 보내드려도 될까요?',
    help: '문의하신 {지역} {종류} {n}건 확인했습니다. {면적} 조건까지 맞으면 더 있습니다.',
    pick: '{지역} {종류} 조건에 맞는 물건입니다.\n{매물}',
    ask: '조건을 조금 더 정확히 알고 싶습니다. {거래}로만 보시는지, {예산}은 조정 가능하신지요.',
    again: '지난번 물건 이후 새로 나온 {지역} {종류}입니다.\n{매물}' },
  kakao: {
    first: '안녕하세요, {부동산}입니다. 카톡으로 실례합니다.\n{지역} {종류} 구하신다고 해서 연락드렸어요.',
    help: '조건({지역}·{종류}·{예산}) 맞춰 보고 있습니다. 사진·도면 필요하시면 보내드릴게요.',
    pick: '조건에 맞는 물건 {n}건 보내드립니다.\n{매물}\n궁금한 것 있으면 편하게 물어보세요.',
    ask: '{지역}에서 어느 정도 거리까지 괜찮으신지, {거래} 조건도 알려 주시면 더 정확히 찾아드릴게요.',
    again: '지난번 이후로 조건에 맞는 물건이 더 나왔습니다.\n{매물}' }
};
const bake = (c, ch, s) => {
  const [hi, why, end] = W[c], b = B[ch][s];
  if (ch === 'comment') return hi + ' ' + b;
  if (ch === 'sms') return ['(광고) {부동산}', b, why, '문의 {번호}', '무료수신거부 {수신거부}'].join('\n');
  if (b.startsWith('안녕하세요')) { const [a, ...r] = b.split('\n'); return [a, hi, ...r, why, end].join('\n') }
  return [hi, b, why, end].join('\n');
};
const items = [];
for (const [c, cn] of CATS) for (const [ch, chn] of CHS) for (const [s, sn] of SIT) items.push({ id: `msg-${c}-${ch}-${s}`, cat: c, ch, sit: s, title: `${cn} · ${chn} · ${sn}`, body: bake(c, ch, s) });
/* 공통 12종 */
const M = 'muse_out/community_100_templates.md', any = [];
if (fs.existsSync(M)) {
  const md = fs.readFileSync(M, 'utf8').replace(/\r/g, '');
  const SL = { '①-A': ['comment', 'join', ''], '①-B': ['comment', 'join', '-2'], '①-C': ['comment', 'join', '-3'], '①-D': ['comment', 'join', '-4'], '②-A': ['comment', 'help', ''], '②-B': ['comment', 'help', '-2'], '②-C': ['comment', 'help', '-3'], '②-D': ['comment', 'help', '-4'],
    '③-A': ['note', 'ask', ''], '③-B': ['note', 'pick', ''], '③-C': ['sms', 'ask', ''], '③-D': ['note', 'again', ''] };
  for (const m of md.matchAll(/^### (\S+)\s*(.*)\n[\s\S]*?```\n([\s\S]*?)\n```/gm)) {
    const hit = items.find(x => x.id === m[1]);
    if (hit) { hit.body = m[3].trim(); continue }
    const z = SL[m[1]]; if (!z) continue;
    const h = m[1][0] === '①' ? '가입 인사 · ' : m[1][0] === '②' ? '도움 댓글 · ' : '';
    any.push({ id: `msg-any-${z[0]}-${z[1]}${z[2]}`, cat: 'any', ch: z[0], sit: z[1], title: '공통 · ' + h + m[2].trim(), body: m[3].trim() });
  }
}
const all = [...items, ...any], bad = /무조건|최고|보장|오늘만|마감\s*임박/;
if (items.length !== 100) throw new Error('기본 문구가 100개가 아닙니다');
if (new Set(all.map(x => x.id)).size !== all.length) throw new Error('id 중복');
for (const x of all) if (bad.test(x.body) || !x.body) throw new Error('금지어·빈 문구: ' + x.id);
const j = { v: '20261213a', src: 'KTS 기본 100 + 공통 ' + any.length, count: all.length,
  cats: [...(any.length ? [['any', '공통']] : []), ...CATS].map(([id, name]) => ({ id, name })), chs: CHS.map(([id, name]) => ({ id, name })), sit: [...SIT, ['join', '가입 인사']].map(([id, name]) => ({ id, name })), items: all };
fs.writeFileSync('buyer-match/data/msg-presets.json', JSON.stringify(j).replace(/\{"id":"msg-/g, '\n{"id":"msg-') + '\n');
console.log('기본', items.length, '공통', any.length);
