import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
const $=i=>document.getElementById(i),V=(x,y,z)=>new T.Vector3(x,y,z),cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),sm=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)};
let seed=63;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const NS=PL==='namsan',MOB=Math.min(innerWidth,innerHeight)<620,i16=s=>new Int16Array(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
const inP=(x,z,P)=>{let on=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])on=!on}return on};
const bbox=P=>{let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const p of P){a=Math.min(a,p[0]);b=Math.max(b,p[0]);c=Math.min(c,p[1]);d=Math.max(d,p[1])}return[a,b,c,d]};
/*G*/
const U={uT:{value:0},uCam:{value:V(0,0,0)},uD:{value:0},uS:{value:0},uI:{value:1},uSM:{value:null},uSMt:{value:new T.Matrix4()},uSun:{value:V(.55,.62,.56).normalize()}};
const mat=(vs,fs,o={})=>new T.ShaderMaterial({uniforms:{...U,...(o.u||{})},vertexShader:'uniform float uT;uniform vec3 uCam;'+vs,fragmentShader:G+fs,side:o.side??T.FrontSide,transparent:!!o.add,depthWrite:!o.add,blending:o.add?T.AdditiveBlending:T.NormalBlending,...(o.x||{})});
const sc=new T.Scene(),NR=1,ds=new T.Scene();
/*SKY*/
const MV='gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);';
/* ── 물 자리 ── */
const WY=NS?5:0,water=[],holes=[];
for(const[n,i,P]of D.W)(NS&&i===26?holes:water).push(P);
if(!NS){holes.push(D.isle);
 water.push([[-80,262],[-140,265],[-200,288],[-250,315],[-300,345],[-345,390],[-375,440],[-395,500],[-400,560],[-380,592],[-330,603],[-280,600],[-210,585],[-120,560],[-40,510],[8,462],[27,410],[22,352],[-6,300],[-40,270]],
 [[35,160],[55,135],[110,108],[190,70],[270,20],[330,-25],[370,-47],[405,-49],[422,-20],[425,30],[405,80],[370,130],[310,200],[250,255],[190,308],[140,324],[100,312],[70,270],[42,212]])}
const wbb=water.map(bbox),inW=(x,z)=>water.some((P,i)=>{const b=wbb[i];return x>b[0]&&x<b[1]&&z>b[2]&&z<b[3]&&inP(x,z,P)})&&!holes.some(P=>inP(x,z,P));
/* ── 땅 높이 — 실제 지형 자료(40m 간격) ── */
const GN=161,GS=40,GR=3200,dm=NS?Float32Array.from(i16(D.dem),v=>v/8):null;
if(NS)for(let j=0;j<GN;j++)for(let i=0;i<GN;i++){const x=i*GS-GR,z=j*GS-GR;if(z>1500||x>1800)if(inW(x,z))dm[j*GN+i]=1}
const HG=(x,z)=>{if(!NS)return -1.5;const o=Math.max(Math.abs(x),Math.abs(z));if(o>=GR){const k=cl((o-GR)/900),f=(GR-.01)/o;return HG(x*f,z*f)*(1-k)+3*k}const a=(x+GR)/GS,b=(z+GR)/GS,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j,q=j*GN+i,A=dm[q],B=dm[q+1],C=dm[q+GN],E=dm[q+GN+1];return u+v<1?A+(B-A)*u+(C-A)*v:E+(C-E)*(1-u)+(B-E)*(1-v)};
/* ── 건물 — 국토부(브이월드) 자료의 실제 자리·크기·높이 ── */
const B=[];{const a=i16(D.B);for(let i=0;i<a.length;i+=8){const x=a[i]/4,z=a[i+1]/4;if(inW(x,z)&&NS)continue;B.push([x,z,a[i+2]/4,a[i+4]/8,a[i+3]/4,a[i+6],a[i+5]/10000,rnd()*97,NS?a[i+7]/8:-1.5])}}
/* ── 길 ── */
const RD0=[];{const a=i16(D.R);let i=0;while(i<a.length){const n=a[i],r={w:a[i+1],t:a[i+2],s:a[i+3],p:[]};i+=5;for(let k=0;k<n;k++,i+=2)r.p.push([a[i],a[i+1]]);RD0.push(r)}}
/* 자리표 — 8m 칸에 건물·길이 있는지 */
const ON=800,OC=8,occ=new Uint8Array(ON*ON),oi=(x,z)=>{const i=Math.floor(x/OC)+ON/2,j=Math.floor(z/OC)+ON/2;return i<0||j<0||i>=ON||j>=ON?-1:j*ON+i};
for(const b of B){const c=Math.cos(b[6]),s=Math.sin(b[6]);for(let u=-b[2]/2;u<=b[2]/2+3;u+=5)for(let v=-b[4]/2;v<=b[4]/2+3;v+=5){const k=oi(b[0]+u*c-v*s,b[1]+u*s+v*c);if(k>=0)occ[k]|=1}}
for(const r of RD0)for(let i=1;i<r.p.length;i++){const[a,b]=[r.p[i-1],r.p[i]],L=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let s=0;s<=L;s+=5)for(const o of r.w>12?[-r.w/2,0,r.w/2]:[0]){const t=s/(L||1),k=oi(a[0]+(b[0]-a[0])*t-(b[1]-a[1])/(L||1)*o,a[1]+(b[1]-a[1])*t+(b[0]-a[0])/(L||1)*o);if(k>=0)occ[k]|=2}}
/* 숲 — 위성사진을 보고 딴 경계 */
const FO=NS?[[[0,-560],[153,-918],[272,-918],[340,-731],[408,-493],[544,-391],[731,-401],[799,-816],[986,-748],[1190,-544],[1377,-561],[1445,-442],[1360,-306],[1139,-442],[986,-170],[1020,51],[1088,238],[1292,374],[1275,612],[1190,884],[884,1129],[680,1003],[306,945],[238,714],[68,544],[-272,510],[-340,340],[-391,102],[-527,-102],[-748,-153],[-969,-442],[-935,-537],[-578,-442],[-374,-425],[-340,-595],[0,-629]],[[1377,476],[1700,612],[1700,1292],[1462,1088],[1326,748]],[[-1292,663],[-833,595],[-799,748],[-408,884],[-357,1105],[-153,1105],[-153,1900],[-1250,1900],[-1200,1180]]]
 :[[[-460,315],[-80,185],[100,430],[-60,540],[-220,640],[-465,680]],[[-20,190],[190,55],[400,-75],[445,-60],[445,60],[330,215],[190,335],[95,345]],[[1440,-1400],[1800,-1460],[2280,-1280],[2340,-860],[1980,-440],[1500,-500],[1290,-980]]];
