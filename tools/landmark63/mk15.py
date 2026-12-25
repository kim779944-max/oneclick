s=open('e14.py').read()
def r(a,b,n=1):
    global s; assert s.count(a)==n,(s.count(a),a[:80]); s=s.replace(a,b)
r("sy.json","yi.json"); r("sy.png","yi.png"); r("sy2.webp","yi2.webp",2)
r("IMWRITE_WEBP_QUALITY,55","IMWRITE_WEBP_QUALITY,45")
i=s.index("bl=[];sk=0"); j=s.index("dat=json.dumps",i)
s=s[:i]+'''bl=[];sk=0
import re
src=open('ext3.py').read();ns={'math':math,'np':np};a=src.index("S=.5082");b=src.index("poly=P(");exec(src[a:b],ns);w2=ns['w2']
th=math.radians(52.7);e2=(math.cos(th),math.sin(th));e1=(-e2[1],e2[0]);WP=lambda u,v:(-2314+u*e1[0]+v*e2[0],-1365+u*e1[1]+v*e2[1])
# 이름난 건물 높이(m)
NM=[(k,x,y,h) for k,x,y,h in [('LL',835,175,333),('LL',935,90,256),('LL',625,335,186),('LL',520,430,176),('LL',395,520,200),('LL',490,670,279),('NR',440,350,150),('LL',270,610,195),('NL',225,440,245),('NL',340,375,30),('KL',560,745,144),('KL',780,620,144),('KL',660,670,28),('VC',505,660,60),('VC',590,500,95),('VC',900,400,168),('VC',835,480,168),('LL',100,730,230),('RL',845,525,26),('RR',10,425,26),('QL',245,480,130),('QL',90,595,130),('QL',245,650,130),('QL',385,615,130),('QL',430,745,118),('QL',520,745,118),('QR',430,690,138),('QR',480,775,138),('QL',290,70,125),('QL',350,150,125),('QR',345,110,110),('RL',370,540,45),('RL',715,280,118),('RL',800,395,98),('RL',800,210,48),('RL',790,240,48),('NL',500,240,95),('NR',770,740,90),('LR',130,330,48),('LR',215,540,120),('RL',905,250,24)]]
NW=[w2(k,x,y)+(h,) for k,x,y,h in NM];used=set();park=[]
for o in d['b']:
    r=o['r']
    if any(abs(q[0])<75 and q[1]<125 and q[1]>-90 for q in r):sk+=1;continue
    r=[q for q in r if math.hypot(*WP(q[0],q[1]))>42]
    if not r:sk+=1;continue
    a=o['a'];u,v=r[0][:2];x,z=WP(u,v);k=((u*12.9898+v*78.233)*43.7585)%1;ty=1;kk=o['k'];east=x*.606+z*.7955>-1.0 and True
    # 여의대로 남동쪽(동여의도)인가
    vv=v;ea=v>1060
    h=None
    for n,(nx,nz,nh) in enumerate(NW):
        for q in r:
            dx,dz=nx+2314,nz+1365;du=dx*e1[0]+dz*e1[1]-q[0];dv=dx*e2[0]+dz*e2[1]-q[1]
            if abs(du)<q[2]/2+1 and abs(dv)<q[3]/2+1:h=nh;used.add(n)
    if h is None:
        if a<150:h=4;ty=2
        elif kk==16:h=17 if a>300 else 8;ty=2
        elif kk==15:h=(36+k*4 if a<2600 else 40) if min(r[0][2:])>8 else 10;ty=0
        elif kk==3:h=7;ty=2
        elif ea:h=32+k*18 if a<450 else 42+k*28 if a<900 else 55+k*35 if a<2000 else 60+k*40
        else:h=20+k*15 if a<350 else 28+k*15 if a<800 else 36+k*12 if a<2000 else 36+k*9
        if v<400 and -420<u<420 and not ea:h=8+k*3 if a<900 else 42 if a>7000 else 26 if u<-100 and a>4000 else 18+k*6
    if any(abs(WP(q[0],q[1])[0]+46)<8 and abs(WP(q[0],q[1])[1]-16)<8 for q in r):h=24;ty=1
    if any(math.hypot(WP(q[0],q[1])[0]+57,WP(q[0],q[1])[1]-129)<8 for q in r):h=26;ty=1
    if math.hypot(x,z)<230:print('63 옆',round(x),round(z),'면적',a,'높이',h)
    if h==333 or h==256:park.append((x,z,r[0][2],r[0][3],h))
    if h>110 and kk==15 and h<160:ty=0
    bl.append([ty,round(h,1)]+[c for q in r for c in q])
print('이름 높이 못 찾은 것',[NM[n] for n in range(len(NM)) if n not in used],'파크원',park)
'''+s[j:]
r("q=>","q=>") if 0 else None
i=s.index("const a=q[0],v0=q[2],u0=q[1],k=h1(i+3);let h=");j=s.index("for(let j=1;j<q.length;j+=4)",i)
s=s[:i]+"const ty=q[0],h=q[1];"+s[j:]
r("for(let j=1;j<q.length;j+=4){const[u,v,w,d]=q.slice(j,j+4);","for(let j=2;j<q.length;j+=4){const[u,v,w,d]=q.slice(j,j+4);")
r("h+(j>1?-(j%3)*.35:0),d,h<14?2:1,","h+(j>2?-(j%3)*.35:0),d,ty,")
r("[-2300,-330],[-2276,-342]","[-2300,-330],[-2118,-86],[-2098,-100],[-2276,-342]")
r("b[1]<-250&&inSY(b[0],b[1],190)","b[1]<-60&&inSY(b[0],b[1],190)")
r("if(i<n&&(RL2||!inSY(p.x,p.z)))","if(i<n&&(RL2||r.h>10||!inSY(p.x,p.z)))")
r("if(inSY(lamps[i][0],lamps[i][2])||wet0","if(!lamps[i][8]&&inSY(lamps[i][0],lamps[i][2])||wet0")
r("서여의도 지도 자료 © OpenStreetMap","지도 자료 © OpenStreetMap")
r("\"'63빌딩 둘레 건물은 지어낸 것이에요. '\"",'"\'건물 자리는 지도 그대로, 높이는 \'+(realH?realH+\'동은 실제 자료, 나머지는 \':\'\')+\'어림값이에요. \'"')
r("# 의사당 뒤 한강·샛강","""r("if(!inP(x,z,river))lamp(x,5,z,1.7,1,.78,.5)","if(!inP(x,z,river)){lamp(x,5,z,1.7,1,.78,.5);lamps[lamps.length-1][8]=1}")
r("lamp(p.x,3.4,p.z,1.5,1,.80,.52)}}","{lamp(p.x,3.4,p.z,1.5,1,.80,.52);lamps[lamps.length-1][8]=1}}}") if "if(!nearRoad(p.x,p.z,1))lamp(p.x,3.4,p.z,1.5,1,.80,.52)}}" in s else None
# 파크원 붉은 모서리를 실제 자리로
i=s.index("for(const[x,z,h]of[[-1102,-764,333]");j=s.index("\\n",i)
s=s[:i]+"{const e=[-.7955,.606],f=[.606,.7955];for(const[x,z,w,d,h]of "+json.dumps([[round(c,1) for c in p] for p in park])+")for(const a of[-1,1])for(const b of[-1,1]){const X=x+a*w/2*e[0]+b*d/2*f[0],Z=z+a*w/2*e[1]+b*d/2*f[1];BL.push([V(X,0,Z),V(X,h+8,Z),2.6,2.6,[1.5,.16,.10]])}}"+s[j:]
# 옥상은 높이가 바뀌면 다시 얹는다
r(" {const p=[],z=[],yy=[];for(const b of B){const D=",' mkRoof=()=>{if(roofM)sc.remove(roofM);const p=[],z=[],yy=[];for(const b of B){if(b[8])continue;const D=')
r("roofM.layers.set(NR);sc.add(roofM)}\\n","roofM.layers.set(NR);sc.add(roofM)};mkRoof();\\n")
r("let FL2=[],roofM,","let FL2=[],roofM,mkRoof,")
# 실제 높이 — 건물 정보(브이월드)를 받아 자리가 겹치는 건물에 맞춘다
r("const loadReal=async()=>{","""+'"""'+"""let realH=0;const setH=fs=>{const G={},ky=(x,z)=>Math.floor(x/60)+','+Math.floor(z/60);for(const f of fs){const p=f.properties||{},g=f.geometry||{},n=+p.grnd_flr||+p.grndFlrCnt||0,h=+p.height||+p.heit||(n?n*3.5:0);if(!h||h>340)continue;for(const c of(g.type==='MultiPolygon'?g.coordinates:g.type==='Polygon'?[g.coordinates]:[])){const q=(c[0]||[]).map(a=>[(a[0]-LON)*MX,-(a[1]-LAT)*111132]);if(q.length<4)continue;const xs=q.map(a=>a[0]),zs=q.map(a=>a[1]),o={q,h};for(let i=Math.floor(Math.min(...xs)/60);i<=Math.floor(Math.max(...xs)/60);i++)for(let j=Math.floor(Math.min(...zs)/60);j<=Math.floor(Math.max(...zs)/60);j++)(G[i+','+j]=G[i+','+j]||[]).push(o)}}
 const by={};for(const b of B00)if(b[9]!==undefined&&!b[8]){const h=(G[ky(b[0],b[1])]||[]).filter(o=>inP(b[0],b[1],o.q)).reduce((m,o)=>Math.max(m,o.h),0);if(h>2)by[b[9]]=1,b[3]=h+1.5}
 realH=Object.keys(by).length;if(realH){fillB();mkRoof();roofM.visible=!real;if(SN.on)sayIt()}return realH};window.__setH=setH;
const loadH=async()=>{const[a,b,c,d]=SY.box,x=v=>LON+v/MX,y=v=>LAT-v/111132,W=(b-a)/3,H=(d-c)/2,out=[];for(let i=0;i<3;i++)for(let j=0;j<2;j++)try{out.push(...await bld([x(a+i*W),y(c+(j+1)*H),x(a+(i+1)*W),y(c+j*H)]))}catch(e){}if(out.length)setH(out)};
const loadReal=async()=>{setTimeout(()=>loadH().catch(()=>{}),2500);"""+'"""'+""")
# 의사당 뒤 한강·샛강""")
open('e15.py','w').write(s)
