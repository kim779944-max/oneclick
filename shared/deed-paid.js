/* 063 — 등기부 바로 열람(통당 2,400원) 버튼. /kakao/ · /diag/ 의 #kDeed 카드에만 붙는다.
   준비가 안 됐거나 어떤 이유로든 실패하면 성공처럼 보이지 않고, 무료 등기부 PDF 분석으로 안내한다. */
(function (w, d) {
  'use strict';
  var card = d.getElementById('kDeed'); if (!card || d.getElementById('kDeedPaidBox')) return;
  var h = card.querySelector('h2'); if (!h) return;
  var BASE = /pages\.dev$/.test(w.location.hostname) ? '' : 'https://oneclick-4ex.pages.dev', busy = false;
  var WAIT = '유료 열람 준비 중 · 지금은 등기부 PDF를 올려 무료 분석';
  var css = d.createElement('style'); css.id = 'kDeedPaidCss';
  css.textContent = '#kDeedPaidBox{margin:10px 0 12px}#kDeedPaidBox button{display:block;width:100%;min-height:48px;padding:11px 14px;border-radius:12px;font:inherit;font-weight:800;cursor:pointer;word-break:keep-all}'
    + '#kDeedPaid{border:1px solid #ff6b00;background:transparent;color:#ffa347}#kDeedPaid[aria-busy=true]{opacity:.6}#kDeedPaidPdf{margin-top:8px;border:0;background:#ff6b00;color:#0b1526}'
    + '#kDeedPaidBox button:focus-visible{outline:2px solid #ffa347;outline-offset:2px}#kDeedPaidBox [hidden]{display:none}#kDeedPaidBox p{margin:7px 0 0;font-size:13px;line-height:1.5;color:#b9c7db;word-break:keep-all}#kDeedPaidBox #kDeedPaidMsg{color:#e9effb;font-weight:700}';
  d.head.appendChild(css);
  var box = d.createElement('div'); box.id = 'kDeedPaidBox';
  box.innerHTML = '<button type="button" id="kDeedPaid" aria-controls="kDeedPaidMsg">등기부 바로 열람 · 통당 2,400원</button>'
    + '<p id="kDeedPaidNote">등기부 1통당 2,400원 · 토지+건물 2통 4,800원 · 부가세 별도</p>'
    + '<p id="kDeedPaidMsg" role="status" hidden></p>'
    + '<button type="button" id="kDeedPaidPdf" hidden>등기부 PDF 올려 무료 분석</button>';
  h.insertAdjacentElement('afterend', box);
  var btn = d.getElementById('kDeedPaid'), msg = d.getElementById('kDeedPaidMsg'), pdf = d.getElementById('kDeedPaidPdf');
  function fallback() { msg.hidden = false; msg.textContent = WAIT; pdf.hidden = false; }
  function call(path, opt) {
    opt = opt || {}; opt.cache = 'no-store'; if (w.AbortSignal && AbortSignal.timeout) opt.signal = AbortSignal.timeout(8000);
    return w.fetch(BASE + path, opt).then(function (r) { return r.json(); });
  }
  btn.addEventListener('click', function () {
    if (busy) return; busy = true; btn.setAttribute('aria-busy', 'true');
    /* 준비가 끝나도 결제 확인과 결과 표시 화면이 붙기 전에는 열람 완료로 보여 주지 않는다 */
    call('/api/deed?status=1').then(function (s) {
      if (!s || s.ready !== true) return;
      var a = String((d.getElementById('kDeedAddr') || {}).value || (d.getElementById('kAddr') || {}).value || '').trim();
      if (a.length < 2) return;
      return call('/api/deed', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ addr: a.slice(0, 100), units: 1 }) });
    }).catch(function () { }).then(function () { fallback(); busy = false; btn.removeAttribute('aria-busy'); });
  });
  pdf.addEventListener('click', function () {   /* 원래 있던 무료 등기부 PDF 칸을 연다 */
    var body = d.getElementById('kDeedBody'), t = d.getElementById('kDeedToggle'), l = d.getElementById('kFileLbl');
    if (body && body.hidden && t) t.click();
    if (l) { l.classList.add('on'); l.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  });
})(window, document);