const fbb=FO.map(bbox),inF=(x,z)=>FO.some((P,i)=>{const b=fbb[i];return x>b[0]&&x<b[1]&&z>b[2]&&z<b[3]&&inP(x,z,P)});
/* 땅에 깔 빛·숲 지도 */
const TN=512,TR=3200,gT=(()=>{const d=new Float32Array(TN*TN),f=new Float32Array(TN*TN),q=v=>Math.floor((v/TR+1)/2*TN);
 const ad=(x,z,k)=>{const i=q(x),j=q(z);if(i>=0&&j>=0&&i<TN&&j<TN)d[j*TN+i]+=k};
 for(const b of B)ad(b[0],b[1],.35+Math.min(1.2,b[2]*b[4]/900));
 for(let j=0;j<TN;j++)for(let i=0;i<TN;i++)f[j*TN+i]=inF((i+.5)/TN*2*TR-TR,(j+.5)/TN*2*TR-TR)?1:0;
 const bl=(a,r)=>{for(let p=0;p<2;p++){const o=new Float32Array(TN*TN);for(let y=0;y<TN;y++){let s=0;for(let x=-r;x<TN;x++){if(x+r<TN)s+=a[y*TN+x+r];if(x-r-1>=0)s-=a[y*TN+x-r-1];if(x>=0)o[x*TN+y]=s/(2*r+1)}}a=o}return a};
 const e=bl(bl(d,2),2),h=bl(f,1),o=new Uint8Array(TN*TN*4);for(let i=0;i<TN*TN;i++){o[i*4]=255*cl(e[i]*1.5);o[i*4+1]=255*cl(h[i]);o[i*4+3]=255}
 const t=new T.DataTexture(o,TN,TN);t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t})();
{const pos=[],nor=[],ix=[];
 if(NS){for(let j=0;j<GN;j++)for(let i=0;i<GN;i++){const g=(a,b)=>dm[cl(b,0,GN-1)*GN+cl(a,0,GN-1)];pos.push(i*GS-GR,g(i,j),j*GS-GR);const n=V(g(i-1,j)-g(i+1,j),2*GS,g(i,j-1)-g(i,j+1)).normalize();nor.push(n.x,n.y,n.z);if(i<GN-1&&j<GN-1){const k=j*GN+i;ix.push(k,k+GN,k+1,k+1,k+GN,k+GN+1)}}
  const e=[];for(let i=0;i<GN-1;i++)e.push(i);for(let j=0;j<GN-1;j++)e.push(j*GN+GN-1);for(let i=GN-1;i>0;i--)e.push((GN-1)*GN+i);for(let j=GN-1;j>0;j--)e.push(j*GN);
  let pr=e;for(const[f,y]of[[1.28,3],[3.4,3]]){const b=pos.length/3,nx=[];e.forEach((k,i)=>{pos.push(pos[k*3]*f,y,pos[k*3+2]*f);nor.push(0,1,0);nx.push(b+i)});for(let i=0;i<e.length;i++){const j=(i+1)%e.length;ix.push(pr[i],pr[j],nx[i],pr[j],nx[j],nx[i])}pr=nx}}
 else{const N=48;pos.push(0,-1.5,0);nor.push(0,1,0);for(let i=0;i<N;i++){const a=i/N*6.28318;pos.push(Math.cos(a)*10500,-1.5,Math.sin(a)*10500);nor.push(0,1,0);ix.push(0,1+(i+1)%N,1+i)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setIndex(ix);
 const m=new T.Mesh(g,mat(`varying vec3 w,n;void main(){w=position;n=normal;${MV}}`,`uniform sampler2D uG;varying vec3 w,n;void main(){vec3 t=texture2D(uG,w.xz/${(2*TR).toFixed(1)}+.5).rgb;float o=max(abs(w.x),abs(w.z));if(o>${TR-10}.)t=vec3(.45,0.,0.);vec3 N=normalize(n);float fw=length(fwidth(w.xz)),nr=1.-smoothstep(2.,9.,fw);
 float gl=t.r*(.45+.75*ns(w.xz*.035))*(1.-t.g);vec3 c=vec3(.0095,.0098,.012)+gl*vec3(.098,.052,.023);
 float cp=ns(w.xz*.16)*.6+ns(w.xz*.42)*.4;vec3 fo=vec3(.0075,.0125,.0095)*(.45+1.1*cp);${NS?'float up=smoothstep(330.,30.,length(w.xz));fo+=vec3(.030,.021,.013)*up*up*cp;':''}c=mix(c,fo,t.g);c*=.86+.28*ns(w.xz*1.3)*nr;
 vec3 cd=vec3(0);if(uD>0.){SH=shd(w,N);float nz=ns(w.xz*.06),n2=ns(w.xz*.9);vec3 a=mix(vec3(.20,.195,.185),vec3(.285,.27,.25),nz);a=mix(a,vec3(.095,.15,.05)*(.8+.5*n2),smoothstep(.56,.72,ns(w.xz*.021+40.))*.7);vec3 f=mix(vec3(.045,.095,.028),vec3(.10,.165,.05),cp);vec3 bn=normalize(N+vec3(ns(w.xz*.16+3.)-.5,0.,ns(w.xz*.16+17.)-.5)*.9*t.g*nr);a=mix(a,f,t.g);cd=lam(a,bn);}
 gl_FragColor=out2(c,cd,w);}`,{u:{uG:{value:gT}},x:{polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:4}}));m.frustumCulled=false;m.layers.set(NR);sc.add(m)}
/* ── 물 ── */
const WL={value:NS?0:1};
const refl=new T.WebGLRenderTarget(512,512,{type:T.HalfFloatType});
{const g=new T.ShapeGeometry(water.map((P,i)=>{const s=new T.Shape(P.map(p=>new T.Vector2(p[0],-p[1])));for(const h of holes){if(inP(h[0][0],h[0][1],P))s.holes.push(new T.Path(h.map(p=>new T.Vector2(p[0],-p[1]))))}return s}));g.rotateX(-Math.PI/2);g.translate(0,WY,0);
 const m=new T.Mesh(g,mat(`varying vec3 w;varying vec4 c;void main(){w=position;c=projectionMatrix*viewMatrix*vec4(w,1.);gl_Position=c;}`,`uniform sampler2D uR;uniform float uW;varying vec3 w;varying vec4 c;
 /* 물빛 — 밤에만. 물결 기울기만큼 비친 불빛을 세로로 늘이고, 잔물결 조각마다 어긋나게 집어 반짝이게 한다 */
 vec3 glow(vec3 v,float d,vec2 s){float gz=clamp(-v.y,.012,1.),st=d*.0016/gz;vec2 q=w.xz;
  float a1=1.-smoothstep(10.,45.,st),a2=1.-smoothstep(2.5,11.,st),a3=1.-smoothstep(.7,3.5,st);
  float g1=(ns(q*.13+vec2(uT*.20,-uT*.14))-.5)*a1,g2=(ns(q*.38+vec2(-uT*.38,uT*.30))-.5)*a2,g3=(ns(q*1.1+vec2(uT*.75,uT*.6))-.5)*a3;
  float h1=(ns(q*.15+vec2(7.-uT*.24,uT*.2))-.5)*a2,sl=g1*.8+g2+g3*.8;
  float L=mix(.20,.34,smoothstep(.30,.70,ns(q*.0050+vec2(uT*.012,3.))));
  float wx=(h1+g3*.6)*.011;vec3 o=vec3(0),b=vec3(0);float ws=0.;
  for(int i=0;i<12;i++){float t=(float(i)+.5+sl)/12.;vec2 p=s+vec2(wx*(.4+t),t*abs(t)*L+sl*.022);float e=exp(-t*2.1)*step(abs(p.y-.5),.499)+1e-4;vec3 x=min(texture2D(uR,clamp(p,.002,.998)).rgb,vec3(7.));float l=max(x.r,max(x.g,x.b)),y=smoothstep(.05,.24,l);o+=x*y*e;b+=min(x,vec3(.10))*(1.-y)*e;ws+=e;}
  o/=ws;b/=ws;float cr=smoothstep(-.13,.22,sl);
  vec3 h=min(texture2D(uR,clamp(s+vec2(wx*1.5,sl*.06),.002,.998)).rgb,vec3(6.));float l=max(h.r,max(h.g,h.b));
  return b*(1.+sl*.35)+o*3.5*mix(1.,.22+1.5*cr,max(a2,a1*.7))+h*smoothstep(.15,.9,l)*(.22+.55*cr);}
 vec2 rip(vec2 p,float k){vec2 a=vec2(ns(p*.09+uT*.35),ns(p*.09+9.-uT*.3))-.5;vec2 b=vec2(ns(p*.42-uT*.8),ns(p*.42+5.+uT*.7))-.5;vec2 e=vec2(ns(p*1.7+uT*1.4),ns(p*1.7-uT*1.2+3.))-.5;return a*.7+b*.6*k+e*.5*k*k;}
 void main(){vec3 v=w-uCam;float d=length(v);v/=d;vec2 s=c.xy/c.w*.5+.5;s.y=1.-s.y;float k=exp(-d*.0022);vec2 r=rip(w.xz,k);vec3 a=vec3(0);
 ${NS?'a=mix(haze(vec3(v.x,-v.y,v.z)),skyC(normalize(vec3(v.x+r.x*.1,-v.y+.02,v.z+r.y*.1)),0.),uD);':'float amp=.010+.035*k;for(int i=0;i<7;i++){float t=float(i)/6.-.5;a+=texture2D(uR,clamp(s+vec2(r.x*amp*.55,(r.y+t*1.5)*amp),.002,.998)).rgb*(1.2-abs(t));}a/=6.6;'}
 float cs=clamp(-v.y+r.y*.12*k,0.,1.);float f=.05+.95*pow(1.-cs,4.);vec3 lt=a*(f*.95+.10);if(uW>.5&&uD<.25&&d<1900.){float f2=.07+.93*pow(1.-clamp(-v.y,0.,1.),3.4);lt=mix(glow(v,d,s)*(f2*.98+.10),lt,max(smoothstep(0.,.25,uD),smoothstep(1100.,1900.,d)));}vec3 col=vec3(.004,.008,.015)+lt;col+=vec3(.02,.024,.03)*k*smoothstep(.15,.5,r.x+r.y)*f;
 vec3 cd=vec3(0);if(uD>0.){float ff=.06+.94*pow(1.-cs,3.2);vec3 body=mix(vec3(.050,.125,.135),vec3(.085,.075,.105),uS)*(.85+.3*ns(w.xz*.012));cd=mix(body,a,clamp(ff*.85+.12,0.,1.));}
 gl_FragColor=out2(col,cd,w);}`,{u:{uR:{value:refl.texture},uW:WL},side:T.DoubleSide}));m.frustumCulled=false;m.layers.set(NR);sc.add(m)}
/* ── 건물 그리기 ── */
const box=new T.BoxGeometry(1,1,1);box.translate(0,.5,0);let bM;
const inst=(L)=>{const I=new T.InstancedBufferGeometry(),n=L.length,p=new Float32Array(n*4),s=new Float32Array(n*4),y=new Float32Array(n);L.forEach((b,i)=>{p.set([b[0],b[1],b[6],b[5]],i*4);s.set([b[2],b[3],b[4],b[7]],i*4);y[i]=b[8]});I.index=box.index;I.attributes.position=box.attributes.position;I.attributes.normal=box.attributes.normal;I.setAttribute('aP',new T.InstancedBufferAttribute(p,4));I.setAttribute('aS',new T.InstancedBufferAttribute(s,4));I.setAttribute('aY',new T.InstancedBufferAttribute(y,1));I.instanceCount=n;return I};
const bG=inst(B);const lamps=[],lamp=(x,y,z,s,r,g,b,bl=0)=>lamps.push([x,y,z,s,r,g,b,bl]);
{const I=bG;/*BLD*/m.frustumCulled=false;sc.add(m);bM=m.material;
 const c=new T.Mesh(I,mat(`attribute vec4 aP,aS;attribute float aY;void main(){vec3 l=position*aS.xyz;float c=cos(aP.z),s=sin(aP.z);vec3 w=vec3(l.x*c-l.z*s+aP.x,l.y+aY,l.x*s+l.z*c+aP.y);${MV}}`,'void main(){gl_FragColor=vec4(1.);}',{side:T.DoubleSide}));c.frustumCulled=false;ds.add(c)}
/* 먼 도시 — 자료 밖(2.3km 넘어)은 지평선까지 잇는 연출 */
{const L=[];let q=77;const rn=()=>{q=(q*1664525+1013904223)>>>0;return q/4294967296};
 for(let a=-44;a<44;a++)for(let b=-44;b<44;b++){const x0=(a+.5)*205,z0=(b+.5)*205,Q=Math.hypot(x0,z0);if(Q<2360||Q>8800)continue;const n=Q<3600?7:Q<5500?5:3;
  for(let i=0;i<n;i++){const x=x0+(rn()-.5)*200,z=z0+(rn()-.5)*200,t=rn();if(Math.hypot(x,z)<2330||inW(x,z)||inW(x+60,z)||inW(x-60,z)||inW(x,z+60)||inW(x,z-60)||inF(x,z))continue;const k=oi(x,z);if(k>=0&&occ[k])continue;const y=HG(x,z);if(NS&&y>75)continue;const an=(rn()-.5)*1.2;
   if(t<.38)L.push([x,z,14+rn()*6,42+rn()*48,42+rn()*22,0,an,rn()*97,y-2]);else if(t<.46)L.push([x,z,28+rn()*12,45+rn()*60,32,1,an,rn()*97,y-2]);else L.push([x,z,20+rn()*20,9+rn()*14,24+rn()*20,2,an,rn()*97,y-2])}
  for(let i=0;i<4;i++){const x=x0+(rn()-.5)*200,z=z0+(rn()-.5)*200,h=rn();if(inW(x,z)||inF(x,z))continue;lamp(x,HG(x,z)+5+rn()*18,z,2.4+rn()*2.2,...(h<.55?[1,.68,.36]:h<.80?[1,.90,.74]:h<.92?[.72,.86,1]:[1,.45,.30]))}}
 const f=new T.Mesh(inst(L),bM);f.frustumCulled=false;f.layers.set(NR);sc.add(f)}
/* 옥상 */
{const p=[];for(const b of B){const Q=Math.hypot(b[0],b[1]);if(Q>(MOB?1100:1700))continue;const[x,z,w,h,d,ty,an,se,y]=b,c=Math.cos(an),s=Math.sin(an),H1=n=>{const v=Math.sin(se*12.7+n*57.3)*4375.85;return v-Math.floor(v)},ad=(u,v,a,e,k,o=0)=>p.push([x+u*c-v*s,z+u*s+v*c,a,e,k,3,an,se+o,y+h]);
  if(ty===0){const n=d>44?3:2;for(let i=0;i<n;i++)ad(w*.10,(i-(n-1)/2)*d/n,w*.46,3.6+H1(i)*1.6,Math.min(7,d*.14))}
  else if(ty===1){ad((H1(1)-.5)*w*.25,(H1(2)-.5)*d*.2,w*(.38+.2*H1(3)),3+H1(4)*3.5,d*(.34+.2*H1(5)));for(const k of[-1,1]){ad(0,k*(d*.5-.3),w,1.5,.5);ad(k*(w*.5-.3),0,.5,1.5,d)}}
  else if(Q<1000||H1(9)>.5)ad((H1(1)-.5)*w*.5,(H1(2)-.5)*d*.5,Math.min(5,w*.3),2.8,Math.min(6,d*.34))}
 const m=new T.Mesh(inst(p),mat(`attribute vec4 aP,aS;attribute float aY;varying vec3 w,n,wn;varying float k;void main(){vec3 l=position*aS.xyz;n=normal;float c=cos(aP.z),s=sin(aP.z);wn=vec3(n.x*c-n.z*s,n.y,n.x*s+n.z*c);w=vec3(l.x*c-l.z*s+aP.x,l.y+aY,l.x*s+l.z*c+aP.y);k=aS.w;${MV}}`,`varying vec3 w,n,wn;varying float k;void main(){float r1=h1(k+3.),q=h1(k+21.);vec3 wall=r1<.40?vec3(.034,.034,.040):r1<.62?vec3(.040,.033,.028):vec3(.030,.034,.043);float f=n.y>.5?.80:abs(n.x)>.5?(n.x>0.?1.2:.7):(n.z>0.?1.:.5);vec3 cd=vec3(0);if(uD>0.){SH=shd(w,normalize(wn));cd=lam((q<.4?vec3(.50,.49,.46):q<.75?vec3(.40,.40,.39):vec3(.55,.52,.47)),normalize(wn));}gl_FragColor=out2(wall*f,cd,w);}`));m.frustumCulled=false;m.layers.set(NR);sc.add(m)}
/*BEAM*/
const BL=[];
/* ── 길과 가로등 ── */
{const ends={},ek=p=>Math.round(p[0]/6)+','+Math.round(p[1]/6);for(const r of RD0)if(!r.t)for(const p of[r.p[0],r.p[r.p.length-1]])ends[ek(p)]=1;
 const pos=[],q=[],ix=[];
 for(const r of RD0){let L=0;const P=[];r.p.forEach((p,i)=>{if(i){const a=r.p[i-1],l=Math.hypot(p[0]-a[0],p[1]-a[1]),n=Math.max(1,Math.ceil(l/(NS?22:60)));for(let k=1;k<=n;k++)P.push([a[0]+(p[0]-a[0])*k/n,a[1]+(p[1]-a[1])*k/n,L+l*k/n]);L+=l}else P.push([p[0],p[1],0])});if(L<4)continue;
  const g0=ends[ek(r.p[0])],g1=ends[ek(r.p[r.p.length-1])],rp=Math.min(130,L*.35),yo=s=>r.t?(g0?sm(0,rp,s):1)*(g1?sm(0,rp,L-s):1):0;let ov=0;if(r.t)for(const p of P)if(inW(p[0],p[1]))ov=1;const el=ov?15:7;
  const Y=(x,z,s)=>r.t?(ov?Math.max(HG(x,z),WY):HG(x,z))+el*yo(s)+.7:HG(x,z)+(NS?.9:1.6)+r.w*.012;const b=pos.length/3;
  P.forEach((p,i)=>{const a=P[Math.max(0,i-1)],c=P[Math.min(P.length-1,i+1)];let tx=c[0]-a[0],tz=c[1]-a[1];const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;for(const s of[-1,1]){const x=p[0]-tz*s*r.w/2,z=p[1]+tx*s*r.w/2;pos.push(x,Math.max(Y(p[0],p[1],p[2]),r.t?-9:HG(x,z)+.7),z);q.push(s*r.w/2,p[2]+b*7,r.w,r.s)}if(i<P.length-1){const k=b+i*2;ix.push(k,k+2,k+1,k+1,k+2,k+3)}});
  if(r.t&&ov)for(let s=30;s<L;s+=60){const p=P.find(p=>p[2]>=s);if(p&&inW(p[0],p[1]))BL.push([V(p[0],WY-1,p[1]),V(p[0],WY+el-.5,p[1]),r.w*.45,2.6,[.08,.07,.055]])}
  const st=r.s===1?30:r.s===2?34:r.w>20?40:r.w>12?46:62;let i=1;for(let s=st*.4;s<L;s+=st){while(P[i][2]<s)i++;const a=P[i-1],c=P[i],k=(s-a[2])/(c[2]-a[2]||1),x=a[0]+(c[0]-a[0])*k,z=a[1]+(c[1]-a[1])*k,l=Math.hypot(c[0]-a[0],c[1]-a[1])||1,o=(r.w/2+1)*((s/st|0)%2?1:-1),X=x-(c[1]-a[1])/l*o,Z=z+(c[0]-a[0])/l*o,y=Y(x,z,s)+(r.s===2?4:8.5);if(Math.hypot(X,Z)>3100)continue;
   r.s===1?lamp(X,y,Z,2.7,1,.68,.33):r.s===2?lamp(X,y,Z,1.15,1,.74,.44):lamp(X,y,Z,r.w>20?2.4:1.7,1,.66,.32)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('q',new T.Float32BufferAttribute(q,4));g.setIndex(ix);
 const m=new T.Mesh(g,mat(`attribute vec4 q;varying vec4 Q;varying vec3 w;void main(){Q=q;w=position;${MV}}`,`varying vec4 Q;varying vec3 w;void main(){vec2 q=Q.xy;float sd=sign(q.x),lane=floor(abs(q.x)/3.5),lx=fract(abs(q.x)/3.5)-.5;float sp=15.+3.*h1(lane+sd*3.);float s=q.y+sd*uT*sp;float L=Q.z>20.?34.:Q.z>12.?52.:90.;float id=floor(s/L);float on=step(.42,h2(vec2(id,lane+sd*9.)))*step(Q.w,1.5);float f=fract(s/L)*L;float fw=fwidth(q.x)/3.5;
 float big=smoothstep(8.,24.,Q.z);vec3 c=(vec3(.050,.034,.022)+vec3(.11,.062,.028)*(.6+.4*sin(q.y*.165)))*(.42+.58*big);if(Q.w>.5)c=vec3(.044,.027,.013)*(Q.w>1.5?.55:1.);
 float wd=smoothstep(.42+fw,.10,abs(lx));float hd=sd>0.?f:L-f;float tr=smoothstep(0.,1.2,hd)*exp(-hd*.16);c+=(sd>0.?vec3(1.,.90,.72)*1.9:vec3(1.,.09,.04)*1.7)*on*wd*tr*(.55+.45*big)*(Q.w>.5?.55:1.);
 vec3 cd=vec3(0);if(uD>0.){SH=shd(w,vec3(0.,1.,0.));float ax=abs(q.x),aa=fwidth(q.x);vec3 a=vec3(.105,.108,.115)*(.94+.12*ns(q*vec2(1.5,.2)));if(Q.z>12.){float ln=smoothstep(.10+aa,.10,abs(fract(ax/3.5+.5)-.5)*3.5)*step(3.,ax)*step(.5,fract(q.y/12.))*min(1.,.16/aa);a=mix(a,vec3(.75),ln*.8);a=mix(a,vec3(.80,.60,.16),smoothstep(.16+aa,.16,abs(ax-.25))*min(1.,.3/aa));}if(Q.w>1.5)a=vec3(.24,.21,.17);
  float bd=smoothstep(.31+aa*.25,.27,abs(lx))*step(hd,4.6)*on;float ch=h2(vec2(id*3.,lane+sd*5.));vec3 cc=ch<.40?vec3(.80):ch<.62?vec3(.06):ch<.80?vec3(.36,.38,.41):ch<.90?vec3(.12,.20,.42):vec3(.50,.08,.07);cd=lam(mix(a,cc,bd),vec3(0.,1.,0.));}
 gl_FragColor=out2(c,cd,w);}`,{side:T.DoubleSide,x:{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}}));m.frustumCulled=false;m.layers.set(NR);sc.add(m)}
/* 골목 불빛 — 실제 건물 둘레에만 */
for(let i=0;i<(MOB?4200:6500);i++){const b=B[Math.floor(rnd()*B.length)],a=rnd()*6.28,d=Math.max(b[2],b[4])*.5+4+rnd()*7,x=b[0]+Math.cos(a)*d,z=b[1]+Math.sin(a)*d,k=oi(x,z);if(k>=0&&occ[k]&1||inW(x,z)||inF(x,z))continue;const y=HG(x,z),c=rnd();c<.56?lamp(x,y+5+rnd()*3,z,1.3+rnd()*.6,1,.60,.28):c<.78?lamp(x,y+5,z,1.4,1,.90,.74):c<.88?lamp(x,y+5,z,1.3,.60,.80,1):c<.94?lamp(x,y+4,z,1.2,1,.32,.24):lamp(x,y+4,z,1.2,.30,.95,.72)}
for(const b of B)if(b[3]>110)lamp(b[0],b[8]+b[3]+3,b[1],4,1,.12,.06,1);
/* ── 나무 ── */
{const L=[],st=NS?(MOB?17:13):(MOB?15:11);for(const P of FO){const b=bbox(P);for(let x=b[0];x<b[1];x+=st)for(let z=b[2];z<b[3];z+=st){const X=x+(rnd()-.5)*st*1.3,Z=z+(rnd()-.5)*st*1.3;if(!inP(X,Z,P)||inW(X,Z)||NS&&Math.hypot(X,Z)<48)continue;const k=oi(X,Z);if(k>=0&&(occ[k]||occ[k+1]&2||occ[k-1]&2||occ[k+ON]&2||occ[k-ON]&2))continue;if(!NS&&P===FO[2]&&rnd()<.35)continue;L.push([X,HG(X,Z),Z,(NS?1.35:1)*(.75+rnd()*.7),rnd()])}}
 const g=new T.IcosahedronGeometry(1,1),I=new T.InstancedBufferGeometry();I.attributes.position=g.attributes.position;if(g.index)I.index=g.index;const a=new Float32Array(L.length*4),h=new Float32Array(L.length);L.forEach((t,i)=>{a.set([t[0],t[1],t[2],t[3]],i*4);h[i]=t[4]});I.setAttribute('aP',new T.InstancedBufferAttribute(a,4));I.setAttribute('aH',new T.InstancedBufferAttribute(h,1));I.instanceCount=L.length;
 const vs=`attribute vec4 aP;attribute float aH;varying vec3 w,n;varying float h;void main(){n=normalize(position);float b=1.+.25*sin(position.x*7.+aH*20.)*sin(position.y*6.+aH*9.)*sin(position.z*8.);w=n*b*vec3(3.9,4.4,3.9)*aP.w+vec3(aP.x,aP.y+4.4*aP.w,aP.z);h=aH;${MV}}`;
 const m=new T.Mesh(I,mat(vs,`varying vec3 w,n;varying float h;void main(){float t=.5*ns(w.xz*1.7+h*40.)+.5*ns(vec2(w.y*1.9+h*9.,(w.x+w.z)*1.1));vec3 N=normalize(n);vec3 c=mix(vec3(.007,.012,.0095),vec3(.013,.015,.010),step(.6,h))*(.35+.65*max(N.y,0.))*(.55+.9*t);${NS?'float r=length(w.xz);c+=vec3(.10,.066,.036)*exp(-r*.011)*(.4+.6*max(dot(N,normalize(vec3(-w.x,40.,-w.z))),0.))*t;':'c+=vec3(.030,.020,.010)*max(-N.y*.7+.35,0.)*t;'}
  vec3 cd=vec3(0);if(uD>0.){SH=shd(w,N);cd=lam(mix(vec3(.06,.125,.035),vec3(.13,.16,.05),h)*(.55+.95*t),N);}gl_FragColor=out2(c,cd,w);}`));m.frustumCulled=false;m.layers.set(NR);sc.add(m)}
/* ── 주인공 ── */
const RAIN=`vec3 rain(float h){h=fract(h)*5.;vec3 a[6];a[0]=vec3(.10,.42,1.);a[1]=vec3(.08,.80,.88);a[2]=vec3(.42,.34,1.);a[3]=vec3(1.,.28,.52);a[4]=vec3(1.,.62,.24);a[5]=a[0];vec3 c=a[0];for(int i=0;i<5;i++){c=mix(c,a[i+1],smoothstep(float(i),float(i)+1.,h));}return c;}`;
const TY=NS?243:-1.5,TH=NS?236.7:555,castS=(g,vs)=>{const c=new T.Mesh(g,mat(vs||`void main(){vec3 w=position;${MV}}`,'void main(){gl_FragColor=vec4(1.);}',{side:T.DoubleSide}));c.frustumCulled=false;ds.add(c)};
let beamsM=null;
/*HERO*/
beams(BL);
/* ── 불빛 점 ── */
const pts=(()=>{const n=lamps.length,p=new Float32Array(n*3),c=new Float32Array(n*4),s=new Float32Array(n*2);lamps.forEach((l,i)=>{p.set(l.slice(0,3),i*3);c.set([l[4],l[5],l[6],rnd()],i*4);s.set([l[3],l[7]],i*2)});const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('aC',new T.BufferAttribute(c,4));g.setAttribute('aS',new T.BufferAttribute(s,2));
 const m=new T.Points(g,mat(`uniform float uPx;uniform float uD;attribute vec4 aC;attribute vec2 aS;varying vec4 c;void main(){vec4 m=viewMatrix*vec4(position,1.);float d=length(m.xyz);float s=aS.x*uPx/d;float z=clamp(s,1.6,70.);float b=min(1.,(s/z)*1.6+.16*step(aS.y,.5));b*=exp(-d*.00012)*smoothstep(2.,14.,d);if(aS.y>.5)b*=.35+.65*smoothstep(-.2,.5,sin(uT*3.1+aC.w*2.));b*=1.-smoothstep(.45,.92,uD);c=vec4(aC.rgb,b);gl_PointSize=z;gl_Position=projectionMatrix*m;}`,`varying vec4 c;void main(){float r=length(gl_PointCoord-.5)*2.;float a=exp(-r*r*5.)*1.6+exp(-r*r*40.)*2.5;gl_FragColor=vec4(c.rgb*a*c.a*smoothstep(1.,.7,r),1.);}`,{add:1,u:{uPx:{value:1}}}));m.frustumCulled=false;sc.add(m);return m})();
/* ── 카메라 ── */
const cv=$('c'),cam=new T.PerspectiveCamera(50,1,1,16000),mc=new T.PerspectiveCamera(50,1,1,16000);cam.layers.enable(NR);let W=1,Hh=1,DPR=1,TOP=0;const ps=V(),tg=V(),t1=V(),t2=V(),t3=V();
/*POST*/
function size(){const q=$('stage').getBoundingClientRect();W=Math.max(2,q.width);Hh=Math.max(2,q.height);TOP=q.top;R.setPixelRatio(DPR);R.setSize(W,Hh,false);const w=Math.round(W*DPR),h=Math.round(Hh*DPR);rt.setSize(w,h);mip.forEach((m,i)=>m.setSize(Math.max(2,w>>(i+1)),Math.max(2,h>>(i+1))));if(!NS)refl.setSize(Math.max(2,w>>1),Math.max(2,h>>1));cam.aspect=W/Hh;dirty=2}
let dirty=2;
const hitB=(q,o,d,mx)=>{const x=o.x-q[0],z=o.z-q[1],R2=(q[2]+q[4]+q[3])*.6,y=o.y-q[8]-q[3]/2,tc=-(x*d.x+y*d.y+z*d.z);if(tc<-R2||tc-R2>mx)return 1e9;const ex=x+d.x*tc,ey=y+d.y*tc,ez=z+d.z*tc;if(ex*ex+ey*ey+ez*ez>R2*R2)return 1e9;const c=Math.cos(q[6]),s=Math.sin(q[6]),O=[x*c+z*s,y,-x*s+z*c],K=[d.x*c+d.z*s,d.y,-d.x*s+d.z*c],H=[q[2]/2,q[3]/2,q[4]/2];let a=-1e9,b=1e9;for(let i=0;i<3;i++){if(Math.abs(K[i])<1e-7){if(Math.abs(O[i])>H[i])return 1e9;continue}let p=(-H[i]-O[i])/K[i],r=(H[i]-O[i])/K[i];if(p>r)[p,r]=[r,p];a=Math.max(a,p);b=Math.min(b,r)}return a<b&&a>.05?a:1e9};
/* 주인공 몸통 반지름(가려짐 계산용) */
const HR=y=>NS?(y>104&&y<130?12:y<136?5.5:2):y<0||y>555?0:36*(1-.72*Math.pow(y/555,1.9));
const hitT=(o,d,mx)=>{let t=0;for(let i=0;i<70;i++){const x=o.x+d.x*t,y=o.y+d.y*t,z=o.z+d.z*t,h=y-TY;if(t>mx)return 1e9;const r=Math.hypot(x,z)-HR(cl(h,0,TH));const e=Math.max(r,h-TH,-h);if(e<.4)return t;t+=Math.max(.6,e*.8)}return 1e9};
function cast(o,d,sun){let t=1e9,k=-1;const h=hitT(o,d,9000);if(h<t){t=h;k=-2}if(sun&&t<1e9)return{t,k};for(let i=0;i<B.length;i++){const q=hitB(B[i],o,d,t);if(q<t){t=q;k=i;if(sun)return{t,k}}}
 if(NS){let s=2;for(let i=0;i<260&&s<Math.min(t,9000);i++){const y=o.y+d.y*s-HG(o.x+d.x*s,o.z+d.z*s);if(y<0){if(s<t){t=s;k=-3}break}if(sun&&o.y+d.y*s>275)break;s+=Math.max(sun?6:3,y*.45)}}else if(d.y<-1e-4){const s=-o.y/d.y;if(s<t&&s<9000){t=s;k=-3}}return{t,k}}
const E={g:V(0,120,0),d:900,az:0,el:.2},EF=()=>(W<Hh?54:42)+(E.f||0),eye=(e,o)=>o.set(e.g.x+e.d*Math.cos(e.el)*Math.sin(e.az),e.g.y+e.d*Math.sin(e.el),e.g.z+e.d*Math.cos(e.el)*Math.cos(e.az));
const flo=p=>{const h=p.y-TY,r=Math.hypot(p.x,p.z);return p.y>HG(p.x,p.z)+3&&!(h<TH+2&&r<HR(cl(h,0,TH))+4)},LM=2300;
function mv(fn){const k=[E.g.x,E.g.y,E.g.z,E.d,E.az,E.el];fn();E.el=cl(E.el,-1.2,1.5);E.d=cl(E.d,12,3800);const L=Math.hypot(E.g.x,E.g.z);if(L>LM){E.g.x*=LM/L;E.g.z*=LM/L}E.g.y=cl(E.g.y,HG(E.g.x,E.g.z),NS?480:560);if(!flo(eye(E,t1))){E.g.set(k[0],k[1],k[2]);E.d=k[3];E.az=k[4];E.el=k[5]}hand=1;dirty=2}
function ray(x,y,o){const f=Math.tan(cam.fov*Math.PI/360);return o.set((x/W*2-1)*f*W/Hh,(1-y/Hh*2)*f,-1).normalize().applyQuaternion(cam.quaternion)}
function anchor(){eye(E,t1);t2.copy(E.g).sub(t1).normalize();const h=cast(t1,t2);if(h.t<5200){E.d=Math.max(12,h.t);E.g.copy(t1).addScaledVector(t2,E.d)}}
function zoomAt(P,k){if(E.d*k>3800||E.d*k<12)return;eye(E,t1);if(k<1&&t1.distanceTo(P)*k<9)return;mv(()=>{E.g.lerp(P,1-k);E.d*=k})}
/* ── 해 ── */
const RD=Math.PI/180,LAT=NS?37.55117:37.51256,LON=NS?126.98823:127.10254,p2=n=>String(n).padStart(2,'0'),hhmm=m=>p2(Math.floor(m/60)%24)+':'+p2(Math.floor(m)%60);
/*SUN*/
const now9=()=>new Date(Date.now()+324e5).toISOString(),YR=now9().slice(0,4),DAY={동지:YR+'-12-21',춘분:YR+'-03-20',하지:YR+'-06-21',오늘:now9().slice(0,10)};
const SN={d:DAY.오늘,m:840,play:false,n:'오늘'};
const SZ=MOB?1536:2048,sR=new T.WebGLRenderTarget(SZ,SZ,{depthTexture:new T.DepthTexture(SZ,SZ,T.UnsignedIntType),generateMipmaps:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter}),sC=new T.OrthographicCamera(-1300,1300,1300,-1300,10,7000),sL=V(9,9,9),sB=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);U.uSM.value=sR.depthTexture;
if(NS){const g=new T.PlaneGeometry(2*GR,2*GR,GN-1,GN-1);g.rotateX(-Math.PI/2);const a=g.attributes.position;for(let i=0;i<a.count;i++)a.setY(i,dm[i]-2.5);const c=new T.Mesh(g,mat(`void main(){vec3 w=position;${MV}}`,'void main(){gl_FragColor=vec4(1.);}',{side:T.DoubleSide}));c.frustumCulled=false;ds.add(c)}
function shadowMap(){const u=U.uSun.value;if(U.uD.value<=.02||U.uI.value<=0||sL.distanceToSquared(u)<2e-6)return;sL.copy(u);sC.position.copy(u).multiplyScalar(3400);sC.position.y+=60;sC.up.set(0,1,0);sC.lookAt(0,60,0);sC.updateMatrixWorld();sC.updateProjectionMatrix();U.uSMt.value.copy(sB).multiply(sC.projectionMatrix).multiply(sC.matrixWorldInverse);R.setRenderTarget(sR);R.clear();R.render(ds,sC)}
/* 시간: 밤·노을·낮은 고정 분위기, 24시간·일조는 실제 해 자리 */
let mode='밤',clk=1230,dv=[0,0],hand=0,fly=null,idle=0;const TM={밤:[0,0],노을:[.80,1],낮:[1,0]};
function light(dt){if(mode==='24시간'||mode==='일조'){const m=mode==='일조'?SN.m:clk,q=solar(SN.d,m);U.uD.value=q.alt<=-6?0:sm(-6,7,q.alt);U.uS.value=1-sm(2,20,q.alt);U.uI.value=sm(-.5,3,q.alt);sunDir(q,U.uSun.value);dv=[U.uD.value,U.uS.value];return}
 const b=TM[mode],k=1-Math.exp(-dt*2.6);dv=dv.map((v,i)=>Math.abs(b[i]-v)<.004?b[i]:v+(b[i]-v)*k);if(dv[0]!==b[0]||dv[1]!==b[1])dirty=2;U.uD.value=dv[0];U.uS.value=dv[1];U.uI.value=1;const S=dv[1];U.uSun.value.set(.62-1.45*S,.70-.52*S,.52-.22*S).normalize()}
function draw(now){shadowMap();eye(E,ps);const gy=HG(ps.x,ps.z)+3;if(ps.y<gy)ps.y=gy;tg.copy(E.g);cam.position.copy(ps);cam.fov=EF();cam.lookAt(tg);const cl0=Math.min(E.d,ps.y-HG(ps.x,ps.z)+20);cam.near=cl(cl0*.05,.8,14);cam.updateProjectionMatrix();cam.updateMatrixWorld();U.uT.value=now;U.uCam.value.copy(cam.position);const k=Hh*DPR/(2*Math.tan(cam.fov*Math.PI/360));
 if(!NS){mc.fov=cam.fov;mc.aspect=cam.aspect;mc.near=cam.near;mc.position.set(ps.x,-ps.y,ps.z);mc.lookAt(tg.x,-tg.y,tg.z);mc.updateProjectionMatrix();U.uCam.value.copy(mc.position);pts.material.uniforms.uPx.value=k*.5;if(beamsM)beamsM.visible=false;R.setRenderTarget(refl);R.clear();R.render(sc,mc);U.uCam.value.copy(cam.position)}
 if(beamsM)beamsM.visible=U.uD.value<.9;pts.material.uniforms.uPx.value=k;R.setRenderTarget(rt);R.clear();R.render(sc,cam);
 let src=rt;mip.forEach((m,i)=>{dn.uniforms.a.value=src.texture;dn.uniforms.p.value.set(1/src.width,1/src.height);dn.uniforms.k.value=i?0:1;pass(dn,m);src=m});
 R.autoClear=false;for(let i=4;i>0;i--){up.uniforms.a.value=mip[i].texture;up.uniforms.p.value.set(1.4/mip[i].width,1.4/mip[i].height);pass(up,mip[i-1])}R.autoClear=true;fin.uniforms.s.value=0;fin.uniforms.g.value=now%7*60;pass(fin,null)}
/* ── 보는 자리 ── */
const an=v=>((v+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI,view=n=>{const v=VW[n],k=W<Hh?(NS?.88:1.22):1;return{g:V(...v.g),d:v.d*(v.f?1:k),az:v.az,el:v.el,f:v.f?v.f[W<Hh?0:1]:0}};
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const go=(n,s=3)=>{const b=view(n);document.querySelectorAll('#go button:not(#wl)').forEach(x=>x.setAttribute('aria-pressed',x.textContent===n));hand=0;idle=0;if(calm){Object.assign(E,b);fly=null;dirty=2;return}fly={a:{g:E.g.clone(),d:E.d,az:E.az,el:E.el,f:E.f||0},b,t:0,s,z:an(b.az-E.az)}};
function step(dt){if(fly){fly.t+=dt/fly.s;const k=cl(fly.t),e=k*k*k*(k*(k*6-15)+10),{a,b}=fly;E.d=Math.exp(Math.log(a.d)*(1-e)+Math.log(b.d)*e);E.az=a.az+fly.z*e;E.el=a.el+(b.el-a.el)*e;E.g.lerpVectors(a.g,b.g,e);E.f=a.f+((b.f==null?a.f:b.f)-a.f)*e;if(k>=1){fly=null;idle=0}dirty=2}
 else if(mode==='24시간'&&!hand&&!calm){idle+=dt;E.az+=dt*.022*Math.cos(idle*.09);dirty=2}}
if(!NS){const b=document.createElement('button');b.id='wl';b.textContent='물빛';b.setAttribute('aria-pressed',true);b.onclick=()=>{WL.value=WL.value>.5?0:1;b.setAttribute('aria-pressed',WL.value>.5);dirty=2};$('go').append(b)}
for(const n in VW){const b=document.createElement('button');b.textContent=n;b.onclick=()=>go(n);$('go').append(b)}
/* ── 조작판 ── */
let pick=0,PK=null;const D8=['북','북동','동','남동','남','남서','서','북서'],d8=a=>D8[Math.round(((a%360)+360)%360/45)%8];
const say=()=>{const m=mode==='일조'?SN.m:clk;$('tb').value=m;$('hh').textContent=hhmm(m);if(mode!=='일조')return;const q=solar(SN.d,m),d=SN.d.split('-');let x=+d[1]+'월 '+ +d[2]+'일 · ';if(q.alt<-1)x+='해가 진 때예요';else if(q.alt<4)x+=m<720?'해가 막 뜨는 때예요':'해가 거의 진 때예요';else x+='해는 '+d8(q.az)+'쪽 '+q.alt.toFixed(0)+'도 · '+NM+' 그림자는 '+d8(q.az+180)+'쪽'+(NS?'으로 져요':' 약 '+Math.round(TH/Math.tan(q.alt*RD)).toLocaleString()+'m');
 $('say').textContent=pick&&!PK?'재고 싶은 건물이나 땅을 톡 눌러 주세요':PK||x;document.querySelectorAll('[data-d]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.d===SN.n));$('pk').setAttribute('aria-pressed',!!pick);$('sp').textContent=SN.play?'멈춤':'재생'};
const setM=n=>{mode=n;SN.play=false;pick=0;PK=null;$('dot').hidden=true;document.querySelectorAll('#tm button').forEach(b=>b.setAttribute('aria-pressed',b.textContent===n));$('sun').hidden=n!=='일조';$('time').hidden=!(n==='일조'||n==='24시간');if(n==='24시간'){clk=TM_AUTO;hand=0;idle=0}dirty=2;say()};const TM_AUTO=990;
$('tm').onclick=e=>{const b=e.target.closest('button');if(b)setM(b.textContent)};
$('tb').oninput=()=>{const v=+$('tb').value;SN.play=false;PK=null;$('dot').hidden=true;if(mode==='일조')SN.m=v;else clk=v;hold=3;dirty=2;say()};let hold=0;
document.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{SN.n=b.dataset.d;SN.d=DAY[SN.n];PK=null;$('dot').hidden=true;dirty=2;say()});$('sp').onclick=()=>{SN.play=!SN.play;PK=null;$('dot').hidden=true;if(SN.play&&(SN.m>1120||SN.m<400))SN.m=420;say()};$('pk').onclick=()=>{pick=!pick;PK=null;SN.play=false;$('dot').hidden=true;say()};
/* 한 곳에 해 드는 시간 — 오전 8시부터 오후 4시까지 10분마다 가려지는지 본다 */
function measure(x,y){ray(x,y,t3);const h=cast(cam.position,t3);if(h.t>8000)return;const p=cam.position.clone().addScaledVector(t3,h.t-.6);p.y+=.5;const v=V();let n=0,run=0,best=0;for(let m=480;m<960;m+=10){const q=solar(SN.d,m+5);sunDir(q,v);const o=q.alt>0&&cast(p,v,1).t>8000;if(o){n+=10;run+=10;best=Math.max(best,run)}else run=0}const f=m=>(m>=60?Math.floor(m/60)+'시간 ':'')+(m%60?m%60+'분':m?'':'0분');PK='여기는 해가 모두 '+f(n).trim()+' 들어요 (8시~16시, 이어서 최대 '+f(best).trim()+')';$('dot').hidden=false;$('dot').style.transform=`translate(${x}px,${y}px)`;say()}
const pt=new Map();let g0=null,tap=0,mvd=0,tx=0,ty=0;const two=()=>{const[a,b]=[...pt.values()];return{x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,d:Math.hypot(a[0]-b[0],a[1]-b[1]),a:Math.atan2(b[1]-a[1],b[0]-a[0])}};
const pan=(dx,dy)=>{const u=2*Math.tan(cam.fov*Math.PI/360)*E.d/Hh,c=Math.cos(E.az),q=Math.sin(E.az),v=Math.min(3,1/Math.max(.3,Math.sin(Math.abs(E.el))));mv(()=>{E.g.x-=dx*u*c+dy*u*q*v;E.g.z-=-dx*u*q+dy*u*c*v;E.g.y=E.g.y*.94+Math.max(HG(E.g.x,E.g.z)+20,0)*.06})};
const hitAt=(x,y)=>{const d=ray(x,y,t3),h=cast(cam.position,d);return h.t>8000?E.g.clone():cam.position.clone().addScaledVector(d,h.t)};
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);pt.set(e.pointerId,[e.clientX,e.clientY-TOP]);if(fly)fly=null;mvd=0;PK&&(PK=null,$('dot').hidden=true,say());if(pt.size===2){g0=two();g0.P=hitAt(g0.x,g0.y)}};
cv.onpointermove=e=>{const p=pt.get(e.pointerId);if(!p)return;const x=e.clientX,y=e.clientY-TOP,dx=x-p[0],dy=y-p[1];p[0]=x;p[1]=y;mvd+=Math.abs(dx)+Math.abs(dy);if(pt.size===1){if(e.buttons===2||e.shiftKey)pan(dx,dy);else mv(()=>{E.az-=dx*.005;E.el+=dy*.004})}else if(pt.size===2){const g=two();zoomAt(g0.P,g0.d/Math.max(10,g.d));pan(g.x-g0.x,g.y-g0.y);mv(()=>{E.az+=an(g.a-g0.a)});g.P=g0.P;g0=g}};
cv.onpointerup=cv.onpointercancel=e=>{const n=pt.size;pt.delete(e.pointerId);if(n===1&&mvd<8&&e.type==='pointerup'){const x=e.clientX,y=e.clientY-TOP,t=performance.now();if(pick){measure(x,y);return}if(t-tap<330&&Math.hypot(x-tx,y-ty)<30){const P=hitAt(x,y),d=Math.max(NS?90:70,E.d*.42);fly={a:{g:E.g.clone(),d:E.d,az:E.az,el:E.el,f:E.f||0},b:{g:P,d,az:E.az,el:Math.max(E.el,.16)},t:0,s:1.4,z:0};hand=1;tap=0}else{tap=t;tx=x;ty=y}}};
cv.oncontextmenu=e=>e.preventDefault();cv.addEventListener('wheel',e=>{e.preventDefault();fly=null;zoomAt(hitAt(e.clientX,e.clientY-TOP),Math.exp(cl(e.deltaY,-120,120)*.0016))},{passive:false});
const press=(el,k)=>{let on=0;const f=()=>{if(!on)return;zoomAt(E.g.clone(),k);requestAnimationFrame(f)};el.onpointerdown=()=>{on=1;fly=null;anchor();f()};el.onpointerup=el.onpointerleave=el.onpointercancel=()=>on=0;el.onclick=e=>{if(!e.detail)zoomAt(E.g.clone(),k**12)}};press($('in'),.975);press($('out'),1.026);
$('fold').onclick=()=>{const m=document.body.classList.toggle('min');$('fold').textContent=m?'조작 펴기 ▴':'조작 접기 ▾';$('fold').setAttribute('aria-expanded',!m)};
/* ── 돌리기 ── */
new ResizeObserver(size).observe($('stage'));
let last=0,acc=0,cnt=0,slow=0;function loop(n){requestAnimationFrame(loop);n/=1000;const dt=Math.min(.1,n-last||.016),raw=n-last;last=n;if(document.hidden)return;
 if(mode==='24시간'&&!pt.size){hold=Math.max(0,hold-dt);if(!hold){const q=solar(SN.d,clk),v=q.alt<-7?16:Math.abs(q.alt)<12?13:34;clk=(clk+dt*v)%1440;dirty=2;if((acc+=dt)>.2){acc=0;say()}}}
 if(mode==='일조'&&SN.play){SN.m+=dt*32;if(SN.m>1180){SN.m=1180;SN.play=false}dirty=2;say()}step(dt);light(dt);draw(n);
 if(raw<.5){slow=slow*.93+raw*.07;if(++cnt>40&&slow>.045&&DPR>.8){DPR=Math.max(.8,DPR*.82);size();cnt=0;slow=.02}}}
DPR=Math.min(devicePixelRatio||1,MOB?1.6:1.5);size();
Object.assign(E,INTRO);light(0);
window.__set=(n,t,c)=>{Object.assign(E,typeof n==='string'?view(n):n);fly=null;mode=t;if(c!=null){clk=c;SN.m=c}dv=[...(TM[t]||[0,0])];light(9);size();draw(20);return R.info.render};window.__E=E;window.__wl=o=>{WL.value=o};window.__m=(x,y)=>{measure(x,y);return PK};
await new Promise(r=>setTimeout(r,30));draw(0);window.__ready=1;$('load').classList.add('off');
if(!window.__hold){setM('밤');go(Object.keys(VW)[0],6.5);requestAnimationFrame(loop)}
