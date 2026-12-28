/**
 * 내부 문서 접근 차단 미들웨어 — 2026-12-27 (지니 · 🔒 원클릭 클라우드플레어 이전)
 *
 * 배포(dist)에서 뺀 내부 문서는 새 배포에 없지만, Cloudflare Pages 가 이전 배포에서
 * 한 번이라도 내준 파일을 데이터센터별로 최대 7일(asset preservation cache) 다시 내준다.
 * 그 사이에도 즉시 404 가 나오도록, 그 경로들을 여기서 먼저 막는다.
 * (Pages Functions 는 이 보존 캐시보다 먼저 실행된다. custom domain·*.pages.dev 둘 다 적용.)
 *
 * 막는 것: CLAUDE.md · CLAUDE_RESULT_*.md · 지시서큐/ · ops/reports/ · *.bak* · backup/ 폴더
 *          · .github/ · .claude/ · functions/ · kakao-mcp/ (저장소 내부 폴더)
 *
 * 2026-12-28 — 교환급매물.com 직접 연결 (같은 Pages 프로젝트의 exchange/ 화면을 도메인 루트로)
 *   교환급매물.com/ 로 들어오면 주소창은 그대로 두고 /exchange/ 화면을 내준다.
 *   exchange/index.html 이 상대 경로(pc/pc.css · pc/pc.js · img/pNNN.jpg)를 쓰고
 *   pc.js 가 자기 위치(BASE) 기준으로 new/list.json · new/vendor/leaflet.* · pc/night63.* 를 부르므로
 *   도메인 루트의 /pc/ · /img/ · /new/ 만 /exchange 아래로 연결한다.
 *   (/shared/ · /assets/ · /gongbu/ · /contract/ · /namecard/ · /helper.js · /exchange/build/ 는 루트에 이미 있다.)
 *   BLOCK 차단은 이 분기보다 항상 먼저다.
 */
const EXCHANGE_HOSTS = new Set([
  'xn--9d0btnw70alkbm38e.com',
  'www.xn--9d0btnw70alkbm38e.com',
]);
const EXCHANGE_PREFIXES = ['/pc/', '/img/', '/new/'];

function exchangeTarget(pathname) {
  if (pathname === '/' || pathname === '/index.html') return '/exchange/';
  for (const p of EXCHANGE_PREFIXES) {
    if (pathname.startsWith(p)) return '/exchange' + pathname;
  }
  return null;
}
const BLOCK = [
  /^\/CLAUDE\.md$/i,
  /^\/CLAUDE_RESULT_/i,
  /^\/지시서큐(\/|$)/,
  /^\/ops\/reports(\/|$)/,
  /\.bak/i,
  /\/backup(\/|$)/i,
  /^\/\.github(\/|$)/,
  /^\/\.claude(\/|$)/,
  /^\/functions(\/|$)/,
  /^\/kakao-mcp(\/|$)/,
];

export async function onRequest(context) {
  const url = new URL(context.request.url);
  let path;
  try { path = decodeURIComponent(url.pathname); }
  catch (e) { path = url.pathname; }
  if (BLOCK.some((re) => re.test(path))) {
    return new Response('Not Found', {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex', 'cache-control': 'no-store' },
    });
  }
  if (EXCHANGE_HOSTS.has(url.hostname.toLowerCase()) && (context.request.method === 'GET' || context.request.method === 'HEAD')) {
    const to = exchangeTarget(path);
    if (to) {
      const target = new URL(url.toString());
      target.pathname = to;
      return context.env.ASSETS.fetch(new Request(target.toString(), context.request));
    }
  }
  return context.next();
}
