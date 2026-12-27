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
 */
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
  let path;
  try { path = decodeURIComponent(new URL(context.request.url).pathname); }
  catch (e) { path = new URL(context.request.url).pathname; }
  if (BLOCK.some((re) => re.test(path))) {
    return new Response('Not Found', {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex', 'cache-control': 'no-store' },
    });
  }
  return context.next();
}
