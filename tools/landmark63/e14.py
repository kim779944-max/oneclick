import json,base64,cv2,numpy as np,math
d=json.load(open('sy.json'));im=cv2.imread('sy.png');X0,X1,Z0,Z1=d['box'];h,w=im.shape[:2];m=np.zeros((h,w),np.uint8)
cv2.fillPoly(m,[np.array([[(x-X0)/(X1-X0)*w,(z-Z0)/(Z1-Z0)*h] for x,z in d['poly']],np.int32)],255);m=cv2.dilate(m,np.ones((9,9),np.uint8));im=cv2.medianBlur(im,3);im[m==0]=0
cv2.imwrite('sy2.webp',im,[cv2.IMWRITE_WEBP_QUALITY,55]);tex=base64.b64encode(open('sy2.webp','rb').read()).decode();print('그림',len(tex))
bl=[];sk=0
for o in d['b']:
    r=o['r'];u,v=r[0][:2]
    if any(abs(q[0])<75 and q[1]<125 and q[1]>-90 for q in r):sk+=1;continue
    bl.append([o['a']]+[c for q in r for c in q])
dat=json.dumps(dict(box=d['box'],poly=d['poly'],b=bl,t=[c for t in d['t'] for c in t],r=[[r['w']]+[c for p in r['p'] for c in p] for r in d['roads']]),separators=(',',':'));print('자료',len(dat),'뺀 것',sk,'교회',d['church'])
s=open('v8.html',encoding='utf8').read()
def r(a,b,n=1):
    global s; assert s.count(a)==n,(s.count(a),a[:100]); s=s.replace(a,b)
r("const inP=(x,z,P)=>","/* 서여의도 실제 자리 — 건물 윤곽·길·잔디·숲 (지도 자료 © OpenStreetMap 참여자, ODbL). 높이는 어림값 */\nconst SY="+dat+",SYT='data:image/webp;base64,"+tex+"';\nconst inP=(x,z,P)=>")
# 지어낸 건물 걷기
r("if(Math.abs(u)<330&&v>-170&&v<400){b[2]=b[3]=b[4]=.01}}fillB();","""if((Math.abs(u)<330&&v>-170&&v<400)||inSY(b[0],b[1],34)){b[2]=b[3]=b[4]=.01}}NB0=B.length;
 /* 실제 자리의 건물 */
 {const e=[-.7955,.606],f=[.606,.7955],h1=n=>{const v=Math.sin(n*91.7)*43758.5;return v-Math.floor(v)};SY.b.forEach((q,i)=>{const a=q[0],v0=q[2],u0=q[1],k=h1(i+3);let h=a<150?4:a<350?20+k*15:a<800?28+k*15:a<2000?36+k*12:36+k*9;if(v0<400&&v0>-330&&u0>-420&&u0<420)h=a<900?8+k*3:a>7000?42:u0<-100&&a>4000?26:18+k*6;
  for(let j=1;j<q.length;j+=4){const[u,v,w,d]=q.slice(j,j+4);B.push([NAx+u*e[0]+v*f[0],NAz+u*e[1]+v*f[1],w,h+(j>1?-(j%3)*.35:0),d,h<14?2:1,Math.atan2(e[1],e[0]),7+h1(i+50)*80,0,i])}})}
 fillB();""")
