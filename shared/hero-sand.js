/* 738 (시야 2027-01-01, 대표님 구상) — 모래알에서 도시와 필지가 생겨나고, 클릭 한 번에 서류 5장으로 모였다가, 다시 모래로 흩어진다
   모래알마다 세 자리(모래언덕·도시·서류)를 갖고, 움직임은 전부 셰이더가 한다. 지어낸 풍경이다 */
import * as T from '/shared/three.module.min.js';
const box = document.getElementById('hxHero'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
let R; try { R = new T.WebGLRenderer({ antialias: false, powerPreference: 'low-power' }); } catch (e) { }
if (box && R) start();
function start() {
  const cv = R.domElement; cv.setAttribute('aria-hidden', 'true'); box.prepend(cv); box.dataset.style = 'sand';
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, S = new T.Scene(), C = new T.PerspectiveCamera(36, 1, .1, 120);
  const small = Math.min(innerWidth, innerHeight) < 600, N = small ? 52000 : 84000;
  { const c = document.createElement('canvas'); c.width = 8; c.height = 256; const x = c.getContext('2d'), l = x.createLinearGradient(0, 0, 0, 256); [[0, '#060c18'], [.45, '#0f1c33'], [.62, '#2a2130'], [1, '#0b1220']].forEach((v) => l.addColorStop(v[0], v[1])); x.fillStyle = l; x.fillRect(0, 0, 8, 256); const m = new T.CanvasTexture(c); m.colorSpace = T.SRGBColorSpace; S.background = m; }
  const dune = (x, z) => .42 * Math.sin(x * .42 + z * .3) + .26 * Math.sin(x * .8 - z * .55 + 1.3) + .04 * Math.sin(x * 5 + z * 2.4 + 1.6 * Math.sin(z * .8)) - .15;

  /* ── 도시와 필지 자리 ── */
  const GX = 11, GZ = 8, G = []; for (let j = 0; j <= GZ; j++) { G[j] = []; for (let i = 0; i <= GX; i++) G[j][i] = [(i - GX / 2) * 1.72 + (rnd() - .5) * .8, (j - 3.4) * 1.45 + (rnd() - .5) * .7]; }
  const hot = { '5,3': 1, '4,3': 1, '6,3': 1, '5,4': 1, '6,4': 1, '4,2': 1 }, lots = []; for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { const w = hot[i + ',' + j] ? 3 : 1; for (let n = 0; n < w; n++) lots.push({ q: [G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i]], h: hot[i + ',' + j] ? 1 : 0 }); }
  const blds = []; for (let i = 0; i < 46; i++) { const x = (rnd() - .5) * 25, w = .8 + rnd() * .9; blds.push([x, -5.4 - rnd() * 6.5, w, .9 + Math.pow(rnd(), 1.9) * 4.4 * (1 - Math.abs(x) / 24), w * .9]); }
  const area = blds.map((b) => b[3] * (b[2] + b[4])), sum = area.reduce((a, b) => a + b, 0), pickB = () => { let r = rnd() * sum; for (let i = 0; i < blds.length; i++) if ((r -= area[i]) < 0) return blds[i]; return blds[0]; };
  const A = new Float32Array(N * 3), B = new Float32Array(N * 3), D = new Float32Array(N * 3), cB = new Float32Array(N * 3), q = new Float32Array(N * 4);
  const DW = 1.5, DH = 2.11, snap = (v, n) => (Math.floor(v * n) + .5) / n;
  for (let i = 0; i < N; i++) {
    const near = Math.pow(rnd(), .8), z = 6.5 - near * 20, x = (rnd() - .5) * (13 + near * 17); A.set([x, dune(x, z), z], i * 3);
    const u = rnd(); let p, c;
    if (u < .42) { const b = pickB(), f = rnd() < .62, a = rnd(), hh = rnd(), g = f ? snap(a, Math.round(b[2] * 7)) : snap(a, Math.round(b[4] * 7)), v = snap(hh, Math.round(b[3] * 6)), j = () => (rnd() - .5) * .05, e = rnd() < .16;
      p = f ? [b[0] + (e ? Math.round(a) - .5 : g - .5) * b[2] + j(), (e ? hh : v) * b[3] + j(), b[1] + b[4] / 2] : [b[0] + (b[0] > 0 ? -.5 : .5) * b[2], (e ? hh : v) * b[3] + j(), b[1] + (e ? Math.round(a) - .5 : g - .5) * b[4] + j()]; c = e ? [.55, .4, .24] : rnd() < .2 ? [.55, .75, 1] : [1, .74, .4]; }
    else if (u < .53) { const h = rnd(), w = .95 - h * .42, a = rnd(), v = snap(h, 44), s = rnd() < .6; p = s ? [4.7 + (snap(a, 11) - .5) * w * 1.5, v * 7.4, -6.6 + w * .75] : [4.7 - w * .75, v * 7.4, -6.6 + (snap(a, 11) - .5) * w * 1.5]; c = [1, .66 + .2 * h, .26 + .2 * h]; }
    else { const L = lots[(rnd() * lots.length) | 0], cx = L.q.reduce((s, v) => s + v[0], 0) / 4, cz = L.q.reduce((s, v) => s + v[1], 0) / 4, top = L.h ? .62 : 0, w = rnd();
      if (w < (L.h ? .5 : .72)) { const k = (rnd() * 4) | 0, a = L.q[k], b = L.q[(k + 1) % 4], t = rnd(), m = .93; p = [cx + (a[0] + (b[0] - a[0]) * t - cx) * m, top + (L.h && rnd() < .3 ? -rnd() * .62 : 0), cz + (a[1] + (b[1] - a[1]) * t - cz) * m]; c = L.h ? [1, .5, .08] : [.5, .55, .68]; }
      else { const s = rnd(), t = rnd(), a = L.q, m = .9, X = (a[0][0] * (1 - s) + a[1][0] * s) * (1 - t) + (a[3][0] * (1 - s) + a[2][0] * s) * t, Z = (a[0][1] * (1 - s) + a[1][1] * s) * (1 - t) + (a[3][1] * (1 - s) + a[2][1] * s) * t; p = [cx + (X - cx) * m, top, cz + (Z - cz) * m]; c = L.h ? [.95, .45, .08] : [.24, .26, .34]; } }
    B.set(p, i * 3); cB.set(c, i * 3);
    D.set([(rnd() - .5) * DW, (rnd() - .5) * DH, (rnd() - .5) * .03], i * 3); q.set([rnd(), rnd(), rnd(), i % 5], i * 4);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(A, 3)); g.setAttribute('b', new T.BufferAttribute(B, 3)); g.setAttribute('d', new T.BufferAttribute(D, 3)); g.setAttribute('cb', new T.BufferAttribute(cB, 3)); g.setAttribute('q', new T.BufferAttribute(q, 4));
  const MX = [0, 1, 2, 3, 4].map(() => new T.Matrix4()), U = { t: { value: 0 }, k: { value: new T.Vector4() }, px: { value: 1 }, mx: { value: MX }, dim: { value: 0 } };
  const pts = new T.Points(g, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, vertexShader: `attribute vec3 b,d,cb;attribute vec4 q;uniform float t,px,dim;uniform vec4 k;uniform mat4 mx[5];varying vec4 v;
vec3 swirl(vec3 p,float s){return vec3(sin(p.y*1.7+s*6.3+t*.8)+.5*sin(p.z*3.1+t*1.3),cos(p.x*1.3+s*5.1+t*.7)+.5*sin(p.x*2.7-t),sin(p.x*1.9+p.y*1.1+s*4.+t*.9));}
float ph(float x,float d){x=clamp(x*(1.+d)-d*0.,0.,1.+d);return x;}
float ez(float x){x=clamp(x,0.,1.);return x*x*(3.-2.*x);}
void main(){int i=int(q.w+.5);vec3 dn=position;dn.x+=mod(t*.12*(.4+q.x),1.)*.25;dn.y+=.02*sin(t*1.4+position.x*3.);
vec3 dc=(mx[i]*vec4(d,1.)).xyz;
float s1=ez(k.x*2.1-(.55*length(b.xz)/13.+.3*q.y+.25*b.y/7.)),s2=ez(k.y*1.9-(.45*q.y+.09*q.w+.36*length(b.xz-vec2(0.,.5))/14.)),s3=ez(k.z*2.2-(.62*(1.-(d.x+.75)/1.5)*.5+.16*q.w+.5*q.y));
vec3 p=mix(dn,b,s1);p+=swirl(b,q.x)*(1.-s1)*s1*vec3(1.6,2.6,1.6)*(.4+q.z);p.y+=(1.-s1)*s1*2.2*q.x;
vec3 mid=mix(p,dc,s2);float a2=s2*(1.-s2);float an=a2*(5.+5.*q.x);mid.xz=mix(mid.xz,mat2(cos(an),-sin(an),sin(an),cos(an))*mid.xz,1.);mid+=swirl(p,q.y)*a2*2.4;p=mid;
vec3 wind=dc+vec3(3.5+9.*q.x,1.6*sin(q.y*6.3+t)+2.*q.z,(q.z-.5)*7.);float f=s3;vec3 fall=mix(mix(dc,wind,f),mix(wind,dn,f),f);p=mix(p,fall,step(.0001,k.z));p+=swirl(p,q.z)*f*(1.-f)*1.7*step(.0001,k.z);
vec3 sand=mix(vec3(.62,.38,.17),vec3(1.,.74,.42),q.y)*(.5+.7*q.x);vec3 cD=mix(vec3(1.,.86,.68),vec3(1.,.55,.15),step(.8,q.x));
vec3 c=mix(sand,cb*vec3(1.,.9,.78)*(.5+.55*q.x),s1);c=mix(c,cD,s2);c=mix(c,sand,step(.0001,k.z)*f);float mv=max(max(s1*(1.-s1),a2),f*(1.-f)*step(.0001,k.z));c+=vec3(1.,.46,.1)*mv*.9;
float al=mix(.6,1.,s1);al=mix(al,.26,s2*(1.-f));al*=1.-dim*(1.-f);c*=.86+.14*sin(t*3.*q.z+q.x*40.);
vec4 m=viewMatrix*vec4(p,1.);v=vec4(c,al*smoothstep(-34.,-14.,m.z)*smoothstep(-.6,-2.5,m.z));gl_Position=projectionMatrix*m;gl_PointSize=min(px*(.026+.03*q.x*q.x+.022*mv+.014*s1*(1.-s2))/-m.z,9.);}`,
    fragmentShader: 'varying vec4 v;void main(){vec2 p=gl_PointCoord-.5;float d=dot(p,p);if(d>.25)discard;gl_FragColor=vec4(v.rgb,v.a*(1.-smoothstep(.06,.25,d)));}' })); pts.frustumCulled = false; S.add(pts);

  /* ── 서류: 모래가 다 모이면 또렷한 종이가 되고, 알갱이 무늬로 부서진다 ── */
  const NM = ['토지대장', '건축물대장', '토지이용계획', '지적도', '등기부'], SH = NM.map((nm, i) => {
    const c = document.createElement('canvas'); c.width = 384; c.height = 540; const x = c.getContext('2d'); x.fillStyle = '#fff8ee'; x.fillRect(0, 0, 384, 540); x.fillStyle = '#0b1526'; x.fillRect(0, 0, 384, 92); x.fillStyle = '#ff6b00'; x.fillRect(0, 0, 16, 92); x.fillStyle = '#fff'; x.font = '900 ' + (nm.length > 5 ? 41 : 50) + 'px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif'; x.textBaseline = 'middle'; x.fillText(nm, 34, 49); x.strokeStyle = '#c9ab86'; x.lineWidth = 3;
    if (i === 3) { x.strokeRect(30, 122, 324, 300); x.beginPath(); [[30, 210, 150, 180], [150, 180, 354, 230], [150, 180, 190, 422], [170, 300, 354, 320], [250, 205, 262, 310], [30, 330, 175, 340]].forEach((l) => { x.moveTo(l[0], l[1]); x.lineTo(l[2], l[3]); }); x.stroke(); x.fillStyle = 'rgba(255,107,0,.4)'; x.strokeStyle = '#ff6b00'; x.lineWidth = 6; x.beginPath(); x.moveTo(150, 180); x.lineTo(256, 206); x.lineTo(264, 308); x.lineTo(170, 300); x.closePath(); x.fill(); x.stroke(); }
    else { for (let r = 0; r < 8; r++) { x.strokeRect(30, 122 + r * 38, 324, 38); x.fillStyle = r ? '#dcc7ab' : '#ffb27a'; x.fillRect(44, 135 + r * 38, 58 + ((r * 37 + i * 23) % 40), 12); x.fillRect(168, 135 + r * 38, 90 + ((r * 53 + i * 31) % 80), 12); } x.beginPath(); x.moveTo(150, 122); x.lineTo(150, 426); x.stroke(); }
    x.fillStyle = '#dcc7ab'; x.fillRect(30, 452, 210, 12); x.fillRect(30, 478, 150, 12); const tx = new T.CanvasTexture(c); tx.anisotropy = 4;
    const m = new T.Mesh(new T.PlaneGeometry(DW, DH), new T.ShaderMaterial({ uniforms: { m: { value: tx }, a: { value: 0 }, o: { value: 0 } }, transparent: true, depthTest: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform sampler2D m;uniform float a,o;varying vec2 u;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
void main(){vec2 g=floor(u*vec2(96.,135.));float n=h(g)*.62+.38*h(floor(g/7.));float on=smoothstep(n-.04,n+.04,a*1.1),e=o*1.75-(1.-u.x)*.62;float off=smoothstep(n-.03,n+.03,e);float al=on*(1.-off);if(al<.01)discard;vec3 c=texture2D(m,u).rgb;float br=clamp(smoothstep(n-.22,n,e)+(1.-smoothstep(n,n+.3,a*1.1)),0.,1.);gl_FragColor=vec4(mix(c,vec3(1.,.55,.16),br*.8),al);}` })); m.renderOrder = 10 + i; m.matrixAutoUpdate = false; S.add(m); return m; });
  const beam = new T.Mesh(new T.PlaneGeometry(2.4, 11).translate(0, 5.5, 0), new T.ShaderMaterial({ uniforms: { k: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float k;varying vec2 u;void main(){gl_FragColor=vec4((vec3(1.,.5,.14)*exp(-pow((u.x-.5)*9.,2.))*.5+vec3(1.,.85,.6)*exp(-pow((u.x-.5)*46.,2.)))*k*pow(1.-u.y,1.1)*smoothstep(0.,.03,u.y),1.);}' })); beam.renderOrder = 8; S.add(beam);

  /* ── 시간표(13초) ── */
  const LL = 13, cl = (x) => Math.max(0, Math.min(1, x)), ez = (x) => { x = cl(x); return x * x * (3 - 2 * x); }; let W = 0, H = 0, t0 = 0, seen = true, raf = 0, last = 0;
  const o3 = new T.Object3D(), f = new T.Vector3(), r = new T.Vector3(), up = new T.Vector3();
  function size() { const b = box.getBoundingClientRect(); if (!b.width || (b.width === W && b.height === H)) return; W = b.width; H = b.height; const pr = Math.min(devicePixelRatio || 1, 1.75); R.setPixelRatio(pr); R.setSize(W, H, false); C.aspect = W / H; C.fov = W / H < 1.1 ? 44 : 34; C.updateProjectionMatrix(); U.px.value = H * pr / (2 * Math.tan(C.fov * Math.PI / 360)); }
  function frame(s) {
    size(); const k = ((s % LL) + LL) % LL, wide = W / H > 1.1, a = Math.sin(s * .12) * .16; U.t.value = s; U.k.value.set(cl((k - .7) / 3.1), cl((k - 5.3) / 1.9), cl((k - 9.6) / 3), 0);
    C.position.set(Math.sin(a) * 12.5, 4.3 + Math.sin(s * .17) * .2, Math.cos(a) * 12.5); C.lookAt(wide ? -2.4 : 0, wide ? 2.15 : 2.7, 0); C.updateMatrixWorld(); C.getWorldDirection(f); r.setFromMatrixColumn(C.matrixWorld, 0); up.setFromMatrixColumn(C.matrixWorld, 1);
    const on = ez((k - 6.7) / .7), off = cl((k - 9.5) / 1.5); U.dim.value = on * (1 - ez(off * 3)) * .75;
    SH.forEach((m, i) => { const q2 = i - 2, sc = wide ? .98 : .72; o3.position.copy(C.position).addScaledVector(f, 8.4).addScaledVector(r, q2 * 1.1 * sc + (wide ? 1.35 : 0)).addScaledVector(up, (wide ? .3 : .1) - Math.abs(q2) * .08 + Math.sin(s * .9 + i) * .03); o3.quaternion.copy(C.quaternion); o3.rotateZ(-q2 * .1); o3.rotateY(-q2 * .1); o3.scale.setScalar(sc); o3.updateMatrix(); MX[i].copy(o3.matrix); m.matrix.copy(o3.matrix); m.matrixWorldNeedsUpdate = true; m.material.uniforms.a.value = cl((k - 6.6 - i * .07) / .8); m.material.uniforms.o.value = cl((k - 9.5 - (4 - i) * .1) / 1.2); m.visible = on > 0 && off < 1 && k > 6.5; });
    beam.material.uniforms.k.value = ez((k - 4.7) / .35) * (1 - ez((k - 5.2) / .8)) * 1.5; beam.position.set(0, .3, .3); beam.rotation.y = a;
    R.render(S, C);
  }
  function loop(n) { raf = requestAnimationFrame(loop); if (n - last < 15) return; if (last) t0 += Math.min(.05, (n - last) / 1000); last = n; frame(t0); }
  function go() { const on = seen && !document.hidden && !still; if (on && !raf) { last = 0; raf = requestAnimationFrame(loop); } if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } }
  frame(still ? 8.2 : 0); box.classList.add('on');
  new IntersectionObserver((e) => { seen = e[0].isIntersecting; go(); }).observe(box); document.addEventListener('visibilitychange', go);
  addEventListener('resize', () => { if (!raf) frame(still ? 8.2 : t0); }); cv.addEventListener('click', () => { if (!still) t0 = (t0 % LL) < 4.6 ? 4.6 : (t0 % LL) < 9.4 ? 9.4 : 13.6; });
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; box.classList.remove('on'); });
  box.hero = frame; go();
}
