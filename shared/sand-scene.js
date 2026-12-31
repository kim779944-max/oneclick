/* 741 (시야 2027-01-01, 대표님 구상) — 금빛 모래가 화면을 만든다
   남산 야경 + 모래로 된 주소칸 → 누르면 흩어짐 → 실제 땅 모양 → 땅에서 서류 비석이 솟고, 진짜 조회가 끝날 때마다 불이 켜짐 */
import * as T from '/shared/three.module.min.js';
const TOWER = [[21, 0], [21, 9], [22.5, 9.6], [22.5, 10.6], [9, 10.8], [7.2, 14], [5.6, 26], [4.9, 60], [4.7, 98], [5.4, 101], [8.2, 106], [11.2, 109.5], [11.7, 110], [11.7, 113.6], [11.9, 114.2], [11.7, 117.6], [11.4, 118.4], [10.9, 121.6], [10.2, 122.6], [7.6, 123.4], [7.6, 126.6], [9.3, 127.4], [9.1, 130.6], [8.2, 131.6], [4, 132.2], [3.4, 135.7]];
export function makeSand(cv, still) {
  const R = new T.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }), S = new T.Scene(), C = new T.PerspectiveCamera(40, 1, .1, 200);
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, small = Math.min(innerWidth, innerHeight) < 600, N = small ? 56000 : 92000;
  { const c = document.createElement('canvas'); c.width = 8; c.height = 256; const x = c.getContext('2d'), l = x.createLinearGradient(0, 0, 0, 256); [[0, '#050a15'], [.3, '#0d1a33'], [.44, '#33243a'], [.5, '#1a1a2c'], [1, '#090e1a']].forEach((v) => l.addColorStop(v[0], v[1])); x.fillStyle = l; x.fillRect(0, 0, 8, 256); const m = new T.CanvasTexture(c); m.colorSpace = T.SRGBColorSpace; S.background = m; }
  const F = new Float32Array(N * 3), G = new Float32Array(N * 3), cF = new Float32Array(N * 3), cG = new Float32Array(N * 3), q = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) q[i] = rnd(); const NU = (N * .34) | 0; for (let i = 0; i < NU; i++) q[i * 4] *= .5;   /* 글씨·칸을 만드는 알갱이는 곱게 */
  const g = new T.BufferGeometry(), at = (n, a, k) => { const b = new T.BufferAttribute(a, k); b.setUsage(T.DynamicDrawUsage); g.setAttribute(n, b); return b; }, aF = at('position', F, 3), aG = at('b', G, 3), aCF = at('cf', cF, 3), aCG = at('cg', cG, 3); g.setAttribute('q', new T.BufferAttribute(q, 4));
  const U = { t: { value: 0 }, m: { value: 1 }, w: { value: new T.Vector2() }, ang: { value: new T.Vector2() }, amp: { value: 1 }, px: { value: 1 }, dim: { value: 1 }, real: { value: 0 }, nu: { value: NU } };
  const P = new T.Points(g, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `attribute vec3 b,cf,cg;attribute vec4 q;uniform float t,m,amp,px,dim,real,nu;uniform vec2 w,ang;varying vec4 v;
float ez(float x){x=clamp(x,0.,1.);return x*x*(3.-2.*x);}
vec3 rot(vec3 p,float a){float r=length(p.xz)+.2;a*=1.6/(.6+r*.22);float c=cos(a),s=sin(a);return vec3(c*p.x-s*p.z,p.y+.35*sin(a*1.3+r),s*p.x+c*p.z);}
vec3 sw(vec3 p,float s){return vec3(sin(p.y*1.5+s*6.3+t*.9)+.5*sin(p.z*2.7+t*1.3),cos(p.x*1.2+s*5.1+t*.7)+.6*sin(p.x*2.3-t),sin(p.x*1.7+p.y*1.1+s*4.+t*.8));}
void main(){float s=ez(m*1.9-(.55*q.x+.35*q.y));vec3 a=mix(position,rot(position,ang.x*(.6+.8*q.z)),w.x),d=mix(b,rot(b,ang.y*(.6+.8*q.z)),w.y);vec3 p=mix(a,d,s);float k=s*(1.-s)*4.;p+=sw(p,q.z)*k*amp*(.35+q.w*.8);p.y+=k*amp*.7*q.x;p+=.012*vec3(sin(t*1.7+q.x*40.),sin(t*1.3+q.y*40.),0.);
vec3 c=mix(cf,cg,s);c=mix(c,vec3(1.,.62,.22)*(.35+.55*q.x),k*.75);float tw=q.w>.86?.55+.45*sin(t*(2.+3.*q.z)+q.x*50.):1.;vec4 e=viewMatrix*vec4(p,1.);float z=-e.z;float hl=mix(step(abs(position.z+7.9),.002),step(abs(b.z+7.9),.002),s)*(1.-k);hl=max(hl,float(gl_VertexID)<nu?.9:0.);v=vec4(c*tw*dim*(1.-real*hl),smoothstep(.4,1.8,z)*smoothstep(75.,30.,z));gl_Position=projectionMatrix*e;gl_PointSize=clamp(px*(.017+.02*q.x*q.x+.012*k)*(1.+.05*z)/z,1.2,10.);}`,
    fragmentShader: 'varying vec4 v;void main(){vec2 p=gl_PointCoord-.5;float d=dot(p,p);if(d>.25)discard;gl_FragColor=vec4(v.rgb,v.a*(1.-smoothstep(.05,.25,d)));}' })); P.frustumCulled = false; S.add(P);

  /* ── 진짜 남산 — 모래가 제 색·제자리로 모인 뒤 산 아래에서 탑으로 굳는다. 그림은 /landmark/namsan/ (실제 지형·높이 자료)에서 뽑음 ── */
  const wide = innerWidth > innerHeight, IW = 3800, UP = .0165 / 1.95, PW = (wide ? IW : 1280) * UP, PH = 1100 * UP, PY = 2.02 + (585 - 550) * UP, PX = -.1; let hillPt = null; const tex = new T.Texture(); tex.generateMipmaps = true; tex.minFilter = T.LinearMipmapLinearFilter; tex.anisotropy = 4;
  const RM = [0, 1].map((soft) => { const m = new T.Mesh(new T.PlaneGeometry(PW, PH), new T.ShaderMaterial({ uniforms: { a: { value: tex }, r: U.real, t: U.t }, transparent: true, depthWrite: !soft, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D a;uniform float r,t;varying vec2 u;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
void main(){vec4 c=texture2D(a,u);if(${soft ? 'c.a>=.5||c.a<.004' : 'c.a<.5'})discard;vec2 g=u*vec2(${(PW * 34).toFixed(1)},${(PH * 34).toFixed(1)});float th=.34*h(floor(g))+.62*smoothstep(.05,.95,u.y)+.04*sin(u.x*23.+u.y*9.);float k=r*1.12-th;if(k<0.)discard;float e=exp(-k*16.)*(1.-smoothstep(.9,1.,r));vec3 q=mix(c.rgb,vec3(1.,.66,.30)*(.25+.9*h(floor(g)+3.)),e*.8);gl_FragColor=vec4(q,${soft ? 'c.a' : 'smoothstep(.5,.85,c.a)*.5+.5'});}` })); m.position.set(PX, PY, -8); m.renderOrder = soft ? -1 : -2; m.visible = false; m.frustumCulled = false; S.add(m); return m; });
  const ready = new Promise((ok) => { const im = new Image(); im.onload = () => { try { const w = 760, h = Math.round(w * im.height / im.width), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, L = [], tw = w / PW * .32; let s = 0;
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const j = (y * w + i) * 4; if (d[j + 3] < 110) continue; const lu = (d[j] + d[j + 1] + d[j + 2]) / 765, tower = Math.abs(i - w / 2) < tw && y < h * .52; s += tower ? 26 : .35 + lu * 1.6; L.push([i, y, d[j] / 255, d[j + 1] / 255, d[j + 2] / 255, s, tower ? 1 : 0]); } hillPt = { L, s, w, h }; tex.image = im; tex.needsUpdate = true; } catch (e) { } ok(); }; im.onerror = ok; im.src = '/sand/img/namsan-' + (wide ? 'w' : 'm') + '.webp?v=758'; setTimeout(ok, 6000); });
  let rT = 0; const pickH = () => { const r = rnd() * hillPt.s, L = hillPt.L; let l = 0, h = L.length - 1; while (l < h) { const m = (l + h) >> 1; L[m][5] < r ? l = m + 1 : h = m; } return L[l]; };

  /* ── 카메라와 화면 자리 ── */
  const CAM = { home: [[0, 3.5, 11], [0, 1.45, 0]], land: [[0, 10.2, 7.6], [0, -.2, .9]], pick: [[0, 13, 2.6], [0, 0, .25]] }, ca = new T.Vector3(...CAM.home[0]), cl = new T.Vector3(...CAM.home[1]), cp = ca.clone(), ct = cl.clone(); let W = 1, H = 1;
  function size() { const w = cv.clientWidth, h = cv.clientHeight; if (w === W && h === H) return false; W = w; H = h; const pr = Math.min(devicePixelRatio || 1, 1.75); R.setPixelRatio(pr); R.setSize(W, H, false); C.aspect = W / H; C.fov = W < H ? 52 : 40; C.updateProjectionMatrix(); U.px.value = H * pr / (2 * Math.tan(C.fov * Math.PI / 360)); return true; }
  const setCam = (n) => { const k = CAM[n]; ca.set(...k[0]); cl.set(...k[1]); }, v3 = new T.Vector3(), fw = new T.Vector3();
  const TC = new T.PerspectiveCamera(); function aim() { TC.copy(C); TC.position.copy(ca); TC.lookAt(cl); TC.updateMatrixWorld(); TC.projectionMatrixInverse.copy(C.projectionMatrixInverse); TC.getWorldDirection(fw); }
  const unp = (x, y, D) => { v3.set(x / W * 2 - 1, 1 - y / H * 2, .5).unproject(TC).sub(TC.position); return v3.multiplyScalar(D / v3.dot(fw)).add(TC.position); };

  /* ── 자리 바꾸기 ── */
  let anim = 0, dur = 1, m0 = 0, stormOn = 0;
  function to(fill, o) {
    o = o || {}; const s1 = U.m.value; if (s1 > .5) { F.set(G); cF.set(cG); U.w.value.x = U.w.value.y; U.ang.value.x = U.ang.value.y; }
    fill((i, x, y, z, r, gg, b) => { const k = i * 3; G[k] = x; G[k + 1] = y; G[k + 2] = z; cG[k] = r; cG[k + 1] = gg; cG[k + 2] = b; }); [aF, aG, aCF, aCG].forEach((a) => { a.needsUpdate = true; });
    U.w.value.y = o.storm ? 1 : 0; U.ang.value.y = 0; stormOn = o.storm ? 1 : 0; U.amp.value = o.amp == null ? 1 : o.amp; U.m.value = 0; m0 = 0; dur = still ? .01 : o.dur || 2; anim = 1;
  }

  /* ── 1. 남산 야경 + 모래 글씨·주소칸 ── */
  const hill = (x, z) => { const h = 2.05 * Math.exp(-(Math.pow((x + .1) / 2.5, 2) + Math.pow((z + 8) / 2.1, 2))) + .85 * Math.exp(-(Math.pow((x - 2.5) / 1.9, 2) + Math.pow((z + 8.4) / 1.8, 2))) + .7 * Math.exp(-(Math.pow((x + 2.9) / 1.8, 2) + Math.pow((z + 8.2) / 1.7, 2))); return h * (1 + .05 * Math.sin(x * 6 + z * 4)); };
  const bl = []; for (let i = 0; i < 230; i++) { const back = rnd() < .42, x = (rnd() - .5) * (back ? 30 : 17), z = back ? -11.5 - rnd() * 8 : -1.2 - rnd() * 4.6; bl.push([x, z, .34 + rnd() * .42, back ? .8 + Math.pow(rnd(), 1.7) * 2.9 : .16 + rnd() * .42 + Math.abs(x) * .13 * rnd()]); }
  const sb = bl.reduce((a, b) => a + b[2] * b[3], 0), pickB = () => { let r = rnd() * sb; for (const b of bl) if ((r -= b[2] * b[3]) < 0) return b; return bl[0]; };
  const TS = .0165, TL = TOWER.slice(1).map((p, i) => { const a = TOWER[i]; return Math.max(p[0], a[0], 4) * (Math.hypot(p[0] - a[0], p[1] - a[1]) + 1) * (p[1] > 100 ? 2.6 : 1); }), ts = TL.reduce((a, b) => a + b, 0);
  function fillHome(paint) {
    aim(); const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); paint(x); const d = x.getImageData(0, 0, W, H).data, L = []; for (let i = 3; i < d.length; i += 4) if (d[i] > 110) L.push((i - 3) >> 2);
    const nt = L.length ? NU : 0, top = hill(-.1, -8) - .03;
    return (set) => { for (let i = 0; i < N; i++) {
      if (i < nt) { const k = L[(rnd() * L.length) | 0], px = k % W, py = (k / W) | 0, p = unp(px + rnd(), py + rnd(), 6.4), j = k * 4, b = (d[j + 1] > 150 ? .5 : .3) * (.6 + rnd() * .8); set(i, p.x, p.y, p.z, d[j] / 255 * b, d[j + 1] / 255 * b, d[j + 2] / 255 * b); continue; }
      const u = rnd();
      if (u < .42 && hillPt) { const p = pickH(), e = p[6] ? .42 : 1.5; set(i, PX + ((p[0] + rnd()) / hillPt.w - .5) * PW, PY + (.5 - (p[1] + rnd()) / hillPt.h) * PH, -7.9, p[2] * e, p[3] * e, p[4] * e); }
      else if (u < .1) { let r = rnd() * ts, k = 0; while (k < TL.length - 1 && (r -= TL[k]) > 0) k++; const a = TOWER[k], b = TOWER[k + 1], t = rnd(), an = rnd() * 6.283, rr = (a[0] + (b[0] - a[0]) * t) * TS * 1.25, y = (a[1] + (b[1] - a[1]) * t) * TS, deck = a[1] > 100, e = .55 + rnd() * .6; set(i, -.1 + Math.cos(an) * rr, top + y, -8 + Math.sin(an) * rr, (deck ? 1 : .62) * e, (deck ? .74 : .72) * e, (deck ? .4 : .95) * e); }
      else if (u < .118) { const t = rnd(), y = 135.7 + 101 * t, r = 2.6 * (1 - t) * TS, k = (rnd() * 4) | 0, red = Math.floor(t * 9) % 2 === 0; set(i, -.1 + (k & 1 ? r : -r), top + y * TS, -8 + (k & 2 ? r : -r), red ? 1 : .9, red ? .22 : .8, red ? .12 : .7); }
      else if (u < .3) { const a = rnd() * 6.283, r = Math.sqrt(rnd()), X = -.1 + Math.cos(a) * r * 5.4, Z = -8 + Math.sin(a) * r * 3.2, h = hill(X, Z), e = rnd(); if (e < .22) { const s = rnd(), aa = s * 15 + .5, R0 = 4.6 * (1 - s * .9), Xx = -.1 + Math.cos(aa) * R0, Zz = -8 + Math.sin(aa) * R0 * .62; set(i, Xx, hill(Xx, Zz) + .03, Zz, 1, .72, .36); } else set(i, X, h, Z, .13 + .16 * e, .2 + .14 * e, .15 + .06 * e); }
      else if (u < .84) { const b = pickB(), f = rnd() < .72, n = Math.max(2, Math.round(b[2] * 9)), l = Math.max(2, Math.round(b[3] * 8)), a = (Math.floor(rnd() * n) + .5) / n - .5, y = (Math.floor(rnd() * l) + .5) / l * b[3], e = .55 + rnd() * .8, cool = rnd() < .18; set(i, f ? b[0] + a * b[2] : b[0] + (b[0] > 0 ? -.5 : .5) * b[2], y - .1, f ? b[1] + b[2] * .4 : b[1] + a * b[2] * .8, (cool ? .55 : 1) * e, (cool ? .75 : .7) * e, (cool ? 1 : .36) * e); }
      else { const near = Math.pow(rnd(), .7), Z = 7 - near * 17, X = (rnd() - .5) * (9 + near * 20), e = .25 + rnd() * .5; set(i, X, .16 * Math.sin(X * .7 + Z * .5) + .05 * Math.sin(X * 4 + Z * 2) - .32, Z, .8 * e, .5 * e, .23 * e); }
    } };
  }
  /* ── 2. 흩어진 모래바람 ── */
  const storm = (set) => { for (let i = 0; i < N; i++) { const a = rnd() * 6.283, r = 1 + Math.pow(rnd(), .6) * 8, e = .3 + rnd() * .55; set(i, Math.cos(a) * r, -1 + rnd() * rnd() * 7.5, Math.sin(a) * r - 1, 1 * e, .62 * e, .27 * e); } };
  /* ── 3. 실제 땅 모양 ── */
  let conv0 = null, pin = 0;
  function fillLand(sh, pick) {
    const hot = [], cold = [], K = Math.PI / 180; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; sh.list.forEach((p) => p.rings.forEach((r) => r.forEach((v) => { a = Math.min(a, v[0]); b = Math.max(b, v[0]); c = Math.min(c, v[1]); d = Math.max(d, v[1]); })));
    const ox = (a + b) / 2, oy = (c + d) / 2, kx = Math.cos(oy * K), span = pick ? Math.max((b - a) * kx * 1.75, (d - c) * 1.9, .00105) : Math.max((b - a) * kx, (d - c) * 1.15, 1e-7), sc = (W < H ? 4.6 : 5.4) / span, ZC = pick ? .1 : W < H ? -2.3 : -.7, conv = (r) => r.map((v) => [(v[0] - ox) * kx * sc, -(v[1] - oy) * sc + ZC]); conv0 = conv; const sel = {};
    const edges = (rs, out, w) => rs.forEach((r) => { const p = conv(r); for (let i = 0; i < p.length - 1; i++) { const l = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); if (l > 0) out.push([p[i], p[i + 1], l * w]); } }); sh.list.forEach((p) => { sel[p.pnu] = 1; edges(p.rings, hot, 1); }); (sh.near || []).forEach((p) => { if (!sel[p.pnu]) edges(p.rings, cold, 1); });
    const cum = (L) => { let s = 0; const A = L.map((e) => (s += e[2])); return () => { const r = rnd() * s; let l = 0, h = A.length - 1; while (l < h) { const m = (l + h) >> 1; A[m] < r ? l = m + 1 : h = m; } return L[l]; }; }, ph = hot.length && cum(hot), pc = cold.length && cum(cold), polys = sh.list.map((p) => conv(p.rings[0] || [])).filter((p) => p.length > 3);
    const ins = (x, z, p) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; }, bb = polys.map((p) => [Math.min(...p.map((v) => v[0])), Math.max(...p.map((v) => v[0])), Math.min(...p.map((v) => v[1])), Math.max(...p.map((v) => v[1]))]), top = pick ? .02 : .55;
    return (set) => { for (let i = 0; i < N; i++) { const u = rnd(), e = .5 + rnd() * .6;
      if (ph && u < .3) { const s = ph(), t = rnd(), w = rnd(); set(i, s[0][0] + (s[1][0] - s[0][0]) * t, w < .6 ? top : w * rnd() * top, s[0][1] + (s[1][1] - s[0][1]) * t, e, .52 * e, .1 * e); }
      else if (polys.length && u < .5) { const k = (rnd() * polys.length) | 0; let x = 0, z = 0, n = 0; do { x = bb[k][0] + rnd() * (bb[k][1] - bb[k][0]); z = bb[k][2] + rnd() * (bb[k][3] - bb[k][2]); } while (!ins(x, z, polys[k]) && ++n < 14); if (n >= 14) { x = polys[k][0][0]; z = polys[k][0][1]; } set(i, x, top, z, .72 * e, .34 * e, .07 * e); }
      else if (pc && u < .74) { const s = pc(), t = rnd(), x = s[0][0] + (s[1][0] - s[0][0]) * t, z = s[0][1] + (s[1][1] - s[0][1]) * t, f = Math.max(0, 1 - Math.hypot(x, z - ZC) / 9); set(i, x, 0, z, .42 * e * f, .48 * e * f, .62 * e * f); }
      else { const x = (rnd() - .5) * 17, z = -9 + rnd() * 17; set(i, x, .1 * Math.sin(x * 1.1 + z) - .06, z, .55 * e, .34 * e, .15 * e); } } };
  }

  /* ── 비석 네 개 ── */
  const face = (nm, sub, lit) => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = lit ? '#ff7a12' : '#15213a'; x.fillRect(0, 0, 512, 256); for (let i = 0; i < 2600; i++) { x.fillStyle = lit ? `rgba(255,${190 + rnd() * 60 | 0},${110 + rnd() * 90 | 0},${rnd() * .22})` : `rgba(${170 + rnd() * 70 | 0},${130 + rnd() * 50 | 0},80,${rnd() * .13})`; x.fillRect(rnd() * 512, rnd() * 256, 2.4, 2.4); } x.lineWidth = 8; x.strokeStyle = lit ? '#ffd9a0' : '#6b563c'; x.strokeRect(8, 8, 496, 240); x.fillStyle = lit ? '#0b1526' : '#d9c4a2'; x.font = `900 ${nm.length > 5 ? 66 : 78}px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(nm, 256, 108); x.font = '700 36px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif'; x.fillStyle = lit ? '#3b1c00' : '#9a8a72'; x.fillText(sub, 256, 188); const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; };
  const ST = [['land', '토지대장'], ['bldg', '건축물대장'], ['use', '토지이용계획'], ['map', '지적도']].map(([k, nm]) => { const m = new T.Mesh(new T.BoxGeometry(2, 1, .22), new T.ShaderMaterial({ uniforms: { a: { value: face(nm, '확인 중', 0) }, b: { value: face(nm, '다 됐어요', 1) }, p: { value: 0 }, up: { value: 0 }, dis: { value: 0 }, t: U.t }, transparent: true, vertexShader: 'varying vec2 u;varying vec3 n;uniform float up;varying float y;void main(){u=uv;n=normal;vec3 q=position;y=position.y+.5;q.y-=(1.-up)*1.08;y-=(1.-up)*1.08;gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}',
      fragmentShader: `uniform sampler2D a,b;uniform float p,up,dis,t;varying vec2 u;varying vec3 n;varying float y;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
void main(){float r=h(floor(u*vec2(170.,85.)));if(y<r*.07*(1.-up)||y<0.)discard;if(dis>0.&&r*.7+.3*(1.-u.x)<dis*1.05)discard;float f=n.z>.5?1.:0.;float e=p*1.14-.07,l=smoothstep(e+.05,e-.05,u.x+.03*sin(u.y*22.+t*3.));vec3 c=mix(texture2D(a,u).rgb,texture2D(b,u).rgb,l);c+=vec3(1.,.55,.18)*exp(-pow((u.x-e)*13.,2.))*step(.001,p)*step(p,.999)*.9;c+=vec3(.5,.26,.07)*(1.-step(.001,p))*.35*(.5+.5*sin(t*2.4-u.x*5.))*(1.-l);vec3 s=mix(vec3(.10,.12,.18),vec3(.75,.33,.05),step(.999,p));gl_FragColor=vec4(mix(s*(n.y>.5?1.5:.8),c,f),1.);}` })); m.visible = false; m.renderOrder = 5; S.add(m); return { k, m, p: 0, tp: 0, up: 0, tup: 0, at: 0 }; });
  function placeST() { aim(); const por = W < H, D = 7.2, uw = 2 * D * Math.tan(C.fov * Math.PI / 360) / H, w = por ? Math.min(W * .435, 220) : Math.min(W * .19, 250), h = w * .5; ST.forEach((s, i) => { const x = por ? W / 2 + (i % 2 ? 1 : -1) * (w / 2 + 7) : W / 2 + (i - 1.5) * (w + 16), y = por ? H * .678 + (i > 1 ? h + 16 : 0) : H * .7; const p = unp(x, y, D); s.m.position.copy(p); s.m.quaternion.copy(TC.quaternion); s.m.rotateY((W / 2 - x) / W * .5); s.m.rotateX(-.1); s.m.scale.setScalar(w * uw / 2); s.rect = [x - w / 2, y - h / 2, w, h]; }); }

  let t = 0, last = 0, raf = 0, seen = true; const E = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  function draw(dt) {
    if (size() && api.onsize) api.onsize(); t += dt; U.t.value = t; if (anim) { m0 += dt / dur; U.m.value = Math.min(1, m0); if (m0 >= 1) { anim = 0; const f = api.after; api.after = null; if (f) f(); } } U.ang.value.x += dt * .55 * U.w.value.x; U.ang.value.y += dt * .55 * stormOn;
    const k = still ? 1 : 1 - Math.exp(-dt * (pin ? 4.5 : 1.9)); cp.lerp(ca, k); ct.lerp(cl, k); C.position.copy(cp); if (!pin) C.position.x += Math.sin(t * .25) * .05; C.lookAt(ct); C.updateMatrixWorld();
    { const v = U.real.value; if (v !== rT) U.real.value = still ? rT : rT > v ? Math.min(rT, v + dt / 2.6) : Math.max(rT, v - dt / .9); RM.forEach((m) => { m.visible = U.real.value > .001; }); }
    ST.forEach((s) => { if (!s.m.visible) return; s.at -= dt; if (s.at < 0) s.up += (s.tup - s.up) * (still ? 1 : 1 - Math.exp(-dt * 2.6)); s.p += (s.tp - s.p) * (1 - Math.exp(-dt * 4)); if (s.tp === 1 && s.p > .995) s.p = 1; s.m.material.uniforms.up.value = s.up; s.m.material.uniforms.p.value = s.p; if (s.dis) { s.dv = Math.min(1, s.dv + dt / 1.1); s.m.material.uniforms.dis.value = s.dv; if (s.dv >= 1) s.m.visible = false; } }); R.render(S, C);
  }
  const loop = (n) => { raf = requestAnimationFrame(loop); if (n - last < 15) return; const dt = last ? Math.min(.05, (n - last) / 1000) : 0; last = n; draw(dt); };
  const go = () => { const on = !document.hidden && seen; if (on && !raf) { last = 0; raf = requestAnimationFrame(loop); } if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } }; document.addEventListener('visibilitychange', go);
  const api = {
    start() { size(); to(storm, { dur: .01 }); draw(.05); U.w.value.set(0, 0); stormOn = 0; go(); },
    ready, real() { if (hillPt) rT = 1; },
    home(paint, d) { rT = 0; setCam('home'); ST.forEach((s) => { s.m.visible = false; }); to(fillHome(paint), { dur: d || 2.6, amp: 1 }); },
    storm() { rT = 0; to(storm, { dur: 1.7, storm: 1, amp: 1.5 }); },
    ring(r) { return conv0(r).map((p) => { v3.set(p[0], .02, p[1]).project(TC); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; }); },
    land(sh, pick) { pin = pick ? 1 : 0; rT = U.real.value = 0; setCam(pick ? 'pick' : 'land'); aim(); to(fillLand(sh, pick), { dur: 2.2, amp: 1 }); },
    stones() { placeST(); ST.forEach((s, i) => { Object.assign(s, { p: 0, tp: 0, up: still ? 1 : 0, tup: 1, at: still ? 0 : i * .22, dis: 0, dv: 0 }); s.m.material.uniforms.dis.value = 0; s.m.visible = true; }); },
    light(k, f) { ST.forEach((s) => { if (s.k === k) s.tp = Math.max(s.tp, f); }); },
    crumble() { ST.forEach((s) => { s.dis = 1; }); to(storm, { dur: 1.5, storm: 1, amp: 1.6 }); }, dim(v) { U.dim.value = v; }, place: placeST,
    rects: () => ST.map((s) => [s.k].concat(s.rect || [])), hold(v) { seen = !v; go(); }, step(s) { for (let i = 0; i < s * 30; i++) draw(1 / 30); }, size: () => [W, H], after: null, onsize: null };
  return api;
}