r("const NAx=-2314,NAz=-1365;","const NAx=-2314,NAz=-1365,inSY=(x,z,m=0)=>inP(x,z,SY.poly)||(m&&[[m,0],[-m,0],[0,m],[0,-m]].some(q=>inP(x+q[0],z+q[1],SY.poly)));let NB0=0;")
r("B[Math.floor(rnd()*B.length)]","B[Math.floor(rnd()*NB0)]")
r("const n=lamps.length,p=new","for(let i=0;i<N0;i++)if(inSY(lamps[i][0],lamps[i][2]))lamps[i][3]=.001;const n=lamps.length,p=new")
# 옛 길: 이 구역 조각은 뺀다 / 실제 길
r("for(const r of roads){const c=","const mkRoad=(r,RL2)=>{const c=")
r("if(i<n){const k=i*2;ix.push(k,k+2,k+1,k+1,k+2,k+3)}","if(i<n&&(RL2||!inSY(p.x,p.z))){const k=i*2;ix.push(k,k+2,k+1,k+1,k+2,k+3)}")
r("if(abs(dot(nq,vec2(-.79,.61)))<330.&&nv>-170.&&nv<395.)discard;","")
r("vec2 nq=w.xz-vec2(-2314.,-1365.);float nv=dot(nq,vec2(.61,.79));","")
i=s.index("const mkRoad=");j=s.index("m.layers.set(NR);sc.add(m)}",i)+len("m.layers.set(NR);sc.add(m)}")
s=s[:j]+""";for(const r of roads)mkRoad(r);const syL=[];{const q=(u,v)=>[NAx-.7955*u+.606*v,NAz+.606*u+.7955*v],W=[[-112,118],[100,118],[100,360],[-112,360],[-112,118]],ln=(a,b)=>{const L=Math.hypot(a[0]-b[0],a[1]-b[1]);for(let k=0;k<L;k+=24){const p=q(a[0]+(b[0]-a[0])*k/L,a[1]+(b[1]-a[1])*k/L);syL.push([p[0],5,p[1],1])}};for(let i=0;i<4;i++)ln(W[i],W[i+1]);for(const o of[-9,9]){ln([o,118],[o,222]);ln([o,254],[o,400]);}ln([-100,238],[-18,238]);ln([18,238],[90,238])}
SY.r.forEach((q,i)=>{const p=[];for(let j=1;j<q.length;j+=2)p.push([q[j],q[j+1]]);const r={w:q[0],h:.35+i*.03,p,nolamp:1};mkRoad(r,1);const c=new T.CatmullRomCurve3(p.map(a=>V(a[0],0,a[1])),false,'centripetal'),L=c.getLength(),n=Math.ceil(L/34);for(let k=0;k<n;k++){const a=c.getPointAt(k/n),t=c.getTangentAt(k/n);for(const o of q[0]>12?[-1,1]:[k%2?1:-1])syL.push([a.x-t.z*o*(q[0]/2+1.5),9,a.z+t.x*o*(q[0]/2+1.5)])}});
/* 실제 땅 — 잔디·숲·물·길 */
{const sh=new T.Shape(SY.poly.map(p=>new T.Vector2(p[0],-p[1]))),g=new T.ShapeGeometry(sh);g.rotateX(-Math.PI/2);const tx=new T.Texture();tx.flipY=false;tx.minFilter=T.LinearMipmapLinearFilter;tx.generateMipmaps=true;tx.anisotropy=8;const im=new Image();im.onload=()=>{tx.image=im;tx.needsUpdate=true;syReady=1};im.onerror=()=>{syReady=1};im.src=SYT;const[a,b,c,d]=SY.box;
 const m=new T.Mesh(g,mat(`varying vec3 w;void main(){w=position;w.y=-1.32;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,`uniform sampler2D uM;uniform vec4 uB;varying vec3 w;void main(){vec3 t=texture2D(uM,(w.xz-uB.xy)/uB.zw).rgb;float gr=t.r,rd=smoothstep(.35,.65,t.g),wt=smoothstep(.62,.85,t.b),pl=smoothstep(.2,.4,t.b)*(1.-wt);float n1=ns(w.xz*.12),n2=ns(w.xz*.9);
  vec3 al=vec3(.34,.33,.315)*(.90+.14*n2);vec3 g1=mix(vec3(.115,.20,.055),vec3(.055,.105,.035),smoothstep(.72,.95,gr))*(.78+.32*n1+.18*n2);al=mix(al,vec3(.40,.39,.375)*(.95+.08*n2),pl);al=mix(al,g1,smoothstep(.22,.42,gr));al=mix(al,vec3(.135,.137,.143)*(.93+.14*n2),rd);
  vec3 c=al*vec3(.075,.062,.050)+vec3(.090,.050,.022)*rd*(.45+.55*ns(w.xz*.02))+vec3(.030,.021,.012)*pl;vec3 cd=vec3(0);vec3 v=normalize(w-uCam);float f=.05+.95*pow(1.-clamp(-v.y,0.,1.),4.);c=mix(c,vec3(.006,.012,.020)+haze(vec3(v.x,-v.y,v.z))*f,wt);
  if(uD>0.){SH=shd(w,vec3(0.,1.,0.));cd=lam(al,vec3(0.,1.,0.));cd=mix(cd,mix(vec3(.055,.125,.13),skyC(vec3(v.x,abs(v.y),v.z),1.),f),wt);}gl_FragColor=out2(c,cd,w);}`,{u:{uM:{value:tx},uB:{value:new T.Vector4(a,c,b-a,d-c)}},x:{polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}}));m.layers.set(NR);m.renderOrder=-1;sc.add(m)}"""+s[j:]
