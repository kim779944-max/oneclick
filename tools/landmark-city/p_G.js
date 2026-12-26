const G=`precision highp float;
uniform float uT;uniform vec3 uCam;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
uniform float uD,uS,uI;uniform vec3 uSun;uniform highp sampler2D uSM;uniform mat4 uSMt;float SH=1.;
float shd(vec3 w,vec3 n){vec3 p=(uSMt*vec4(w+n*1.3,1.)).xyz;vec2 e=abs(p.xy-.5);if(max(e.x,e.y)>.495||p.z>1.)return uI;float s=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=step(p.z-.00035,texture2D(uSM,p.xy+vec2(float(i),float(j))*.00055).r);return s/9.*uI;}
float fb(vec2 p){return ns(p)*.5+ns(p*2.1+3.)*.27+ns(p*4.3+7.)*.15+ns(p*8.7)*.08;}
vec3 sunC(){return mix(vec3(1.55,1.40,1.16),vec3(1.85,.78,.28),uS);}
vec3 skyC(vec3 d,float cl){float y=max(d.y,0.),g=1.-exp(-y*3.4);vec3 c=mix(mix(vec3(.44,.60,.80),vec3(.90,.40,.17),uS),mix(vec3(.075,.21,.52),vec3(.10,.115,.29),uS),g);
 float a=max(dot(d,uSun),0.);c+=sunC()*(.10*pow(a,7.)+.30*uS*pow(a,3.)*exp(-y*4.));
 if(cl>0.&&d.y>.015){vec2 p=d.xz/(d.y+.16)*1.25+uT*.004;float f=smoothstep(.46,.78,fb(p))*smoothstep(.015,.16,d.y);c=mix(c,mix(vec3(.86,.89,.94),vec3(.95,.42,.27),uS)*(.70+.45*fb(p+vec2(.22,.1))),f*.66);}
 return c;}
vec3 lam(vec3 al,vec3 n){return al*(sunC()*max(dot(n,uSun),0.)*.80*SH+mix(vec3(.17,.225,.32),vec3(.20,.15,.215),uS)*(.62+.38*n.y)+vec3(.07,.065,.06)*max(-n.y+.4,0.));}
vec3 haze(vec3 d){float y=max(d.y,0.);return mix(vec3(.020,.022,.038),vec3(.0045,.0085,.024),1.-exp(-y*6.))+vec3(.050,.026,.014)*exp(d.y>0.?-d.y*22.:d.y*9.);}
vec3 fog(vec3 c,vec3 w){vec3 d=w-uCam;float l=length(d);return mix(haze(d/l),c,exp(-l*.00010-max(l-3500.,0.)*.00016));}
vec4 out2(vec3 c,vec3 cd,vec3 w){vec3 a=fog(c,w);if(uD<=0.)return vec4(a,1.);vec3 d=w-uCam;float l=length(d);d/=l;vec3 h=skyC(normalize(vec3(d.x,max(d.y,.0)+.015,d.z)),0.);vec3 b=mix(h*.92,cd,exp(-l*.000052-max(l-3500.,0.)*.00015));return vec4(a*(1.-uD)+b*uD,1.);}
`;
