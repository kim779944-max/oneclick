/* 736 (시야 2027-01-01) — 홈 첫 장면: 밤 도시 앞 필지 → 클릭 한 번 → 빛이 퍼지고 필지가 솟고 서류 5장이 펼쳐진다
   · 지어낸 풍경이다(실제 지번 아님). 안 보일 때·창을 내렸을 때는 멈추고, 움직임 줄이기 설정이면 펼쳐진 한 장면만 보인다 */
import * as T from '/shared/three.module.min.js';
const box = document.getElementById('hxHero'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
let R; try { R = new T.WebGLRenderer({ antialias: true, powerPreference: 'low-power' }); } catch (e) { }
if (box && R) start();
function start() {
  const cv = R.domElement; cv.setAttribute('aria-hidden', 'true'); box.prepend(cv);
  const S = new T.Scene(), C = new T.PerspectiveCamera(36, 1, .1, 200); S.fog = new T.Fog(0x0b1526, 20, 62); S.background = new T.Color(0x0b1526);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, U = { t: { value: 0 }, w: { value: -9 }, up: { value: 0 }, fogC: { value: new T.Color(0x0b1526) } };
  const hgt = (x, z) => .5 * Math.sin(x * .42 + 1) * Math.cos(z * .36) + .22 * Math.sin(x * .9 + z * .7) + Math.max(0, Math.abs(x) - 5) * .16;

  /* ── 필지: 어긋난 격자. 면과 테두리를 한 덩어리로, 움직임은 셰이더가 ── */
  const N = 15, M = 13, G = []; for (let j = 0; j <= M; j++) { G[j] = []; for (let i = 0; i <= N; i++) { const x = (i - N / 2) * 1.75 + (rnd() - .5) * .95, z = (j - 8.2) * 1.6 + (rnd() - .5) * .85; G[j][i] = [x, z]; } }
  const SEL = { '7,7': 0, '6,7': 1, '8,7': 2, '7,8': 3, '6,8': 4, '8,8': 5, '7,6': 6, '9,7': 7 }, P = [], A = [], col = [];
  const tint = [[.075, .15, .19], [.06, .12, .2], [.09, .16, .17], [.07, .13, .24]];
  const tri = (a, b, c, m) => { [a, b, c].forEach((v) => { P.push(v[0], v[1], v[2]); A.push(m[0], m[1], m[2], m[3]); col.push(m[4][0], m[4][1], m[4][2]); }); };
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    if (j === 4) continue;   /* 길 */
    const q = [G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i]], cx = q.reduce((s, v) => s + v[0], 0) / 4, cz = q.reduce((s, v) => s + v[1], 0) / 4, sel = SEL[i + ',' + j] !== undefined ? 1 : 0, c = tint[(rnd() * 4) | 0], d = Math.hypot(cx, cz);
    const at = (v, k) => { const x = cx + (v[0] - cx) * k, z = cz + (v[1] - cz) * k; return [x, hgt(x, z), z]; }, o = q.map((v) => at(v, .955)), n = q.map((v) => at(v, .9)), mf = [d, sel, 0, 1, c], me = [d, sel, 1, 1, c], ms = [d, sel, .55, 0, c];
    tri(n[0], n[2], n[1], mf); tri(n[0], n[3], n[2], mf);
    for (let k = 0; k < 4; k++) { const l = (k + 1) % 4; tri(o[k], n[l], o[l], me); tri(o[k], n[k], n[l], me); if (sel) { const lo = (v) => [v[0], v[1] - .001, v[2]]; [[o[k], ms.with(3, 1)], [o[l], ms.with(3, 1)], [lo(o[l]), ms], [o[k], ms.with(3, 1)], [lo(o[l]), ms], [lo(o[k]), ms]].forEach(([v, m]) => { P.push(...v); A.push(m[0], m[1], m[2], m[3]); col.push(...c); }); } }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('a', new T.Float32BufferAttribute(A, 4)); g.setAttribute('c', new T.Float32BufferAttribute(col, 3));
  S.add(new T.Mesh(g, new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide, vertexShader: `attribute vec4 a;attribute vec3 c;uniform float w,up;varying vec4 vA;varying vec3 vC;varying float vZ;
void main(){vec3 p=position;float r=a.y*up*a.w;p.y+=r*(.62+.12*sin(a.x*9.));p.y+=.16*exp(-pow((w-a.x)*1.5,2.))*a.w;vA=a;vC=c;vec4 m=modelViewMatrix*vec4(p,1.);vZ=-m.z;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `uniform float w,up;uniform vec3 fogC;varying vec4 vA;varying vec3 vC;varying float vZ;
void main(){vec3 org=vec3(1.,.42,0.),gold=vec3(1.,.72,.36);float ring=exp(-pow((w-vA.x)*1.25,2.))*smoothstep(12.,2.,vA.x),lit=vA.y*up;
vec3 e=mix(vec3(.17,.27,.42),org,clamp(ring+lit,0.,1.))+gold*(ring*.55+lit*.28);vec3 f=vC+org*(ring*.5+lit*.34);vec3 k=mix(f,e,vA.z);k*=mix(1.,.35+.65*vA.w,step(.3,vA.z)*step(vA.z,.8));
gl_FragColor=vec4(mix(k,fogC,smoothstep(16.,34.,vZ)),1.);}` })));

  /* ── 뒤 도시: 창문 켜진 건물 ── */
  const NB = 210, bg = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), new T.ShaderMaterial({ uniforms: U, vertexShader: `varying vec3 vP,vN;varying float vS;varying vec2 vD;void main(){vec4 b=instanceMatrix*vec4(position,1.);vP=b.xyz;vN=normal;vS=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*43758.5);vD=vec2(length(instanceMatrix[0].xyz),position.y);gl_Position=projectionMatrix*modelViewMatrix*b;}`,
    fragmentShader: `uniform float t;varying vec3 vP,vN;varying float vS;varying vec2 vD;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
void main(){vec2 u=vec2(abs(vN.x)>.5?vP.z:vP.x,vP.y)*vec2(5.5,5.);vec2 c=floor(u),f=fract(u);float on=step(.52,h(c+vS*91.))*step(.16,f.x)*step(f.x,.84)*step(.24,f.y)*step(f.y,.74)*(1.-step(.5,vN.y));
vec3 b=mix(vec3(.05,.09,.16),vec3(.1,.16,.27),vD.y);vec3 l=mix(vec3(1.,.74,.4),vec3(.68,.82,1.),step(.72,h(c.yx+vS)));gl_FragColor=vec4(b+l*on*(.5+.5*h(c))*.95,1.);}` }), NB), mt = new T.Matrix4();
  for (let i = 0; i < NB; i++) { const x = (rnd() - .5) * 62, z = -15 - rnd() * 15, w = .9 + rnd() * 1.5, h = .8 + Math.pow(rnd(), 2.4) * 5.2 * (1 - Math.abs(x) / 52); mt.makeScale(w, h, .9 + rnd() * 1.3); mt.setPosition(x, -.6, z); bg.setMatrixAt(i, mt); } S.add(bg);
  /* 금빛 탑 하나 — 지난번 63빌딩 야경의 분위기만 잇는다(실제 건물 재현 아님) */
  const tw = new T.Mesh(new T.CylinderGeometry(.5, 1.05, 9.4, 4, 26, true).rotateY(Math.PI / 4), new T.ShaderMaterial({ uniforms: U, vertexShader: `varying vec2 vU;varying vec3 vN;void main(){vU=uv;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `uniform float t;varying vec2 vU;varying vec3 vN;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
void main(){vec2 u=vU*vec2(44.,60.),c=floor(u),f=fract(u);float on=step(.34,h(c))*step(.14,f.x)*step(.3,f.y);vec3 k=mix(vec3(.3,.17,.05),vec3(.62,.38,.12),vU.y)*(.65+.35*vN.x);k+=vec3(1.,.72,.34)*on*(.35+.5*h(c+3.));gl_FragColor=vec4(k,1.);}` })); tw.position.set(5.4, 4, -17); S.add(tw);

  /* ── 불빛 점: 별·길 위 차 ── */
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.25, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const pts = (n, size, f) => { const p = new Float32Array(n * 3), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) f(i, p, c); const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(p, 3)); q.setAttribute('color', new T.BufferAttribute(c, 3)); const m = new T.Points(q, new T.PointsMaterial({ size, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); m.frustumCulled = false; S.add(m); return m; };
  pts(130, .22, (i, p, c) => { p[i * 3] = (rnd() - .5) * 80; p[i * 3 + 1] = 9 + rnd() * 20; p[i * 3 + 2] = -38; const b = .25 + rnd() * .6; c.set([b * .8, b * .9, b], i * 3); });
  const NC = 46, cars = []; const roadZ = (x) => { const i = Math.max(0, Math.min(N - .001, x / 1.75 + N / 2)), k = i | 0, f = i - k; return (G[4][k][1] + (G[4][k + 1][1] - G[4][k][1]) * f + G[5][k][1] + (G[5][k + 1][1] - G[5][k][1]) * f) / 2; };
  const car = pts(NC, .3, (i, p, c) => { const s = i % 2 ? 1 : -1; cars.push([(rnd() - .5) * 26, s, 1.1 + rnd() * 1.1]); c.set(s > 0 ? [1, .86, .62] : [1, .22, .1], i * 3); });

  /* ── 클릭 빛줄기 ── */
  const beam = new T.Mesh(new T.PlaneGeometry(2.6, 11).translate(0, 5.5, 0), new T.ShaderMaterial({ uniforms: { k: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float k;varying vec2 u;void main(){gl_FragColor=vec4((vec3(1.,.5,.14)*exp(-pow((u.x-.5)*9.,2.))*.55+vec3(1.,.85,.6)*exp(-pow((u.x-.5)*46.,2.)))*k*pow(1.-u.y,1.1)*smoothstep(0.,.03,u.y),1.);}' })); S.add(beam);

  /* ── 서류 다섯 장 ── */
  const NM = ['토지대장', '건축물대장', '토지이용계획', '지적도', '등기부'];
  const sheet = (nm, i) => { const c = document.createElement('canvas'); c.width = 384; c.height = 540; const x = c.getContext('2d'); x.fillStyle = '#fbfcfe'; x.fillRect(0, 0, 384, 540); x.fillStyle = '#0b1526'; x.fillRect(0, 0, 384, 92); x.fillStyle = '#ff6b00'; x.fillRect(0, 0, 16, 92); x.fillStyle = '#fff'; x.font = '900 ' + (nm.length > 5 ? 41 : 50) + 'px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif'; x.textBaseline = 'middle'; x.fillText(nm, 34, 49);
    x.strokeStyle = '#9fb0c8'; x.lineWidth = 3; if (i === 3) { x.strokeRect(30, 122, 324, 300); x.beginPath(); [[30, 210, 150, 180], [150, 180, 354, 230], [150, 180, 190, 422], [170, 300, 354, 320], [250, 205, 262, 310], [30, 330, 175, 340]].forEach((l) => { x.moveTo(l[0], l[1]); x.lineTo(l[2], l[3]); }); x.stroke(); x.fillStyle = 'rgba(255,107,0,.35)'; x.strokeStyle = '#ff6b00'; x.lineWidth = 6; x.beginPath(); x.moveTo(150, 180); x.lineTo(256, 206); x.lineTo(264, 308); x.lineTo(170, 300); x.closePath(); x.fill(); x.stroke(); }
    else { for (let r = 0; r < 8; r++) { x.strokeRect(30, 122 + r * 38, 324, 38); x.fillStyle = r ? '#c4cfde' : '#ffb27a'; x.fillRect(44, 135 + r * 38, 58 + ((r * 37 + i * 23) % 40), 12); x.fillRect(168, 135 + r * 38, 90 + ((r * 53 + i * 31) % 80), 12); } x.beginPath(); x.moveTo(150, 122); x.lineTo(150, 426); x.stroke(); }
    x.fillStyle = '#c4cfde'; x.fillRect(30, 452, 210, 12); x.fillRect(30, 478, 150, 12); const m = new T.CanvasTexture(c); m.colorSpace = T.SRGBColorSpace; m.anisotropy = 4; return m; };
  const SH = NM.map((n, i) => { const m = new T.Mesh(new T.PlaneGeometry(1.5, 2.11), new T.MeshBasicMaterial({ map: sheet(n, i), transparent: true, side: T.DoubleSide, fog: false, depthTest: false })); m.renderOrder = 10 + i; S.add(m); return m; });
  const from = [[-1.6, 1.4], [1.7, 1.2], [0, .2], [-1.4, .1], [2.9, .1]];

  /* ── 시간표 ── */
  const L = 9.5, ez = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, back = (x) => { x = Math.max(0, Math.min(1, x)) - 1; return 1 + 2.2 * x * x * x + 1.2 * x * x; };
  let W = 0, H = 0, t0 = 0, base = -.6, run = 0, seen = true, raf = 0, last = 0;
  const v = new T.Vector3(), f = new T.Vector3(), r = new T.Vector3(), up = new T.Vector3();
  function size() { const b = box.getBoundingClientRect(); if (!b.width || (b.width === W && b.height === H)) return; W = b.width; H = b.height; R.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); R.setSize(W, H, false); C.aspect = W / H; C.fov = W / H < 1.1 ? 44 : 34; C.updateProjectionMatrix(); }
  function frame(s) {
    size(); const k = ((s % L) + L) % L, wide = W / H > 1.1, o = Math.sin(s * .11) * .2; U.t.value = s; U.w.value = k < 1 ? -9 : (k - 1) * 6.5; U.up.value = back((k - 1.05) / .7) * (1 - ez((k - 8.2) / .9));
    if (k < 1.05) U.up.value = 0;
    beam.material.uniforms.k.value = ez((k - .55) / .4) * (1 - ez((k - 1.05) / .7)) * 1.5; beam.position.set(0, hgt(0, 0), 0); beam.rotation.y = o;
    C.position.set(Math.sin(o) * 12.5, 4.7 + Math.sin(s * .17) * .2, Math.cos(o) * 12.5); C.lookAt(wide ? -2.6 : 0, wide ? 2.35 : 2.9, 0); C.updateMatrixWorld();
    C.getWorldDirection(f); r.setFromMatrixColumn(C.matrixWorld, 0); up.setFromMatrixColumn(C.matrixWorld, 1);
    SH.forEach((m, i) => { const a = back((k - 1.75 - i * .16) / .95), out = ez((k - 7.7 - i * .06) / .7), q = i - 2, D = 8.4, sc = wide ? .98 : .72; v.copy(C.position).addScaledVector(f, D).addScaledVector(r, q * 1.1 * sc + (wide ? 1.35 : 0)).addScaledVector(up, (wide ? .3 : .1) - Math.abs(q) * .08 + Math.sin(s * .9 + i) * .035 - out * 2.4);
      const g0 = from[i], y0 = hgt(g0[0], g0[1]) + .5; m.position.set(g0[0] + (v.x - g0[0]) * a, y0 + (v.y - y0) * a + Math.sin(Math.min(1, a) * Math.PI) * .7, g0[1] + (v.z - g0[1]) * a); m.quaternion.copy(C.quaternion); m.rotateZ(-q * .1 * a + (1 - a) * 1.2); m.rotateX((1 - a) * -1.3); m.rotateY(-q * .1 * a); m.scale.setScalar(sc * (.12 + .88 * a)); m.material.opacity = ez((k - 1.7 - i * .16) / .25) * (1 - out); m.visible = m.material.opacity > .01; });
    const p = car.geometry.attributes.position; cars.forEach((c, i) => { let x = ((c[0] + c[1] * c[2] * s + 13) % 26 + 26) % 26 - 13; p.setXYZ(i, x, hgt(x, roadZ(x)) + .12, roadZ(x) + c[1] * .2); }); p.needsUpdate = true;
    R.render(S, C);
  }
  function loop(n) { raf = requestAnimationFrame(loop); if (n - last < 15) return; if (last) t0 += Math.min(.05, (n - last) / 1000); last = n; frame(t0 + base); }
  function go() { const on = seen && !document.hidden && !still; if (on && !raf) { last = 0; raf = requestAnimationFrame(loop); } if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } }
  frame(still ? 5 : 0); box.classList.add('on');
  new IntersectionObserver((e) => { seen = e[0].isIntersecting; go(); }).observe(box); document.addEventListener('visibilitychange', go);
  addEventListener('resize', () => { if (!raf) frame(still ? 5 : t0 + base); }); cv.addEventListener('click', () => { t0 = -base + .5; if (still) frame(5); });
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; box.classList.remove('on'); });
  box.hero = frame; go();
}