r("let FL2=[],roofM;","let FL2=[],roofM,syReady=0;")
# 가로등: 실제 길
i=s.index("for(let i=0;i<26;i++){const a=i/26*6.283,p=q(Math.cos(a)*137");j=s.index("for(const[u,v]of[[-61,41]",i);s=s[:i]+"for(const l of syL)lamps.push([l[0],l[1],l[2],l[3]?1.8:2.9,1,l[3]?.84:.68,l[3]?.60:.36,0]);"+s[j:]
r(",[-205,215,61,29,119],[205,205,57,33,149]]","]")
# 의사당 마당에서 지어낸 것 빼기
r(" quad([-300,.15,385],[300,.15,385],[300,.15,-150],[-300,.15,-150],[0,1,0],6);\n","")
i=s.index(" /* 앞마당 좌우 — 의원회관");j=s.index(" const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal'",i)
cx,cz=d['church'];dx,dz=cx+2314,cz+1365;cu,cv=-.79*dx+.61*dz,.61*dx+.79*dz
s=s[:i]+f""" /* 분수대 · 둥근 교회 (실제 자리) */
 cyl(0,238,0,13.5,13.5,1,40,0,1);cyl(0,238,1,12.6,0,.02,40,8,1);
 cyl({cu:.1f},{cv:.1f},0,41,41,13,48,1,1);cyl({cu:.1f},{cv:.1f},13,41,30,.6,48,7,1);cyl({cu:.1f},{cv:.1f},13,29,29,14,48,0,1);cyl({cu:.1f},{cv:.1f},27,30,20,5,48,7,1);cyl({cu:.1f},{cv:.1f},32,20,0,3,48,7,1);
"""+s[j:]
r("if(K>6.5)al=vec3(.40,.40,.385);","if(K>6.5&&K<7.5)al=vec3(.40,.40,.385);if(K>7.5){al=vec3(.10,.24,.28);c=vec3(.05,.13,.16);}")
# 나무: 지도의 숲 자리만
i=s.index("for(let i=0;i<34;i++)for(const s of[-1,1])q(s*(20+h(i+s)*52)");j=s.index("}\n const g=new T.IcosahedronGeometry(1,2)",i);s=s[:i]+s[j:]
r("const sd1=[];{const h=","const sd1=[];for(let i=L.length-1;i>=0;i--)if(inSY(L[i][0],L[i][1]))L[i][2]=.001;{const h=")
r("L.forEach((t,i)=>{if(i===sd1[0])sd1[1]=seed;a.set([t[0],t[1],t[2],rnd()],i*4)});seed=sd1[1];","L.forEach((t,i)=>a.set([t[0],t[1],t[2],rnd()],i*4));")
r("sc.add(m);shade(I,`attribute vec4 aP;void main(){vec3 w=normalize(position)","""sc.add(m);
 {const n=SY.t.length/2,J=new T.InstancedBufferGeometry(),q=new T.IcosahedronGeometry(1,1),b=new Float32Array(n*4),h=n=>{const v=Math.sin(n*127.1)*43758.5;return v-Math.floor(v)};for(let i=0;i<n;i++)b.set([SY.t[i*2],SY.t[i*2+1],.85+h(i)*.75,h(i+.5)*.98],i*4);J.index=q.index;J.attributes.position=q.attributes.position;J.instanceCount=n;J.setAttribute('aP',new T.InstancedBufferAttribute(b,4));const k=new T.Mesh(J,m.material);k.frustumCulled=false;k.layers.set(NR);sc.add(k);shade(J,TV);for(let i=0;i<n;i++)L.push([b[i*4],b[i*4+1],b[i*4+2]])}
 shade(I,TV);void(`attribute vec4 aP;void main(){vec3 w=normalize(position)""")
