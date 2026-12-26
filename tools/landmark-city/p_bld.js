const m=new T.Mesh(I,mat(`attribute vec4 aP,aS;varying vec3 w,l,n,wn;varying vec4 k;void main(){l=position*aS.xyz;n=normal;float c=cos(aP.z),s=sin(aP.z);wn=vec3(n.x*c-n.z*s,n.y,n.x*s+n.z*c);w=vec3(l.x*c-l.z*s+aP.x,l.y-1.5,l.x*s+l.z*c+aP.y);k=vec4(aS.w,aP.w,aS.y,h(aS.w));gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`.replace('void main','float h(float n){return fract(sin(n*91.7)*4375.85);}void main'),
`varying vec3 w,l,n,wn;varying vec4 k;
 /* 창 불빛 색 — 전구색, 노랑, 흰색, 찬 흰색, 살구, 옅은 하늘, 옅은 초록 */
 vec3 wc(float h){return h<.30?vec3(1.,.62,.28):h<.48?vec3(1.,.80,.42):h<.66?vec3(1.,.94,.84):h<.80?vec3(.74,.87,1.):h<.89?vec3(1.,.50,.34):h<.96?vec3(.40,.70,1.):vec3(.55,1.,.78);}
 vec3 led(float h){return h<.26?vec3(.10,.42,1.):h<.44?vec3(.62,.20,1.):h<.62?vec3(.05,.85,.80):h<.80?vec3(1.,.60,.20):h<.92?vec3(1.,.18,.42):vec3(.35,1.,.45);}
 void main(){vec3 c;float se=k.x,h=k.z,r1=h1(se+3.),r2=h1(se+11.);
 vec3 wall=r1<.40?vec3(.034,.034,.040):r1<.62?vec3(.040,.033,.028):r1<.82?vec3(.022,.029,.043):vec3(.045,.043,.043);
 if(n.y>.5){c=wall*.62;}
 else{bool sx=abs(n.x)>.5;vec2 u=vec2(sx?l.z+l.x*2.:l.x+l.z*2.+50.,l.y);vec2 cs=k.y<.5?vec2(4.2,2.9):k.y<1.5?vec2(3.2,3.9):vec2(3.4,3.);
  vec2 q=u/cs,i=floor(q),f=fract(q);float fw=max(fwidth(q.x),fwidth(q.y)),e=fw+.03,sh=1.-smoothstep(.25,.8,fw);
  /* 면마다 밝기가 다르고, 아래는 거리 불빛을 받는다 */
  float face=(sx?(n.x>0.?1.15:.62):(n.z>0.?.95:.42));c=wall*face*(.70+.45*smoothstep(0.,h,l.y));c+=wall*vec3(4.2,2.5,1.3)*exp(-max(l.y,0.)*.085)*.8;
  float win=smoothstep(.20-e,.20+e,f.x)*smoothstep(.80+e,.80-e,f.x)*smoothstep(.30-e,.30+e,f.y)*smoothstep(.80+e,.80-e,f.y);
  c*=1.-.55*win*sh;c*=1.-.30*sh*smoothstep(.10+e,.10-e,f.y);
  if(k.y<.5){float co=abs(fract(u.x/16.8)-.5);c*=1.-.45*smoothstep(.47-fw*.2,.49,co)*sh;}
  if(k.y>.5&&k.y<1.5)c+=vec3(.010,.014,.022)*win*sh*face;
  float pr=k.y<.5?.10:k.y<1.5?.05+.09*k.w:.09;float fl=h2(vec2(i.y,se));bool full=k.y>.5&&k.y<1.5&&fl>.95;if(full)pr=.85;
  float on=step(1.-pr,h2(i+se*3.7+floor(uT/16.+h2(i+se)*9.)*1.37)),hb=h2(i*1.7+se);float b=.22+.85*hb*hb;
  vec3 t=full?wc(.5+.29*r2):wc(fract(h2(i+se*1.3)*.62+r2*.38));vec3 bt=wc(r2*.9);
  float li=mix(on*b*win,pr*.085,smoothstep(.55,1.4,fw));c+=mix(t,bt,smoothstep(.5,1.2,fw))*li;
  /* 몇몇 빌딩만 꼭대기·모서리에 색 조명 */
  if(k.y>.5&&k.y<1.5&&h>58.&&r1>.52){vec3 L=led(r2);float py=fwidth(l.y);c+=L*.75*smoothstep(2.2+py,1.2,h-l.y)*clamp(1.6/max(py,1.),.25,1.);
   if(r1>.84)c+=L*.16*smoothstep(h*.45,h,l.y)*(.4+.6*smoothstep(.16,.10,abs(f.x-.5)));}
  if(k.y<.5&&h>70.&&r1>.86)c+=led(r2)*.30*smoothstep(3.2,2.2,h-l.y);}
 vec3 cd=vec3(0);if(uD>0.){SH=shd(w,normalize(wn));float q1=h1(se+21.);vec3 al=k.y<.5?(q1<.5?vec3(.56,.53,.48):q1<.75?vec3(.50,.44,.36):vec3(.42,.46,.50)):k.y<1.5?(q1<.45?vec3(.17,.25,.33):q1<.7?vec3(.38,.40,.42):vec3(.36,.28,.21)):(q1<.35?vec3(.50,.33,.25):q1<.7?vec3(.58,.55,.50):vec3(.46,.45,.44));
  vec3 nn=normalize(wn);if(n.y>.5){vec2 e2=l.xz;cd=lam(mix(vec3(.36,.37,.36),k.y>1.5&&q1<.6?vec3(.20,.36,.26):vec3(.42,.41,.39),step(.5,h1(se+5.)))*(.85+.25*ns(e2*.5)),vec3(0.,1.,0.));}
  else{bool sx=abs(n.x)>.5;vec2 u=vec2(sx?l.z+l.x*2.:l.x+l.z*2.+50.,l.y);vec2 cs=k.y<.5?vec2(4.2,2.9):k.y<1.5?vec2(3.2,3.9):vec2(3.4,3.);vec2 q=u/cs,f=fract(q);float fw=max(fwidth(q.x),fwidth(q.y)),e=fw+.03,sh=1.-smoothstep(.3,1.1,fw);
   float gl=k.y>.5&&k.y<1.5&&q1<.7?1.:0.;float mg=gl>.5?.06:.16;float win=smoothstep(mg-e,mg+e,f.x)*smoothstep(1.-mg+e,1.-mg-e,f.x)*smoothstep(gl>.5?.10-e:.26-e,gl>.5?.10+e:.26+e,f.y)*smoothstep(.86+e,.86-e,f.y);
   if(k.y<.5&&sx)win*=0.;win=mix(gl>.5?.74:(k.y<.5&&sx?0.:.38),win,sh);
   al*=1.-.16*sh*smoothstep(.08+e,.08-e,f.y);if(k.y<.5&&h1(se+31.)>.45)al=mix(al,h1(se+33.)>.5?vec3(.34,.42,.52):vec3(.50,.36,.27),step(sx?-1.:.0,.5)*step(h*.86,l.y)*.7);
   cd=lam(al,nn)*(.72+.28*smoothstep(0.,16.,l.y));vec3 V=normalize(w-uCam),R=reflect(V,nn);float F=.10+.75*pow(1.-max(-dot(V,nn),0.),3.);vec3 rf=skyC(normalize(vec3(R.x,abs(R.y)*.8+.03,R.z)),0.);vec3 gc=mix(vec3(.035,.05,.065),rf*(gl>.5?(h1(se+41.)>.5?vec3(.50,.70,.86):vec3(.56,.74,.70)):vec3(.72)),clamp(F+(gl>.5?.20:.05),0.,1.))*(.82+.3*h2(floor(q)+se));cd=mix(cd,gc,win);}}
 gl_FragColor=out2(c,cd,w);}`));