/**
 * KTS 원클릭 — 투어 공유 미리보기 (466 · 2026-12-10)
 * GET /tour/s/<id>  → 매물별 og(제목·설명·사진)를 넣은 작은 HTML. 사람은 곧바로 /tour/view.html?id=<id> 로 넘어가고,
 *                      카톡·문자 미리보기 크롤러는 og 만 읽는다.
 * 저장소: KV TOURS(키 tour:<id>). 없거나 못 찾으면 공통 제목 + 원클릭 아이콘으로 그대로 넘긴다(빈 화면 금지).
 * 주의: 카톡은 og 를 URL 단위로 오래 캐시한다 — 확인은 새 id 로.
 */
const ID_RE = /^[A-Za-z0-9_-]{4,40}$/;
const VIEW = 'https://autooneclick.com/tour/view.html?id=';
const ORIGIN = 'https://oneclick-4ex.pages.dev';
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function onRequestGet({ params, env }) {
  const id = String((params && params.id) || '').replace(/\.html?$/, '');
  const ok = ID_RE.test(id);
  let t = null;
  if (ok && env.TOURS) { try { const v = await env.TOURS.get('tour:' + id); if (v) t = JSON.parse(v); } catch (_) { t = null; } }
  const tidOrId = (t && (t.tid || t.id)) || id || '매물';
  const where = t ? [t.addr, t.title && t.title !== t.tid ? t.title : ''].filter(Boolean).join(' · ') : '';
  const title = t ? (tidOrId + (where ? ' · ' + where : '') + ' — 3D 입체 투어') : '매물 3D 입체 투어 — KTS 원클릭';
  const n = t ? (t.spaces || []).length : 0;
  const desc = t ? ((t.type === '360' ? '360° 사진' : t.type === 'pano' ? '가로 파노라마' : t.type === 'multi' ? '공간 ' + n + '곳' : '사진 1장 2.5D') + ' · 손가락으로 밀어 둘러보는 입체 투어 · 앱 설치 없이 폰에서 바로') : '손가락으로 밀어 둘러보는 매물 입체 사진 · 폰에서 바로 봅니다.';
  const img = t ? (ORIGIN + '/api/tour?id=' + encodeURIComponent(id) + '&img=0') : 'https://autooneclick.com/icon.png';
  const to = VIEW + encodeURIComponent(ok ? id : '');
  const html = '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>' + esc(title) + '</title>'
    + '<meta property="og:type" content="website">'
    + '<meta property="og:title" content="' + esc(title) + '">'
    + '<meta property="og:description" content="' + esc(desc) + '">'
    + '<meta property="og:image" content="' + esc(img) + '">'
    + '<meta property="og:url" content="' + esc(ORIGIN + '/tour/s/' + id) + '">'
    + '<meta property="og:site_name" content="KTS 원클릭">'
    + '<meta name="twitter:card" content="summary_large_image">'
    + '<meta http-equiv="refresh" content="0;url=' + esc(to) + '">'
    + '<link rel="canonical" href="' + esc(to) + '">'
    + '<style>body{margin:0;background:#0b1526;color:#e9effb;font-family:"Noto Sans KR","Malgun Gothic",sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center}a{color:#ffa347}</style>'
    + '</head><body><p>입체 투어를 여는 중… <a href="' + esc(to) + '">바로 열기</a></p>'
    + '<script>location.replace(' + JSON.stringify(to) + ')</script></body></html>';
  return new Response(html, { headers: { 'Content-Type': 'text/html;charset=UTF-8', 'Cache-Control': 'public, max-age=300' } });
}
