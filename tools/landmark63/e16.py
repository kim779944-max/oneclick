s=open('index.html',encoding='utf8').read()
def r(a,b,n=1):
    global s; assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
i=s.index("html,body{height:100%");j=s.index(":focus-visible{")
s=s[:i]+"""html,body{height:100%;margin:0;background:#0a1224;color:#e9effb;font:15px/1.45 "IBM Plex Sans KR","Apple SD Gothic Neo","Noto Sans KR",sans-serif;overflow:hidden}
body{display:flex;flex-direction:column;height:100dvh}
#bar{flex:none;display:flex;align-items:center;gap:6px;padding:4px 6px 4px 14px;background:#0a1224;border-bottom:1px solid #22324e}#bar b{flex:1;font-size:15px}
#stage{flex:1;position:relative;overflow:hidden;background:#05070d}canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}
button{min-height:40px;padding:0 12px;border:1px solid #22324e;border-radius:10px;background:#14233c;color:#e9effb;font:600 14px/1.1 "IBM Plex Sans KR","Apple SD Gothic Neo","Noto Sans KR",sans-serif;cursor:pointer;touch-action:manipulation;white-space:nowrap}
button:active,button[aria-pressed=true],button.hot{background:#ff6b00;border-color:#ff6b00;color:#180b02}button[hidden],[hidden]{display:none!important}
#pan{flex:none;display:grid;grid-template-columns:minmax(0,1fr);gap:6px;padding:7px 8px calc(7px + env(safe-area-inset-bottom));background:#0a1224;border-top:1px solid #22324e}
#tm{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}#tm button{padding:0 4px}
#go,#sun .r{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}#go::-webkit-scrollbar,#sun .r::-webkit-scrollbar{display:none}#go button,#sun .r button{flex:none}
#ft{display:grid;grid-template-columns:46px 46px minmax(0,1fr) auto;gap:6px}#ft.ns{grid-template-columns:46px 46px minmax(0,1fr)}#in,#out{padding:0;font-size:22px}
#sun{display:grid;gap:5px}#sun p{margin:0 2px;font-size:14px;line-height:1.4;min-height:39px}#src,#cr{color:#b9c7db;font-size:12px!important;min-height:0!important}#cr{margin:0 2px;line-height:1.3}#sun input{width:100%;height:30px;margin:0;accent-color:#ff6b00}
body.sun #go,body.intro #go,body:not(.intro) #skip,body.min #pan>:not(#ft),body.min #in,body.min #out,body.min #save,body.wide #bar,body.wide #pan,body:not(.wide) #small{display:none}body.min #ft{grid-template-columns:minmax(0,1fr)}
#small{position:absolute;right:10px;bottom:calc(10px + env(safe-area-inset-bottom));background:#14233ccc}
#dot{position:absolute;left:0;top:0;width:18px;height:18px;margin:-9px;border-radius:50%;background:#ff6b00;border:3px solid #fff;pointer-events:none}
@media(min-width:900px){#pan{padding-inline:calc(50% - 380px)}#go{flex-wrap:wrap}}
:focus-visible{outline-offset:-2px!important}
"""+s[j:]
r("#load{position:fixed;","#load{position:absolute;")
i=s.index('<canvas id="c"');j=s.index('<script>addEventListener("error"')
s=s[:i]+"""<div id="bar"><b>63빌딩</b><button id="wide">⛶ 넓게</button><button id="back" hidden>✕ 닫기</button></div>
<div id="stage"><canvas id="c" aria-label="하늘에서 63빌딩 창문 앞까지 다가가는 밤 풍경"></canvas><i id="dot" hidden></i>
<div id="load"><b>63빌딩</b><span id="msg">도시에 불을 켜는 중</span></div><button id="small">⤡ 작게</button></div>
<div id="pan">
<div id="tm" role="group" aria-label="시간"><button aria-pressed="true">밤</button><button aria-pressed="false">노을</button><button aria-pressed="false">낮</button><button aria-pressed="false" id="sunB">해·그림자</button></div>
<button id="skip" class="hot">바로 둘러보기</button>
<div id="go"></div>
<div id="sun" hidden><p id="say" aria-live="polite"></p><input id="tb" type="range" min="0" max="1435" step="5" value="840" aria-label="시각">
<div class="r"><button id="sp">재생</button><button data-d="동지">동지</button><button data-d="춘분">춘분</button><button data-d="하지">하지</button><button data-d="오늘">오늘</button><button id="pk" hidden>해 드는 시간 재기</button><button id="old" hidden>예전 일조 화면</button></div><p id="src"></p></div>
<div id="ft" class="ns"><button id="out" aria-label="축소">−</button><button id="in" aria-label="확대">+</button><button id="save" class="hot" hidden>사진 저장</button><button id="fold" aria-expanded="true">조작 접기 ▾</button></div>
<p id="cr">지도 자료 © OpenStreetMap</p></div>
"""+s[j:]
r("function size(){W=innerWidth;Hh=innerHeight;","let TY=0;function size(){const q=$('stage').getBoundingClientRect();W=Math.max(2,q.width);Hh=Math.max(2,q.height);TY=q.top;")
i=s.index("cv.onpointerdown=e=>");j=s.index("addEventListener('resize',size);",i);s=s[:i]+s[i:j].replace("e.clientY","(e.clientY-TY)")+"new ResizeObserver(size).observe($('stage'));"+s[j:]
i=s.index("const show=o=>{");j=s.index("};",i)+2
s=s[:i]+"document.body.classList.add('intro');const show=o=>document.body.classList.toggle('intro',!o);"+s[j:]
r("const ui=$('ui'),calm=","const calm=")
r("$('skip').classList.remove('off');","")
r("$('top').hidden=false;","$('back').hidden=$('save').hidden=false;$('ft').classList.remove('ns');")
r("$('skip').onclick=","""const wide=o=>{document.body.classList.toggle('wide',o);(o?$('small'):$('wide')).focus({preventScroll:true})};$('wide').onclick=()=>wide(true);$('small').onclick=()=>wide(false);addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('wide'))wide(false)});
$('fold').onclick=()=>{const m=document.body.classList.toggle('min');$('fold').textContent=m?'조작 펼치기 ▴':'조작 접기 ▾';$('fold').setAttribute('aria-expanded',!m)};
$('skip').onclick=""")
# 높이: 한 건물 자료가 여러 채에 걸치면 가장 높은 채에만
i=s.index(" const by={};for(const b of B00)");j=s.index(" realH=Object.keys(by).length",i)
s=s[:i]+""" const by={},M2=[];for(const b of B00)if(b[9]!==undefined&&!b[8]&&Math.hypot(b[0],b[1])>95){const o=(G[ky(b[0],b[1])]||[]).filter(o=>inP(b[0],b[1],o.q)).sort((x,y)=>y.h-x.h)[0];if(o){(o.m=o.m||{})[b[9]]=Math.max(o.m[b[9]]||0,b[3]);M2.push([b,o])}}
 for(const[b,o]of M2)if(o.m[b[9]]>=Math.max(...Object.values(o.m))-.01&&o.h>2)by[b[9]]=1,b[4+6]=o.h+1.5;for(const[b]of M2)if(b[10])b[3]=b[10];
"""+s[j:]
r("if(q.length<4)continue;const xs","if(q.length<4||inP(0,0,q))continue;const xs")
# 금호리첸시아 — 둥근 쌍둥이 두 동(151m), 사이는 낮은 상가
r(" fillB();\n const m=new T.Mesh(I,mat(`attribute vec4 aP,aS;varying vec3 w,l,n,wn;",""" for(const b of B.slice(NB0))if(Math.hypot(b[0]+57,b[1]-127)<50)b[9]=undefined;
 {const a0=Math.atan2(.606,-.7955);for(const[x,z,s]of[[-88,146,31],[-33,101,57]]){B.push([x,z,27,144,27,1,a0,s]);B.push([x,z,27.4,142,27.4,1,a0+Math.PI/4,s]);B.push([x,z,17,151,17,2,a0+Math.PI/8,s+.01])}}
 fillB();
 const m=new T.Mesh(I,mat(`attribute vec4 aP,aS;varying vec3 w,l,n,wn;""")
# 아파트 옥상은 초록 방수
r("k.y>1.5&&q1<.6?vec3(.20,.36,.26)","(k.y<.5&&q1<.82)?vec3(.10,.44,.33):k.y>1.5&&q1<.6?vec3(.20,.36,.26)")
r("step(.5,h1(se+5.)))*(.85","k.y<.5&&q1<.82?0.:step(.5,h1(se+5.)))*(.85")
open('index.html','w',encoding='utf8').write(s)

# 075 실제 건물 단추
_t=open('/home/claude/b63/index.html').read();_t=_t.replace('<div id="bar"><b>63빌딩</b><button id="wide">','<div id="bar"><b>63빌딩</b><button onclick="location.href=\'/tour/3d/terrain.html?lat=37.5198&lon=126.9402&d=250&m=auto&go=63%EB%B9%8C%EB%94%A9\'">🏙 실제 건물</button><button id="wide">');open('/home/claude/b63/index.html','w').write(_t)
