/* 하늘 */
{const m=new T.Mesh(new T.SphereGeometry(11000,32,20),mat(`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+uCam,1.);}`,
`varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=haze(n);float a=atan(-n.z,-n.x)*-1.;vec2 rd=n.xz/length(n.xz);
 float ridge=.014+.026*ns(rd*4.+7.)+.012*ns(rd*15.+3.)-uCam.y/10500.*.92;c=mix(c*.42,c,smoothstep(ridge-.0015,ridge+.0015,n.y));
 vec2 g=vec2(a*190.,n.y*230.);vec2 i=floor(g);float s=h2(i);float r=length(fract(g)-.5);
 c+=step(.985,s)*smoothstep(.22,.0,r)*smoothstep(.12,.5,n.y)*vec3(.35,.4,.5)*h2(i+7.);
 if(uD>0.){vec3 k=skyC(n,1.);float sd=dot(n,uSun);k+=sunC()*(smoothstep(.99955,.9998,sd)*7.+pow(max(sd,0.),900.)*1.6);float rr=ridge;vec3 m=mix(vec3(.23,.32,.36),vec3(.20,.15,.22),uS);m=mix(m,skyC(vec3(n.x,.02,n.z),0.),.52);
  float r2=rr*.72+.010*ns(rd*9.+20.);k=mix(m,k,smoothstep(rr-.0012,rr+.0012,n.y));k=mix(m*.72,k,smoothstep(r2-.0012,r2+.0012,n.y+.004));c=c*(1.-uD)+k*uD;}
 gl_FragColor=vec4(c,1.);}`,{side:T.BackSide}));m.frustumCulled=false;m.renderOrder=-5;sc.add(m)}

