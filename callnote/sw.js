/* 통화 녹취록 — 휴대폰 [공유]로 보낸 녹음을 받아 화면에 건네준다. 화면 파일은 저장해 두지 않는다(늘 최신). 114 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'POST' || !u.pathname.endsWith('/callnote/share')) return;
  e.respondWith((async () => {
    try {
      const f = (await e.request.formData()).getAll('audio').filter((x) => x && x.size);
      const c = await caches.open('kts-callnote-share');
      for (let i = 0; i < f.length; i++) await c.put('/callnote/_s/' + Date.now() + '_' + i, new Response(f[i], { headers: { 'Content-Type': f[i].type || 'audio/mp4', 'X-Name': encodeURIComponent(f[i].name || '통화 녹음.m4a'), 'X-Time': String(f[i].lastModified || Date.now()) } }));
    } catch (err) { return Response.redirect('/callnote/?share=fail', 303); }
    return Response.redirect('/callnote/?share=1', 303);
  })());
});
