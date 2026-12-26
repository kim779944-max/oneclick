import json,re
rd=lambda f:open(f).read()
site=rd('/home/claude/oneclick/landmark/63/index.html');css=re.search(r'<style>(.*?)</style>',site,re.S).group(1)
G,SKY,BLD,POST,BEAM,SUN=[rd('p_'+k+'.js') for k in('G','sky','bld','post','beam','sun')]
BLD=BLD.replace('attribute vec4 aP,aS;varying','attribute float aY;attribute vec4 aP,aS;varying').replace('l.y-1.5','l.y+aY')
def rp(a,b):
    global BLD
    assert BLD.count(a)>=1,a
    BLD=BLD.replace(a,b,1)
rp('h>58.&&r1>.52','h>58.&&r1>.70');rp('if(r1>.84)c+=L','if(r1>.90)c+=L')
rp('vec3(.045,.043,.043);\n','vec3(.045,.043,.043);if(k.y>1.5)wall*=vec3(.66,.60,.55);\n')
rp('vec3(.05,.09','vec3(.05,.09') if 'vec3(.05,.09' in BLD else 0
rp('.05+.09*k.w:.09','.05+.09*k.w:.125')
G=G.replace('vec2(float(i),float(j))*.00055','vec2(float(i),float(j))*.00050')
css+='''
#tm{grid-template-columns:repeat(5,minmax(0,1fr))}#tm button{padding:0 2px}#pan [hidden]{display:none!important}
#time{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center}#time input{width:100%;height:32px;margin:0;accent-color:#ff6b00}#hh{font-variant-numeric:tabular-nums;font-weight:700;min-width:46px;text-align:right}
#ft{grid-template-columns:46px 46px minmax(0,1fr)!important}body.min #ft{grid-template-columns:minmax(0,1fr)!important}#cr{margin:0 2px!important}#sun p{min-height:20px}#sun .r{flex-wrap:wrap}'''
for k,t,al in(('namsan','남산타워','남산타워와 소월길이 불을 밝힌 밤 풍경'),('lotte','롯데월드타워','롯데월드타워와 석촌호수의 밤 풍경')):
    js=rd('eng.js');H=rd('hero_'+k+'.js').replace('/*COMMON*/',rd('hero_common.js'))
    for a,b in(('/*G*/',G),('/*SKY*/',SKY),('/*BLD*/',BLD),('/*BEAM*/',BEAM),('/*HERO*/',H),('/*POST*/',POST),('/*SUN*/',SUN)):assert js.count(a)==1,a;js=js.replace(a,b)
    imp,rest=js.split('\n',1)
    far='숲 경계는 위성사진을 보고 땄고, ' if k=='namsan' else '호수 물가는 위성사진을 보고 땄고, '
    html=f'''<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><title>{t} 야경 3D 견본</title><meta name="claude:search" content="{al}을 구글어스처럼 돌리고 확대하며 보는 3D 견본. 실제 건물 자리와 높이로 세웠고 밤, 노을, 낮, 24시간 자동, 일조 그림자와 해 드는 시간 재기를 바꿔 가며 본다. Seoul landmark night city 3D explorer, sunlight shadow, WebGL."><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;600;700&display=swap">
<style>{css}</style></head><body>
<div id="bar"><b>{t} <span style="color:#b9c7db;font-weight:400">견본</span></b></div>
<div id="stage"><canvas id="c" aria-label="{al}"></canvas><i id="dot" hidden></i><div id="load"><b>{t}</b><span id="msg">도시에 불을 켜는 중</span></div></div>
<div id="pan"><div id="tm" role="group" aria-label="시간"><button>24시간</button><button>밤</button><button>노을</button><button>낮</button><button>일조</button></div>
<div id="time" hidden><input id="tb" type="range" min="0" max="1439" step="5" value="840" aria-label="시각"><span id="hh"></span></div>
<div id="sun" hidden><p id="say" aria-live="polite"></p><div class="r"><button id="sp">재생</button><button data-d="동지">동지</button><button data-d="춘분">춘분</button><button data-d="하지">하지</button><button data-d="오늘">오늘</button><button id="pk">해 드는 시간 재기</button></div><p id="src">참고용이며 법적 일조권 판정이 아니에요.</p></div>
<div id="go"></div>
<div id="ft"><button id="out" aria-label="축소">−</button><button id="in" aria-label="확대">+</button><button id="fold" aria-expanded="true">조작 접기 ▾</button></div>
<p id="cr">건물·길·강 자료: 국토교통부 브이월드{' · 땅 높이: 공개 지형 자료' if k=='namsan' else ''}. {far}2.3km 밖 도시와 창 불빛은 연출이에요.</p></div>
<script>addEventListener("error",()=>{{if(!window.__ready){{const m=document.getElementById("msg");if(m)m.textContent="이 기기에서는 3D 화면을 열지 못했어요. 크롬이나 사파리로 열어 주세요."}}}},true)</script>
<script type="module">
{imp}
const PL='{k}',D={rd(k+'.json')};
{rest}</script></body></html>'''
    open(k+'.html','w').write(html);print(k,len(html))
