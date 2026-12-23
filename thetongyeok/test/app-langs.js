/* 앱 전용: 59개 언어 · 언어 찾기 · 언어팩 · 앱 자체 통역(ML Kit). app-inject.js 보다 먼저 실행된다.
   웹 원본은 7개 언어 그대로 두고, 앱 안에서만 LANGS 를 늘린다. */
(function () {
  var N = window.KTSNative;
  if (window.__ktsLangs || !N || typeof N.localTranslate !== 'function') return;
  var $$ = function (id) { return document.getElementById(id); };

  /* ── 언어 표: 음성·음성인식 코드 | 한국어 이름 | 영어 이름 | 소리 시험 말 ── */
  var MORE = ('fr-FR|프랑스어|French|Bonjour;de-DE|독일어|German|Guten Tag;ru-RU|러시아어|Russian|Здравствуйте;id-ID|인도네시아어|Indonesian|Halo, apa kabar;'
    + 'ar-SA|아랍어|Arabic|مرحبا;hi-IN|힌디어|Hindi|नमस्ते;pt-BR|포르투갈어|Portuguese|Olá, bom dia;it-IT|이탈리아어|Italian|Buongiorno;tr-TR|튀르키예어(터키어)|Turkish|Merhaba;'
    + 'fil-PH|필리핀어(타갈로그어)|Filipino Tagalog|Kumusta;ms-MY|말레이어|Malay|Selamat pagi;bn-BD|벵골어(방글라데시)|Bengali|নমস্কার;ur-PK|우르두어(파키스탄)|Urdu|السلام علیکم;'
    + 'af-ZA|아프리칸스어|Afrikaans|Goeie dag;be-BY|벨라루스어|Belarusian|Добры дзень;bg-BG|불가리아어|Bulgarian|Здравейте;ca-ES|카탈루냐어|Catalan|Bon dia;cs-CZ|체코어|Czech|Dobrý den;'
    + 'cy-GB|웨일스어|Welsh|Bore da;da-DK|덴마크어|Danish|Goddag;el-GR|그리스어|Greek|Καλημέρα;eo|에스페란토어|Esperanto|Saluton;et-EE|에스토니아어|Estonian|Tere;'
    + 'fa-IR|페르시아어(이란)|Persian|سلام;fi-FI|핀란드어|Finnish|Hyvää päivää;ga-IE|아일랜드어|Irish|Dia duit;gl-ES|갈리시아어|Galician|Bos días;gu-IN|구자라트어|Gujarati|નમસ્તે;'
    + 'he-IL|히브리어(이스라엘)|Hebrew|שלום;hr-HR|크로아티아어|Croatian|Dobar dan;ht-HT|아이티 크리올어|Haitian Creole|Bonjou;hu-HU|헝가리어|Hungarian|Jó napot;is-IS|아이슬란드어|Icelandic|Góðan dag;'
    + 'ka-GE|조지아어|Georgian|გამარჯობა;kn-IN|칸나다어|Kannada|ನಮಸ್ಕಾರ;lt-LT|리투아니아어|Lithuanian|Laba diena;lv-LV|라트비아어|Latvian|Labdien;mk-MK|마케도니아어|Macedonian|Добар ден;'
    + 'mr-IN|마라티어|Marathi|नमस्कार;mt-MT|몰타어|Maltese|Bonġu;nl-NL|네덜란드어|Dutch|Goedendag;nb-NO|노르웨이어|Norwegian|God dag;pl-PL|폴란드어|Polish|Dzień dobry;'
    + 'ro-RO|루마니아어|Romanian|Bună ziua;sk-SK|슬로바키아어|Slovak|Dobrý deň;sl-SI|슬로베니아어|Slovenian|Dober dan;sq-AL|알바니아어|Albanian|Mirëdita;sv-SE|스웨덴어|Swedish|God dag;'
    + 'sw-KE|스와힐리어|Swahili|Habari;ta-IN|타밀어|Tamil|வணக்கம்;te-IN|텔루구어|Telugu|నమస్కారం;uk-UA|우크라이나어|Ukrainian|Добрий день').split(';');
  var hello = {};
  var TOP = LANGS.length + 13;                       // 원래 7개 + 자주 쓰는 13개, 나머지는 가나다순
  MORE.forEach(function (r) {
    var p = r.split('|');
    if (LANGS.some(function (l) { return l.c === p[0]; })) return;
    LANGS.push({ c: p[0], nm: p[1], en: p[2] }); hello[p[0]] = p[3];
  });
  var rest = LANGS.splice(TOP).sort(function (a, b) { return a.nm.localeCompare(b.nm, 'ko'); });
  rest.forEach(function (l) { LANGS.push(l); });

  /* 같은 언어의 다른 코드들을 하나로(ML Kit 코드 기준) */
  var ALIAS = { fil: 'tl', iw: 'he', nb: 'no', nn: 'no', 'in': 'id', cmn: 'zh' };
  function ml(c) { var b = String(c || 'en').split(/[-_]/)[0].toLowerCase(); return ALIAS[b] || b; }
  /* 웹은 앞 두 글자만 잘라 fil→fi(핀란드어)가 된다 */
  window.shortCode = function (c) { return c === 'zh-CN' || c === 'zh-TW' ? c : ml(c); };

  var L = window.__ktsLangs = {
    voice: {},                                       // 코드 → 1 | 0 | -1
    canSpeak: function (c) { return !(c in L.voice) || L.voice[c] === 1; },
    hello: function (c) { return hello[c] || ''; },
    nameOf: function (m) { var l = LANGS.filter(function (x) { return ml(x.c) === m; })[0]; return l ? l.nm : m; }
  };

  /* ── 번역 순서: (내 키) → 무료 서버 → 앱 자체 통역 → 내장 사전. [앱 자체만]은 밖으로 보내지 않는다 ── */
  var LOCAL = '앱 자체 통역', wait = {}, seq = 0, byText = {};
  function local(text, pf) {
    return new Promise(function (ok, no) {
      var id = 'l' + (++seq);
      wait[id] = { ok: ok, no: no };
      setTimeout(function () { if (wait[id]) { delete wait[id]; no(new Error('timeout')); } }, 15000);
      N.localTranslate(text, ml(pf.from), ml(pf.to), id);
    });
  }
  window.__ktsLocal = function (id, ok, text) {
    var w = wait[id]; if (!w) return;
    delete wait[id];
    if (ok && text) w.ok(text); else w.no(new Error(text || 'empty'));
  };
  function online() { try { return N.isOnline(); } catch (e) { return true; } }
  function explain(err, wasOn) {
    var m = String(err && err.message || ''), pre = wasOn ? '무료 번역 서버가 답하지 않고, ' : '인터넷이 없고, ';
    if (state.engine === 'offline') pre = '';
    var t = m.indexOf('need:') === 0
      ? pre + m.slice(5).split(',').filter(Boolean).map(L.nameOf).join('·') + ' 언어팩이 없어 번역하지 못했습니다.</i> 인터넷이 될 때 위 언어 칸을 눌러 [받기]를 해 주세요.'
      : pre + '앱 자체 통역도 실패했습니다.</i> 다시 말해 주세요.';
    setTimeout(function () { setStatus($$(state.mode === 'movie' ? 'movieStatus' : 'talkStatus'), '<i>' + t); }, 60);
  }
  L.mark = function (dir, engine) { mark($$(dir === 'en2ko' ? 'guestCard' : 'meCard'), engine); };
  function out(text, engine, dir) {
    if (text) { byText[text] = engine; }
    L.mark(dir, engine);
    return { text: text, engine: engine };
  }
  var bad = 0, dryTill = 0;                          // 무료 서버가 잇달아 실패(하루 한도 등) → 잠시 묻지 않는다
  window.translate = async function (text, dir) {
    var pf = pairFor(dir), a = ml(pf.from), b = ml(pf.to), on = online();
    if (a === b) return out(text, '같은 언어', dir);
    if (state.engine === 'gemini' && state.geminiKey && on) {
      try { return out(await geminiTranslate(text, dir), '내 Gemini 키', dir); } catch (e) { /* 아래 무료 방식 */ }
    }
    // 영화는 말이 많아 무료 서버의 하루 한도를 금방 넘긴다 → 언어팩이 있으면 앱 자체 통역이 먼저
    if (state.mode === 'movie' && state.engine !== 'offline' && has(a) && has(b)) {
      try { return out(await local(text, pf), LOCAL, dir); } catch (e) { /* 아래 서버로 */ }
    }
    if (state.engine !== 'offline' && on && Date.now() > dryTill) {
      try {
        var s = await serverTranslate(text, dir);
        bad = 0;
        if (!/^(PLEASE SELECT|INVALID |QUERY LENGTH|NO QUERY|NO CONTENT)/i.test(s)) return out(s, '무료 서버', dir);
      } catch (e) { if (++bad >= 3) { bad = 0; dryTill = Date.now() + 600000; } }      // 앱 자체 통역으로
    }
    try { return out(await local(text, pf), LOCAL, dir); }
    catch (e) {
      var koEn = (a === 'ko' && b === 'en') || (a === 'en' && b === 'ko');
      var o = koEn ? offlineTranslate(text, dir) : '';
      if (!o) explain(e, on);
      return out(o, o ? '내장 사전' : '', dir);
    }
  };

  /* ── 결과 옆에 무엇으로 번역했는지(앱 자체 통역은 구글 표기 의무) ── */
  function by(engine) { return engine === LOCAL ? LOCAL + ' · Google Translate' : engine ? engine : ''; }
  L.by = by;
  function mark(box, engine) {
    var e = box.querySelector('.k-by');
    if (!e) { e = document.createElement('div'); e.className = 'k-by'; box.appendChild(e); }
    e.textContent = by(engine);
  }
  var baseFill = window.capFill;
  window.capFill = function (el, tr) { baseFill(el, tr); if (el && tr) mark(el, byText[tr] || ''); };
  var baseTag = window.tagEngine;
  window.tagEngine = function (engine) {
    baseTag(engine === LOCAL ? by(engine) : engine);
  };
  var baseSub = window.handleSubtitle;
  window.handleSubtitle = async function (t) {
    await baseSub(t);
    var g = $$('engineTag'); if (g.textContent.indexOf(LOCAL) >= 0) g.textContent = '번역 · ' + by(LOCAL);
  };

  /* ── 화면: 언어 단추 + 찾기 창 ── */
  var css = document.createElement('style');
  css.textContent = '.langbar select{display:none}'
    + '.k-lang{width:100%;height:37px;text-align:left;background:#16284A;border:1px solid #2E4370;color:#F3F6FA;border-radius:10px;padding:0 24px 0 11px;font-size:13px;font-weight:800;font-family:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;position:relative}'
    + '.k-lang::after{content:"▾";position:absolute;right:10px;color:#8FA0B8}'
    + '.k-by{margin-top:4px;font-size:10.5px;font-weight:700;color:#8FA0B8}.k-by:empty{display:none}'
    + '.bt,.bo,.big,.orig,#subNow{unicode-bidi:plaintext}'
    + '#kPick{position:fixed;inset:0;z-index:40;background:#0A1128;display:none;flex-direction:column;padding:12px 14px}#kPick.on{display:flex}'
    + '#kPick .hd{display:flex;align-items:center;gap:8px;font-size:16px;font-weight:900}#kPick .hd span{flex:1}'
    + '#kPick button{font-family:inherit;font-weight:800;color:var(--text);background:var(--card2);border:1px solid var(--line);border-radius:10px}'
    + '#kPick .hd button{height:40px;padding:0 14px}'
    + '#kFind{height:46px;margin:10px 0 8px;border-radius:12px;border:1px solid #2E4370;background:#16284A;color:#fff;font-size:16px;font-family:inherit;padding:0 13px}'
    + '#kReady{font-size:12.5px;line-height:1.55;border:1px solid #26375F;background:#0D1930;border-radius:11px;padding:8px 11px;color:#DDE5F0}#kReady button{margin:6px 6px 0 0;height:36px;padding:0 11px;border-color:var(--orange);color:var(--orange2)}'
    + '#kPick label{display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;color:#C6D1E2;padding:9px 2px}#kPick label input{width:18px;height:18px;margin:0;accent-color:#FF6B00}'
    + '#kList{flex:1;overflow-y:auto;min-height:0}#kList h4{margin:12px 2px 5px;font-size:11.5px;color:#8FA0B8}'
    + '#kList .it{display:flex;gap:6px;align-items:center;margin-bottom:6px}'
    + '#kList .nm{flex:1;min-width:0;min-height:52px;text-align:left;padding:7px 11px;font-size:15px}#kList .nm.on{border-color:var(--orange);color:var(--orange2);background:#231505}'
    + '#kList .nm small{display:block;margin-top:2px;font-size:11px;font-weight:700;color:#8FA0B8}#kList .nm small i{font-style:normal;color:#FFB4A8}#kList .nm small b{color:var(--green)}'
    + '#kList .pk{flex:0 0 92px;min-height:52px;font-size:12px;line-height:1.25;padding:4px}#kList .pk.ok{color:var(--green)}#kList .pk.bad{border-color:var(--red);color:#FFB4A8}';
  document.head.appendChild(css);

  var pick = document.createElement('div'); pick.id = 'kPick';
  pick.innerHTML = '<div class="hd"><span></span><button>닫기</button></div>'
    + '<input id="kFind" type="search" placeholder="언어 이름 찾기 (예: 베트남)" autocomplete="off">'
    + '<div id="kReady"></div><label><input type="checkbox" id="kWifi">와이파이에서만 언어팩 받기 (언어당 약 30MB)</label><div id="kList"></div>';
  document.body.appendChild(pick);
  pick.querySelector('.hd button').onclick = function () { pick.classList.remove('on'); };
  var WK = 'thetongyeok-test.packWifi';
  try { $$('kWifi').checked = localStorage.getItem(WK) !== '0'; } catch (e) { $$('kWifi').checked = true; }
  $$('kWifi').onchange = function () { try { localStorage.setItem(WK, this.checked ? '1' : '0'); } catch (e) {} };

  var side = 'selThem', packs = { all: [], have: [], state: {} }, hear = null, sure = '';
  function has(m) { return m === 'en' || packs.have.indexOf(m) >= 0; }
  function inList(k, m) { return (hear[k] || []).some(function (x) { return ml(x) === m; }); }
  /* '' 모름 | 'on' 인터넷으로 | 'off' 인터넷 없이도 | 'get' 데이터를 받으면 인터넷 없이도 | 'no' */
  function hears(m) {
    if (!hear) return '';
    if (inList('installed', m)) return 'off';
    if (inList('supported', m)) return inList('online', m) ? 'on' : 'get';
    // 인터넷으로 듣는 언어를 알려 주지 않는 폰이 많다 → 그때는 안 된다고 단정하지 않는다
    return inList('online', m) ? 'on' : inList('pending', m) ? 'get' : (hear.online || []).length ? 'no' : '';
  }
  function notes(l) {
    var v = L.voice[l.c], h = hears(ml(l.c)), a = [];
    a.push(v === 1 ? '<b>음성 가능</b>' : v === 0 ? '<i>자막만(음성 데이터 필요)</i>' : v === -1 ? '<i>자막만</i>' : '음성 확인 중');
    if (h) a.push(h === 'no' ? '<i>듣기 안 됨</i>' : h === 'off' ? '<b>인터넷 없이 듣기 가능</b>' : h === 'get' ? '듣기는 인터넷이나 데이터 필요' : '듣기는 인터넷 필요');
    return a.join(' · ');
  }
  var WHY = { nonet: '인터넷 없음', nowifi: '와이파이 아님', fail: '실패', slow: '오래 걸림' };
  function get(m) { N.packGet(m, !$$('kWifi').checked); }
  function packBtn(l) {
    var m = ml(l.c), s = packs.state[m], b = document.createElement('button');
    b.className = 'pk';
    if (m === 'en') { b.className += ' ok'; b.textContent = '기본 포함'; b.disabled = true; }
    else if (has(m)) {
      b.className += ' ok'; b.textContent = sure === m ? '한 번 더 누르면 지움' : '받음 ✓ 지우기';
      b.onclick = function () { if (sure === m) { sure = ''; N.packDelete(m); } else { sure = m; paint(); } };
    } else if (s === 'busy') { b.textContent = '받는 중…'; b.disabled = true; }
    else {
      if (s) b.className += ' bad';
      b.innerHTML = s ? WHY[s] + '<br>다시 받기' : '📥 받기';
      b.onclick = function () { get(m); };
    }
    b.setAttribute('aria-label', l.nm + ' 언어팩 ' + b.textContent);
    return b;
  }
  function paint() {
    if (!pick.classList.contains('on')) return;
    pick.querySelector('.hd span').textContent = side === 'selMe' ? '내 언어 고르기' : '상대 언어 고르기';
    var r = $$('kReady'), two = [state.my, state.lang].map(ml), lack = two.filter(function (m, i) { return !has(m) && two.indexOf(m) === i; });
    r.innerHTML = '<b>인터넷 없이 통역</b> · ' + two.map(function (m) { return L.nameOf(m) + (has(m) ? ' ✓' : packs.state[m] === 'busy' ? ' 받는 중…' : ' 없음'); }).join(' / ')
      + (lack.length ? '' : ' · 번역 준비됨') + '<br>';
    var todo = lack.filter(function (m) { return packs.state[m] !== 'busy'; });
    if (todo.length) {
      var g = document.createElement('button'); g.textContent = '📥 ' + todo.map(L.nameOf).join('·') + ' 언어팩 받기';
      g.onclick = function () { todo.forEach(get); }; r.appendChild(g);
    }
    if (hear) [state.my, state.lang].forEach(function (c) {
      if (!inList('supported', ml(c)) || inList('installed', ml(c))) return;
      var h = document.createElement('button'); h.textContent = '🎙 ' + langNm(c) + ' 듣기 데이터 받기';
      h.onclick = function () { N.hearGet(c); h.textContent = '폰에 요청했습니다'; h.disabled = true; }; r.appendChild(h);
    });
    var q = $$('kFind').value.replace(/\s/g, '').toLowerCase(), list = $$('kList'), top = list.scrollTop;
    list.textContent = '';
    LANGS.forEach(function (l, i) {
      if (q && (l.nm + l.en + l.c).replace(/\s/g, '').toLowerCase().indexOf(q) < 0) return;
      if (!q && (i === 0 || i === TOP)) { var h = document.createElement('h4'); h.textContent = i ? '모든 언어 (가나다순)' : '자주 쓰는 언어'; list.appendChild(h); }
      var it = document.createElement('div'), nm = document.createElement('button');
      it.className = 'it'; nm.className = 'nm' + ($$(side).value === l.c ? ' on' : ''); nm.setAttribute('data-c', l.c);
      nm.innerHTML = l.nm + '<small>' + notes(l) + '</small>';
      nm.onclick = function () { choose(l.c); };
      it.appendChild(nm); it.appendChild(packBtn(l)); list.appendChild(it);
    });
    if (!list.firstChild) list.innerHTML = '<h4>찾는 언어가 없습니다.</h4>';
    list.scrollTop = top;
  }
  $$('kFind').oninput = function () { $$('kList').scrollTop = 0; paint(); };
  function choose(c) {
    pick.classList.remove('on');
    var s = $$(side), other = $$(side === 'selMe' ? 'selThem' : 'selMe').value;
    if (s.value === c) return;
    if (other === c) { $$('btnSwap').click(); return; }              // 양쪽이 같은 언어가 되지 않게
    s.value = c; s.dispatchEvent(new Event('change'));
    if (hears(ml(c)) === 'no') setStatus($$('talkStatus'), '<i>이 폰은 ' + langNm(c) + ' 음성인식이 안 됩니다.</i> 이 언어로 번역해 보여 주기만 됩니다.');
  }
  function openPick(s) {
    side = s; sure = ''; $$('kFind').value = ''; pick.classList.add('on'); $$('kList').scrollTop = 0; paint();
    N.packRefresh(); ask();
  }
  function ask() { N.askVoices(JSON.stringify(LANGS.map(function (l) { return l.c; }))); N.askHear(state.lang); }

  ['selMe', 'selThem'].forEach(function (id) {
    var b = document.createElement('button'); b.className = 'k-lang'; b.id = id + 'Btn'; b.type = 'button';
    b.onclick = function (e) { e.preventDefault(); openPick(id); };
    $$(id).parentNode.appendChild(b);
  });
  function tagLang(id, c, title) {
    $$(id + 'Btn').textContent = langNm(c);
    $$(id + 'Btn').setAttribute('aria-label', title + ' ' + langNm(c));
    $$(id).parentNode.querySelector('span').textContent = title + (L.canSpeak(c) ? '' : ' · 자막만') + (hears(ml(c)) === 'no' ? ' · 듣기 안 됨' : '');
  }
  function tags() { tagLang('selMe', state.my, '내 언어'); tagLang('selThem', state.lang, '상대 언어'); }
  var baseUI = window.applyLangUI;
  window.applyLangUI = function () { baseUI(); tags(); paint(); };

  window.__ktsPacks = function (j) { packs = JSON.parse(j); paint(); };
  window.__ktsVoices = function (j) { L.voice = JSON.parse(j); tags(); paint(); };
  window.__ktsHear = function (j) {
    var o = JSON.parse(j);
    if (!['online', 'installed', 'pending', 'supported'].some(function (k) { return o[k] && o[k].length; })) return;   // 알려 주지 않는 폰
    hear = o; tags(); paint();
  };
  window.__ktsTtsReady = ask;

  /* ── 듣기 실패 이유 ── */
  var baseSpeech = window.__ktsSpeech;
  window.__ktsSpeech = function (type, text) {
    if (type !== 'error' || (text !== 'lang' && text !== 'network')) return baseSpeech(type, text);
    var nm = langNm(currentLang()), st = $$(state.mode === 'movie' ? 'movieStatus' : 'talkStatus');
    if (text === 'network') { if (!online()) setStatus(st, '<i>인터넷이 없어 ' + nm + ' 말을 듣지 못합니다.</i> 언어 칸에서 듣기 데이터를 받아 두면 인터넷 없이도 될 수 있습니다.'); return; }
    if (state.mode === 'movie') stopMovie(); else stopListening();
    setStatus(st, '<i>' + (online() ? '이 폰은 ' + nm + ' 음성인식이 안 됩니다.' : '인터넷 없이 ' + nm + ' 말을 듣는 데이터가 이 폰에 없습니다.') + '</i> 듣기를 멈췄습니다.');
  };

  /* ── 설정 글 ── */
  var off = document.querySelector('#segEngine button[data-engine="offline"]'); off.textContent = '앱 자체만';
  off.closest('.field').querySelector('small').innerHTML = '<b>자동</b>: 무료 번역 서버 → 인터넷이 없거나 실패하면 앱 자체 통역 → 내장 사전. <b>앱 자체만</b>: 글자를 밖으로 보내지 않고 받아 둔 언어팩으로만 번역합니다.';
  document.querySelector('.segnote').innerHTML = '첫 화면 위쪽 <b>[내 언어] ⇄ [상대 언어]</b>를 누르면 59개 언어를 찾고, 언어팩을 받고 지울 수 있습니다.';
  var fine = document.querySelector('.fine');
  fine.innerHTML = fine.innerHTML.split('[사전만]').join('[앱 자체만]')
    + '<br>· 앱 자체 통역은 <b>Google Translate</b>(ML Kit) 기계 번역이며 <a style="color:#FFA24D" href="https://cloud.google.com/translate">Google Cloud Translation</a> 안내를 따릅니다. 틀릴 수 있습니다.'
    + '<br><span style="font-size:9.5px">THIS SERVICE MAY CONTAIN TRANSLATIONS POWERED BY GOOGLE. GOOGLE DISCLAIMS ALL WARRANTIES RELATED TO THE TRANSLATIONS, EXPRESS OR IMPLIED, INCLUDING ANY WARRANTIES OF ACCURACY, RELIABILITY, AND ANY IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.</span>';
  $$('sheetSave').addEventListener('click', function () { if (state.engine === 'offline') setStatus($$('talkStatus'), '번역 방식 <i>앱 자체만</i> · 글자를 밖으로 보내지 않습니다.'); });

  fillLangSelects(); applyLangUI();
  N.packRefresh(); ask();
})();
