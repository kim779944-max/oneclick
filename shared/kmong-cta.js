/* shared/kmong-cta.js — 크몽 바로 결제 전환 블록 1개소 (036 · 적립 551)
   쓰는 법:
     <div id="kmCta"></div>
     <script>window.KTS_CTA_CFG={kind:'pack', mount:'#kmCta'};</script>
     <script src="/shared/kmong-cta.js?v=20261218f"></script>
   · kind: 'slope' | 'pack' | 'contract'  · 여러 자리면 KTS_CTA_CFG 를 배열로
   · 직접 부르기: KTS_KMONG.show('pack', el, {btn:'…', links:[{t:'…',href:'…'}]})
   · 사이트 안 결제창 없음 — 크몽(새 창)으로만 보낸다. 인쇄물에는 찍히지 않는다. */
(function (g) {
  'use strict';
  var URL = 'https://kmong.com/gig/886727';
  /* 대표님 승인 문구 3종 — 글자 그대로 (한 글자도 바꾸지 않는다) */
  var COPY = {
    slope: '오늘 무료 3건 다 쓰셨나요? 10건권 9,000원, 크몽에서 바로 결제하면 이용권 코드가 바로 옵니다.',
    pack: '경사도+4대 공부+한방발급을 한 번에 보시려면 원클릭 올인원 팩으로 여세요.',
    contract: '계약서·확인설명서·서명까지 따로 만들지 마세요. 매물문자 하나로 합본까지 끝냅니다.'
  };
  var BTN = {
    slope: '10건권 9,000원 · 크몽에서 바로 결제 →',
    pack: '원클릭 올인원 팩 · 크몽에서 바로 결제 →',
    contract: '크몽에서 바로 결제 →'
  };
  var CSS =
    '.kmcta{box-sizing:border-box;margin:12px 0 4px;padding:14px 14px 12px;border:1px solid #22324e;border-radius:14px;' +
    'background:#0f1c30;color:#e9effb;font-family:"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;text-align:left;' +
    'word-break:keep-all;overflow-wrap:anywhere;max-width:100%}' +
    '.kmcta[hidden]{display:none!important}' +
    '.kmcta .km-t{margin:0 0 10px;font-size:14px;line-height:1.55;font-weight:700;color:#e9effb}' +
    '.kmcta .km-b{box-sizing:border-box;display:flex;align-items:center;justify-content:center;width:100%;min-height:46px;' +
    'padding:10px 14px;border-radius:12px;background:linear-gradient(90deg,#ff6b00,#ffa347);color:#0b1526!important;' +
    'font-size:15px;font-weight:800;line-height:1.3;text-align:center;text-decoration:none!important;border:0}' +
    '.kmcta .km-b:focus-visible{outline:3px solid #ffa347;outline-offset:2px}' +
    '.kmcta .km-l{box-sizing:border-box;display:flex;align-items:center;justify-content:center;width:100%;min-height:44px;margin-top:8px;' +
    'padding:8px 12px;border-radius:12px;border:1px solid #22324e;background:transparent;color:#ffa347!important;' +
    'font-size:14px;font-weight:700;text-align:center;text-decoration:none!important}' +
    '.kmcta .km-s{display:block;margin-top:8px;font-size:13px;color:#b9c7db!important;text-align:center;text-decoration:underline!important;min-height:24px;line-height:24px}' +
    '@media print{.kmcta{display:none!important}}';

  function css() {
    if (document.getElementById('kmcta-css')) return;
    var s = document.createElement('style'); s.id = 'kmcta-css'; s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }
  function a(cls, text, href) {
    var e = document.createElement('a');
    e.className = cls; e.textContent = text; e.href = href || URL;
    e.target = '_blank'; e.rel = 'noopener';
    return e;
  }
  function show(kind, el, opt) {
    if (!COPY[kind]) kind = 'pack';
    if (typeof el === 'string') el = document.querySelector(el);
    if (!el) return null;
    var old = el.querySelector('.kmcta');
    if (old) return old;                       /* 중복 삽입 가드 */
    opt = opt || {};
    css();
    var box = document.createElement('div');
    box.className = 'kmcta'; box.setAttribute('data-kind', kind);
    if (!opt.noCopy) {
      var p = document.createElement('p'); p.className = 'km-t'; p.textContent = COPY[kind];
      box.appendChild(p);
    }
    var b = a('km-b', opt.btn || BTN[kind]);
    box.appendChild(b);
    (opt.links || []).forEach(function (l) { box.appendChild(a('km-l', l.t, l.href)); });
    if (opt.sub) box.appendChild(a('km-s', opt.sub));
    el.appendChild(box);
    return box;
  }

  g.KTS_KMONG = { url: URL, copy: COPY, btn: BTN, show: show };

  function boot() {
    var c = g.KTS_CTA_CFG; if (!c) return;
    (Array.isArray(c) ? c : [c]).forEach(function (x) { if (x && x.mount) show(x.kind, x.mount, x); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
