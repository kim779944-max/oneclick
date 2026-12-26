/* 롯데월드타워 — 555m, 123층. 둥근 네모꼴이 위로 갈수록 가늘어지고 한 줄 틈이 꼭대기까지 이어진다 */
{const CX=16,CZ=6,H0=555,AN=-2.06,NY=74,N=96,hw=y=>36*(1-.72*Math.pow(y/H0,1.9)),pos=[],nor=[],l=[],ix=[],ca=Math.cos(AN),sa=Math.sin(AN),pt=(y,j)=>{const t=j/N*6.28318,c=Math.cos(t),s=Math.sin(t),p=3+1*(1-y/H0),r=hw(y)/Math.pow(Math.pow(Math.abs(c),p)+Math.pow(Math.abs(s),p),1/p);return[c*r,s*r]};
 for(let i=0;i<=NY;i++){const y=H0*i/NY;for(let j=0;j<=N;j++){const[u,v]=pt(y,j),A=pt(y,j-1),B1=pt(y,j+1),b2=pt(Math.min(H0,y+2),j),b0=pt(Math.max(0,y-2),j);let tx=B1[0]-A[0],tz=B1[1]-A[1];const n=V(tz,0,-tx).normalize(),sl=(Math.hypot(b2[0],b2[1])-Math.hypot(b0[0],b0[1]))/4;n.y=-sl;n.normalize();const W=(a,b)=>[a*ca-b*sa,a*sa+b*ca],q=W(u,v),m=W(n.x,n.z);pos.push(CX+q[0],TY+y,CZ+q[1]);nor.push(m[0],n.y,m[1]);l.push(u,y,v);if(i<NY&&j<N){const k=i*(N+1)+j;ix.push(k,k+N+1,k+1,k+1,k+N+1,k+N+2)}}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('aL',new T.Float32BufferAttribute(l,3));g.setIndex(ix);
 const m=new T.Mesh(g,mat(`attribute vec3 aL;varying vec3 w,n,l;void main(){w=position;n=normal;l=aL;${MV}}`,`varying vec3 w,n,l;void main(){vec3 N=normalize(n),V=normalize(w-uCam);bool bk=!gl_FrontFacing;float y=clamp(l.y,.01,554.9),tp=y/555.;
  /* 마주 보는 두 면 가운데의 틈 — 위로 갈수록 벌어진다 */
  float sw=.55+1.1*tp+5.2*pow(smoothstep(.72,1.,tp),1.6),sd=abs(l.z),sg=step(0.,abs(l.x)-abs(l.z));if(sg>.5&&y>498.&&sd<sw)discard;
  bool sx=abs(l.x)>abs(l.z);float u=sx?l.z:l.x;float hu=36.*(1.-.72*pow(tp,1.9));float uu=u/hu*24.;
  vec2 q=vec2(uu/1.6,y/4.4),i=floor(q),f=fract(q);float fw=max(fwidth(q.x),fwidth(q.y)),e=fw+.03,sh=1.-smoothstep(.3,1.1,fw);float id=(sx?3.:7.)+(sx?sign(l.x):sign(l.z));
  float win=smoothstep(.10-e,.10+e,f.x)*smoothstep(.90+e,.90-e,f.x)*smoothstep(.22-e,.22+e,f.y)*smoothstep(.88+e,.88-e,f.y);
  float fl=h2(vec2(i.y,5.)),ob=smoothstep(117.,117.2,i.y)*step(i.y,121.),z=y<170.?.20:y<310.?.13:y<440.?.22:.10;float pr=fl>.90?.72:z;pr=mix(pr,.95,ob);
  float r=h2(vec2(floor(i.x/2.)+id*31.,i.y)),on=step(1.-pr,r),hb=h2(i+id*9.);vec3 lc=mix(vec3(1.,.72,.42),vec3(1.,.93,.82),h2(i*1.3+id));
  vec3 c=vec3(.008,.011,.018)*(.6+.6*max(dot(N,-V),0.));vec3 rr=reflect(V,N);c+=haze(rr)*.35;c+=lc*mix(on*(.26+.95*hb*hb)*win,pr*.17,smoothstep(.5,1.4,fw));
  /* 세로 유리 날개에 얹힌 은은한 빛과 아래에서 올려 비춘 빛 */
  float fn=smoothstep(.12+e,.0,min(f.x,1.-f.x))*min(1.,.25/max(fw,.05));c+=vec3(1.,.74,.44)*(.010+.036*fn)*(.55+1.5*pow(tp,2.5)*(1.-.5*tp)+2.2*exp(-y*.016))*(.45+.75*max(dot(N,normalize(vec3(.6,0.,.8))),0.)+.3);
  /* 틈 가장자리 불빛 줄 */
  float py=fwidth(l.z);if(sg>.5){float ed=abs(sd-sw);c+=vec3(1.,.90,.72)*(.9+.5*tp)*smoothstep(.45+py,.0,ed)*clamp(.8/max(py,.5),.25,1.);if(sd<sw)c=mix(c,vec3(.05,.038,.026)+vec3(1.,.78,.5)*.22*step(.5,fract(y/8.8)),.85);}
  /* 꼭대기 등불 */
  float cr=smoothstep(476.,520.,y);c+=vec3(1.,.80,.54)*cr*(.13+.22*win)*(bk?1.5:1.);c+=vec3(1.,.90,.72)*smoothstep(3.+fwidth(y),1.,555.-y)*.55;
  vec3 cd=vec3(0);if(uD>0.){SH=shd(w,N);if(bk)N=-N;vec3 R2=reflect(V,normalize(N+(vec3(h2(i+1.),h2(i+6.),h2(i+12.))-.5)*.012));vec3 sk=skyC(normalize(vec3(R2.x,abs(R2.y)*.9+.03,R2.z)),1.);sk=mix(vec3(.17,.19,.18)*(1.-.4*uS),sk,smoothstep(-.12,.02,R2.y));float F=.30+.70*pow(1.-max(-dot(V,N),0.),3.);vec3 gl=mix(vec3(.10,.145,.18),sk*vec3(.80,.92,1.),F)+sunC()*pow(max(dot(R2,uSun),0.),120.)*1.4*SH;
   vec3 fr=lam(vec3(.60,.63,.65),N);cd=mix(fr,gl,mix(win*.92+.04,.70,1.-sh));cd=mix(cd,fr,fn*.35);if(sg>.5&&sd<sw)cd*=.38;cd*=.8+.2*smoothstep(0.,60.,y);}
  gl_FragColor=out2(c,cd,w);}`,{side:T.DoubleSide}));m.frustumCulled=false;sc.add(m);castS(g);
 /* 꼭대기 속 뼈대 */
 for(let y=500;y<546;y+=9){const r=hw(y)*.72;for(let k=0;k<4;k++){const a=k*1.5708+AN+.785,b=a+1.5708;BL.push([V(CX+Math.cos(a)*r,TY+y,CZ+Math.sin(a)*r),V(CX+Math.cos(b)*r,TY+y,CZ+Math.sin(b)*r),.6,.6,[.42,.34,.24]])}}
 lamp(CX,TY+557,CZ,5,1,.12,.06,1);for(const y of[300,430])for(const k of[0,1,2,3]){const a=k*1.5708+AN+.785,r=hw(y)*1.2;lamp(CX+Math.cos(a)*r,TY+y,CZ+Math.sin(a)*r,3,1,.12,.06,1)}
 for(let i=0;i<30;i++){const a=i/30*6.283;lamp(CX+Math.cos(a)*52,4,CZ+Math.sin(a)*52,1.6,1,.84,.6)}}
/* 석촌호수 둘레 길 불빛, 호수 안 섬의 놀이기구 불빛 */
for(const P of water.slice(-2)){let c0=[0,0];P.forEach(p=>{c0[0]+=p[0]/P.length;c0[1]+=p[1]/P.length});for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let s=0;s<l;s+=17){const x=a[0]+(b[0]-a[0])*s/l,z=a[1]+(b[1]-a[1])*s/l,d=Math.hypot(x-c0[0],z-c0[1]);lamp(x+(x-c0[0])/d*6,3.6,z+(z-c0[1])/d*6,1.6,1,.76,.44)}}}
{const P=D.isle,b=bbox(P),C=[[1,.55,.25],[1,.30,.45],[.45,.6,1],[.4,.95,.75],[1,.85,.5],[.8,.45,1]];let n=0;while(n<90){const x=b[0]+rnd()*(b[1]-b[0]),z=b[2]+rnd()*(b[3]-b[2]);if(!inP(x,z,P))continue;lamp(x,3+rnd()*13,z,1.5+rnd()*.8,...C[n%6]);n++}}
/* 올림픽대교 주탑과 줄 */
{const A=V(-60,0,-2590),Bb=V(330,0,-2110),M=A.clone().lerp(Bb,.5),u=Bb.clone().sub(A).normalize(),s=V(-u.z,0,u.x),wt=[.50,.42,.30];for(const a of[-1,1])for(const b of[-1,1])BL.push([M.clone().addScaledVector(s,a*17).addScaledVector(u,b*13).setY(-1),M.clone().addScaledVector(s,a*3).addScaledVector(u,b*3).setY(80),3.4,3.4,wt]);BL.push([M.clone().setY(76),M.clone().setY(90),6,6,[.8,.5,.22]]);for(const a of[-1,1])for(const b of[-1,1])for(let i=1;i<=9;i++)BL.push([M.clone().setY(80-i*1.5),M.clone().addScaledVector(s,a*14).addScaledVector(u,b*(20+i*14)).setY(15),.35,.35,[.55,.42,.22]]);lamp(M.x,92,M.z,4,1,.12,.06,1)}
const VW={'전체':{g:[-20,205,60],d:1120,az:.42,el:.10},'석촌호수':{g:[30,262,30],d:930,az:.98,el:.03},'호수 앞':{g:[16,212,6],d:709.3,az:-0.5334,el:-0.2858,f:[10,20]},'꼭대기':{g:[16,485,6],d:270,az:.35,el:.12},'올려다보기':{g:[16,250,6],d:430,az:.75,el:-.44},'한강 쪽':{g:[0,200,-100],d:2050,az:2.75,el:.12},'잠실 전체':{g:[0,120,60],d:2150,az:-.75,el:.34},'위에서':{g:[0,150,150],d:1500,az:.3,el:1.0}},INTRO={g:V(0,80,-600),d:3700,az:1.6,el:.40},NM='롯데월드타워';
