/*COMMON*/
/* 남산서울타워 — 몸통 135.7m, 철탑까지 236.7m, 꼭대기는 해발 479.7m */
{const pr=[[21,0,1],[21,9,2],[22.5,9.6,3],[22.5,10.6,3],[9,10.8,3],[7.2,14,0],[5.6,26,0],[4.9,60,0],[4.7,98,0],[5.4,101,4],[8.2,106,4],[11.2,109.5,2],[11.7,110,1],[11.7,113.6,2],[11.9,114.2,1],[11.7,117.6,2],[11.4,118.4,1],[10.9,121.6,2],[10.2,122.6,2],[7.6,123.4,3],[7.6,126.6,2],[9.3,127.4,1],[9.1,130.6,2],[8.2,131.6,2],[4,132.2,3],[3.4,135.7,2],[0,135.8,2]];
 const g=lathe(pr,56);const m=new T.Mesh(g,mat(`attribute float aK;attribute vec2 aA;varying vec3 w,n;varying float k;varying vec2 a;void main(){w=position;n=normal;k=aK;a=aA;${MV}}`,RAIN+`varying vec3 w,n;varying float k;varying vec2 a;void main(){float K=floor(k+.5);vec3 N=normalize(n),V=normalize(w-uCam);vec3 L=mix(rain(uT*.04-a.y*.0016),vec3(1.,.86,.66),.24),c,al=vec3(.60,.60,.58);float rim=.55+.45*max(dot(N,-V),0.);
  if(K<.5){float up=.42+.75*exp(-max(a.y-14.,0.)*.020)+.35*exp(-abs(a.y-98.)*.05);c=L*up*rim*.46*(.9+.2*ns(vec2(a.x*60.,a.y*.12)));al=vec3(.56,.55,.53)*(.92+.14*ns(vec2(a.x*50.,a.y*.1)));}
  else if(K<1.5){float q=a.x*(a.y<12.?72.:48.),f=abs(fract(q)-.5),fw=fwidth(q);float mu=smoothstep(.42+fw,.42-fw,f);mu=mix(mu,.84,smoothstep(.3,1.,fw));c=mix(vec3(.02),vec3(1.,.74,.44)*(.62+.45*h2(vec2(floor(q),floor(a.y*.25)))),mu);al=mix(vec3(.30),vec3(.06,.085,.11),mu);}
  else if(K<2.5){c=L*.30*rim+vec3(.10,.075,.05)*.6;al=vec3(.70,.70,.69);}
  else if(K<3.5){c=vec3(.035,.026,.018)+L*.08;al=vec3(.18);}
  else{c=L*(.6+.5*max(-N.y,0.))*rim*.62;al=vec3(.62,.62,.60);}
  vec3 cd=vec3(0);if(uD>0.){SH=shd(w,N);cd=lam(al,N);if(K>.5&&K<1.5){vec3 r=reflect(V,N);cd=mix(cd,skyC(normalize(vec3(r.x,abs(r.y)+.05,r.z)),0.)*.7,.45);}}gl_FragColor=out2(c,cd,w);}`));m.frustumCulled=false;sc.add(m);castS(g);
 /* 철탑 — 빨강·하양 */
 const wt=[.34,.32,.29],rd=[.52,.05,.035],bx=(y0,y1,r0,r1,c)=>{const q=[[-1,-1],[1,-1],[1,1],[-1,1]],n=Math.max(1,Math.round((y1-y0)/(r0*2.1+.6)));for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n,A=y0+(y1-y0)*a,Z=y0+(y1-y0)*b,ra=r0+(r1-r0)*a,rb=r0+(r1-r0)*b,P=(k,y,r)=>V(q[k][0]*r,TY+y,q[k][1]*r);for(let k=0;k<4;k++){const j=(k+1)%4;BL.push([P(k,A,ra),P(k,Z,rb),.36,.36,c],[P(k,A,ra),P(j,Z,rb),.2,.2,c],[P(k,Z,rb),P(j,Z,rb),.22,.22,c])}}};
 [[135.7,146,2.5,2.4,rd],[146,157,2.4,2.2,wt],[157,168,2.2,2,rd],[168,179,1.9,1.7,wt],[179,190,1.5,1.35,rd],[190,201,1.3,1.1,wt],[201,212,.9,.8,rd],[212,223,.7,.55,wt],[223,233,.4,.3,rd]].forEach(q=>bx(...q));BL.push([V(0,TY+135,0),V(0,TY+236.7,0),.5,.5,wt]);
 for(const y of[146,168,190])BL.push([V(-3.2,TY+y,0),V(3.2,TY+y,0),6.4,.35,[.10,.09,.08]]);
 lamp(0,TY+237.4,0,4,1,.12,.06,1);lamp(0,TY+190,0,2.6,1,.12,.06,1);lamp(0,TY+146,0,2.4,1,.12,.06,1);
 for(let i=0;i<20;i++){const a=i/20*6.283;lamp(Math.cos(a)*24,TY+11,Math.sin(a)*24,1.3,1,.76,.46)}
 /* 밑에서 쏘아 올리는 빛 */
 const nb=6,pos=[],q=[],id=[],ix=[];for(let i=0;i<nb;i++){const b=pos.length/3,N=20;for(let j=0;j<=N;j++)for(const y of[0,1]){pos.push(j/N*6.28318,y,0);id.push(i)}for(let j=0;j<N;j++){const k=b+j*2;ix.push(k,k+1,k+2,k+2,k+1,k+3)}}
 const bg=new T.BufferGeometry();bg.setAttribute('position',new T.Float32BufferAttribute(pos,3));bg.setAttribute('aI',new T.Float32BufferAttribute(id,1));bg.setIndex(ix);
 beamsM=new T.Mesh(bg,mat(`attribute float aI;varying vec3 w,n;varying float y,i;void main(){float a=aI/6.*6.28318+.35,t=.16+.09*sin(uT*.23+aI*1.7),b=a+.5*sin(uT*.17+aI*2.3);vec3 d=normalize(vec3(cos(b)*t,1.,sin(b)*t)),u=normalize(cross(d,vec3(0.,0.,1.))),v=cross(u,d);y=position.y;i=aI;float r=.6+9.*y;n=u*cos(position.x)+v*sin(position.x);w=vec3(cos(a)*19.,${TY+11}.,sin(a)*19.)+d*y*430.+n*r;${MV}}`,RAIN+`uniform float uZ;varying vec3 w,n;varying float y,i;void main(){float e=abs(dot(normalize(n),normalize(uCam-w)));vec3 c=mix(rain(uT*.04+i*.055),vec3(1.,.92,.80),.30)*pow(e,2.2)*(.115*exp(-y*3.)+.018)*pow(max(1.-y,0.),1.5);gl_FragColor=vec4(c*(1.-smoothstep(.0,.8,uD)),1.);}`,{add:1,side:T.DoubleSide}));beamsM.frustumCulled=false;sc.add(beamsM);
 /* 케이블카 — 아래 정류장에서 정상 아래까지 */
 const a=V(-380,HG(-380,-600)+12,-600),b=V(-88,HG(-88,-136)+9,-136),cb=(o,t)=>{const p=a.clone().lerp(b,t);p.y-=Math.sin(t*3.1416)*9;p.x+=o*.85;p.z-=o*.53;return p};for(const o of[-3,3])for(let i=0;i<14;i++)BL.push([cb(o,i/14),cb(o,(i+1)/14),.14,.14,[.05,.045,.04]]);
 for(const[o,t]of[[-3,.36],[3,.64]]){const p=cb(o,t);BL.push([V(p.x-2.4,p.y-3.6,p.z),V(p.x+2.4,p.y-3.6,p.z),2.8,3,[.95,.62,.30]]);lamp(p.x,p.y-3.4,p.z,2.2,1,.78,.48)}
 for(const p of[a,b])BL.push([V(p.x-9,p.y-7,p.z),V(p.x+9,p.y-7,p.z),13,9,[.30,.20,.11]])}
const VW={'전체':{g:[-60,235,60],d:1180,az:-.80,el:.13},'타워':{g:[0,335,0],d:430,az:-2.3,el:-.02},'소월길':{g:[-300,130,330],d:560,az:-1.0,el:.24},'동네에서':{g:[0,300,0],d:1080,az:-.62,el:-.115},'명동 쪽':{g:[-40,235,20],d:1250,az:-2.55,el:.11},'정상':{g:[0,268,0],d:190,az:2.2,el:.42},'한강 쪽':{g:[-60,190,300],d:1900,az:.35,el:.17},'위에서':{g:[0,220,100],d:2300,az:-.4,el:.95}},INTRO={g:V(-200,120,-400),d:3600,az:-1.5,el:.42},NM='남산타워';
