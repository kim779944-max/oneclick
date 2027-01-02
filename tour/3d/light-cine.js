/* 820 — 롯데타워 한강 야경판(cine.html 전용). light-lab.js 를 바탕으로 만들었고 본판·시험판은 건드리지 않는다. 건물·길은 실제 자료, 불빛은 연출
   821(시야, 2027-01-02): 움직일 때 불빛 층이 3D와 따로 놀던 것 고침 — 3D를 그린 바로 그 순간 같은 시점으로 불빛·물빛·차를 그린다. 다리 불빛은 실제 상판 높이에 맞춘다
   823(시야, 2027-01-02): 시작 자리를 북쪽 강변(강변북로)으로 옮김. AI 영상으로 시작해 타워가 겹치는 순간 아래에서 위로 실제 3D가 차오른다 */
/* 075 — 고정밀 3D(브이월드) 위에 얹는 야경·노을·일조. 건물·땅은 브이월드가 그린 그대로 두고, 화면 깊이로 벽을 찾아 창 불빛만 더한다.
   브이월드 자료는 저장하거나 꺼내지 않는다. 출처는 명소 화면에서 버튼판 맨 아래에 작은 글씨로 남긴다. */
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search), LAT = +Q.get('lat'), LON = +Q.get('lon'), C, v, s, NS, mode = 'day', T = 840, LIT = 1, lit = null, tv = null, LO = null, AS = null, AR = null, AR0 = null, DBG = 0, LF = 0, LZ = 0, LT = 0, FAR0 = 0, roads = null, baseLight, K = 0, KT = 0, G = 0, play = 0, zmin = 5, zmax = 14, g0 = 0, inv = null, gv = null, top = window === parent, mob = innerWidth < 760;
  /* 한강 가운데. 그리는 범위와 길·가로등은 여기를 중심으로 잡는다 */
  var CC = [37.5225, 127.0850], RL = mob ? 2900 : 3500, wh = 6.4, RD = 0;
  /* 금빛 유리로 이름난 건물만 따로 물들인다 [위도, 경도, 반경m] */
  var GOLD = [[37.5198, 126.9402, 46]];
  var FS = `
uniform sampler2D colorTexture;uniform highp sampler2D depthTexture;varying vec2 v_textureCoordinates;
uniform mat4 toL;uniform vec4 cam;uniform vec2 px;uniform vec4 kk;uniform vec4 gold;uniform vec4 twr;uniform float hue;uniform vec2 ql;uniform vec4 lot;uniform vec4 ctr;uniform vec4 gvm;uniform float lf;uniform float dbg;uniform float wz;uniform vec4 sn;uniform vec4 mo;
float hs(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
/* cam.z>0 로그 깊이, cam.z<0 보통 깊이(로그 깊이를 못 쓰는 폰) */
float zd(vec2 uv){float d=texture2D(depthTexture,uv).r;if(cam.z<0.){float n=-cam.z;return n*cam.w/(cam.w-d*(cam.w-n));}return exp2(d*log2(cam.w-cam.z+1.))-1.+cam.z;}
vec3 eye(vec2 uv){float z=zd(uv);return vec3((uv*2.-1.)*cam.xy*z,-z);}
vec3 sky(float y){return mix(mix(vec3(.072,.112,.215),vec3(.010,.028,.092),1.-exp(-y*6.))+vec3(.030,.024,.022)*exp(-y*34.),mix(vec3(.98,.50,.24),vec3(.17,.20,.40),smoothstep(0.,.55,y)),kk.y);}
/* 흐르는 색 */
vec3 rain(float h){vec3 k=.5+.5*cos(6.28318*(h+vec3(0.,.33,.67)));return mix(vec3(dot(k,vec3(.33))),k,1.15)*1.05;}
/* 타워 발밑에서 하늘로 쏘아 올리는 빛줄기 */
vec3 beams(vec3 o,vec3 d,float tm){vec3 s=vec3(0.);if(twr.z<20.||twr.z>30.||ql.x<.5)return s;
vec2 dh=d.xy,oh=twr.xy-o.xy;float dl=max(length(dh),1e-4),al=dot(oh,dh)/dl,off=abs(oh.x*dh.y-oh.y*dh.x)/dl;if(dl>.3&&(al<-150.||off>150.))return s;
for(int i=0;i<6;i++){if(float(i)>=ql.x)break;float a=float(i)*6.28318/ql.x+hue*.05,tl=.16+.10*sin(hue*.23+float(i)*1.9);vec3 b=vec3(twr.xy+vec2(cos(a),sin(a))*24.,twr.w),u=normalize(vec3(cos(a)*tl,sin(a)*tl,1.)),w=o-b;
float k=dot(d,u),dw=dot(d,w),uw=dot(u,w),den=max(1.-k*k,.02),tr=(k*uw-dw)/den,l=(uw-k*dw)/den;
if(l<0.||l>420.||tr<0.||tr>tm)continue;float oc=smoothstep(0.,30.,tm-tr);float wd=2.2+l*.028,ds=length(w+d*tr-u*l);
s+=oc*rain(hue*.055+float(i)/ql.x)*exp(-ds*ds/(wd*wd))*(1.-l/420.)*(1.-l/420.)*mix(1.,.45,smoothstep(0.,120.,l));}
return s*.42;}
/* 681: 구름 낀 노을. sn=해 방향(w=구름 켬), mo=달 방향(w=달빛 세기). 해·달 자리와 달 모양은 계산값, 구름과 색은 연출 */
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(vec3(i,1.)),hs(vec3(i+vec2(1.,0.),1.)),f.x),mix(hs(vec3(i+vec2(0.,1.),1.)),hs(vec3(i+vec2(1.,1.),1.)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<OCT;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s+a*.5;}
float fs(vec2 p){float a=.5,s=0.;for(int i=0;i<OCT;i++){s+=a*n2(p);p=p*2.03+vec2(7.3,3.1);a*=.5;}return s+a*.5;}
float band(vec2 d,float y){if(y>.13)return 0.;vec2 k=vec2(3.4,30.);float w=smoothstep(.35,.65,d.x*d.x),a=0.,b=0.;y+=(n2(vec2(d.x*4.+d.y*3.,y*9.))-.5)*.012;if(w>.001)a=fs(vec2(d.y*k.x+hue*.004+5.,y*k.y));if(w<.999)b=fs(vec2(d.x*k.x-hue*.004+21.,y*k.y));
return smoothstep(.385,.54,mix(b,a,w))*smoothstep(.002,.016,y)*smoothstep(.125,.045,y);}
vec2 high(vec3 r){float y=max(r.z,0.);vec2 q=r.xy/(y+.085);q=vec2(dot(q,vec2(-.88,-.47)),dot(q,vec2(-.47,.88)));q*=vec2(1.35,.60);q+=vec2(hue*.006,hue*.002);float w=fb(q*.55+7.),f=fb(q+w*1.5),f2=fb(q+w*1.5+vec2(.16,.0)),pf=fb(q*3.1+w*2.2+f*2.),dn=f*.80+pf*.20;return vec2(smoothstep(.385,.60,dn)*smoothstep(.012,.055,y),clamp((f-f2)*5.2+(pf-.48)*1.1+.36,0.,1.));}
/* 구름 없는 바탕 하늘(먼 땅이 녹아드는 색으로도 쓴다) */
vec3 skb(vec3 r){float y=max(r.z,0.);vec2 d=normalize(r.xy+1e-5),S=normalize(sn.xy);float s=dot(d,S),sp=max(s,0.),g=pow(sp,5.),W=smoothstep(-.10,.01,sn.z);
vec3 du=mix(mix(vec3(.86,.33,.17),vec3(.98,.52,.24),W),vec3(.52,.27,.37),smoothstep(0.,.12,y));du=mix(du,vec3(.15,.18,.37),smoothstep(.06,.34,y));
vec3 op=mix(vec3(.40,.31,.44),vec3(.17,.21,.40),smoothstep(.0,.16,y));op=mix(vec3(.24,.24,.38),op,smoothstep(.0,.05,y));du=mix(op,du,smoothstep(-.25,.85,s));
du+=vec3(1.,.50,.16)*g*exp(-y*12.)*.55*(.45+.55*W)+vec3(1.,.78,.40)*pow(sp,90.)*exp(-y*24.)*.45*W;
return mix(mix(vec3(.085,.095,.185),vec3(.028,.042,.105),smoothstep(0.,.30,y))+vec3(.150,.085,.050)*exp(-y*20.),du,kk.y);}
vec3 skc(vec3 r){r=normalize(r);float y=max(r.z,0.);vec2 d=normalize(r.xy+1e-5);vec3 M=normalize(mo.xyz),U=normalize(sn.xyz);float sp=max(dot(d,normalize(sn.xy)),0.),g=pow(sp,5.),D=kk.y,cs=max(dot(r,U),0.),cm=max(dot(r,M),0.),ML=mo.w,W=smoothstep(-.10,.01,sn.z);vec3 b=skb(r);
b+=vec3(1.,.72,.34)*(pow(cs,1400.)*.8+pow(cs,160.)*.28)*W;b=mix(b,vec3(1.25,1.08,.74),smoothstep(.999880,.999905,cs)*step(-.02,sn.z));
if(cm>.9&&ML>.001){vec3 X=normalize(cross(vec3(0.,0.,1.),M)),Y=cross(M,X);vec2 u=vec2(dot(r,X),dot(r,Y))/.0138;float q=length(u);b+=mix(vec3(1.,.70,.42),vec3(.80,.86,1.),smoothstep(.03,.17,mo.z))*(pow(cm,2600.)*.38+pow(cm,220.)*.13)*ML;
if(q<1.1){vec3 N=X*u.x+Y*u.y-M*sqrt(max(1.-q*q,0.));float ph=smoothstep(-.06,.10,dot(N,U)),mr=smoothstep(.42,.62,fb(u*1.15+vec2(4.2,9.4)))*.42;vec3 mc=mix(vec3(1.,.74,.46),vec3(1.,.95,.86),smoothstep(.02,.15,mo.z))*(1.06-mr)*(1.-.18*q*q);b=mix(b,mc,smoothstep(1.03,.95,q)*ph*mix(.92,.55,D));}}
vec2 h=high(r);float bd=band(d,y),hc=h.x,rim=h.y,br=bd>.001?clamp((band(d,y+.006)-band(d,y-.004))*.5+.5,0.,1.):.5;
float lit=clamp(.16+1.05*pow(sp,3.2)*exp(-y*1.5)*(.42+.58*W)+.30*rim*sp,0.,1.);
vec3 hcA=mix(vec3(.25,.18,.31),mix(vec3(.62,.17,.20),vec3(1.,.60,.27),rim),lit),bnA=mix(vec3(.22,.17,.27),mix(vec3(.50,.19,.18),vec3(1.,.56,.26),1.-br),lit);
vec3 nA=mix(vec3(.050,.055,.095),vec3(.135,.095,.10),exp(-y*10.)),ml=vec3(.55,.60,.72)*ML*pow(cm,26.)*.42;
vec3 lin=vec3(1.,.80,.46)*W*pow(cs,300.)*.9+vec3(.75,.80,.92)*ML*pow(cm,500.)*.5;
b=mix(b,mix(nA+ml*rim,hcA,D)+lin*hc*(1.-hc)*3.,hc*mix(.66,.90,D));return mix(b,mix(nA*.85+ml*.5,bnA,D)+lin*bd*(1.-bd)*3.4,bd*mix(.80,.93,D));}
vec3 skr(vec3 r){return sn.w>.5?skc(r):sky(max(r.z,0.));}
vec3 shade(vec2 uv,out vec3 e,out vec3 p,out float wall,out vec3 c){
c=texture2D(colorTexture,uv).rgb;float L=dot(c,vec3(.3,.59,.11));
e=eye(uv);vec3 r=eye(uv+vec2(px.x,0.)),l=eye(uv-vec2(px.x,0.)),t=eye(uv+vec2(0.,px.y)),b=eye(uv-vec2(0.,px.y));
vec3 dx=abs(r.z-e.z)<abs(e.z-l.z)?r-e:e-l,dy=abs(t.z-e.z)<abs(e.z-b.z)?t-e:e-b;
vec3 n=normalize(mat3(toL)*cross(dx,dy));p=(toL*vec4(e,1.)).xyz;float dist=-e.z,D=kk.y;
wall=smoothstep(.45,.25,abs(n.z))*step(kk.z,p.z)*step(dist,9000.);
vec3 col=mix(mix(c*vec3(.085,.112,.165)+vec3(.006,.011,.022),c*vec3(.070,.086,.128)+vec3(.010,.015,.028)+vec3(.060,.034,.014)*exp(-max(p.z-kk.z,0.)*.075),wall),c*vec3(.78,.55,.50)+vec3(.06,.028,.025),D);
float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),grey=(1.-smoothstep(.03,.15,mx-mn))*smoothstep(.2,.5,L)*(1.-wall);
float N=1.-D*.30;
col+=grey*vec3(.085,.046,.018)*step(p.z,gold.w)*N*smoothstep(7000.,900.,dist);
float fw=dist*px.y*2.*cam.y;
float lv=exp2(max(0.,floor(log2(fw*2.6/13.)+.5))),cs=13.*lv;vec2 q2=p.xy/cs,i2=floor(q2),f2=fract(q2)-.5;float h3=hs(vec3(i2,5.));
col+=step(.62,h3)*smoothstep(.24,.05,length(f2+vec2(fract(h3*37.)-.5,fract(h3*71.)-.5)*.52))*grey*smoothstep(700.,1600.,dist)*smoothstep(26000.,5000.,dist)*mix(vec3(1.,.62,.28),vec3(1.,.9,.74),fract(h3*9.))*.70*N;
float a=floor(atan(n.y,n.x)/.1745+.5)*.1745;float u=dot(p.xy,vec2(-sin(a),cos(a)));
float tw=step(distance(p.xy,twr.xy),twr.z)*step(twr.w,p.z);
vec2 ad=p.xy-gvm.xy,au2=vec2(dot(ad,vec2(-.772,-.636)),dot(ad,vec2(.636,-.772)));float ay=p.z-gvm.z,gsm=gvm.w*step(abs(au2.x),77.)*step(abs(au2.y),53.)*step(2.5,ay);
float lr=distance(p.xy,lot.xy),lo=step(lr,lot.z)*step(lot.w,p.z);
float au=step(distance(p.xy,gold.xy),gold.z)*step(kk.z+6.,p.z);
float sc=exp2(max(0.,floor(log2(fw/1.5)+.5)));vec2 g=vec2(u/mix(3.2,2.4,au),p.z/mix(3.1,3.7,au))/sc,f=fract(g),id=floor(g);
float cr=.82;
float win=smoothstep(.14,.24,f.x)*smoothstep(.86,.76,f.x)*smoothstep(.2,.3,f.y)*smoothstep(.85,.75,f.y);
vec3 q=vec3(id,a*7.+sc);float h=hs(q),h2=hs(q+17.3),blk=hs(vec3(floor(p.xy/60.),3.));
float cool=step(.70,hs(vec3(floor(p.xy/110.),11.)));float on=step(1.-mix(.13+.34*blk*blk,.82,au)*mix(kk.w,1.,au*.6),h);on=max(on,step(.90,hs(vec3(id.y,a*3.,floor(blk*50.))))*step(.30,h)*cool*(1.-au));
vec3 lc=mix(mix(vec3(1.,.66,.32),vec3(1.,.88,.68),h2),vec3(.80,.90,1.),max(step(.90,hs(q+5.1)),cool*.85)*(1.-au));lc=mix(lc,vec3(1.,.64,.25),au*.7);
col+=wall*lc*mix(mix(.022,.44,au)*kk.w,win*on*mix(.42+1.35*h2*h2*h2,.65+.85*h2,au),cr)*mix(1.,1.2,au)*N*(1.-tw)*(1.-lo)*(1.-.72*gsm);
/* 63빌딩: 금빛 유리 몸체에 도는 빛 */
col+=wall*au*N*(vec3(1.,.60,.20)*(.12+.12*smoothstep(-1.,1.,dot(n.xy,vec2(.6,.8))))*(.75+.6*exp(-max(p.z,0.)*.012))+vec3(1.,.73,.32)*win*step(.30,h)*.24);
if(lo>.5){float y=p.z-lot.w+4.,tp=clamp(y/555.,0.,1.),sd=smoothstep(.75,.3,abs(n.z)),s2=exp2(max(0.,floor(log2(fw/1.1)+.5))),fx=abs(fract(u/(3.*s2))-.5),fin=smoothstep(.30,.5,fx);
float top=smoothstep(.86,.985,tp),lit=step(.86,hs(vec3(floor(p.z/3.9/sc),7.,sc)))*.45;
col=mix(col,vec3(L*.16)+vec3(.030,.026,.030),sd);
vec3 bw=vec3(1.,.94,.86)*(.300+.34*fin)*(.62+.55*exp(-y*.012)+.75*tp*tp)*(.62+.38*smoothstep(-1.,1.,dot(n.xy,normalize(vec2(-.5,.85)))));
vec3 wl=mix(vec3(1.,.74,.48),vec3(1.,.92,.82),h2)*win*(step(.80,h)*(.45+.55*h2)+lit*.7);
col+=N*sd*(bw+wl*.70+vec3(1.,.95,.88)*top*(.75+.30*fin))+N*(1.-sd)*top*vec3(.5,.42,.32);}
if(gsm>.5){float ar=length(au2),dome=step(ar,36.)*step(42.6,ay),side=smoothstep(.85,.35,abs(n.z));vec3 wm=vec3(1.,.77,.49);
float body=1.-dome,up1=exp(-max(ay-3.,0.)*.036),pil=max(smoothstep(39.5,41.,abs(au2.y)),smoothstep(63.,65.,abs(au2.x)))*step(ay,38.5);
/* 지붕·단의 푸른 기운을 빼고, 기둥은 밑에서 올려 비추고, 안쪽 벽은 옅게, 처마는 한 줄로 */
col=mix(col,vec3(L)*vec3(.19,.165,.15)+vec3(.018,.014,.013),N*(1.-side)*body);
col+=N*body*side*wm*((.13+.62*pil)*up1+.045)*(L*.5+.5)*step(ay,38.5);
col+=N*body*wm*side*.24*step(38.5,ay)*step(ay,43.);
col+=N*body*(1.-side)*step(36.,ay)*wm*.16*exp(-max(ar-34.,0.)*.085);
/* 돔: 아래 테는 따뜻하게, 위로 갈수록 옅은 청록 */
float dr=step(ay,49.8),dh=clamp((ay-49.8)/23.,0.,1.);
vec3 dc=mix(vec3(.86,.88,.68),vec3(.36,.70,.63),smoothstep(0.,.5,dh))*(.50*exp(-dh*1.7)+.20);
col=mix(col,mix(vec3(L)*vec3(.12,.17,.16)+dc*(.62+.38*L),wm*(.26+.20*exp(-max(ay-43.,0.)*.3)),dr*side),dome*N);}
col+=wall*(1.-au)*(1.-lo)*(1.-gsm)*(1.-tw)*mix(c*vec3(.020,.024,.034),c*vec3(.20,.15,.13)+vec3(.045,.028,.022),D);
if(lo>.5)col+=D*smoothstep(.75,.3,abs(n.z))*(c*vec3(.60,.46,.40)+vec3(.13,.070,.045));
float hill=step(twr.z,30.)*step(20.,twr.z)*smoothstep(1100.,650.,distance(p.xy,twr.xy))*smoothstep(twr.w-150.,twr.w-95.,p.z);
if(hill>0.&&tw<.5){float near=smoothstep(260.,60.,distance(p.xy,twr.xy)),st=(1.-smoothstep(.05,.17,mx-mn))*smoothstep(.16,.42,L);
col+=hill*N*mix(1.,.40,smoothstep(twr.w+6.,twr.w+16.,p.z))*(st*vec3(.52,.33,.15)*(.55+.75*near)+(1.-smoothstep(.75,.3,abs(n.z)))*near*vec3(.10,.065,.032)+smoothstep(.75,.3,abs(n.z))*near*vec3(.24,.15,.07));}
if(tw>.5){float y=p.z-twr.w+6.,sd=smoothstep(.75,.3,abs(n.z));vec3 tc=rain(hue*.055-y*.0036);
float pod=smoothstep(104.,108.,y)*smoothstep(152.,147.,y),top=smoothstep(149.,154.,y),low=smoothstep(26.,18.,y);
vec3 wn=mix(vec3(1.,.70,.36),vec3(1.,.90,.72),h2)*(.25+.75*win)*step(.25,h);
vec3 an=mix(vec3(.85,.88,1.)*.75,vec3(1.,.16,.10)*1.1,step(.62,fract(y/19.)));
vec3 fl=tc*(L*.7+.30)*(.34+.95*exp(-max(y-18.,0.)/42.)+.30*smoothstep(.80,1.,sin(y*.075-hue*1.7)));
col+=N*(sd*mix(mix(fl,wn*.85+tc*.16,pod),wn*.7,low)*(1.-top)+top*an*(L*.6+.35));}
if(sn.w>.5){float SL=smoothstep(-.012,.045,sn.z)*.72;vec3 S3=normalize(vec3(sn.xy,max(sn.z,.03)));col*=mix(1.,.94,D);col+=max(dot(n,S3),0.)*c*vec3(1.05,.55,.24)*SL*.85*(1.-au*.5);col+=max(dot(n,normalize(mo.xyz)),0.)*c*vec3(.13,.16,.23)*mo.w*(1.-D*.7);
float vs=max(dot(normalize(p.xy-(toL*vec4(0.,0.,0.,1.)).xy),normalize(sn.xy)),0.);col=mix(col,mix(vec3(.115,.10,.15),mix(vec3(.27,.23,.34),mix(vec3(.62,.30,.22),vec3(.86,.48,.27),SL),pow(vs,3.)),D),(1.-exp(-max(dist-1500.,0.)/14000.))*.72);}
else col=mix(col,sky(.03),(1.-exp(-max(dist-1800.,0.)/9000.))*.72);
return col;}
/* 폰: 먼 곳은 안개처럼 흐려지며 끊긴다(cam.w = 그리는 끝) */
/* 낮·일조: 밝은 곳은 두고 그늘 쪽만 들어 올린다 */
vec3 lift(vec3 q){float a=dot(q,vec3(.3,.59,.11)),b=pow(a,mix(1.,.62,lf));return mix(q,mix(vec3(b)*vec3(.98,.99,1.03),min(q*(b/max(a,.006)),vec3(1.)),mix(.80,.60,smoothstep(.02,.22,q.b-max(q.r,q.g*.92)))),step(.001,lf));}
/* 명소 둘레만 그릴 때: 땅이 끝나는 곳을 지평선으로 삼아 하늘을 그만큼 내린다 */
float low(){vec3 o=(toL*vec4(0.,0.,0.,1.)).xyz;return max(o.z,0.)/length(vec2(o.z,length(o.xy-ctr.xy)+ctr.w*.86));}
vec3 mist(vec3 r,float cl){float y=max(r.z+low(),0.);vec3 q=normalize(vec3(r.xy,y));return mix(mix(vec3(.80,.89,.92),vec3(.36,.58,.79),smoothstep(0.,.42,y)),sn.w>.5?(cl>.5&&kk.x>.001?skc(q):skb(q)):sky(y),kk.x);}
float far(vec3 p){float d=length(p.xy-ctr.xy),f=clamp((d+max(p.z-45.,0.)*1.5*smoothstep(ctr.z-150.,ctr.z+250.,d)-ctr.z)/(ctr.w-ctr.z),0.,1.);f=1.-f*f*(3.-2.*f);return 1.-f*f;}
vec3 haze(vec3 q,float z,vec3 p,vec3 e){if(ctr.w<1e5){float fa=far(p);return fa<.004?q:mix(q,mist(mat3(toL)*normalize(e),1.),fa);}if(cam.w>19000.)return q;return mix(q,mix(vec3(.80,.89,.92),sky(0.),kk.x),smoothstep(.45,.96,z/cam.w));}
/* 낮·노을의 63빌딩: 거뭇한 사진 색을 하늘이 비치는 금빛 유리로. 땅과 지붕은 건드리지 않는다 */
vec3 day(vec3 c,vec3 p){vec3 o=lift(c);float au=step(distance(p.xy,gold.xy),gold.z)*step(kk.z+6.,p.z);if(au<.5)return o;
vec2 uv=v_textureCoordinates;vec3 e=eye(uv),r=eye(uv+vec2(px.x,0.)),q=eye(uv-vec2(px.x,0.)),t=eye(uv+vec2(0.,px.y)),b=eye(uv-vec2(0.,px.y));
vec3 dx=abs(r.z-e.z)<abs(e.z-q.z)?r-e:e-q,dy=abs(t.z-e.z)<abs(e.z-b.z)?t-e:e-b,n=normalize(mat3(toL)*cross(dx,dy)),V=normalize(mat3(toL)*e);if(dot(n,V)>0.)n=-n;if(p.z<kk.z+45.&&distance(p.xy,gold.xy)>43.)return o;
float wl=smoothstep(.55,.30,abs(n.z));if(wl<.01)return o;float h=clamp((p.z-kk.z)/245.,0.,1.),l=pow(clamp(dot(c,vec3(.3,.59,.11)),0.,1.),.6),f=max(dot(normalize(n.xy+1e-4),vec2(.97,.24)),0.);
vec3 R=reflect(V,normalize(vec3(n.xy,0.)));float up=clamp(R.z+.18+h*.42,0.,1.);
vec3 g=mix(vec3(.17,.105,.042),vec3(.90,.62,.235),clamp(.10+.66*f+.34*l,0.,1.));
float sk=smoothstep(-.30,.60,sin(p.z*.026+dot(p.xy,vec2(.09,-.07))+1.0)+.45*sin(p.z*.071-dot(p.xy,vec2(.05,.11))));
vec3 rs=mix(vec3(1.,.88,.58),vec3(.92,.86,.70),smoothstep(.10,.55,up));g=mix(g,rs*mix(.60,1.05,f),(.05+.42*sk)*mix(.45,1.,h));
g+=vec3(1.,.80,.38)*pow(f,3.)*exp(-pow((h-.62)*4.,2.))*.20;
float a=atan(n.y,n.x),u=dot(p.xy,vec2(-sin(a),cos(a))),nr=smoothstep(1100.,420.,length(e));
g*=1.-nr*.13*smoothstep(.28,.44,abs(fract((p.z-kk.z)/3.7)-.5));g*=1.-nr*.07*smoothstep(.34,.47,abs(fract(u/3.)-.5));
g*=.97+.06*hs(vec3(floor((p.z-kk.z)/3.7),floor(u/3.),3.));
return mix(o,g,wl*smoothstep(8.,14.,p.z-kk.z));}
void main(){vec2 uv=v_textureCoordinates;if(dbg>.5){float dz=texture2D(depthTexture,uv).r>=1.?1.:clamp(log(max(length(eye(uv)),41.)/40.)/4.6,0.,.985);vec3 c=texture2D(colorTexture,uv).rgb,p=(toL*vec4(eye(uv),1.)).xyz;float w=0.,L=dot(c,vec3(.3,.59,.11));gl_FragColor=vec4(dz,(dz<1.&&(w<.1&&L<.45&&p.z+dot(p.xy,p.xy)/12742000.<wz))?1.:0.,0.,1.);return;}vec3 e,p,c,c0=texture2D(colorTexture,uv).rgb;float w;
float lk=clamp(min(c0.r,c0.b)-c0.g,0.,1.);if(lk>.30&&abs(c0.r-c0.b)<.12&&(ctr.w>1e5||texture2D(depthTexture,uv).r<1.)){e=eye(uv);p=(toL*vec4(e,1.)).xyz;c=mix(vec3(.10,.085,.075),mix(vec3(.105,.066,.036),vec3(.95,.70,.40)*(1.-kk.y*.12),smoothstep(.55,.95,lk)),kk.x);gl_FragColor=vec4(ctr.w<1e5&&texture2D(depthTexture,uv).r<1.?haze(c,-e.z,p,e):c,1.);return;}
if(texture2D(depthTexture,uv).r>=1.){vec3 rd=mat3(toL)*normalize(vec3((uv*2.-1.)*cam.xy,-1.));if(cam.w<19000.)c0=mix(vec3(.80,.89,.92),vec3(.36,.58,.79),smoothstep(0.,.42,rd.z));if(ctr.w<1e5){gl_FragColor=vec4(mist(rd,1.)+beams((toL*vec4(0.,0.,0.,1.)).xyz,normalize(rd),1e6)*(1.-.5*kk.y)*kk.x,1.);return;}gl_FragColor=vec4(mix(c0,skr(rd)+beams((toL*vec4(0.,0.,0.,1.)).xyz,normalize(rd),1e6)*(1.-.5*kk.y),kk.x),1.);return;}
if(kk.x<=0.){e=eye(uv);gl_FragColor=vec4(haze(day(c0,(toL*vec4(e,1.)).xyz),-e.z,(toL*vec4(e,1.)).xyz,e),1.);return;}
vec3 col=shade(uv,e,p,w,c);float L=dot(c,vec3(.3,.59,.11));
if(ql.y>1.&&(w<.1&&L<.45&&p.z+dot(p.xy,p.xy)/12742000.<wz)){
vec3 up=normalize(vec3(toL[0].z,toL[1].z,toL[2].z)),V=normalize(e);
vec2 rp=vec2(hs(vec3(floor(p.xy*vec2(.5,.5)),1.)),hs(vec3(floor(p.xy*.5),2.)))-.5;
vec3 fwd=normalize(V-up*dot(V,up));vec3 up2=normalize(up+rp.x*cross(fwd,up)*.006+(rp.y+.10*sin(p.x*.21+p.y*.33+hue*1.1))*fwd*.045);vec3 R=reflect(V,up2);
vec3 rl=skr(mat3(toL)*R);float t=5.,fr=.18+.62*pow(1.-max(dot(-V,up),0.),3.);
for(int i=0;i<30;i++){if(float(i)>=ql.y)break;vec3 s=e+R*t;if(s.z>-1.)break;vec2 su=s.xy/(-s.z)/cam.xy*.5+.5;if(su.x<0.||su.x>1.||su.y>1.||su.y<0.)break;
float z=zd(su);if(-s.z>z+1.&&-s.z<z+6.+t*.30){vec3 a1,a2,a4;float a3;rl=shade(su,a1,a2,a3,a4);break;}t*=(ql.y>20.?1.21:1.42);}
col=mix(vec3(.014,.028,.062),rl*1.25,fr);}
gl_FragColor=vec4(haze(mix(day(c0,p),col,kk.x),-e.z,p,e)+beams((toL*vec4(0.,0.,0.,1.)).xyz,normalize(mat3(toL)*e),length(e))*(1.-.5*kk.y)*kk.x,1.);}`;
  var css = document.createElement('style');
  css.textContent = 'html.see #lt,html.see .dt-api-map--tool,html.lm .dt-api-map--tool,html.see #lz,html:not(.lm) #lz,html:not(.ctl) #lz,html.see #lo,html:not(.lm) #lo,html.lm #footer3d{display:none!important}#lc{font:400 10px/1.2 "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#b9c7db;opacity:.7;text-align:right;padding:2px 2px 0}#lz{position:absolute;right:10px;bottom:calc(var(--lb,0px) + 64px);z-index:49;display:grid;grid-template-columns:46px 46px;gap:8px;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}#lo{position:absolute;right:10px;bottom:calc(var(--lb,0px) + 10px);z-index:49;width:46px;height:46px;border:1px solid #22324e;border-radius:12px;background:#0b1526a6;color:#e9effb;font:700 12px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;cursor:pointer;touch-action:manipulation;padding:0}html.ctl #lo{border-color:#ff6b00;color:#ffa347}#lz button{width:46px;height:46px;border:1px solid #22324e;border-radius:12px;background:#0b1526c4;color:#e9effb;font:700 20px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;cursor:pointer;touch-action:manipulation;padding:0}#lz #l0,#lz #lq{font-size:12px;line-height:1.35}#lz #lu,#lz #ld{font-size:15px}#lz #lq{font-size:11px;line-height:1.22}#lq span{display:block;opacity:.42}#lq span.on{opacity:1;color:#ffa347}#lz #lq:active span{color:#fff}#lz button:active{background:#ff6b00}#lw{position:absolute;left:10px;bottom:46px;z-index:51;min-height:44px;padding:0 16px;border:1px solid #22324e;border-radius:22px;background:#0b1526b8;color:#e9effb;font:600 13px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;cursor:pointer}html:not(.see) #lw{display:none}' + '#vmap{bottom:var(--lb,0px)!important;height:auto!important}html,body{touch-action:none;overscroll-behavior:none}#lt{touch-action:manipulation;position:absolute;left:0;right:0;bottom:0;z-index:50;background:#0f1c30;border-top:1px solid #22324e;color:#e9effb;font:600 13px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;padding:6px 8px;box-sizing:border-box}' +
    '#lt .r{display:flex;gap:6px;align-items:center}#lt .r+.r{margin-top:6px}#lt button[data-m=auto]{flex:1.5}#lt button{flex:1;min-width:0;min-height:38px;border:1px solid #22324e;border-radius:9px;background:#0b1526;color:#e9effb;font:inherit;cursor:pointer;white-space:nowrap;padding:0 4px}#lt button[aria-pressed=true]{background:#ff6b00;border-color:#ff6b00;color:#fff}#lt button:focus-visible,#lt input:focus-visible{outline:2px solid #ffa347}' +
    '#lt input{flex:1;min-width:0;accent-color:#ff6b00;height:34px}#lt b{min-width:44px;text-align:center;font-size:15px}#lt small{color:#b9c7db;font-weight:500;line-height:1.45}#lt .x{flex:0 0 62px}#lt [hidden]{display:none!important}';
  document.head.appendChild(css);
  var bar = document.createElement('div'); bar.id = 'lt';
  bar.innerHTML = '<div class="r"><button id="ri" style="flex:1.25">🎬 영상부터</button><button id="rd" style="flex:1.15">▶ 날아가기</button><button id="r0">처음 자리</button><button class="x" id="lv" style="flex-basis:60px" aria-label="버튼 접고 감상하기">접기</button></div>' +
    '<div hidden><div class="r" id="ls" hidden></div><div class="r" id="lh" hidden><button class="x" id="lp">▶ 재생</button><input id="lr" type="range" min="0" max="1439" step="1" value="840" aria-label="시각"><b id="lb">14:00</b></div><div class="r" id="ln" hidden><small id="lm"></small></div></div>';
  document.body.appendChild(bar);
  var $ = function (i) { return document.getElementById(i); }, md = [12, 21], tmr = 0;
  function fit() { document.documentElement.style.setProperty('--lb', bar.offsetHeight + 'px'); if (v) { try { v.resize(); } catch (e) { } s.requestRender(); } }
  function press(sel, f) { bar.querySelectorAll(sel).forEach(function (b) { b.setAttribute('aria-pressed', f(b)); }); }
  /* 태양 높이·방위(한국시각) */
  function sun(y, m, d, min) {
    var R = Math.PI / 180, n = (Date.UTC(y, m - 1, d, 0, min) - 324e5) / 864e5 + 2440587.5 - 2451545, g = (357.529 + .98560028 * n) * R, q = 280.459 + .98564736 * n, l = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * R, e = 23.439 * R,
      dec = Math.asin(Math.sin(e) * Math.sin(l)), ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), H = (18.697374558 + 24.06570982441908 * n) * 15 * R + LON * R - ra, f = LAT * R;
    return aa(H, dec, f);
  }
  function aa(H, dec, f) { var R = Math.PI / 180, a = Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(H)); return { alt: a / R, az: (Math.atan2(-Math.cos(dec) * Math.sin(H), Math.sin(dec) * Math.cos(f) - Math.cos(dec) * Math.sin(f) * Math.cos(H)) / R + 360) % 360 }; }
  /* 달 높이·방위(간이 계산, 오차 1도 안쪽) */
  function moon(y, m, d, min) {
    var R = Math.PI / 180, n = (Date.UTC(y, m - 1, d, 0, min) - 324e5) / 864e5 + 2440587.5 - 2451545, S = Math.sin, M = (134.963 + 13.064993 * n) * R, D = (297.850 + 12.190749 * n) * R, F = (93.272 + 13.229350 * n) * R, g = (357.529 + .98560028 * n) * R, e = 23.439 * R,
      l = (218.316 + 13.176396 * n + 6.289 * S(M) + 1.274 * S(2 * D - M) + .658 * S(2 * D) + .214 * S(2 * M) - .186 * S(g) - .114 * S(2 * F)) * R, b = (5.128 * S(F) + .281 * S(M + F) + .278 * S(M - F) + .173 * S(2 * D - F)) * R,
      dec = Math.asin(S(b) * Math.cos(e) + Math.cos(b) * S(e) * S(l)), ra = Math.atan2(S(l) * Math.cos(e) - Math.tan(b) * S(e), Math.cos(l)), H = (18.697374558 + 24.06570982441908 * n) * 15 * R + LON * R - ra, o = aa(H, dec, LAT * R);
    o.alt -= .95 * Math.cos(o.alt * R); return o;
  }
  /* 구름 하늘에 넘길 해·달 방향. 노을은 오늘 해 질 무렵(해 높이 2도), 24시간은 그 시각 */
  var SN = null, MN = null, DT = null;
  function sky681(y, m, d, min) {
    if (!SN) { SN = new C.Cartesian4(-.88, -.47, .03, 0); MN = new C.Cartesian4(.9, .4, -.3, 0); } var R = Math.PI / 180, S = sun(y, m, d, min), L = moon(y, m, d, min), p = function (q, o) { q.x = Math.sin(o.az * R) * Math.cos(o.alt * R); q.y = Math.cos(o.az * R) * Math.cos(o.alt * R); q.z = Math.sin(o.alt * R); };
    p(SN, S); p(MN, L); var k = (1 - (SN.x * MN.x + SN.y * MN.y + SN.z * MN.z)) / 2; MN.w = k * Math.max(0, Math.min(1, (L.alt + 1) / 4)) * (1 - .75 * Math.max(0, Math.min(1, (S.alt + 8.5) / 8))); return S;
  }
  function dusk() { var k = new Date(Date.now() + 324e5), y = k.getUTCFullYear(), m = k.getUTCMonth() + 1, d = k.getUTCDate(), t = 900; while (t < 1260 && sun(y, m, d, t).alt > 2) t++; return DT = sky681(y, m, d, t); }
  /* 노을은 해를 마주 보는 자리에서 본다 */
  function spot(k) { var g = GO[k]; if (mode !== 'dusk' || !g) return g; var z = (DT || dusk()).az; return mob ? [g[0], g[1], g[2], g[3], z - 5, Math.max(g[5], -10), g[6]] : [g[0], g[1], g[2], Math.max(900, Math.min(1500, g[3] * 1.5)), z - 8, -3.5, g[6]]; }
  function time() {
    var m = Math.floor(T), y = new Date(Date.now() + 324e5).getUTCFullYear(), a = sun(y, md[0], md[1], m).alt, p = function (x) { return (x < 10 ? '0' : '') + x; };
    $('lb').textContent = p(Math.floor(m / 60)) + ':' + p(m % 60);
    $('lm').textContent = mode === 'auto' ? md[0] + '월 ' + md[1] + '일 하루 · 해 ' + (a > 0 ? '높이 ' + a.toFixed(0) + '°' : '진 뒤') + ' · 창 불빛은 연출입니다' + (NS ? code() : '') : a > 0 ? md[0] + '월 ' + md[1] + '일 · 해 높이 ' + a.toFixed(0) + '° · 실제 건물 모형으로 본 참고용 그림자입니다' : md[0] + '월 ' + md[1] + '일 · 해가 떠 있지 않은 시각입니다';
    if (!play || Math.abs(+$('lr').value - m) >= 1) $('lr').value = m;
    if (!v) return; v.clock.currentTime = C.JulianDate.fromDate(new Date(Date.UTC(y, md[0] - 1, md[1], 0, 0) + T * 6e4 - 324e5));
    /* 해 높이에 따라 낮→노을→밤이 이어진다. 해가 낮으면 그림자를 끄고 불을 켠다 */
    if (mode === 'auto') sky681(y, md[0], md[1], T); var q = function (lo, hi) { var x = Math.max(0, Math.min(1, (a - lo) / (hi - lo))); return x * x * (3 - 2 * x); }, day = a > 1.5;
    clearInterval(tmr); K = KT = 1 - q(0, 11); G = q(-8, -1); LIT = (1 - q(-3, 9) * .75) * (T < 300 ? .5 : T < 400 ? .6 : 1);
    if ((K > 0 || mob || now) && !NS) stage(); if (NS) NS.enabled = K > 0 || mob || !!now;
    var shade = day && !(mode === 'auto' && lv > 2); if (v.shadows !== shade || lit !== day) { lit = day; v.shadows = shade; v.terrainShadows = shade ? 1 : 0; s.light = day ? new C.SunLight() : baseLight; }
    lamps(); s.requestRender(); if (LA && carOn && (K < .9 || LIT < .3)) lightsOff();
  }
  function anim() { clearInterval(tmr); tmr = setInterval(function () { var d = KT - K; K = Math.abs(d) < .03 ? KT : K + d * .22; if (NS) NS.enabled = K > 0 || mob || !!now; lamps(); s.requestRender(); if (K === KT) { clearInterval(tmr); lkey = ''; if (now) { stN = 0; still(); } } }, 33); }
  function stop() { clearInterval(play); play = 0; fxOff(); if (LA) lightsOff(); $('lp').textContent = '▶ 재생'; }
  /* 하루 24시간을 50초에 한 바퀴. 폰이 버거우면 화소를 낮춘다 */
  /* 폰: 24시간과 남산 밤은 장면을 1초에 서너 번만 그리고, 두 장을 겹쳐 서서히 넘긴다(넘기는 일은 폰이 따로 맡아 끊기지 않는다). 손을 대면 바로 진짜 화면으로 돌아온다 */
  var FX = null, shot = 0, tou = 0, flyT = 0, GAP = 280, beatT = 0, cost = 0;
  /* 822(시야): 이 화면에서는 멈춤 사진을 쓰지 않는다. 날아갈 때 3D를 덮어 뒤만 멈춰 보였다 */
  function fxOk() { return false && mob && !tou && Date.now() > flyT && (!now || Date.now() > now.t); }
  function fxOff() { shot = 0; if (FX && FX.on) { FX.on = 0; FX.c.forEach(function (c) { c.style.transition = 'none'; c.style.opacity = 0; }); } }
  function fxGrab() {
    if (!shot) return; shot = 0; if (!fxOk()) { fxOff(); return; } var q = s.canvas;
    if (!FX) { var box = document.createElement('div'); box.style.cssText = 'position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden'; q.parentNode.insertBefore(box, q.nextSibling); FX = { i: 0, on: 0, c: [0, 1].map(function () { var c = document.createElement('canvas'); c.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;opacity:0;will-change:opacity'; box.appendChild(c); return c; }) }; }
    var c = FX.c[FX.i], o = FX.c[1 - FX.i]; if (c.width !== q.width || c.height !== q.height) { c.width = q.width; c.height = q.height; }
    c.style.transition = 'none'; c.style.opacity = 0; c.getContext('2d', { alpha: false }).drawImage(q, 0, 0); c.style.zIndex = 2; o.style.zIndex = 1; void c.offsetWidth;
    if (FX.on) c.style.transition = 'opacity ' + GAP + 'ms linear'; c.style.opacity = 1; FX.on = 1; FX.i = 1 - FX.i;
    var d = performance.now() - beatT; cost = cost ? cost * .8 + d * .2 : d; GAP = Math.max(280, Math.min(520, cost * 2.2)); if (play && cost > 330 && lf < 3) { lf++; cost = 0; tune(); } setTimeout(lights, 0);
  }
  function beat() { beatT = performance.now(); shot = fxOk() ? 1 : 0; if (!shot) fxOff(); }
  function run() {
    stop(); var t0 = performance.now(); $('lp').textContent = '❚❚ 멈춤';
    if (mob) {
      play = 1; (function go1() { var id = setTimeout(function () { if (play !== id) return; var n = performance.now(), d = Math.min(n - t0, 700); t0 = n; if (!document.hidden) { T = (T + d * .0288) % 1440; if (v) { orbit(d); beat(); } time(); } go1(); }, tou ? 120 : GAP); play = id; })(); return;
    }
    play = setInterval(function () { var n = performance.now(), d = n - t0; t0 = n; if (document.hidden) return; T = (T + Math.min(d, 400) * .0288) % 1440; if (v) orbit(Math.min(d, 400)); time(); }, 50);
  }
  function set(m) {
    if (m !== 'night' && m !== 'auto') psOff();
    var was = mode; mode = m; press('[data-m]', function (b) { return b.dataset.m === m; }); var S = m === 'sun', A = m === 'auto'; $('ls').hidden = !S; $('lh').hidden = $('ln').hidden = !S && !A; stop(); fit(); if (!v) return;
    v.clock.shouldAnimate = false; feed(12);
    if (S || A) { if (was === 'dusk' && now && now.k && !hand) go(now.k); if (S) T = 840; v.shadows = false; lit = null; time(); fit(); if (A && !psOn()) run(); return; }
    s.light = baseLight; v.shadows = false; v.terrainShadows = 0; LIT = 1; if (mob && !NS) stage();
    if (m === 'night' || m === 'dusk') { G = m === 'dusk' ? 1 : 0; if (!NS) stage(); KT = 1; } else KT = 0; if (!NS && now && inv) stage(); anim();
    if (m === 'dusk') dusk(); if (now && now.k && was !== m && (m === 'dusk' || was === 'dusk' && !hand)) go(now.k);
  }
  /* 새 자리의 땅·건물을 다 받을 때까지 화면을 계속 그리게 한다 */
  var fd = 0, hand = 0;
  function feed(sec) {
    clearInterval(fd); var t0 = Date.now(), ok = 0;
    fd = setInterval(function () { s.requestRender(); ok = s.globe.tilesLoaded ? ok + 1 : 0; if (ok > (mob ? 25 : 160) || Date.now() - t0 > sec * 1000) clearInterval(fd); }, mob ? 90 : 50);
  }
  /* 지금 보는 동네의 땅 높이를 재서 기준점을 잡는다(언덕·강변 모두) */
  /* 재 둔 높이(ref)와 많이 다르면 아직 거친 땅 자료라서 ref를 쓴다 */
  function high(la, lo, ref) { var h = s.globe.getHeight(C.Cartographic.fromDegrees(lo, la)); return h === undefined || Math.abs(h - ref) > 6 ? ref : h; }
  function origin(la, lo) {
    var a = []; for (var i = -2; i < 3; i++) for (var j = -2; j < 3; j++) { var h = s.globe.getHeight(C.Cartographic.fromDegrees(lo + i * .0035, la + j * .0028)); if (h !== undefined) a.push(h); }
    if (!a.length) { if (inv && !(now && la === now.g[0])) return; if (now && la === now.g[0]) a.push(now.g[6]); } a.sort(function (x, y) { return x - y; }); LAT = la; LON = lo; g0 = a.length ? a[a.length >> 1] : 0; zmin = a.length ? a[0] - g0 + 5 : 5; zmax = a.length ? Math.max(14, a[a.length - 1] - g0 + 14) : 14;
    inv = C.Matrix4.inverseTransformation(C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(LON, LAT, g0)), new C.Matrix4()); gv = new C.Cartesian4(1e7, 1e7, 1, zmax);
    GOLD.forEach(function (g) { var x = (g[1] - LON) * 111320 * Math.cos(LAT * Math.PI / 180), y = (g[0] - LAT) * 110950; if (Math.hypot(x, y) < 9000) { gv.x = x; gv.y = y; gv.z = g[2]; } });
    /* 국회의사당 본관 */ AS = new C.Cartesian4((126.914188 - LON) * 111320 * Math.cos(LAT * Math.PI / 180), (37.53186 - LAT) * 110950, 0, 0); if (Math.hypot(AS.x, AS.y) < 9000) { AS.z = high(37.53186, 126.914188, 20.6) - g0; AS.w = 1; }
    /* 롯데월드타워 몸통(시험) */ LO = new C.Cartesian4((127.10272 - LON) * 111320 * Math.cos(LAT * Math.PI / 180), (37.51251 - LAT) * 110950, 46, 0); if (Math.hypot(LO.x, LO.y) > 9000) LO = new C.Cartesian4(1e7, 1e7, 1, 0); else { var lh = s.globe.getHeight(C.Cartographic.fromDegrees(127.1034, 37.5120)); LO.w = (lh || g0) - g0 + 4; }
    /* 남산서울타워 몸통 */ tv = new C.Cartesian4((126.98823 - LON) * 111320 * Math.cos(LAT * Math.PI / 180), (37.55117 - LAT) * 110950, 26, 0); if (Math.hypot(tv.x, tv.y) > 9000) tv = new C.Cartesian4(1e7, 1e7, 1, 0); else { tv.w = high(37.55117, 126.98823, 251.7) - g0 + 6; }
    if (!road.at || Math.hypot((la - road.at[0]) * 110950, (lo - road.at[1]) * 88000) > 700) { road.at = [la, lo]; road(la, lo); } s.requestRender();
  }
  /* [위도, 경도, 바라볼 높이m, 거리m, 방위, 숙임] */
  var GO = { '63빌딩': [37.5198, 126.9402, 125, 900, 215, -7, 14], '국회의사당': [37.5319, 126.9141, 30, 620, 300, -16, 20], '롯데타워': [37.5125, 127.1025, 130, mob ? 2500 : 2400, 160, -7, 20], '남산타워': [37.5512, 126.9882, 300, 1050, 25, -13, 170] };
  /* 823: 카메라 자리 c=[경도,위도,높이]에서 타워 꼭대기·밑동이 화면의 (x, y0~y1)에 오도록 방위·숙임·화각을 푼다 */
  var TW = [127.10272, 37.51251, 20, 575], HOME = [127.0655, 37.5320, 200], VF = null;
  function shape() { var q = $('vmap'), w = q && q.clientWidth || innerWidth, h = q && q.clientHeight || innerHeight; return { w: w, h: h, a: w / h }; }
  /* 영상은 화면을 꽉 채운다(넘치는 쪽은 잘림). 마지막 장면의 타워 자리가 화면 어디인지 */
  function cover() { var z = shape(), va = 1280 / 708, W = z.a > va ? z.w : z.h * va, H = z.a > va ? z.w / va : z.h, ex = W - z.w, ox = clp(.659 * W - z.w * (z.a < 1 ? .5 : .62), 0, Math.max(0, ex)); return { W: W, H: H, ox: ox, ex: ex, x: (.659 * W - ox) / z.w, y0: .024 * H / z.h, y1: .530 * H / z.h }; }
  function aim3(c, x, y0, y1) {
    var d = Math.PI / 180, m = 111320 * Math.cos(c[1] * d), ex = (TW[0] - c[0]) * m, ny = (TW[1] - c[1]) * 110950, L = Math.hypot(ex, ny), cv = L * L / 12742000, as = shape().a, P = [Math.atan2(ex, ny) / d, -4, .2];
    var pr = function (q, z) { var h = q[0] * d, p = q[1] * d, sh = Math.sin(h), ch = Math.cos(h), sp = Math.sin(p), cp = Math.cos(p), u = z - cv - c[2], fw = ex * sh * cp + ny * ch * cp + u * sp, r = ex * ch - ny * sh, up = -ex * sh * sp - ny * ch * sp + u * cp; return [.5 + r / fw / (q[2] * as) / 2, .5 - up / fw / q[2] / 2]; };
    var F = function (q) { var a = pr(q, TW[3]), b = pr(q, TW[2]); return [(a[0] + b[0]) / 2 - x, a[1] - y0, b[1] - y1]; };
    for (var n = 0; n < 14; n++) { var f0 = F(P), J = [0, 1, 2].map(function (i) { var q = P.slice(), e = i === 2 ? 1e-4 : 1e-3; q[i] += e; return F(q).map(function (y, k) { return (y - f0[k]) / e; }); }), D = function (a, b, c1) { return a[0] * (b[1] * c1[2] - b[2] * c1[1]) - b[0] * (a[1] * c1[2] - a[2] * c1[1]) + c1[0] * (a[1] * b[2] - a[2] * b[1]); }, t = D(J[0], J[1], J[2]), r0 = f0.map(function (y) { return -y; }); P[0] += D(r0, J[1], J[2]) / t; P[1] += D(J[0], r0, J[2]) / t; P[2] = clp(P[2] + D(J[0], J[1], r0) / t, .03, 1.2); }
    var R = L / Math.cos(P[1] * d), b = L; return { la: c[1] + b * Math.cos(P[0] * d) / 110950, lo: c[0] + b * Math.sin(P[0] * d) / (111320 * Math.cos(c[1] * d)), z: c[2] - 25 + R * Math.sin(P[1] * d), h: P[0], p: P[1], d: R, vf: 2 * Math.atan(P[2]) };
  }
  function lens(vf) { if (vf) VF = vf; if (!VF || !v) return; var f = v.camera.frustum, a = f.aspectRatio || shape().a, w = a > 1 ? 2 * Math.atan(Math.tan(VF / 2) * a) : VF; if (Math.abs(f.fov - w) > 1e-5) f.fov = w; }
  /* 브이월드는 기본으로 3.5km 밖 건물을 빼므로 그리는 거리를 늘린다(안 그러면 강 건너 타워가 안 선다) */
  function home() { v.camera.wsFarDistanceFor3DTiles = mob ? 5000 : 6000; var q = cover(), e = aim3(HOME, q.x, q.y0, q.y1); GO['롯데타워'] = [e.la, e.lo, e.z, e.d, e.h, e.p, 20]; lens(e.vf); return e; }
  /* 명소를 (방위, 거리)에서 바라본다. 브이월드는 화면이 움직여야 건물을 보내 주므로, 도착 뒤에도 몇 번 다가갔다 온다 */
  var now = null, ns = [], again = 0;
  /* 브이월드가 첫 신호를 놓쳐 건물이 하나도 안 들어왔으면 다시 부른다(두 번까지) */
  try { performance.setResourceTimingBufferSize(8000); } catch (e) { }
  function got() { return performance.getEntriesByType('resource').filter(function (x) { return /\.b3dm/i.test(x.name); }).length; }
  function see(g, h, dist) {
    var d = Math.PI / 180, b = dist * Math.cos(g[5] * d);
    return { destination: C.Cartesian3.fromDegrees(g[1] - b * Math.sin(h * d) / (111320 * Math.cos(g[0] * d)), g[0] - b * Math.cos(h * d) / 110950, 25 + g[2] - dist * Math.sin(g[5] * d)), orientation: { heading: h * d, pitch: g[5] * d, roll: 0 } };
  }
  function fly(g, h, dist, sec) { flyT = Date.now() + sec * 1000 + 200; fxOff(); lightsOff(); var o = see(g, h, dist); o.duration = sec; v.camera.flyTo(o); }
  function go(k) {
    var g = spot(k); if (n1 && (!now || now.k !== k) && NS && K > .9 && (mode === 'night' || mode === 'auto')) psShow(k); n1 = 1; now = { k: k, g: g, h: g[4], t: Date.now() + 2600 }; hand = 0; fxOff(); if (TS && !TS.isDestroyed()) TS.trimLoadedTiles(); ns.forEach(clearTimeout); v.camera.cancelFlight();
    /* 멀리 있는 명소는 중간 동네를 지나지 않고 앞에 바로 서서 다가간다 */
    var cp = v.camera.positionCartographic, far = Math.hypot((cp.latitude * 180 / Math.PI - g[0]) * 110950, (cp.longitude * 180 / Math.PI - g[1]) * 88300) > 3000 || cp.height > 6000; if (far) v.camera.setView(see(g, g[4] - 10, g[3] * 1.45));
    fly(g, g[4], g[3], 2.2); feed(45);
    ns = [[3500, 1.35], [6000, 1], [10000, 1.3], [13000, 1], [18000, 1.2], [20500, 1]].map(function (x) { return setTimeout(function () { if (!hand && (mode !== 'auto' || psOn()) && (x[1] === 1 ? now.z : drawn() < 5)) { now.z = x[1] !== 1; fly(g, g[4], g[3] * x[1], 1.8); } }, x[0]); });
    ns.push(setTimeout(function () { if (!hand && again < 2 && now && now.g === g && got() < 6) { again++; go(k); } }, 15000));
    press('[data-g]', function (x) { return x.dataset.g === k; }); eSet(g, g[4], g[3]); document.documentElement.classList.add('lm'); try { s.screenSpaceCameraController.enableInputs = false; } catch (e) { } stN = 0; setTimeout(still, 2700); [6000, 11000, 18000, 27000, 40000].forEach(function (m) { ns.push(setTimeout(function () { if (now && now.g === g && !play && !tou) { lkey = ''; stN = 0; still(); } }, m)); }); origin(g[0], g[1]); if (inv && !NS) stage(); [1500, 4000, 8000, 12000, 17000, 24000, 34000].forEach(function (ms) { ns.push(setTimeout(function () { if (now && now.g === g) origin(g[0], g[1]); }, ms)); });
  }
  /* 24시간 모드: 손대기 전까지 명소 둘레를 천천히 돈다 */
  function orbit(ms) { if (!now || hand || mode !== 'auto' || Date.now() < now.t) return; now.a = (now.a || 0) + ms * (mob ? .00009 : .00006); E && (E.h = W2.h = now.h); now.h = mob ? now.g[4] + 9 * Math.sin(now.a) : now.h + ms * .0022;
    v.camera.setView(see(now.g, now.h, now.g[3] * (1.12 - .12 * Math.cos((now.h - now.g[4]) * .05)))); }
  /* 진짜 길(브이월드 교통 링크) 자리에 가로등을 켠다. 터널·지하는 뺀다 */
  /* 땅 높이: globe.getHeight 는 한 번에 2~3ms 라 수천 점이면 화면이 몇 초씩 선다. 지금 그린 땅 조각의 높이표에서 바로 읽는다 */
  function gh(lo, la) {
    var S = s.globe._surface, T = S && S._tilesToRender, b = null, i, t, r, d; lo *= Math.PI / 180; la *= Math.PI / 180; if (!T) return;
    for (i = 0; i < T.length; i++) { t = T[i]; r = t.rectangle; if (lo >= r.west && lo <= r.east && la >= r.south && la <= r.north && (!b || t.level > b.level)) b = t; }
    try { d = b && b.data && b.data.terrainData; d = d && d.interpolateHeight(b.rectangle, lo, la); } catch (e) { d = undefined; } return typeof d === 'number' && isFinite(d) ? d : undefined;
  }
  function jsonp(u) { return new Promise(function (ok, no) { var n = 'kl' + Math.random().toString(36).slice(2), e = document.createElement('script'); window[n] = function (d) { ok(d); e.remove(); }; e.onerror = no; e.src = u + '&callback=' + n; document.head.appendChild(e); setTimeout(no, 15000); }); }
  /* 점은 어둑해질 때부터, 길바닥의 옅은 빛은 완전히 밤일 때만 */
  function lamps() { if (roads) { var o = K > .93 && LIT > .3, n = K > .97 && G < .35; if (roads.a.show !== o) roads.a.show = o; if (roads.b && roads.b.show !== n) roads.b.show = n; } }
  /* 다리 상판 높이: 화면의 3D 다리에서 그때그때 재어 쓴다(저장하지 않음). 재기 전에는 강물에서 19m 위로 본다 */
  var DK = {}, dq = [], dd = 0;
  function dkey(p) { return p[0].toFixed(6) + ',' + p[1].toFixed(6); }
  function deck(p) { var z = DK[dkey(p)]; if (z !== undefined) return z; var g = gh(p[0], p[1]); return g === undefined ? 25.3 : Math.max(g + 1, Math.min(25.3, g + 19)); }
  function decks() {
    if (!dq.length || !roads || RD || tou || document.hidden || Date.now() < flyT || drawn() < 8 || TS._processingQueue.length > 4 || !s.sampleHeightSupported) return; var o = [roads.a.show, roads.b && roads.b.show]; roads.a.show = false; if (roads.b) roads.b.show = false;
    for (var i = 0; i < (mob ? 2 : 5) && dq.length; i++) { var q = dq.shift(), g = gh(q.p[0], q.p[1]), h; try { h = s.sampleHeight(C.Cartographic.fromDegrees(q.p[0], q.p[1])); } catch (e) { h = undefined; } if (typeof h === 'number' && h > 4 && h < 45 && (g === undefined || h > g - 2)) { DK[dkey(q.p)] = h + .6; dd = 1; } else if (++q.n < 4) dq.push(q); }
    roads.a.show = o[0]; if (roads.b) roads.b.show = o[1]; s.requestRender();
  }
  setInterval(function () { if (s) decks(); }, 350);
  function road(la, lo) {
    la = CC[0]; lo = CC[1];
    var k = (window.KTS_GOV || {}).vwKey, dx = RL / 88300, dy = RL / 110950, me = road.id = (road.id || 0) + 1; if (!k) return;
var part = function (pg) { return jsonp('https://api.vworld.kr/req/data?service=data&version=2.0&request=GetFeature&format=json&size=1000&page=' + pg + '&data=LT_L_MOCTLINK&geomFilter=BOX(' + [lo - dx, la - dy, lo + dx, la + dy].map(function (x) { return x.toFixed(5); }).join(',') + ')&crs=EPSG:4326&domain=autooneclick.com&key=' + encodeURIComponent(k)); };
    part(1).then(function (d) { var tp = d.response.page ? +d.response.page.total : 1; if (!(tp > 1) || !d.response.result) return d; return Promise.all([2, 3, 4, 5, 6, 7, 8].slice(0, tp - 1).map(function (n) { return part(n).catch(function () { return null; }); })).then(function (a) { a.forEach(function (q) { if (q && q.response.result) d.response.result.featureCollection.features = d.response.result.featureCollection.features.concat(q.response.result.featureCollection.features); }); return d; }); }).then(function (d) {
      if (me !== road.id || !d.response.result) return; var f = d.response.result.featureCollection.features, pts = [], ins = [], raw = [];
      f.forEach(function (x) {
        var q = x.properties, star = /소월로|소파로|남산공원/.test(q.road_name); if (/터널|지하/.test(q.rd_type_h)) return; var br = /교량|고가/.test(q.rd_type_h), big = !star && (/대로$|강변북로|국도|고속/.test(q.road_name) || /국도/.test(q.rd_rank_h));
        x.geometry.coordinates.forEach(function (l) {
          if (l.length < 2) return; raw.push([l, star, br, big, /강변북로|올림픽대로/.test(q.road_name)]); if (!br) ins.push([l, star]); var acc = 0, st = star ? 30 : br ? 27 : big ? 33 : 70;
          for (var i = 1; i < l.length; i++) { var ax = l[i - 1], bx = l[i], len = Math.hypot((bx[0] - ax[0]) * 88000, (bx[1] - ax[1]) * 110950), o = st - acc; while (o < len) { pts.push([ax[0] + (bx[0] - ax[0]) * o / len, ax[1] + (bx[1] - ax[1]) * o / len, star, br, big, ax, bx, o / len]); o += st; } acc = (acc + len) % st; }
        });
      });
      if (roads) { s.primitives.remove(roads.a); if (roads.b) s.primitives.remove(roads.b); }
      var c = new C.PointPrimitiveCollection(), R = { a: c, b: null, show: true, raw: raw, pts: pts, at: [la, lo] }, near = new C.NearFarScalar(250, 1, 3500, .6), key = new C.Color(1, 0, 1, 1);
      pts.forEach(function (p) { c.add({ position: C.Cartesian3.fromDegrees(p[0], p[1], g0 + 8), color: key, pixelSize: (p[2] ? 2.3 : p[3] ? 3.3 : p[4] ? 2.15 : 1.6) * (v.resolutionScale || 1), scaleByDistance: near }); }); s.primitives.add(c); roads = R;
      var lift = function () { if (roads !== R) return; pts.forEach(function (p, i) { var h = gh(p[0], p[1]); if (p[3]) h = deck(p[5]) * (1 - p[7]) + deck(p[6]) * p[7]; if (h !== undefined) c.get(i).position = C.Cartesian3.fromDegrees(p[0], p[1], h + 7); }); geo(R); s.requestRender(); };
      dq = []; raw.forEach(function (q) { if (q[2]) q[0].forEach(function (p) { dq.push({ p: p, n: 0 }); }); });
      lift(); [2500, 7000].forEach(function (m) { setTimeout(lift, m); }); clearInterval(road.iv); var sg = ''; road.iv = setInterval(function () { if (roads !== R) return; if (RD || tou || document.hidden || !s.globe.tilesLoaded) return; var z = [[37.5185, 127.090], [37.5205, 127.096], [37.5225, 127.101], [37.5250, 127.106], [37.5290, 127.112], [37.5330, 127.092], [37.5150, 127.100], [37.5345, 127.101]].map(function (p) { var h = gh(p[1], p[0]); return h === undefined ? '' : Math.round(h); }).join(); if (z !== sg || dd) { sg = z; dd = 0; lift(); } }, 2500);
      C.GroundPolylinePrimitive.initializeTerrainHeights().then(function () {
        if (roads !== R || !C.GroundPolylinePrimitive.isSupported(s)) return;
        R.b = new C.GroundPolylinePrimitive({ asynchronous: true, classificationType: C.ClassificationType.TERRAIN, appearance: new C.PolylineColorAppearance({ translucent: false }), geometryInstances: ins.map(function (q) {
          return new C.GeometryInstance({ geometry: new C.GroundPolylineGeometry({ positions: q[0].map(function (z) { return C.Cartesian3.fromDegrees(z[0], z[1]); }), width: (q[1] ? 1.6 : 1.2) * (v.resolutionScale || 1) }), attributes: { color: C.ColorGeometryInstanceAttribute.fromColor(new C.Color(.5, 0, .5, 1)) } }); }) });
        R.b.show = false; s.primitives.add(R.b); lamps(); s.requestRender();
      }).catch(function () { });
      lamps();
    }).catch(function () { });
  }
  /* 어떤 폰이든 깊이 한 장으로 읽히게 맞춘다: 로그 깊이가 되면 켜고, 안 되면 가까운 쪽을 잘라 한 구간으로 그린다 */
  /* 명소 둘레만 그린다: 중심에서 1km까지 또렷하게, 1.5km까지 안개로 넘기고 그 밖은 받지 않는다. 명소를 멀리 벗어나면 푼다 */
  var RIN = mob ? 2800 : 3400, ROUT = mob ? 4000 : 5200;
  function area() {
    if (!AR0) { AR0 = new C.Cartesian4(1e7, 1e7, 1e7, 1e7); AR = new C.Cartesian4(); } if (!now || !inv || mode === 'dusk' && !mob) return null;
    var k = v.camera.positionCartographic, x = (k.longitude * 180 / Math.PI - CC[1]) * 111320 * Math.cos(CC[0] * Math.PI / 180), y = (k.latitude * 180 / Math.PI - CC[0]) * 110950, q = Math.hypot(x, y);
    if (q > 7000 || k.height > 6000) return null;
    AR.x = (CC[1] - LON) * 111320 * Math.cos(LAT * Math.PI / 180); AR.y = (CC[0] - LAT) * 110950; AR.z = RIN; AR.w = ROUT; AR.d = Math.hypot(q, k.height - g0); return AR;
  }
  /* 건물 그늘에 닿는 환경광: 일조·24시간의 낮은 많이, 낮은 조금, 밤·노을은 원래대로(63빌딩 톤 고정) */
  function ambient() {
    var d = 1 - K, a = mode === 'sun' || mode === 'auto'; LF = a ? 1 : mode === 'day' ? .42 : 0; var z = .2 + (a ? 2.2 : mode === 'day' ? .22 : 0) * d, n = Date.now();
    if (Math.abs(z - LZ) < .02 && n - LT < 1500) return; LZ = z; LT = n;
    for (var i = 0; i < s.primitives.length; i++) { var q = s.primitives.get(i); if (q instanceof C.Cesium3DTileset && q.imageBasedLighting) q.imageBasedLighting.luminanceAtZenith = z; }
  }
  /* 명소를 연달아 옮기면 지나온 동네의 건물 조각이 처리 줄 앞을 막아 새 건물이 안 서고, 그 줄을 매 장면 훑느라 화면도 무거워진다. 지금 안 보는 조각은 줄에서 버린다(다시 보면 다시 받는다) */
  var TS = null, TT = 0, TP = 0;
  /* 688: 하늘에 떠다니는 지도 글씨(지명·경계·도로 이름)를 끈다. 브이월드가 늦게 다시 켜므로 그릴 때마다 본다 */
  function poi(q) { return /\/poi\//i.test(q._url || q.resource && q.resource.url || ''); }
  function hush() { if (top) for (var i = s.primitives.length - 1; i >= 0; i--) { var q = s.primitives.get(i); if (q instanceof C.Cesium3DTileset && q.show && poi(q)) q.show = false; } }
  function tiles() {
    if (!TS || TS.isDestroyed()) { TS = null; for (var i = 0; i < s.primitives.length; i++) { var q = s.primitives.get(i); if (q instanceof C.Cesium3DTileset && !poi(q)) { TS = q; break; } } if (!TS) return; }
    var cap = mob ? 360 : 1500, n = Date.now(); if (TS.maximumMemoryUsage < cap) TS.maximumMemoryUsage = cap; if (TS.owner && TS.owner.maximumMemoryUsage !== cap) try { TS.owner.maximumMemoryUsage = cap; } catch (e) { }
    if (n - TT > 2500 && TS.totalMemoryUsageInBytes > cap * .8e6) { TT = n; TS.trimLoadedTiles(); }
    if (n - TP > 400) { TP = n; purge(); }
  }
  function purge() {
    var L = TS._processingQueue, f = s.frameState && s.frameState.frameNumber; if (!L || L.length < 4 || !f) return;
    L.slice().forEach(function (x) { if (Math.max(x._visitedFrame || 0, x._touchedFrame || 0) < f - 8) try { x.unloadContent(); TS.statistics.numberOfTilesProcessing--; } catch (e) { } });
  }
  function drawn() { return TS && TS.statistics ? TS.statistics.selected : 0; }
  /* 브이월드는 카메라가 움직인 장면에서만 건물을 새로 부른다. 멈춰 있어도 불러오게 눈에 안 보이는 만큼(10만분의 1도 아래)만 번갈아 튼다 */
  var tw = 1e-7;
  function depth() { ambient(); hush(); tiles(); if (now && !tou && Date.now() > flyT) { tw = -tw; v.camera.look(v.camera.up, tw); }
    var ar = area(); if (!FAR0) FAR0 = v.camera.frustum.far;
    if (ar) v.camera.frustum.far = ar.d + ROUT + 60; else if (!mob && v.camera.frustum.far < 19000) v.camera.frustum.far = FAR0;
    if (mob && !ar) v.camera.frustum.far = Math.max(4000, v.camera.positionCartographic.height * 6);
    var x = s.context; if (x.fragmentDepth && !Q.get('nolog')) { if (!s.logarithmicDepthBuffer) s.logarithmicDepthBuffer = true; }
    else { if (s.logarithmicDepthBuffer) s.logarithmicDepthBuffer = false; s.farToNearRatio = 1e9; v.camera.frustum.near = Math.max(1, Math.min(40, (v.camera.positionCartographic.height - g0) * .06)); }
  }
  function code() { var l = s._view.frustumCommandsList; return ' [' + (s.logarithmicDepthBuffer ? 'L' : 'H') + (s.context.fragmentDepth ? 1 : 0) + (s.context.depthTexture ? 1 : 0) + '·' + l.length + '·' + (+(v.resolutionScale || 1).toFixed(2)) + '·' + lv + ']'; }
  /* 폰용 힘 조절: 0=기본 → 3=가장 가볍게. 화면이 밀리면 한 단계씩 내린다 */
  var lv = 0, QL = null, gap = 0, last = 0, cnt = 0;
  function flow() { return K > .5 && mode === 'dusk' || K > .5 && tv && tv.z > 20 && Math.hypot(v.camera.positionCartographic.longitude * 180 / Math.PI - 126.98823, v.camera.positionCartographic.latitude * 180 / Math.PI - 37.55117) < .035; }
  var lf = 0;
  function tune() {
    if (!v) return; if (!QL) QL = new C.Cartesian2(); QL.x = mob ? [5, 5, 4, 4][lf] : 6; QL.y = mob ? (tou ? 3 : [13, 11, 8, 3][lf]) : 30;
    if (!mob) return; var x = Math.min(tou || Date.now() < flyT ? [1.15, 1, .85, .72][lv] : play ? [1.35, 1.2, 1, .85][lf] : [1.8, 1.5, 1.25, 1][lf], Math.max(1, devicePixelRatio || 1)); if (Math.abs(v.resolutionScale - x) > .02) { v.resolutionScale = x; s.requestRender(); }
  }
  function watch() {
    var n = performance.now(), d = n - last; last = n; if (!mob || lv > 2 || d > 700 || !tou) return;
    gap = gap ? gap * .9 + d * .1 : d; if (++cnt > 25 && gap > 70) { lv++; cnt = 0; gap = 0; tune(); }
  }
  function stage() {
    tune(); s.postRender.addEventListener(watch); s.postRender.addEventListener(fxGrab); s.postRender.addEventListener(sync); setInterval(tune, 700); depth(); s.preUpdate.addEventListener(depth);
    /* 남산이 보이는 밤에는 멈춰 있어도 타워 색이 흐른다 */
    setInterval(function () { if (!play && !document.hidden && !tou && flow()) { if (mob) beat(); s.requestRender(); } }, mob ? 320 : 60);
    if (!SN) dusk(); var M = new C.Matrix4(), P = new C.Cartesian2(), W = new C.Cartesian4(), KK = new C.Cartesian4();
    NS = new C.PostProcessStage({ fragmentShader: '#define OCT ' + (mob ? 4 : 6) + '\n' + FS, uniforms: {
      sn: function () { SN.w = mode === 'dusk' || mode === 'auto' ? 1 : 0; return SN; }, mo: function () { return MN; }, gold: function () { return gv; }, twr: function () { return tv; }, lot: function () { return LO; }, ctr: function () { return area() || AR0; }, gvm: function () { return AS; }, lf: function () { return LF; }, wz: function () { return wh + 1.1 - g0; }, dbg: function () { return DBG; }, ql: function () { return QL; }, hue: function () { return performance.now() / 1000 % 3600; }, toL: function () { return C.Matrix4.multiplyTransformation(inv, v.camera.inverseViewMatrix, M); },
      kk: function () { KK.x = K; KK.y = G; KK.z = zmin; KK.w = LIT; return KK; },
      px: function () { P.x = 1 / s.drawingBufferWidth; P.y = 1 / s.drawingBufferHeight; return P; },
      cam: function () { var f = v.camera.frustum, l = s._view.frustumCommandsList[0]; W.y = Math.tan(f.fovy / 2); W.x = W.y * f.aspectRatio; W.z = (l ? l.near : .1) * (s.logarithmicDepthBuffer ? 1 : -1); W.w = l ? l.far : 5e5; return W; } } });
    s.postProcessStages.add(NS);
  }
  bar.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.g && v) go(b.dataset.g);
    if (b.id === 'lx') { if (history.length > 1) history.back(); else location.href = '/tour/'; }
    if (b.dataset.m) set(b.dataset.m);
    if (b.dataset.d) { var k = new Date(Date.now() + 324e5); md = b.dataset.d === 'now' ? [k.getUTCMonth() + 1, k.getUTCDate()] : b.dataset.d.split('-').map(Number); press('[data-d]', function (x) { return x === b; }); time(); }
    if (b.id === 'lp') { if (play) stop(); else run(); }
  });
  /* 감상: 버튼과 측정 도구를 접는다. 국토교통부·브이월드 출처 줄은 남긴다 */
  var lw = document.createElement('button'); lw.id = 'lw'; lw.textContent = '버튼 보기'; document.body.appendChild(lw);
  function foldUI(o) { document.documentElement.classList.toggle('see', o); fit(); (o ? lw : $('lv')).focus({ preventScroll: true }); }
  lw.addEventListener('click', function () { foldUI(false); }); if ($('lv')) $('lv').addEventListener('click', function () { foldUI(true); });
  $('lr').addEventListener('input', function () { stop(); T = +this.value; time(); });
  addEventListener('resize', fit);
  press('[data-d]', function (b) { return b.dataset.d === '12-21'; }); fit();
  /* ── 첫 화면 사진: 3D 가 다 서고 불빛까지 켜진 뒤에 스르르 걷는다. 24시간 재생도 그때 시작한다 ── */
  var ps = $('ps'), n1 = 0, psT = Date.now(), psK = 0, PN = { '63빌딩': '63', '국회의사당': 'assembly', '롯데타워': 'lotte', '남산타워': 'namsan' };
  function psOn() { return !!ps && ps.className === 'on'; }
  function psShow(k) { if (!ps || !PN[k]) return; if (mode === 'auto') stop(); ps.firstChild.src = '/tour/3d/poster/' + PN[k] + '.webp'; ps.style.display = ''; ps.className = 'on'; psT = Date.now(); psK = 0; }
  function psOff() { if (!psOn()) return; ps.className = ''; setTimeout(function () { if (!psOn()) ps.style.display = 'none'; }, 1300); if (mode === 'auto' && !play && v) setTimeout(function () { if (mode === 'auto' && !play) run(); }, 900); Object.keys(PN).forEach(function (k) { new Image().src = '/tour/3d/poster/' + PN[k] + '.webp'; }); }
  function psWait() {
    if (!psOn()) return; var w = Date.now() - psT; if (w > 40000) { psOff(); return; } if (!v || !E || !now || !NS || !NS.ready || Date.now() < flyT) { psK = 0; return; }
    var q = TS && TS._processingQueue ? TS._processingQueue.length : 9, ok = drawn() >= 5 && q < 2 && TS.tilesLoaded !== false && s.globe.tilesLoaded && K > .9;
    if (!ok && w < (drawn() < 5 ? 38000 : 25000)) { psK = 0; s.requestRender(); return; }
    if (psK === 0) { put(E); lkey = ''; stN = 0; still(); } if (++psK > 12 && (carOn || w > 25000)) psOff(); else s.requestRender();
  }
  if (ps) setInterval(psWait, 100);
  if (top) { press('[data-m]', function (b) { return b.dataset.m === (Q.get('m') || 'auto'); }); press('[data-g]', function (b) { return b.dataset.g === Q.get('go'); }); }
  /* ── 손 조작: 늘 명소를 가운데 두고 돈다. 다른 데를 눌러도 튀지 않고, [처음]을 누르면 돌아온다 ── */
  var E = null, W2 = null, ptr = {}, pg = null, raf = 0, rt = 0, tapT = 0, moved = 0, stT = 0, stN = 0, stK = '';
  var lz = document.createElement('div'); lz.id = 'lz'; lz.innerHTML = '<button id="lu" aria-label="카메라 높이기">▲</button><button id="lp1" aria-label="확대">+</button><button id="ld" aria-label="카메라 낮추기">▼</button><button id="lm1" aria-label="축소">−</button><button id="lq" aria-label="한 손가락 조작: 이동"><span class="on">이동</span><span>회전</span><span>시선</span></button><button id="l0" aria-label="처음 자리로">처음<br>자리</button>'; document.body.appendChild(lz);
  /* 조작 단추는 숨겨 두고 [조작]을 눌러야 펼친다. 닫으면 한 손가락은 다시 이동 */
  var lo = document.createElement('button'); lo.id = 'lo'; lo.textContent = '조작'; lo.setAttribute('aria-expanded', 'false'); document.body.appendChild(lo);
  lo.addEventListener('click', function () { var o = document.documentElement.classList.toggle('ctl'); lo.textContent = o ? '닫기' : '조작'; lo.setAttribute('aria-expanded', o); if (!o) mode1(0); });
  /* 0 이동 · 1 회전 · 2 시선 */
  function mode1(k) { mv = k; var a = $('lq').children; for (var i = 0; i < 3; i++) a[i].className = i === k ? 'on' : ''; $('lq').setAttribute('aria-label', '한 손가락 조작: ' + a[k].textContent); }
  /* 아래 띠는 걷고, 꼭 밝혀야 하는 지도 출처는 지도 밖 버튼판 맨 아래에 작게 */
  var lc = document.createElement('div'); lc.id = 'lc'; lc.textContent = '지도 국토교통부 브이월드'; if (top) { bar.appendChild(lc); fit(); }
  function clp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function eSet(g, h, d) { E = { la: g[0], lo: g[1], z: g[2], h: h, p: g[5], d: d }; W2 = Object.assign({}, E); }
  /* 영상처럼: 한강 위를 낮게 미끄러져 타워로 다가간다. 손을 대면 멈춘다 */
  function rideStop() { if (!RD) return; cancelAnimationFrame(RD); RD = 0; $('rd').textContent = '▶ 날아가기'; lkey = ''; stN = 0; still(); }
  function pose(t) {
    var e = t * t * (3 - 2 * t), q = cover(), mix = function (a, b) { return a + (b - a) * e; }, c = [mix(HOME[0], 127.0872), mix(HOME[1], 37.5236), mix(HOME[2], 235)], z = shape();
    return aim3(c, mix(q.x, .5), mix(q.y0, z.a < 1 ? .20 : .09), mix(q.y1, z.a < 1 ? .56 : .66));
  }
  function ride() {
    if (!E || !now) return; ns.forEach(clearTimeout); hand = 1; flyT = 0; v.camera.cancelFlight(); clearTimeout(stT); fxOff(); var t0 = 0, D = 30000; $('rd').textContent = '❚❚ 멈추기';
    RD = requestAnimationFrame(function f(n) { if (!RD) return; if (!t0) t0 = n; var t = Math.min(1, (n - t0) / D); E = pose(t); W2 = Object.assign({}, E); put(E); if (!carOn) lights(); fresh(1); v.render(); if (t < 1) RD = requestAnimationFrame(f); else rideStop(); });
  }
  /* 영상 → 3D: 영상이 끝난 자리와 3D 타워 자리가 같아졌을 때, 아래(강물)에서 위(타워 꼭대기)로 실제가 차오른다 */
  var IN = null;
  function intro(again) {
    var bx = $('iv'), vd = bx && bx.querySelector('video'); if (!bx || IN) return; rideStop(); var fx = bx.querySelector('canvas'), ms = bx.querySelector('span'), t0 = performance.now(), ended = 0, w0 = 0, sp = []; IN = 1;
    bx.style.display = ''; bx.style.opacity = 1; vd.style.webkitMaskImage = vd.style.maskImage = 'none'; ms.textContent = ''; vd.playbackRate = .8; try { vd.currentTime = 0; } catch (e) { } var pl = vd.play(); if (pl) pl.catch(function () { ended = 1; }); vd.onended = function () { ended = 1; }; vd.onerror = function () { ended = 1; };
    var skip = 0; bx.onclick = function () { skip = 1; };
    function ready() { return carOn && E && now && NS && NS.ready && Date.now() > flyT && dmx > 8 && TS && (TS._processingQueue.length < 5 && s.globe.tilesLoaded || performance.now() - t0 > 30000 && dmx > 25 && TS._processingQueue.length < 14); }
    (function f(n) {
      n = performance.now(); var q = cover(), D = vd.duration || 14, k = clp(vd.currentTime / D, 0, 1), e = k * k * (3 - 2 * k); if (ended) e = 1; var ox = shape().a < 1 ? q.ox * e : q.ox; /* 세로 화면은 강변북로에서 타워 쪽으로 천천히 훑는다 */
      vd.style.width = q.W + 'px'; vd.style.height = q.H + 'px'; vd.style.left = -ox + 'px';
      if (!w0) {
        var ok = ready(), late = n - t0 > 50000; if (ended && !ok) ms.textContent = '실제 서울로 바뀌는 중입니다'; if ((ended || skip) && !ok && !late && ready.t !== (n / 400 | 0)) { ready.t = n / 400 | 0; s.requestRender(); lights(); }
        if ((ended || skip) && (ok || late)) { ns.forEach(clearTimeout); clearTimeout(stT); v.camera.cancelFlight(); flyT = 0; hand = 1; home(); E = pose(0); W2 = Object.assign({}, E); put(E); v.render(); lkey = ''; lights(); w0 = n + 350; ms.textContent = ''; if (skip && !ended) { vd.pause(); } }
        requestAnimationFrame(f); return;
      }
      /* 차오르는 동안 */
      var u = clp((n - w0) / 3600, 0, 1), y = (u < .5 ? 2 * u * u : 1 - Math.pow(2 - 2 * u, 2) / 2), Z = shape(), H = Z.h, W = Z.w, top1 = H * (1 - y * 1.22), m = 'linear-gradient(to bottom,#000 ' + (top1 / q.H * 100 - 9).toFixed(2) + '%,transparent ' + (top1 / q.H * 100 + 9).toFixed(2) + '%)'; vd.style.webkitMaskImage = vd.style.maskImage = m;
      if (fx.width !== W || fx.height !== H) { fx.width = W; fx.height = H; } var x = fx.getContext('2d'); x.clearRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
      if (u > 0 && u < .97) for (var i = 0; i < (mob ? 7 : 14); i++) sp.push([Math.random() * W, top1 + (Math.random() - .5) * H * .13, (Math.random() - .5) * 14, -20 - Math.random() * 60, n, 700 + Math.random() * 900, .6 + Math.random() * 1.5]);
      sp = sp.filter(function (p) { return n - p[4] < p[5]; }); sp.forEach(function (p) { var a = (n - p[4]) / p[5], g = Math.sin(Math.PI * a); x.fillStyle = 'rgba(255,' + (190 + 40 * g | 0) + ',' + (110 + 80 * g | 0) + ',' + (g * .85).toFixed(3) + ')'; x.beginPath(); x.arc(p[0] + p[2] * a, p[1] + p[3] * a, p[6], 0, 7); x.fill(); });
      if (u < 1 || sp.length) { requestAnimationFrame(f); return; }
      bx.style.display = 'none'; vd.pause(); IN = null; ride();
    })();
  }
  function grab() { if (!E) return; rideStop(); LK = null; hand = 1; psOff(); if (Date.now() < flyT) { v.camera.cancelFlight(); flyT = 0; } clearTimeout(tou); clearTimeout(stT); if (tou !== 1) { tou = 1; fxOff(); tune(); } if (!raf) { rt = performance.now(); raf = requestAnimationFrame(glide); } }
  function letgo() { if (tou === 1) tou = setTimeout(function () { tou = 0; tune(); stN = 0; still(); }, 380); }
  function put(e) {
    var d = Math.PI / 180, b = e.d * Math.cos(e.p * d), la = e.la - b * Math.cos(e.h * d) / 110950, lo = e.lo - b * Math.sin(e.h * d) / (111320 * Math.cos(e.la * d)), g = gh(lo, la) || 0;
    if (25 + e.z - e.d * Math.sin(e.p * d) < g + 9) { e.p = -Math.asin(clp((g + 9 - 25 - e.z) / e.d, -1, 1)) / d; if (e === E && W2.p > e.p) W2.p = e.p; }
    v.camera.wsFarDistanceFor3DTiles = mob ? 5000 : 6000; lens(e.vf); v.camera.setView(see([e.la, e.lo, e.z, 0, 0, e.p], e.h, e.d)); s.requestRender();
  }
  /* 손끝을 부드럽게 따라가고 스르르 멈춘다 */
  function glide(n) {
    var dt = Math.min(80, n - rt); rt = n; var k = 1 - Math.exp(-dt / 85), far = 0; ['la', 'lo', 'z', 'h', 'p'].forEach(function (q) { var x = W2[q] - E[q]; E[q] += x * k; far = Math.max(far, Math.abs(x) * (q === 'la' || q === 'lo' ? 1e5 : 1) / (q === 'z' ? 4 : 1)); }); var y = Math.log(W2.d / E.d); E.d *= Math.exp(y * k); far = Math.max(far, Math.abs(y) * 200);
    if (LK) aim(); put(E); fresh(0); if (far > .06 || Object.keys(ptr).length) raf = requestAnimationFrame(glide); else { raf = 0; letgo(); }
  }
  /* 시선(mv=2): 선 자리는 그대로 두고 고개만 돌린다. 바라보는 땅 위의 점을 새 중심으로 잡아 두면, 이어서 이동해도 그 각도와 높이가 유지된다 */
  var LK = null, P2 = null;
  function stand() { var d = Math.PI / 180, b = E.d * Math.cos(E.p * d); LK = { la: E.la - b * Math.cos(E.h * d) / 110950, lo: E.lo - b * Math.sin(E.h * d) / (111320 * Math.cos(E.la * d)), z: 25 + E.z - E.d * Math.sin(E.p * d), D: Math.max(E.d, now.g[3]) }; LK.g = gh(LK.lo, LK.la) || 0; W2 = Object.assign({}, E); }
  function aim() {
    var d = Math.PI / 180, sn = Math.sin(E.p * d), D = sn < -.01 ? clp((LK.z - LK.g) / -sn, 110, LK.D) : LK.D, b = D * Math.cos(E.p * d);
    E.d = D; E.la = LK.la + b * Math.cos(E.h * d) / 110950; E.lo = LK.lo + b * Math.sin(E.h * d) / (111320 * Math.cos(E.la * d)); E.z = LK.z - 25 + D * sn; W2.la = E.la; W2.lo = E.lo; W2.z = E.z; W2.d = E.d;
  }
  /* 한 손 조작: 한 손가락은 이동(mv=0), ▲▼는 보는 방향 그대로 카메라만 오르내린다(누르고 있으면 계속) */
  var mv = 0;
  function rise(k) {
    if (!E) return; grab(); var d = Math.PI / 180, b = W2.d * Math.cos(W2.p * d), g = gh(W2.lo - b * Math.sin(W2.h * d) / (111320 * Math.cos(W2.la * d)), W2.la - b * Math.cos(W2.h * d) / 110950) || 0;
    W2.z = clp(W2.z + k * clp(W2.d * .06, 10, 90), Math.max(Math.min(5, W2.z), g + 12 - 25 + W2.d * Math.sin(W2.p * d)), now.g[2] + 350);
  }
  function hold(id, k) {
    var b = $(id), t = 0, end = function () { clearInterval(t); t = 0; };
    b.addEventListener('click', function (e) { if (!e.detail) rise(k); }); b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    b.addEventListener('pointerdown', function (e) { if (e.button) return; end(); rise(k); var n = 0; t = setInterval(function () { if (++n > 3) rise(k * .12); }, 90); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (q) { b.addEventListener(q, end); }); addEventListener('blur', end);
  }
  function zoom(f) { W2.d = clp(W2.d * f, 110, 4200); }
  function hands() {
    var c = s.canvas, two = function () { var k = Object.keys(ptr), a = ptr[k[0]], b = ptr[k[1]]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
    c.style.touchAction = 'none';
    c.addEventListener('pointerdown', function (e) { if (!E) { hand = 1; clearTimeout(tou); tou = 1; fxOff(); tune(); s.requestRender(); return; } try { c.setPointerCapture(e.pointerId); } catch (x) { } ptr[e.pointerId] = [e.clientX, e.clientY]; if (Object.keys(ptr).length === 1) moved = 0; pg = Object.keys(ptr).length === 2 ? two() : null; P2 = pg ? { x: pg.x, y: pg.y, d: pg.d, a: pg.a, k: 0, s: {} } : null; if (P2) Object.keys(ptr).forEach(function (k) { P2.s[k] = ptr[k].slice(); }); grab(); if (mv === 2 && !pg) stand(); });
    c.addEventListener('pointermove', function (e) {
      var q = ptr[e.pointerId]; if (!q) return; var dx = e.clientX - q[0], dy = e.clientY - q[1], n = Object.keys(ptr).length; q[0] = e.clientX; q[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (n === 1 && P2) return; /* 두 손가락 뒤에 남은 한 손가락은 다 뗄 때까지 쉰다 */
      if (n === 1 && LK) { W2.h -= dx * .14; W2.p = clp(W2.p - dy * .16, -82, 14); return; }
      if (n === 1 && (mv === 1) !== (e.buttons === 2 || e.shiftKey)) { W2.h += dx * .17; W2.p = clp(W2.p - dy * .12, -82, 14); return; }
      var t = n === 2 ? two() : null, mx = t && pg ? t.x - pg.x : dx, my = t && pg ? t.y - pg.y : dy, d = Math.PI / 180, m = 2 * Math.tan(v.camera.frustum.fovy / 2) * W2.d / c.clientHeight, sh = Math.sin(W2.h * d), ch = Math.cos(W2.h * d), f = my * m / Math.max(.4, Math.sin(Math.abs(W2.p) * d));
      /* 두 손가락: 나란히 위아래로 끌면 선 자리에서 고개만 숙이고 들고, 벌리거나 비틀면 확대·회전·이동. 처음 움직임으로 한 번만 정한다 */
      if (t && pg && !P2.k) {
        var u = Object.keys(ptr).map(function (k) { var g = P2.s[k] || ptr[k]; return [ptr[k][0] - g[0], ptr[k][1] - g[1]]; }), l0 = Math.hypot(u[0][0], u[0][1]), l1 = Math.hypot(u[1][0], u[1][1]), hi = Math.max(l0, l1);
        /* 두 손가락의 신호는 번갈아 오므로, 나머지 한 손가락도 움직였는지 보고 정한다 */
        if (hi < 9 || Math.min(l0, l1) < 4 && hi < 30) return;
        var y0 = u[0][1], y1 = u[1][1]; if (y0 * y1 > 0 && Math.min(Math.abs(y0), Math.abs(y1)) > .35 * Math.max(Math.abs(y0), Math.abs(y1)) && Math.abs(y0 + y1) > 1.2 * Math.abs(u[0][0] + u[1][0])) { P2.k = 2; stand(); } else { P2.k = 1; pg = P2; mx = t.x - pg.x; my = t.y - pg.y; f = my * m / Math.max(.4, Math.sin(Math.abs(W2.p) * d)); }
      }
      if (t && P2.k === 2) { if (pg) W2.p = clp(W2.p - (t.y - pg.y) * .2, -82, 14); pg = t; return; }
      if (t && pg) { zoom(Math.pow(pg.d / t.d, 1.55)); var a = t.a - pg.a; if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI; W2.h -= a / d * .8; } if (t) pg = t;
      var ex = -mx * m * ch + f * sh, ny = mx * m * sh + f * ch, X = (W2.lo - now.g[1]) * 88300 + ex, Y = (W2.la - now.g[0]) * 110950 + ny, L = Math.hypot(X, Y), L0 = Math.max(2600, Math.hypot((W2.lo - now.g[1]) * 88300, (W2.la - now.g[0]) * 110950)), l = L > L0 ? L0 / L : 1; W2.lo = now.g[1] + X * l / 88300; W2.la = now.g[0] + Y * l / 110950;
    });
    ['pointerup', 'pointercancel'].forEach(function (k) { c.addEventListener(k, function (e) { if (!ptr[e.pointerId]) return; delete ptr[e.pointerId]; pg = null; if (!E || Object.keys(ptr).length) return; var n = Date.now(); if (moved < 9 && k === 'pointerup') { if (n - tapT < 340) { zoom(.6); tapT = 0; } else tapT = n; } }); });
    /* 명소가 아닌 일반 주소: 브이월드 원래 조작 그대로, 손을 떼면 덮는 장면을 다시 켠다 */
    ['pointerup', 'pointercancel'].forEach(function (k) { addEventListener(k, function () { if (!E && tou) { clearTimeout(tou); tou = setTimeout(function () { tou = 0; tune(); }, 1400); } }, true); });
    c.addEventListener('wheel', function (e) { if (!E) return; e.preventDefault(); grab(); zoom(Math.exp(clp(e.deltaY, -160, 160) * .0018)); }, { passive: false });
    c.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    $('lp1').addEventListener('click', function () { if (E) { grab(); zoom(.66); } }); $('lm1').addEventListener('click', function () { if (E) { grab(); zoom(1.5); } });
    hold('lu', 1); hold('ld', -1); $('lq').addEventListener('click', function () { mode1((mv + 1) % 3); });
    $('l0').addEventListener('click', function () { if (!E) return; grab(); var g = now.g; W2 = { la: g[0], lo: g[1], z: g[2], h: E.h + ((g[4] - E.h + 540) % 360 + 360) % 360 - 180, p: g[5], d: g[3] }; });
  }
  /* 멈추면 한 장 선명하게 그리고, 건물이 더 들어오는 동안만 가끔 새로 그린다 */
  function still() {
    clearTimeout(stT); if (!v || !now || tou) return; if (Date.now() < flyT) { stT = setTimeout(still, 300); return; }
    if (E && !hand && !play && mode !== 'auto' && C.Cartesian3.distance(v.camera.positionWC, see([E.la, E.lo, E.z, 0, 0, E.p], E.h, E.d).destination) > E.d * .5) put(E);
    tune(); var k = (TS && TS.statistics ? TS.statistics.selected + '/' + TS._processingQueue.length : '') + s.globe.tilesLoaded; if (k !== stK) { stK = k; stN = 0; } stN++;
    if (!play && !(flow() && mob)) { setTimeout(lights, 60); s.requestRender(); } if (stN < 7) stT = setTimeout(still, 1100);
  }
  /* ── 불빛 층: 화면 위에 따로 그려서 3D가 멈춰 있어도 자동차가 달린다. 길은 실제 도로 자료, 차는 연출이다 ── */
  var LA = null, cars = [], VP = null, dmap = null, dW = 0, dH = 0, lkey = '', carOn = 0, carT = 0, SP = {};
  function sprite(r, g, b, h) { var c = document.createElement('canvas'); c.width = c.height = 48; var x = c.getContext('2d'), q = x.createRadialGradient(24, 24, 0, 24, 24, 24), f = 'rgba(' + r + ',' + g + ',' + b + ','; q.addColorStop(0, h ? 'rgba(255,250,235,1)' : f + '1)'); q.addColorStop(.14, f + '.80)'); q.addColorStop(.28, f + '.34)'); q.addColorStop(.5, f + '.11)'); q.addColorStop(.75, f + '.03)'); q.addColorStop(1, f + '0)'); x.fillStyle = q; x.fillRect(0, 0, 48, 48); return c; }
  function geo(R) {
    if (R !== roads && roads) return; var L = [], at = {}, cx = CC, m = Math.cos(cx[0] * Math.PI / 180) * 111320;
    R.raw.forEach(function (q) {
      var l = q[0], P = [], n = 0, o = q[3] ? 4.6 : 2.6; if (Math.hypot((l[0][0] - cx[1]) * m, (l[0][1] - cx[0]) * 110950) > RL + 100) return;
      for (var i = 0; i < l.length; i++) { var a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], tx = (b[0] - a[0]) * m, ty = (b[1] - a[1]) * 110950, t = Math.hypot(tx, ty) || 1, x = l[i][0] + ty / t * o / m, y = l[i][1] - tx / t * o / 110950;
        var h = gh(l[i][0], l[i][1]); if (h === undefined) h = l[i].h === undefined ? g0 : l[i].h; else l[i].h = h; h = q[2] ? deck(l[i]) + .8 : h + 2.2; var w = C.Cartesian3.fromDegrees(x, y, h); if (i) n += C.Cartesian3.distance(w, P[P.length - 1].w); P.push({ w: w, s: n, r: Math.hypot((x - cx[1]) * m, (y - cx[0]) * 110950) }); }
      /* 긴 구간은 잘게 나눈다: 한쪽 끝이 화면 밖이어도 빛줄기가 비지 않게 */
      if (q[3] || q[2]) { var Z = [P[0]]; for (var j1 = 1; j1 < P.length; j1++) { var u = P[j1 - 1], w1 = P[j1], m1 = Math.ceil((w1.s - u.s) / 70); for (var t1 = 1; t1 <= m1; t1++) { var e1 = t1 / m1; Z.push(t1 === m1 ? w1 : { w: C.Cartesian3.lerp(u.w, w1.w, e1, new C.Cartesian3()), s: u.s + (w1.s - u.s) * e1, r: u.r + (w1.r - u.r) * e1 }); } } P = Z; }
      if (n < 12) return; var k = { P: P, n: n, star: q[1], big: q[3], br: q[2], hw: q[4], e: Math.round(l[l.length - 1][0] * 8e3) + ',' + Math.round(l[l.length - 1][1] * 1e4) }, b0 = Math.round(l[0][0] * 8e3) + ',' + Math.round(l[0][1] * 1e4); (at[b0] = at[b0] || []).push(k); L.push(k);
    });
    R.L = L; R.at2 = at; R.H = R.pts.map(function (p, i) { return { w: R.a.get(i).position, r: Math.hypot((p[0] - cx[1]) * m, (p[1] - cx[0]) * 110950), t: p[2] ? 1 : p[3] ? 3 : p[4] ? 2 : 0 }; }).filter(function (q) { return q.r < RL; });
    cars = []; var N = mob ? 420 : 900, tot = 0; L.forEach(function (k) { k.c = k.n * (k.big ? 1 : k.star ? .55 : k.br ? 1 : .3); tot += k.c; }); if (tot) for (var j = 0; j < Math.min(N, tot / 42); j++) { var z = Math.random() * tot, q = 0; while (q < L.length - 1 && (z -= L[q].c) > 0) q++; cars.push({ k: L[q], s: Math.random() * L[q].n, v: (L[q].big || L[q].br ? 14 : 8) * (.75 + Math.random() * .5), a: 0 }); } lkey = ''; if (now && NS) { stN = 0; clearTimeout(stT); stT = setTimeout(still, 200); }
  }
  function lightsOff() { lkey = ''; carOn = 0; if (LA) LA.forEach(function (c) { c.style.transition = 'none'; c.style.opacity = 0; }); }
  function pj(w, o) { var m = VP, x = w.x, y = w.y, z = w.z, q = m[3] * x + m[7] * y + m[11] * z + m[15]; o.d = q; if (q < 5) return false; o.x = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / q * .5 + .5) * LA.w; o.y = (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / q * .5) * LA.h; return o.x > -20 && o.x < LA.w + 20 && o.y > -20 && o.y < LA.h + 20; }
  /* 건물 뒤에 가린 불빛은 뺀다 */
  /* 가림 그림은 몇 장에 한 번만 새로 뜬다. 그 사이에는 '뜰 때의 시점(VD)'으로 되짚어 보므로 불빛이 밀리지 않는다 */
  var VD = null, O9 = {}, dmx = 0;
  function pm(m, w, o) { var x = w.x, y = w.y, z = w.z, q = m[3] * x + m[7] * y + m[11] * z + m[15]; o.d = q; if (q < 5) return false; o.x = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / q * .5 + .5) * LA.w; o.y = (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / q * .5) * LA.h; return true; }
  function view() { var c = v.camera; return C.Matrix4.toArray(C.Matrix4.multiply(c.frustum.projectionMatrix, c.viewMatrix, new C.Matrix4())); }
  function seen(w) { if (!dmap || !VD) return true; var o = O9; if (!pm(VD, w, o) || o.x < 0 || o.y < 0 || o.x > LA.w || o.y > LA.h) return true; var i = clp(o.x / LA.w * dW | 0, 0, dW - 1), j = clp(o.y / LA.h * dH | 0, 0, dH - 1), q = dmap[(j * dW + i) * 4]; return q > 252 || o.d * LA.k(o) < 40 * Math.exp(q / 255 * 4.6) * 1.06 + 8; }
  /* 물 자리만 남기는 가림판 */
  var WM = null, WS = null, RP = null;
  function wmask() { WM = WM || document.createElement('canvas'); WM.width = dW; WM.height = dH; var x = WM.getContext('2d'), m = x.createImageData(dW, dH), d = m.data; for (var i = 0; i < d.length; i += 4) d[i + 3] = dmap[i + 1] > 128 ? 255 : 0; x.putImageData(m, 0, 0); }
  function wet(o) { if (!dmap || o.x < 0 || o.y < 0 || o.x >= LA.w || o.y >= LA.h) return false; return dmap[((o.y / LA.h * dH | 0) * dW + (o.x / LA.w * dW | 0)) * 4 + 1] > 128; }
  function streakPic(r, g, b) { var c = document.createElement('canvas'); c.width = 16; c.height = 128; var x = c.getContext('2d'), m = x.createImageData(16, 128); for (var j = 0; j < 128; j++) for (var i = 0; i < 16; i++) { var u = (i - 7.5) / 7.5, t = j / 127, k = Math.exp(-u * u * 3.2) * Math.min(1, t * 7) * Math.pow(1 - t, 1.5), q = (j * 16 + i) * 4; m.data[q] = r; m.data[q + 1] = g; m.data[q + 2] = b; m.data[q + 3] = 255 * k; } x.putImageData(m, 0, 0); return c; }
  /* 잔물결: 가로로 짧게 끊기는 무늬 */
  function ripple() { var c = document.createElement('canvas'); c.width = 256; c.height = 256; var x = c.getContext('2d'); for (var i = 0; i < 1500; i++) { var w = 4 + Math.random() * 26, X = Math.random() * 256, Y = Math.random() * 256; x.fillStyle = 'rgba(0,0,0,' + (.25 + Math.random() * .6) + ')'; [0, 256].forEach(function (o) { x.fillRect(X - o, Y, w, .7 + Math.random() * 1.3); }); } return c; }
  /* 물 가림판을 강물 면을 따라 지금 시점으로 옮긴다 */
  function slide() {
    if (!VD || VD === VP || !road.wp) return null; var I = C.Matrix4.inverse(C.Matrix4.fromArray(VD), new C.Matrix4()), N = C.Ellipsoid.WGS84.geodeticSurfaceNormal(road.wp, new C.Cartesian3()), A = [], B = [];
    var S = [[.15, .88], [.85, .88], [.5, .68]]; for (var i = 0; i < 3; i++) { var nx = S[i][0] * 2 - 1, ny = 1 - S[i][1] * 2, p = [-.5, .9].map(function (z) { var q = C.Matrix4.multiplyByVector(I, new C.Cartesian4(nx, ny, z, 1), new C.Cartesian4()); return new C.Cartesian3(q.x / q.w, q.y / q.w, q.z / q.w); }), d = C.Cartesian3.subtract(p[1], p[0], new C.Cartesian3()), k = C.Cartesian3.dot(C.Cartesian3.subtract(road.wp, p[0], new C.Cartesian3()), N) / C.Cartesian3.dot(d, N), o = {}; if (!(k > 0) || !isFinite(k)) return null; C.Cartesian3.multiplyByScalar(d, k, d); C.Cartesian3.add(p[0], d, d); if (!pm(VP, d, o)) return null; A.push([S[i][0] * LA.w, S[i][1] * LA.h]); B.push([o.x, o.y]); }
    var x1 = A[1][0] - A[0][0], y1 = A[1][1] - A[0][1], x2 = A[2][0] - A[0][0], y2 = A[2][1] - A[0][1], D = x1 * y2 - x2 * y1, g = function (j) { var u = B[1][j] - B[0][j], w = B[2][j] - B[0][j]; return [(u * y2 - w * y1) / D, (w * x1 - u * x2) / D]; }, X = g(0), Y = g(1); return [X[0], Y[0], X[1], Y[1], B[0][0] - X[0] * A[0][0] - X[1] * A[0][1], B[0][1] - Y[0] * A[0][0] - Y[1] * A[0][1]];
  }
  function water() {
    if (wh === null) { var h = gh(127.0985, 37.5245); if (h === undefined) return; wh = h; } var W = LA.w, H = LA.h, R = LA.R; WS = WS || document.createElement('canvas'); if (WS.width !== LA[0].width || WS.height !== LA[0].height) { WS.width = LA[0].width; WS.height = LA[0].height; }
    var x = WS.getContext('2d'), a = {}, a0 = {}, N = new C.Cartesian3(), P = new C.Cartesian3(); x.setTransform(R, 0, 0, R, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H); x.globalCompositeOperation = 'lighter'; if (!SP.s) { SP.s = streakPic(255, 158, 70); SP.s2 = streakPic(255, 214, 160); SP.s3 = streakPic(255, 70, 40); }
    C.Ellipsoid.WGS84.geodeticSurfaceNormal(C.Cartesian3.fromDegrees(CC[1], CC[0]), N);
    roads.H.forEach(function (q, i) { if (q.t === 0 && i % 3) return; var k = C.Cartesian3.dot(C.Cartesian3.subtract(q.w, road.wp || (road.wp = C.Cartesian3.fromDegrees(127.0985, 37.5245, wh)), P), N); /* 지구 곡면 보정 */ var dx = C.Cartesian3.magnitude(P); k += dx * dx / 12742000; C.Cartesian3.multiplyByScalar(N, -2 * Math.max(k, 3), P); C.Cartesian3.add(q.w, P, P); if (!pj(P, a) || !pm(VD || VP, P, a0)) return;
      var z = clp(7 * LA.f / a.d, 1.6, 9), h = clp((q.t === 3 ? 95 : q.t === 2 ? 80 : 50) * (LA.h / 700) * clp(1900 / a.d, .45, 1.7), 14, 210), far = 1; if (!wet(a0)) { /* 둔치에 가린 몫은 물가부터 비친다 */ var y0 = a0.y, e = Math.min(LA.h * .11, 90), g = 0; for (g = 3; g < e; g += 3) { a0.y = y0 + g; if (wet(a0)) break; } if (g >= e) return; a.y += g; far = .9 - .5 * g / e; } x.globalAlpha = far * [.16, .25, .46, .62][q.t] * clp((RL - q.r) / 900, 0, 1); x.drawImage(i % 11 === 0 ? SP.s3 : i % 5 === 0 ? SP.s2 : SP.s, a.x - z, a.y - h * .10, z * 2, h); });
    /* 타워가 물에 비친 빛 */
    for (var t = 0; t < 26; t++) { C.Cartesian3.fromDegrees(127.10272, 37.51251, 2 * wh - 20 - t * 21.5, undefined, P); if (!pj(P, a)) continue; var f = .5 + .5 * t / 25, z2 = clp((42 - t * .9) * LA.f / a.d, 3, 60); x.globalAlpha = .16 * f + (t > 22 ? .22 : 0); x.drawImage(SP.w2 || (SP.w2 = streakPic(255, 236, 206)), a.x - z2, a.y - 8, z2 * 2, clp(70 * LA.f / a.d, 20, 90)); }
    if (WM) { x.globalAlpha = 1; x.globalCompositeOperation = 'destination-in'; x.imageSmoothingEnabled = true; var T = slide(); if (T) x.setTransform(R * T[0], R * T[1], R * T[2], R * T[3], R * T[4], R * T[5]); x.drawImage(WM, 0, 0, W, H); x.setTransform(R, 0, 0, R, 0, 0); } x.globalCompositeOperation = 'source-over';
  }
  var wT = 0;
  function waves(n, now1) {
    if (!WS || !now1 && n - wT < 66) return; wT = n; RP = RP || ripple(); var x = LA[2].getContext('2d'), R = LA.R, o = {}, ox = 0, oy = 0; if (road.wp && pm(VP, road.wp, o)) { ox = o.x; oy = o.y; }
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, LA[2].width, LA[2].height); x.drawImage(WS, 0, 0); x.globalCompositeOperation = 'destination-out'; x.fillStyle = waves.p || (waves.p = x.createPattern(RP, 'repeat'));
    x.setTransform(R, 0, 0, R, (ox + 8 * Math.sin(n / 1900)) % 256 * R, (oy + n / 130) % 256 * R); x.fillRect(-300, -300, LA.w + 600, LA.h + 600); x.setTransform(R * 1.37, 0, 0, R * .8, (ox - 9 * Math.sin(n / 1500)) % 350.72 * R, (oy - n / 210) % 204.8 * R); x.fillRect(-300, -300, LA.w + 600, LA.h * 1.3 + 600);
  }
  function depthPic(skip) {
    dW = mob ? 300 : 520; dH = Math.max(40, Math.round(dW * LA.h / LA.w)); var c = depthPic.c = depthPic.c || document.createElement('canvas'); if (c.width !== dW || c.height !== dH) { c.width = dW; c.height = dH; } var x = c.getContext('2d', { willReadFrequently: true });
    DBG = 1; try { s.requestRender(); v.render(); VD = view(); x.imageSmoothingEnabled = false; x.drawImage(s.canvas, 0, 0, dW, dH); dmap = x.getImageData(0, 0, dW, dH).data; wmask(); } catch (e) { dmap = null; } DBG = 0; if (!skip && (!mob || !(FX && FX.on))) { s.requestRender(); v.render(); }
  }
  function lights() {
    if (!v || !now || !roads || !roads.L || Date.now() < flyT || K < .9 || LIT < .3 || !NS || !NS.ready) { if (LA && carOn) lightsOff(); return; }
    var c = v.camera, p = c.positionWC, key = [p.x.toFixed(1), p.y.toFixed(1), p.z.toFixed(1), c.heading.toFixed(4), c.pitch.toFixed(4), s.canvas.clientWidth, s.canvas.clientHeight].join(), dk = TS && TS.statistics ? TS.statistics.selected + '/' + TS.statistics.numberOfTilesWithContentReady : '';
    if (tou || key === lkey && dk === lights.dk) return; lkey = key; lights.dk = dk;
    if (!LA) { var bx = document.createElement('div'); bx.style.cssText = 'position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden'; var af = FX ? FX.c[0].parentNode : s.canvas; af.parentNode.insertBefore(bx, af.nextSibling); LA = [0, 1, 2].map(function () { var q = document.createElement('canvas'); q.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;opacity:0;transition:opacity .35s'; bx.appendChild(q); return q; }); SP = { l: sprite(255, 168, 84), w: sprite(255, 236, 200, 1), r: sprite(255, 44, 26), g: sprite(255, 176, 70) }; }
    else if (FX && LA[0].parentNode.previousSibling !== FX.c[0].parentNode) { var fb = FX.c[0].parentNode; fb.parentNode.insertBefore(LA[0].parentNode, fb.nextSibling); }
    var W = s.canvas.clientWidth, H = s.canvas.clientHeight, R = Math.min(2, devicePixelRatio || 1); LA.w = W; LA.h = H; LA.R = R; LA.forEach(function (q) { if (q.width !== Math.round(W * R) || q.height !== Math.round(H * R)) { q.width = Math.round(W * R); q.height = Math.round(H * R); } });
    depthPic(); VP = VD || view(); paint(); waves(performance.now(), 1);
    LA.forEach(function (q) { q.style.transition = 'opacity .35s'; q.style.opacity = 1; }); if (!carOn) { carOn = 1; carT = performance.now(); requestAnimationFrame(drive); }
  }
  /* 3D 한 장이 그려질 때마다 불린다. 시점이 움직였으면 같은 순간에 불빛도 그 시점으로 다시 그린다 */
  var syT = 0, syN = 0;
  function sync() {
    if (DBG || !LA || !carOn || !VP || K < .9) return; if (LA.w !== s.canvas.clientWidth || LA.h !== s.canvas.clientHeight) { lkey = ''; return; } var m = view(), a = {}, b = {}, mv1 = 0;
    (sync.p = sync.p || [C.Cartesian3.fromDegrees(127.1027, 37.5125, 500), C.Cartesian3.fromDegrees(127.0985, 37.5245, 6), C.Cartesian3.fromDegrees(127.094, 37.521, 25)]).forEach(function (w) { if (pm(m, w, a) !== pm(VP, w, b) || Math.hypot(a.x - b.x, a.y - b.y) > .12) mv1 = 1; }); if (!mv1) return;
    VP = m; syT = performance.now(); paint(); carsDraw(syT); waves(syT, 1);
  }
  /* 움직이는 동안 가림 그림을 몇 장에 한 번 새로 뜬다 */
  function fresh(skip) { if (!LA || !carOn || !NS || !NS.ready) return; var far = 0, a = {}, b = {};
    /* 화면이 많이 밀렸으면 횟수를 기다리지 않고 바로 새로 뜬다(새로 드러난 강물이 비지 않게) */
    if (VD && sync.p) { var m = view(); sync.p.forEach(function (w) { if (pm(m, w, a) && pm(VD, w, b)) far = Math.max(far, Math.hypot(a.x - b.x, a.y - b.y)); }); } if (++syN % (mob ? 8 : 3) === 0 || far > LA.w * .04) { depthPic(skip); syN = 0; } }
  function paint() {
    var c = v.camera, W = LA.w, H = LA.h, R = LA.R;
    var ty = Math.tan(c.frustum.fovy / 2), tx = ty * W / H; LA.k = function (o) { var a = (o.x / W * 2 - 1) * tx, b = (o.y / H * 2 - 1) * ty; return Math.sqrt(1 + a * a + b * b); }; LA.f = H / (2 * ty); LA.dim = 1 - .45 * G;
    var x = LA[0].getContext('2d'), a = {}, b = {}; x.setTransform(R, 0, 0, R, 0, 0); x.clearRect(0, 0, W, H); x.globalCompositeOperation = 'lighter'; x.lineCap = 'butt';
    /* 길바닥에 번지는 옅은 빛 */
    roads.L.forEach(function (k) { if (!k.big && !k.br) return; for (var i = 1; i < k.P.length; i++) { var u = k.P[i - 1], w = k.P[i], f = clp((RL - w.r) / 900, 0, 1); if (!f) continue; var u1 = pj(u.w, a), w1 = pj(w.w, b); if (!u1 && !w1 || a.d < 5 || b.d < 5) continue; if (!seen(u.w) || !seen(w.w)) continue; x.strokeStyle = 'rgba(255,140,58,' + ((k.hw ? .10 : .09) * f).toFixed(3) + ')'; x.lineWidth = clp((k.hw ? 20 : 12) * LA.f / b.d, 1, 22); x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke();
      /* 긴 노출로 찍은 듯한 차량 빛줄기: 다가오는 쪽은 흰빛, 멀어지는 쪽은 붉은빛 */
      f *= clp(a.d / 1500, .35, 1); var wt = b.d < a.d, lw = clp((k.hw ? 2.8 : 1.8) * LA.f / b.d, .6, 5); x.strokeStyle = wt ? 'rgba(255,222,172,' + ((k.hw ? .50 : .26) * f).toFixed(3) + ')' : 'rgba(255,48,26,' + ((k.hw ? .60 : .26) * f).toFixed(3) + ')'; x.lineWidth = lw; x.stroke(); x.globalAlpha = .16; x.lineWidth = lw * 4.5; x.stroke(); x.globalAlpha = 1; if (k.hw) { x.strokeStyle = wt ? 'rgba(255,240,214,' + (.45 * f).toFixed(3) + ')' : 'rgba(255,110,70,' + (.40 * f).toFixed(3) + ')'; x.lineWidth = lw * .35; x.stroke(); } } });
    /* 가로등 */
    roads.H.forEach(function (q) { var f = clp((RL - q.r) / 900, 0, 1); if (!f || !pj(q.w, a) || !seen(q.w)) return; var z = clp([5, 5.5, 7.5, 8][q.t] * LA.f / a.d, 1.7, 15); x.globalAlpha = [.55, .6, .85, .9][q.t] * f * LA.dim; x.drawImage(SP.l, a.x - z, a.y - z, z * 2, z * 2); });
    /* 63빌딩 둘레에 번지는 금빛 */
    if (now.k === '63빌딩' && pj(C.Cartesian3.fromDegrees(126.9402, 37.5198, 140), a)) { var z = 175 * LA.f / a.d; x.globalAlpha = .20 * LA.dim; x.drawImage(SP.g, a.x - z * .62, a.y - z * 1.12, z * 1.24, z * 2.24); }
    x.globalAlpha = 1; water();
  }
  function along(k, d, o) { var P = k.P, i = 1; while (i < P.length - 1 && P[i].s < d) i++; var u = P[i - 1], w = P[i], t = clp((d - u.s) / (w.s - u.s || 1), -.5, 1.5); o.x = u.w.x + (w.w.x - u.w.x) * t; o.y = u.w.y + (w.w.y - u.w.y) * t; o.z = u.w.z + (w.w.z - u.w.z) * t; o.r = u.r + (w.r - u.r) * t; return o; }
  function drive(n) {
    if (!carOn || !LA) return; requestAnimationFrame(drive); n = performance.now(); if (n - carT < 30 || n - syT < 60 || document.hidden) return; waves(n); carsDraw(n);
  }
  function carsDraw(n) {
    var dt = Math.max(0, Math.min(n - carT, 120)) / 1000; carT = n;
    var x = LA[1].getContext('2d'), a = {}, b = {}, q = {}, still1 = matchMedia('(prefers-reduced-motion:reduce)').matches; x.setTransform(LA.R, 0, 0, LA.R, 0, 0); x.clearRect(0, 0, LA.w, LA.h); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
    cars.forEach(function (c) {
      if (!still1) c.s += c.v * dt; c.a = Math.min(1, c.a + dt * 1.6);
      if (c.s > c.k.n) { var t = roads.at2[c.k.e], m = t && t[Math.random() * t.length | 0]; if (m) { c.s -= c.k.n; c.k = m; } else { c.k = roads.L[Math.random() * roads.L.length | 0]; c.s = 0; c.a = 0; } }
      along(c.k, c.s, q); var f = clp((RL - q.r) / 900, 0, 1) * c.a; if (!f || !pj(q, a) || !seen(q)) return; along(c.k, c.s - 9, q); if (!pj(q, b)) return;
      var w = b.d > a.d, z = clp(3.6 * LA.f / a.d, 1.5, 12); x.globalAlpha = f * LA.dim * .5; x.strokeStyle = w ? 'rgb(255,226,176)' : 'rgb(255,52,30)'; x.lineWidth = Math.max(.8, z * .42); x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); x.stroke(); x.globalAlpha = f * LA.dim; x.drawImage(w ? SP.w : SP.r, a.x - z, a.y - z, z * 2, z * 2);
    });
  }
  /* 지도가 준비되면 붙는다 */
  var w8 = setInterval(function () {
    if (!window.Cesium || !window.ws3d || !ws3d.viewer || !ws3d.viewer.scene) return;
    clearInterval(w8); C = Cesium; v = ws3d.viewer; s = v.scene; baseLight = s.light;
    v.shadowMap.size = mob ? 1024 : 2048; v.shadowMap.maximumDistance = 2500; v.shadowMap.darkness = .35;
    try { var bl = new vw.Map().getLayerElement('facility_build'); if (bl && bl._tileset) { bl._tileset.cullRequestsWhileMoving = false; bl._tileset.maximumScreenSpaceError = mob ? 17 : 14; } } catch (e) { }
    if (mob) try { v.resolutionScale = Math.min(1.3, Math.max(1, devicePixelRatio || 1)); } catch (e) { }
    fit(); window.KTSLight = { home: function (c) { HOME = c; home(); E = pose(0); W2 = Object.assign({}, E); hand = 1; ns.forEach(clearTimeout); put(E); v.render(); return E; }, pose: function (t) { E = pose(t); W2 = Object.assign({}, E); put(E); v.render(); return E; }, intro: function () { return IN; }, cov: cover, set: set, at: function (t) { rideStop(); E = pose(t); W2 = Object.assign({}, E); hand = 1; put(E); v.render(); lkey = ''; lights(); }, mv: function (o) { Object.assign(E, o); W2 = Object.assign({}, E); put(E); fresh(1); v.render(); }, E: function () { return E; }, pj: function (lo, la, h) { var a = {}; pm(view(), C.Cartesian3.fromDegrees(lo, la, h), a); return [a.x, a.y]; }, st: function () { return { dq: dq.length, dk: Object.keys(DK).length, car: carOn, roads: roads && roads.H && roads.H.length, drawn: dmx = Math.max(dmx, drawn()), wh: wh, g0: g0, q: TS && TS._processingQueue.length }; }, stage: function () { return NS; } };
    home(); addEventListener('resize', function () { setTimeout(function () { lens(); if (!hand && now && E) { var e = home(); now.g = GO['롯데타워']; now.h = now.g[4]; eSet(now.g, now.g[4], now.g[3]); put(E); } }, 60); });
    if (top && GO[Q.get('go')]) { var g1 = GO[Q.get('go')]; now = { g: g1, h: g1[4], t: Infinity }; }
    origin(LAT, LON);
    var c0 = [LAT, LON], n = 0;
    hands(); $('rd').addEventListener('click', function () { if (IN) return; RD ? rideStop() : ride(); }); $('ri').addEventListener('click', function () { intro(1); }); intro(); $('r0').addEventListener('click', function () { if (IN) return; rideStop(); W2.vf = E.vf = home().vf; now.g = GO['롯데타워']; $('l0').click(); });
    var  gt = setInterval(function () {
      var w = Q.get('go'); if (top && GO[w] && n === 2 && !hand) go(w); if (++n === 1) { var m = Q.get('m') || (top ? 'auto' : ''); if (m === 'auto') { T = psOn() ? 1230 : 930; } if (m && m !== 'day') set(m); }
      else if (LAT === c0[0] && LON === c0[1]) origin(LAT, LON);
      if (n > 7) clearInterval(gt);
    }, 1200);
    v.camera.moveEnd.addEventListener(function () {
      var h = v.scene.canvas, p = s.globe.pick(v.camera.getPickRay(new C.Cartesian2(h.clientWidth / 2, h.clientHeight * .6)), s); if (!p) return;
      var q = C.Cartographic.fromCartesian(p), la = q.latitude * 180 / Math.PI, lo = q.longitude * 180 / Math.PI;
      if (!now && Math.hypot((la - LAT) * 110950, (lo - LON) * 88000) > 2500 && v.camera.positionCartographic.height < 6000) origin(la, lo);
    });
  }, 300);
})();