i=s.index("shade(I,TV);void(");j=s.index("`);",i);body=s[i+len("shade(I,TV);void("):j+1];s=s[:i]+"shade(I,TV);"+s[j+3:]
r("{const L=[],add=(x,z,s)=>{if(inP(x,z,river)","{const TV="+body+";const L=[],add=(x,z,s)=>{if(inP(x,z,river)")
r("filter((t,i)=>i>=sd1[0]||Math.hypot(t[0],t[1])<900)","filter((t,i)=>t[2]>.01&&(i>=sd1[0]||Math.hypot(t[0],t[1])<900))")
# 의사당 뒤 한강·샛강
r("const riv2=[","const riv2=[[[-879,-1306],[-1036,-1342],[-1255,-1457],[-1500,-1545],[-1800,-1640],[-2130,-1712],[-2400,-1722],[-2560,-1700],[-2700,-1668],[-3114,-1660],[-3820,-2198],[-4300,-2900],[-4700,-3700],[-4163,-4009],[-1889,-2240]],[[-2668,-1672],[-2622,-1310],[-2598,-1104],[-2566,-900],[-2538,-795],[-2456,-655],[-2392,-508],[-2300,-330],[-2276,-342],[-2370,-523],[-2430,-682],[-2510,-808],[-2532,-906],[-2562,-1108],[-2584,-1300],[-2628,-1662]],")
r("if(inP(x+a*d,z+b*d,river)){k=d<60?255:200;break}","if(inP(x+a*d,z+b*d,river)||inP(x+a*d,z+b*d,riv2[0])||inP(x+a*d,z+b*d,riv2[1])||(x<-2280&&z>-1700&&z<-250&&d>60&&inP(x+a*d,z+b*d,SY.poly))){k=d<60?255:200;break}")
r("||inSY(b[0],b[1],34)){b[2]","||inSY(b[0],b[1],34)||inP(b[0],b[1],RP)||wet0(b[0],b[1])||(b[0]<-2150&&b[0]>-2900&&b[1]>-1750&&b[1]<-250&&inSY(b[0],b[1],190))){b[2]")
r("let NB0=0;","const RP=[[-2700,-1668],[-1800,-1660],[-1255,-1480],[-870,-1320],[-900,-1080],[-960,-1000],[-1500,-950],[-2300,-1250]],wet0=(x,z)=>[0,1].some(i=>inP(x,z,riv2[i])||[[62,0],[-62,0],[0,62],[0,-62],[130*(1-i),0],[0,130*(1-i)]].some(q=>inP(x+q[0],z+q[1],riv2[i])));let NB0=0;")
r("if(inSY(lamps[i][0],lamps[i][2]))","if(inSY(lamps[i][0],lamps[i][2])||wet0(lamps[i][0],lamps[i][2]))")
r("vec3 cd=vec3(0);\n if(uD>0.){SH=shd(w,vec3(0.,1.,0.));float gr=texture2D(uG","if(w.x<-900.&&w.z<-200.){float g0=texture2D(uG,w.xz/5200.+.5).r;c=mix(c,vec3(.010,.013,.009)*(.7+.6*ns(w.xz*.1)),smoothstep(.25,.6,g0)*.9);}vec3 cd=vec3(0);\n if(uD>0.){SH=shd(w,vec3(0.,1.,0.));float gr=texture2D(uG")
r("톡톡 치면 그곳으로</p>","톡톡 치면 그곳으로<br>서여의도 지도 자료 © OpenStreetMap</p>")
r("'주변 건물은 지어낸 것이에요. '","'63빌딩 둘레 건물은 지어낸 것이에요. '")
open('index.html','w',encoding='utf8').write(s)
