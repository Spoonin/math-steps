// Игра: полёт, огонь, задание на острове, спасение. Не знает про обучение: что решать и как записать, решает index.html.
const Game = (() => {
  const T = THREE, K = Creatures, { V, C, paint, put, merge, mat, mesh } = K, { lerp, clamp } = T.MathUtils, R = (a, b) => a + Math.random() * (b - a);
  const SKINS = [
    { need: 0, c: '#232838', d: '#4a5270', w: '#5b6c9c', eye: '#a5ff5e', fire: '#8f6bff' },
    { need: 0, c: '#2673d0', d: '#cfeaff', w: '#74ccff', eye: '#ffd23d', fire: '#4fd8ff' },
    { need: 0, c: '#d23c2e', d: '#ffd9a8', w: '#ff9a3d', eye: '#ffe14f', fire: '#ff7a24' },
    { need: 6, c: '#2c9150', d: '#e6f7b0', w: '#a6e34f', eye: '#ff8a3d', fire: '#9dff4a' },
    { need: 12, c: '#7a3fc4', d: '#f3d6ff', w: '#ff7ad9', eye: '#7ef0ff', fire: '#ff6ae0' },
    { need: 20, c: '#dfeefa', d: '#ffffff', w: '#8fd8ff', eye: '#3aa0ff', fire: '#c8f4ff' },
    { need: 30, c: '#d99a1f', d: '#fff3c4', w: '#ffe071', eye: '#ff4f4f', fire: '#ffd23d' },
    { need: 45, c: '#1f9e9a', d: '#ffd0f0', w: '#ff5fa8', eye: '#fff36b', fire: '#5dffd0' },
  ];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Звук: всё синтезируется, громкость мягкая ----------
  const Snd = (() => {
    let a = null, out, wind, flame, noise, muted = false, music = 0;
    function on() { if (a) { if (a.state === 'suspended') a.resume(); return; }
      const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return; a = new Ctx(); out = a.createGain(); out.gain.value = muted ? 0 : .5; out.connect(a.destination);
      noise = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const n = a.createBufferSource(); n.buffer = noise; n.loop = true; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 400; f.Q.value = .6; const g = a.createGain(); g.gain.value = 0; n.connect(f).connect(g).connect(out); n.start(); wind = { f, g };
      const q = a.createBiquadFilter(), v = a.createGain(), l = a.createOscillator(), lg = a.createGain(); q.type = 'lowpass'; q.frequency.value = 620; v.gain.value = 0; l.frequency.value = 11; lg.gain.value = 190; l.connect(lg).connect(q.frequency); n.connect(q).connect(v).connect(out); l.start(); flame = v; }
    const env = (g, t, peak, at, rel) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + at); g.gain.exponentialRampToValueAtTime(.0001, t + at + rel); };
    function tone(f, { d = 0, v = .12, at = .01, rel = .5, type = 'sine', to } = {}) { if (!a) return; const t = a.currentTime + d, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + at + rel); env(g, t, v, at, rel); o.connect(g).connect(out); o.start(t); o.stop(t + at + rel + .1); }
    function hiss(f0, f1, v, at, rel) { if (!a) return; const t = a.currentTime, n = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); n.buffer = noise; n.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + at + rel); env(g, t, v, at, rel); n.connect(f).connect(g).connect(out); n.start(t, Math.random()); n.stop(t + at + rel + .1); }
    const S = [261.6, 293.7, 329.6, 392, 440], P = i => S[((i % 5) + 5) % 5] * 2 ** Math.floor(i / 5);
    return { on, get muted() { return muted; }, mute(x) { muted = x; if (out) out.gain.value = x ? 0 : .5; },
      fire() { hiss(1800, 180, .3, .02, .45); tone(150, { to: 60, v: .2, rel: .35 }); }, boom() { hiss(900, 70, .4, .01, .8); tone(90, { to: 38, v: .3, rel: .6 }); },
      breath(on) { flame?.gain.setTargetAtTime(on ? .34 : 0, a.currentTime, on ? .06 : .14); }, coin(i) { tone(P(10 + i % 10), { v: .045, rel: .22, type: 'triangle' }); }, whoosh() { hiss(300, 2400, .16, .2, .35); }, splash() { hiss(2400, 260, .2, .03, .8); }, zap() { hiss(5000, 900, .14, .005, .18); tone(900, { to: 140, v: .06, rel: .16, type: 'sawtooth' }); },
      note(i) { tone(P(i + 5), { v: .1, rel: .7, type: 'triangle' }); tone(P(i + 10), { v: .035, rel: .5 }); }, pop() { tone(520, { to: 1050, v: .14, rel: .12 }); hiss(3000, 800, .12, .005, .1); },
      win() { [0, 2, 4, 5, 7, 9].forEach((n, i) => { tone(P(n + 5), { d: i * .1, v: .1, rel: 1, type: 'triangle' }); tone(P(n), { d: i * .1, v: .06, rel: 1.2 }); }); },
      roar() { tone(190, { to: 85, v: .1, at: .12, rel: .7, type: 'sawtooth' }); hiss(700, 220, .16, .12, .7); }, purr() { [0, .12, .24].forEach(d => tone(320, { d, to: 520, v: .07, rel: .12, type: 'triangle' })); },
      tick(dt, speed) { if (!a) return; wind.g.gain.setTargetAtTime(speed * .09, a.currentTime, .3); wind.f.frequency.setTargetAtTime(260 + speed * 700, a.currentTime, .3);
        music -= dt; if (music < 0) { music = R(3.2, 4.6); const b = [0, 3, 1, 4][Math.floor(Math.random() * 4)]; [b - 5, b, b + 2].forEach(n => tone(P(n), { v: .022, at: 1.6, rel: 3.6 })); if (Math.random() < .6) tone(P(b + 7), { d: R(.4, 1.6), v: .018, at: .05, rel: 1.8, type: 'triangle' }); } } };
  })();

  let ren, scene, cam, comp, bloomP, world, el, ok = false, running = true, quality = 0;
  const hero = { pos: V(0, 60, 0), yaw: 0, pitch: 0, roll: 0, speed: 0, turn: 0, q: new T.Quaternion() };
  let dr = null, skin = 0, mode = 'title', frozen = false, inset = { l: 0, t: 0, r: 0, b: 0 }, ins = { l: 0, t: 0, r: 0, b: 0 }, total = 0, shake = 0;
  const input = { x: 0, y: 0, boost: 0, kx: 0, freeX: 0, freeY: 0, keys: {}, drag: null };
  const time = K.time, camPos = V(0, 70, 60), camAt = V(), tmp = V(), tmp2 = V();

  // ---------- Искры ----------
  const PN = 2600, pt = { i: 0 };
  function initParts() {
    const g = new T.BufferGeometry(), f = (n, s) => { const a = new T.BufferAttribute(new Float32Array(PN * s), s); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); pt[n] = a; };
    f('position', 3); f('vel', 3); f('col', 3); f('dat', 4); for (let i = 0; i < PN; i++) pt.dat.setXYZW(i, -99, 1, 0, 0);
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uTime: time, px: { value: 1 } }, vertexShader: `attribute vec3 vel,col;attribute vec4 dat;varying vec4 c;uniform float uTime,px;
      void main(){float t=uTime-dat.x,k=t/dat.y;vec3 p=position+vel*(1.-exp(-t*1.6))/1.6;p.y+=dat.w*t*t;vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=(k>=0.&&k<1.)?dat.z*px*(1.-k*.7)/max(-v.z,1.):0.;if(k<0.||k>=1.)gl_Position=vec4(9.);c=vec4(col*1.25,(1.-k)*smoothstep(0.,.06,k+.03));}`,
      fragmentShader: 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.0,d);gl_FragColor=vec4(c.rgb*(a*a+.6*smoothstep(.4,0.,d)),a*c.a);\n#include <colorspace_fragment>\n}' });
    pt.mesh = new T.Points(g, m); pt.mesh.frustumCulled = false; scene.add(pt.mesh);
  }
  const pc = C(0);
  function spark(p, vx, vy, vz, color, size = 1, life = 1, grav = -4) { const i = pt.i = (pt.i + 1) % PN; pc.set(color); pt.position.setXYZ(i, p.x, p.y, p.z); pt.vel.setXYZ(i, vx, vy, vz); pt.col.setXYZ(i, pc.r, pc.g, pc.b); pt.dat.setXYZW(i, time.value, life, size, grav); pt.dirty = true; }
  function burst(p, colors, n = 40, sp = 12, size = 1.4, life = 1, grav = -4) { for (let i = 0; i < n; i++) { tmp2.randomDirection().multiplyScalar(R(.3, 1) * sp); spark(p, tmp2.x, tmp2.y + sp * .25, tmp2.z, colors[i % colors.length], R(.6, 1.3) * size, R(.6, 1.2) * life, grav); } }
  const PARTY = ['#ffd23d', '#ff6a8a', '#6ae0ff', '#9dff6a', '#c58bff'];
  function firework(p) { const c = PARTY[Math.floor(R(0, 5))]; burst(p, [c, c, '#ffffff'], 80, 24, 1.7, 1.9, -2.2); }

  // ---------- Огонь ----------
  // Пламя: каждый язык рождается белым, желтеет, краснеет и уходит дымом. Стиль открывается звёздами, собранными в полёте.
  const FIRES = [{ need: 0 }, { need: 50, a: '#ffffff', b: '#7fdcff', c: '#2a6cff', ice: 1 }, { need: 150, a: '#ffffff', b: '#ffe95a', c: '#8a5cff', bolt: 1 }, { need: 300, rainbow: 1 }, { need: 500, a: '#fff6d8', b: '#ff8ae0', c: '#5a3cff', star: 1 }];
  let style = 0;
  const hot = { a: C(0), b: C(0), c: C(0) };
  function heat() {
    const f = FIRES[style]; if (f.rainbow) { const h = (time.value * .45) % 1; hot.a.setHSL(h, 1, .85); hot.b.setHSL(h, 1, .55); hot.c.setHSL((h + .12) % 1, 1, .45); }
    else if (f.a) { hot.a.set(f.a); hot.b.set(f.b); hot.c.set(f.c); } else { hot.b.set(SKINS[skin].fire); hot.a.copy(hot.b).lerp(tmpC.set('#fff'), .75); hot.c.copy(hot.b).offsetHSL(-.05, .1, -.2); }
    return hot;
  }
  const tmpC = C(0), FN = 1000, fl = { i: 0 };
  function initFlames() {
    const g = new T.BufferGeometry(); for (const [n, k] of [['position', 3], ['vel', 3], ['c1', 3], ['c2', 3], ['dat', 4]]) { fl[n] = new T.BufferAttribute(new Float32Array(FN * k), k); fl[n].setUsage(T.DynamicDrawUsage); g.setAttribute(n, fl[n]); }
    for (let i = 0; i < FN; i++) fl.dat.setXYZW(i, -99, 1, 0, 0);
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uTime: time, px: pt.mesh.material.uniforms.px }, vertexShader: `attribute vec3 vel,c1,c2;attribute vec4 dat;varying vec3 a,b;varying vec3 q;uniform float uTime,px;
      void main(){float t=uTime-dat.x,k=t/dat.y;vec3 p=position+vel*(1.-exp(-t*2.2))/2.2;p.y+=2.2*t*t;vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(dat.z*(.5+1.5*sqrt(max(k,0.)))*px/max(-v.z,1.),px*.9);if(k<0.||k>=1.||-v.z<2.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;}a=c1;b=c2;q=vec3(k,dat.w,t);}`,
      fragmentShader: `varying vec3 a,b,q;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){vec2 u=gl_PointCoord-.5;float k=q.x,z=n(u*5.+vec2(q.y,q.y+q.z*3.5))*.65+n(u*11.+vec2(q.y*3.,q.z*6.))*.35;
      float s=smoothstep(1.02,.3,length(u)*2.+z*.7-.2);float t=s*(1.-k*.85);
      vec3 c=mix(b,a,smoothstep(.2,.62,t));c=mix(c,vec3(1.),smoothstep(.62,1.,t)*.85)*(1.+t*.9);
      float f=s*smoothstep(1.,.45,k),m=s*smoothstep(.45,.8,k)*(1.-k)*.6;gl_FragColor=vec4(c*f+(b*.15+.05)*m,min(1.,f*.88+m));
      #include <colorspace_fragment>
      }` });
    fl.mesh = new T.Points(g, m); fl.mesh.frustumCulled = false; fl.mesh.renderOrder = 3; scene.add(fl.mesh);
    glow = new T.PointLight('#fff', 0, 90, 1); scene.add(glow);
    chunkM = new T.InstancedMesh(paint(new T.IcosahedronGeometry(1, 0), '#ffffff'), K.mat({ flat: true }), CN); chunkM.frustumCulled = false; chunkM.count = 0; chunkM.setColorAt(0, C('#fff')); scene.add(chunkM);
    starM = new T.InstancedMesh(starGeo(), K.mat({ flat: true, rough: .3, rim: .4 }), SN); starM.frustumCulled = false; starM.count = 0; scene.add(starM);
  }
  function flame(p, vx, vy, vz, size = 3, life = .6, h = heat()) { const i = fl.i = (fl.i + 1) % FN; fl.position.setXYZ(i, p.x, p.y, p.z); fl.vel.setXYZ(i, vx, vy, vz); fl.c1.setXYZ(i, h.b.r, h.b.g, h.b.b); fl.c2.setXYZ(i, h.c.r, h.c.g, h.c.b); fl.dat.setXYZW(i, time.value, life, size, Math.random() * 90); fl.dirty = true; }
  // Один общий источник света: огонь освещает дракона и землю.
  let glow, glowP = 0; const shine = (p, k, c = hot.b) => { glow.position.copy(p).y += 3; glow.color.copy(c); glowP = Math.max(glowP, k); };
  // Осколки
  const CN = 90, chunks = []; let chunkM; const cm = new T.Matrix4(), cq = new T.Quaternion(), ce = new T.Euler(), cs = V();
  function shatter(p, colors, n = 12, sp = 18, size = 1) { for (let i = 0; i < n && chunks.length < CN; i++) { const v = V().randomDirection().multiplyScalar(R(.4, 1) * sp); v.y = Math.abs(v.y) + sp * .3; chunks.push({ p: p.clone().addScaledVector(v, .06), v, r: R(0, 6), w: R(-7, 7), s: R(.3, .8) * size, t: R(1.1, 1.9), c: C(colors[i % colors.length]) }); } }
  function updChunks(dt) {
    for (let i = chunks.length - 1; i >= 0; i--) { const c = chunks[i]; c.t -= dt; c.v.y -= 26 * dt; c.p.addScaledVector(c.v, dt); c.r += c.w * dt; if (c.t <= 0 || c.p.y < -3) { if (c.p.y < 0 && c.t > 0) for (let k = 0; k < 3; k++) spark(tmp.copy(c.p).setY(.3), R(-2, 2), R(4, 8), R(-2, 2), '#dff6ff', 1.2, .6, -6); chunks.splice(i, 1); } }
    chunkM.count = chunks.length; chunks.forEach((c, i) => { const s = c.s * Math.min(1, c.t * 3); cm.compose(c.p, cq.setFromEuler(ce.set(c.r, c.r * .7, 0)), cs.setScalar(s)); chunkM.setMatrixAt(i, cm); chunkM.setColorAt(i, c.c); }); if (chunks.length) { chunkM.instanceMatrix.needsUpdate = true; chunkM.instanceColor.needsUpdate = true; }
  }
  // Ударная волна: одно расширяющееся кольцо, без вспышек на весь экран.
  function wave(p, size, c, flat) { const m = new T.Mesh(geo('wave', () => new T.RingGeometry(.91, 1, 48)), new T.MeshBasicMaterial({ color: C(c), transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false })); m.position.copy(p); if (flat) m.rotation.x = -Math.PI / 2; scene.add(m); tween(.55, k => { if (!flat) m.quaternion.copy(cam.quaternion); m.scale.setScalar(size * (.15 + .85 * (1 - (1 - k) ** 3))); m.material.opacity = .75 * (1 - k); }, () => { scene.remove(m); m.material.dispose(); }); }
  function boom(p, big = 1) {
    const h = heat(), f = FIRES[style], n = Math.round((quality > 2 ? 9 : 16) * Math.min(2, big)); for (let i = 0; i < n; i++) { tmp2.randomDirection().multiplyScalar(R(5, 15) * Math.sqrt(big)); flame(p, tmp2.x, tmp2.y + 3, tmp2.z, R(4.5, 8.5) * Math.sqrt(big), R(.5, 1), h); }
    const a = '#' + h.a.getHexString(), b = '#' + h.b.getHexString(), c = '#' + h.c.getHexString(); burst(p, f.ice ? ['#fff', '#cdf3ff', b] : [b, a, c], 34 * Math.min(2, big), 17 * Math.sqrt(big), 1.3 * Math.sqrt(big), f.ice ? 1.9 : 1.1, f.ice ? -1.4 : -7);
    if (f.star) burst(p, ['#ffe27a', '#fff', '#ff8ae0'], 40, 26, 2.2, 1.5, 0); if (f.ice) shatter(p, ['#bff0ff', '#e8fbff'], 7, 14, .55); wave(p, 9 * Math.sqrt(big), b); shine(p, 1.2 * Math.sqrt(big));
  }
  // Молния: ломаная из искр от пасти до цели.
  function bolt(a, b) { const L = a.distanceTo(b), n = Math.min(70, Math.ceil(L * 1.1)), j = V(), q = V(); for (let i = 0; i <= n; i++) { if (i % 6 === 0) j.randomDirection().multiplyScalar(i && i < n ? Math.min(3, L * .06) : 0); q.lerpVectors(a, b, i / n).add(tmp2.copy(j).multiplyScalar(Math.sin(i / n * Math.PI))); flame(q, 0, 0, 0, 2.1, .2); if (i % 4 === 0) spark(q, R(-6, 6), R(-6, 6), R(-6, 6), '#fff7b0', 1.4, .4, -4); } }
  const shots = []; let ballG;
  function shoot(to, cb, big = 1, from) {
    const p = (from ?? dr.mouth.getWorldPosition(V())).clone(), dst = to.isVector3 ? () => to : () => to.getWorldPosition(tmp2), h = heat(), far = p.distanceTo(dst()); let m = null;
    if (FIRES[style].bolt) { bolt(p, dst().clone()); Snd.zap(); } else { m = mesh(ballG, new T.MeshBasicMaterial({ color: h.a.clone().multiplyScalar(2) }), false); m.scale.setScalar(.6 * big); m.position.copy(p); scene.add(m); Snd.fire(); }
    shots.push({ m, p, dst, t: 0, d: m ? clamp(far / 85, .2, .75) : .12, cb, big }); for (let i = 0; i < 5; i++) flame(p, R(-3, 3), R(-3, 3), R(-3, 3), 2.4 * big, .35, h); shine(p, .5 * big);
  }
  function updShots(dt) { for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i], last = s.m?.position.clone(); s.t += dt / s.d; const e = s.dst().clone(), end = s.t >= 1;
    if (s.m) { s.m.position.lerpVectors(s.p, e, Math.min(1, s.t)); s.m.position.y += Math.sin(Math.min(1, s.t) * Math.PI) * s.p.distanceTo(e) * .06; const h = heat(); s.m.material.color.copy(h.a).multiplyScalar(2); for (let k = 0; k < 4; k++) flame(tmp.lerpVectors(last, s.m.position, k / 4), R(-2, 2), R(-2, 2), R(-2, 2), R(3.4, 5.2) * s.big, R(.28, .5), h); spark(s.m.position, R(-7, 7), R(-4, 7), R(-7, 7), '#' + h.b.getHexString(), 1.1 * s.big, .7, -8); shine(s.m.position, .6 * s.big); }
    if (end) { if (s.m) { scene.remove(s.m); s.m.material.dispose(); } shots.splice(i, 1); if (s.cb || !s.m) boom(e, s.big); else for (let k = 0; k < 6; k++) flame(e, R(-5, 5), R(-5, 5), R(-5, 5), 3, .5); s.cb?.(); } } }
  // Струя: огонь держат — дракон дышит пламенем, пока не отпустят.
  const trig = { key: false, pad: false, btn: false, t: 0, on: false, show: 0, to: null }, dir = V(), mouthP = V(); let boltT = 0;
  function breathe(dt, to) {
    dr.mouth.getWorldPosition(mouthP); dir.set(Math.sin(hero.yaw) * Math.cos(hero.pitch), Math.sin(hero.pitch) - (mode === 'title' ? 0 : .03), Math.cos(hero.yaw) * Math.cos(hero.pitch)); let far = 42; if (to) { tmp.copy(to).sub(mouthP); far = Math.min(48, tmp.length() + 4); dir.lerp(tmp.normalize(), .85).normalize(); }
    shine(tmp.copy(mouthP).addScaledVector(dir, 9), .85 + Math.sin(time.value * 23) * .12);
    if (FIRES[style].bolt) { if ((boltT -= dt) < 0) { boltT = .11; bolt(mouthP.clone(), mouthP.clone().addScaledVector(dir, far)); Snd.zap(); } return; }
    const h = heat(), n = dt * (quality > 2 ? 60 : 120); for (let i = 0; i < n; i++) { const v = far * 3 + R(-12, 8), k = v * .11, hs = mode === 'fly' ? hero.speed * .9 : 0; flame(tmp.copy(mouthP).addScaledVector(dir, R(0, 3)), dir.x * v + R(-k, k) + Math.sin(hero.yaw) * hs, dir.y * v + R(-k, k), dir.z * v + R(-k, k) + Math.cos(hero.yaw) * hs, R(2.6, 5), R(.4, .65), h); }
    if (Math.random() < dt * 40) spark(mouthP, dir.x * 60 + R(-14, 14), dir.y * 60 + R(-8, 14), dir.z * 60 + R(-14, 14), '#' + h.b.getHexString(), 1.2, 1.1, -7);
  }
  function updBreath(dt) {
    const held = mode === 'fly' && !frozen && (trig.key || trig.pad || trig.btn); trig.t = held ? trig.t + dt : 0; trig.show = Math.max(0, trig.show - dt); const on = trig.t > .28 || trig.show > 0;
    if (on) { const calmGate = gate?.list.length, best = held && !calmGate ? targets(48, .8)[0] : null; breathe(dt, trig.show > 0 ? trig.to : best?.m.position); if (held && !calmGate) for (const x of targets(46, .88)) if ((x.heat = (x.heat ?? 0) + dt) > .1) strike(x); }
    if (on !== trig.on) { trig.on = on; Snd.breath(on); }
  }

  // ---------- Плавные движения ----------
  const tw = [];
  const tween = (d, f, end) => tw.push({ t: 0, d, f, end });
  function updTw(dt) { for (let i = tw.length - 1; i >= 0; i--) { const x = tw[i]; x.t += dt / x.d; x.f(Math.min(1, x.t)); if (x.t >= 1) { tw.splice(i, 1); x.end?.(); } } }
  const pop = o => { const s = o.scale.clone(); tween(.45, k => o.scale.copy(s).multiplyScalar(1 + Math.sin(k * Math.PI * 3) * .35 * (1 - k))); };
  const drop = o => { if (!o) return; o.parent?.remove(o); o.traverse?.(x => { x.geometry?.dispose(); for (const m of [x.material].flat()) if (m && !m.userData.keep) m.dispose(); x.skeleton?.dispose?.(); }); };

  // ---------- Жители: каждый решённый пример — спасённый малыш ----------
  const KIND = ['frill', 'baby', 'plates', 'long', 'rex', 'baby', 'raptor'], BABY = [{ c: '#4aa8e0', d: '#e2f6ff', w: '#a8e4ff', eye: '#ffd23d' }, { c: '#e2665a', d: '#ffe6d0', w: '#ffb56b', eye: '#9dff6a' }, { c: '#8f5fd0', d: '#f4e0ff', w: '#ff9ae0', eye: '#7ef0ff' }, { c: '#48ab62', d: '#f0fac4', w: '#c4f06a', eye: '#ffb03d' }];
  const kindOf = j => KIND[j % KIND.length], isDragon = j => kindOf(j) === 'baby';
  function creature(j) { const b = isDragon(j), o = b ? K.dragon(BABY[Math.floor(j / 2) % 4], { baby: true }) : K.dino(kindOf(j)); o.k = b ? .55 : .8; o.root.scale.setScalar(o.k); o.baby = b; return o; }
  const residents = new Map(); // j -> {o, home, ang}
  function updResidents(dt) {
    for (let j = Math.max(0, total - 24); j < total; j++) {
      const s = World.ISLES[j % World.N], near = cam.position.distanceTo(s.p) < 260, r = residents.get(j);
      if (near && !r) { const o = creature(j), a = (j * 2.4) % 6.283; scene.add(o.root); residents.set(j, { o, s, a, r: 13 + (j % 3) * 2, wait: R(0, 4), go: 0, joy: 0 }); }
      else if (!near && r) { drop(r.o.root); residents.delete(j); }
    }
    for (const x of residents.values()) {
      x.wait -= dt; if (x.wait < 0) { x.wait = R(3, 7); x.go = Math.random() < .55 ? (Math.random() < .5 ? 1 : -1) : 0; } x.joy = Math.max(0, x.joy - dt * .3);
      // Держатся дальней дуги, чтобы не загораживать задание.
      const back = Math.atan2(-x.s.f.x, -x.s.f.z), lim = 1.25; x.off = clamp((x.off ?? ((x.a % 2.4) - 1.2)) + x.go * dt * .16, -lim, lim); if (Math.abs(x.off) === lim) x.go = 0;
      const a = back + x.off, px = x.s.p.x + Math.sin(a) * (x.r + 4), pz = x.s.p.z + Math.cos(a) * (x.r + 4), y = World.height(px, pz); x.o.root.position.set(px, y + (x.o.baby ? .95 : 0), pz); x.o.root.userData.y = x.o.root.position.y;
      const want = x.go ? a + Math.PI / 2 * x.go : Math.atan2(x.s.f.x, x.s.f.z); x.o.root.rotation.y += Math.atan2(Math.sin(want - x.o.root.rotation.y), Math.cos(want - x.o.root.rotation.y)) * Math.min(1, dt * 4);
      x.o.baby ? x.o.update(dt, { mode: 'sit', excited: x.joy }) : x.o.update(dt, { walk: Math.abs(x.go), excited: x.joy });
    }
  }

  // ---------- Друг, который летит рядом ----------
  let pal = null;
  function setPal(p) { // {kind, look, c, stage}
    const key = p && p.stage ? JSON.stringify(p) : ''; if (pal?.key === key) return; if (pal) drop(pal.g); pal = null; if (!key) return;
    const o = petModel(p), g = new T.Group(), k = [0, .32, .46, .6][p.stage]; g.add(o.root); o.root.scale.setScalar(k); if (p.kind !== 'dragon') { o.root.position.y = -.9; const b = new T.Mesh(new T.SphereGeometry(2.5, 28, 20), new T.MeshPhysicalMaterial({ color: '#bfeaff', transparent: true, opacity: .2, roughness: .05, metalness: 0, emissive: '#5ab8ff', emissiveIntensity: .12, depthWrite: false })); b.scale.setScalar(k / .5); g.add(b); }
    g.position.copy(hero.pos).add(V(9, 3, -6)); scene.add(g); pal = { key, g, o, p, k };
  }
  const petSkin = p => ({ c: p.c[0], d: p.c[2], w: p.c[2], eye: p.eye ?? '#ffd23d' });
  const petModel = p => p.kind === 'dragon' ? K.dragon({ ...petSkin(p), w: p.c[1] === '#1f2430' ? '#6d80b5' : p.c[2] }, { baby: true }) : K.dino(p.look, [p.c[0], p.c[2], p.c[1]]);
  function updPal(dt) { if (!pal) return; const s = Math.sin(time.value * .5); pal.g.visible = mode === 'fly' || mode === 'title'; if (!pal.g.visible) { pal.g.position.copy(hero.pos).add(V(0, 8, 0)); return; }
    const side = 8 + s * 1.5; tmp.set(-Math.cos(hero.yaw) * side + Math.sin(hero.yaw) * 1.5, 1.5 + Math.sin(time.value * .9) * 1.2, Math.sin(hero.yaw) * side + Math.cos(hero.yaw) * 1.5).add(hero.pos);
    pal.g.position.lerp(tmp, 1 - Math.exp(-dt * 6)); pal.g.rotation.y += Math.atan2(Math.sin(hero.yaw - pal.g.rotation.y), Math.cos(hero.yaw - pal.g.rotation.y)) * Math.min(1, dt * 3); pal.g.rotation.z = lerp(pal.g.rotation.z, hero.roll * .7, Math.min(1, dt * 3));
    pal.p.kind === 'dragon' ? pal.o.update(dt, { mode: 'fly', turn: hero.turn }) : pal.o.update(dt, { walk: .4 }); }

  // ---------- Полёт: кольца, шары, маяк ----------
  let target = null, onArrive = null, beacon, rings = [], balloons = [], ringRun = 0, ballonG, gateG, ringG, ringM;
  const MAX_R = 900;
  function setSkin(i) { if (dr && skin === i) return; const old = dr; skin = i; dr = K.dragon(SKINS[i], { rider: true }); scene.add(dr.root); if (old) { drop(old.root); burst(hero.pos, [SKINS[i].fire, SKINS[i].w, '#fff'], 70, 16, 2.4, .9, 0); Snd.purr(); } place(); }
  function place() { dr.root.position.copy(hero.pos); dr.root.rotation.set(-hero.pitch, hero.yaw, hero.roll, 'YXZ'); if (trick) { const e = trick.t * trick.t * (3 - 2 * trick.t) * Math.PI * 2; if (trick.kind === 'roll') dr.root.rotation.z += e * trick.s; else { dr.root.rotation.x -= e; dr.root.position.y += (1 - Math.cos(e)) * 6.5; dr.root.position.x += Math.sin(hero.yaw) * Math.sin(e) * 6.5; dr.root.position.z += Math.cos(hero.yaw) * Math.sin(e) * 6.5; } } }
  function clearLeg() { rings.forEach(r => scene.remove(r.m)); balloons.forEach(b => scene.remove(b.m)); rings = []; balloons = []; clearThings(); }
  function buildLeg(to) {
    clearLeg(); const a = hero.pos.clone(), b = to.clone().add(V(0, 26, 0)), d = b.clone().sub(a), L = d.length(); if (L < 60) return; const side = V(d.z, 0, -d.x).normalize(), bend = R(-1, 1) * L * .16, at = t => { const p = a.clone().lerp(b, t).addScaledVector(side, Math.sin(t * Math.PI) * bend); p.y += Math.sin(t * Math.PI * 2) * 8 + 4; p.y = Math.max(p.y, World.height(p.x, p.z) + 13, 14); return p; };
    const n = Math.min(6, Math.max(2, Math.round(L / 48))); for (let i = 0; i < n; i++) { const t = .16 + .66 * i / Math.max(1, n - 1), m = new T.Mesh(ringG, ringM); m.position.copy(at(t)); m.lookAt(at(t + .03)); scene.add(m); rings.push({ m, i }); }
    for (let i = 0; i < 7; i++) addBalloon(at(.12 + i * .115).addScaledVector(side, R(9, 24) * (i % 2 ? 1 : -1)).add(V(0, R(-2, 9), 0)), i); for (let i = 0; i < 26; i++) addStar(at(.1 + i * .028).addScaledVector(side, Math.cos(i * .5) * 5).add(V(0, Math.sin(i * .5) * 5, 0)));
  }
  function addBalloon(p, i) { p.y = Math.max(p.y, World.height(p.x, p.z) + 9); const m = mesh(ballonG[i % ballonG.length], K.mat({ rim: .6, rough: .25 })); m.position.copy(p); m.userData.y = p.y; scene.add(m); balloons.push({ m, c: PARTY[i % 5] }); }
  function freeStuff() { clearLeg(); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283, r = R(190, 660), p = V(Math.sin(a) * r, R(26, 80), Math.cos(a) * r); if (i % 2) for (let k = 0; k < 3; k++) addBalloon(p.clone().add(V(R(-14, 14), R(-6, 6), R(-14, 14))), i + k); else { p.y = Math.max(p.y, World.height(p.x, p.z) + 14); const m = new T.Mesh(ringG, ringM); m.position.copy(p); m.rotation.y = a + Math.PI / 2; scene.add(m); rings.push({ m, i: i / 2 }); } } }

  function fire() {
    if (frozen || mode !== 'fly') return; Snd.on(); if (gate?.list.length && gate.aim) return aimShot();
    // У ворот огонь только для красоты: выбор ответа — это всегда выбор направления.
    const [a, b] = gate?.list.length ? [] : targets(); if (!a) return shoot(hero.pos.clone().addScaledVector(V(Math.sin(hero.yaw), hero.pitch, Math.cos(hero.yaw)), 90), null);
    a.hit = true; shoot(a.m, () => strike(a)); if (b && pal?.p.kind === 'dragon') { b.hit = true; shoot(b.m, () => strike(b), .7, pal.g.position); }
  }
  const hold = (k, on) => { if (on && !trig[k]) fire(); trig[k] = on && mode === 'fly' && !frozen; };

  // ---------- Приключения по дороге ----------
  // После ворот всегда что-то одно и по кругу: метеориты, звёзды, бочки на море, гонка, грозовые тучи, киты. Проиграть нельзя.
  const EVENTS = ['rocks', 'stars', 'sea', 'rush', 'storm', 'whale'], SN = 110, stars = []; let starM, things = [], route = null, roamT = 0, roamN = 0, coins = 0;
  const starGeo = () => { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, r = i % 2 ? .62 : 1.35; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } const g = new T.ExtrudeGeometry(s, { depth: .35, bevelEnabled: true, bevelSize: .16, bevelThickness: .16, bevelSegments: 1 }).translate(0, 0, -.17); return paint(g, '#ffcf3d', .55); };
  const addStar = (p, free) => { if (stars.length < SN) stars.push({ p: p.clone(), v: free ? V().randomDirection().multiplyScalar(R(8, 20)).add(V(0, 9, 0)) : null, t: 0, r: R(0, 6) }); };
  const gain = n => { if (n) { Snd.coin(coins++); api.onStar?.(n); } };
  function updStars(dt) {
    const pull = trick ? 34 : 17; for (let i = stars.length - 1; i >= 0; i--) { const s = stars[i], d = s.p.distanceTo(hero.pos); s.t += dt;
      if (s.v) { s.p.addScaledVector(s.v, dt); s.v.multiplyScalar(1 - dt * 2); if (s.t > .45) s.go = true; } if (d < pull) s.go = true;
      if (s.go) { s.k = (s.k ?? 0) + dt; s.p.lerp(hero.pos, Math.min(1, dt * (3 + s.k * 14))); }
      if (s.go && d < 4.5) { stars.splice(i, 1); for (let k = 0; k < 5; k++) spark(s.p, R(-7, 7), R(-3, 9), R(-7, 7), k % 2 ? '#fff' : '#ffd23d', 1.3, .6, -3); gain(1); } else if (d > 420) stars.splice(i, 1); }
    starM.count = stars.length; stars.forEach((s, i) => { cm.compose(s.p, cq.setFromEuler(ce.set(0, time.value * 2.4 + s.r, 0)), cs.setScalar(s.go ? .8 : 1.15)); starM.setMatrixAt(i, cm); }); if (stars.length) starM.instanceMatrix.needsUpdate = true;
  }
  const face = (y, z, mad) => [1, -1].flatMap(s => [put(paint(new T.SphereGeometry(.75, 14, 10), '#ffffff', .5), s * 1.25, y, z), put(paint(new T.SphereGeometry(.36, 10, 8), '#10131f'), s * 1.15, y - .05, z + .6), ...(mad ? [put(paint(new T.BoxGeometry(1.5, .34, .4), '#1b2136'), s * 1.3, y + .85, z + .35, 0, 0, s * .42)] : [])]);
  const MODEL = {
    rock: () => merge([World.blob(3.5, '#6d5a7d', 0, 0, 0, .92), World.blob(1.7, '#856f96', 2.3, 1, .6, .9), World.blob(1.4, '#574766', -2.2, -1, .9), ...[[1, 2.4, 1.6], [-1.6, 1.5, 2.2], [.4, -1.7, 2.6], [-2.6, .8, -1]].map(([x, y, z]) => put(paint(new T.IcosahedronGeometry(.8, 0), '#ffb42e', 1.5), x, y, z))]),
    cloud: () => merge([[3.6, 0, 0], [2.7, 3.2, -.5], [2.6, -3.2, -.4], [2.4, 1.6, 2], [2.2, -1.7, 1.8]].map(([r, x, y]) => put(paint(new T.IcosahedronGeometry(r, 2), v => C('#6c79ad').multiplyScalar(1 + v.y * .13), .12), x, y, 0, 0, 0, 0, [1, .85, .8])).concat(face(.7, 2.9, true), put(paint(new T.TorusGeometry(.6, .13, 6, 12, Math.PI), '#1b2136'), 0, -1.1, 3))),
    barrel: () => merge([put(paint(new T.CylinderGeometry(1.35, 1.35, 3.4, 14), '#c8452f'), 0, 1.7, 0), put(paint(new T.SphereGeometry(1.52, 14, 10), '#d9563c'), 0, 1.7, 0), ...[.6, 2.8].map(y => put(paint(new T.CylinderGeometry(1.5, 1.5, .3, 14), '#ffd25a', .3), 0, y, 0)), put(paint(new T.SphereGeometry(.4, 8, 6), '#fff3a0', 1.5), 0, 3.7, 0)]),
    raft: () => merge([0, 1, 2, 3, 4, 5].map(i => put(paint(new T.CylinderGeometry(.75, .75, 13, 8), i % 2 ? '#a9784a' : '#8d6038'), (i - 2.5) * 1.5, 0, 0, Math.PI / 2))),
    chest: () => merge([put(paint(new T.BoxGeometry(4.6, 2.3, 3), '#9a5c2c'), 0, 0, 0), put(paint(new T.CylinderGeometry(1.5, 1.5, 4.6, 14, 1, false, 0, Math.PI), '#b87336'), 0, 1.15, 0, 0, 0, Math.PI / 2), ...[-1.7, 1.7].map(x => put(paint(new T.BoxGeometry(.45, 2.5, 3.25), '#ffcf3d', .35), x, 0, 0)), put(paint(new T.BoxGeometry(1, 1.1, .4), '#ffe27a', .9), 0, .8, 1.6), put(paint(new T.CylinderGeometry(4, 1.2, 2.6, 9), '#6d5a7d'), 0, -2.6, 0), put(paint(new T.CylinderGeometry(4.1, 4, .5, 9), '#63bb55'), 0, -1.3, 0)]),
    rainbow: () => merge(['#ff5d5d', '#ff9d3a', '#ffe14f', '#6be36b', '#4fc3ff', '#9a6bff'].map((c, i) => paint(new T.RingGeometry(37 - i * 2, 39 - i * 2, 60, 1, 0, Math.PI), c))),
    whale: () => K.whaleGeo(),
  };
  const model = (k, o) => mesh(geo(k, MODEL[k]), geo('m' + (o ?? ''), () => K.mat({ rim: .35, flat: false, rough: .7 })));
  function thing(kind, p, o = {}) { const m = model(kind); m.position.copy(p); if (o.s) m.scale.setScalar(o.s); scene.add(m); const x = { kind, m, p: p.clone(), aim: !/raft|whale|rainbow/.test(kind), ph: R(0, 6), ...o }; things.push(x); return x; }
  const clearThings = () => { things.forEach(x => { scene.remove(x.m); if (x.mat) x.mat.dispose(); }); things = []; route = null; gain(stars.filter(s => s.v).length); stars.length = 0; };
  // Куда можно попасть огнём, лучшие впереди.
  function targets(far = 130, cos = .55) { const f = V(Math.sin(hero.yaw), hero.pitch, Math.cos(hero.yaw)), out = []; for (const x of [...things, ...balloons]) { if (x.hit || x.aim === false) continue; tmp.copy(x.m.position).sub(hero.pos); const d = tmp.length(); if (d > far) continue; const c = tmp.normalize().dot(f); if (c > cos) out.push([c - d * .0022, x]); } return out.sort((a, b) => b[0] - a[0]).map(x => x[1]); }
  function strike(x) {
    if (x.done) return; x.done = x.hit = true; const p = x.m.position.clone(); scene.remove(x.m); things = things.filter(y => y !== x); const free = n => { for (let i = 0; i < n; i++) addStar(p, true); };
    if (!x.kind) { balloons = balloons.filter(b => b !== x); burst(p, [x.c, '#fff', '#ffd23d'], 60, 17, 2.2, 1.1); Snd.pop(); return free(1); }
    boom(p, x.kind === 'cloud' ? .8 : 1.7); shake = calm ? 0 : .12;
    if (x.kind === 'rock') { shatter(p, ['#6d5a7d', '#856f96', '#ffb42e'], 14, 20, 1.5); Snd.boom(); free(4); }
    if (x.kind === 'chest') { shatter(p, ['#9a5c2c', '#ffcf3d'], 12, 18, 1); Snd.win(); burst(p, ['#ffd23d', '#fff3a0'], 90, 22, 2, 1.6); free(12); }
    if (x.kind === 'barrel') { shatter(p, ['#c8452f', '#ffd25a', '#a9784a'], 8, 19, .9); Snd.boom(); free(3); wave(p.clone().setY(1), 13, '#dff6ff', true); for (const y of things) if (y.kind === 'barrel' && !y.hit && y.m.position.distanceTo(p) < 11) { y.hit = true; tween(R(.12, .3), () => {}, () => strike(y)); } }
    if (x.kind === 'cloud') { Snd.win(); burst(p, ['#ffffff', '#dfeaff'], 60, 12, 3.4, 1.3, 1); for (let i = 0; i < 14; i++) spark(p, R(-5, 5), R(-9, -2), R(-5, 5), '#8fd8ff', 1.3, 1.6, -5); free(5); if (!things.some(y => y.kind === 'cloud')) rainbow(p); }
  }
  function rainbow(p) { const f = V(Math.sin(hero.yaw), 0, Math.cos(hero.yaw)), at = hero.pos.clone().addScaledVector(f, 120), mat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, toneMapped: false }), m = new T.Mesh(geo('rainbow', MODEL.rainbow), mat); at.y = Math.max(-2, World.height(at.x, at.z) - 6); m.position.copy(at); m.rotation.y = hero.yaw + Math.PI; m.scale.setScalar(1.5); scene.add(m); things.push({ kind: 'rainbow', m, mat, p: at, aim: false }); tween(1.6, k => mat.opacity = .62 * k); Snd.win(); }
  const splash = (x, z, k = 1) => { for (let i = 0; i < 34 * k; i++) spark(tmp.set(x + R(-3, 3), .4, z + R(-3, 3)), R(-9, 9) * k, R(8, 24) * k, R(-9, 9) * k, i % 3 ? '#dff6ff' : '#8fdcff', 2.4 * k, 1.3, -9); wave(tmp.set(x, .7, z), 15 * k, '#dff6ff', true); Snd.splash(); };
  // Место на воде рядом с точкой маршрута.
  function sea(p, side) { for (const d of [0, 16, -16, 32, -32, 48, -48]) { const x = p.x + side.x * d, z = p.z + side.z * d; if ([0, 1.57, 3.14, 4.71].every(a => World.height(x + Math.sin(a) * 14, z + Math.cos(a) * 14) < -5)) return V(x, .4, z); } return null; }
  function adventure(kind) {
    clearLeg(); const f = V(Math.sin(hero.yaw), 0, Math.cos(hero.yaw)), low = kind === 'sea' || kind === 'whale', end = target ? target.clone().add(V(0, 26, 0)) : hero.pos.clone().addScaledVector(f, 320).multiplyScalar(Math.hypot(hero.pos.x, hero.pos.z) > 430 ? .55 : 1).setY(40).add(V(R(-60, 60), 0, R(-60, 60)));
    const c = new T.CubicBezierCurve3(hero.pos.clone(), hero.pos.clone().addScaledVector(f, 130), target ? target.clone().multiplyScalar(.5).setY(34) : end.clone().lerp(hero.pos, .3), end), L = c.getLength();
    const at = (t, lift = 0) => { const p = c.getPointAt(clamp(t, 0, 1)); if (low) p.y = lerp(hero.pos.y, 19, clamp(t * 4, 0, 1)); p.y = Math.max(p.y + lift, World.height(p.x, p.z) + 14, 14); return p; }, side = t => { const d = c.getTangentAt(clamp(t, 0, 1)); return V(-d.z, 0, d.x).normalize(); }, off = (t, x, y = 0) => { const p = at(t, y).addScaledVector(side(t), x); p.y = Math.max(p.y, World.height(p.x, p.z) + 9); return p; };
    route = { kind, pts: Array.from({ length: 9 }, (_, i) => at(.12 + i * .1)), i: 0, t: 0, max: L / 20 + 6 }; const trail = (n, r, twist, a = .14, b = .92) => { for (let i = 0; i < n; i++) { const t = a + (b - a) * i / n, q = i * twist; addStar(off(t, Math.cos(q) * r, Math.sin(q) * r)); } };
    if (kind === 'rocks') { for (let i = 0; i < 9; i++) thing('rock', off(.2 + i * .07, [-13, 0, 14][i % 3] + R(-3, 3), i % 3 === 1 ? 9 : R(-3, 6)), { s: R(.75, 1.2) }); thing('chest', off(.9, 0, -3), { s: 1.3 }); }
    if (kind === 'stars') { trail(48, 5.5, .5); }
    if (kind === 'rush') { for (let i = 0; i < 9; i++) { const t = .13 + i * .09, m = new T.Mesh(ringG, ringM); m.position.copy(at(t)); m.lookAt(at(t + .02)); scene.add(m); rings.push({ m, i }); } trail(27, 0, 0, .16); }
    if (kind === 'storm') { for (let i = 0; i < 6; i++) thing('cloud', off(.24 + i * .11, i % 2 ? 14 : -14, 2 + i % 3 * 3), { s: 1.25 }); trail(12, 0, 0, .2); }
    if (kind === 'sea') for (let i = 0; i < 5; i++) { const t = .24 + i * .14, p = sea(at(t), side(t)); if (!p) continue; const a = R(0, 6), raft = thing('raft', p, { a }); raft.m.rotation.y = a; for (const [x, z] of [[-2.3, -3], [2.3, -1], [-1, 3]]) thing('barrel', V(p.x + Math.cos(a) * x + Math.sin(a) * z, 1.1, p.z - Math.sin(a) * x + Math.cos(a) * z), { ph: raft.ph }); }
    if (kind === 'whale') for (let i = 0; i < 4; i++) { const t = .22 + i * .17, p = sea(at(t).addScaledVector(side(t), i % 2 ? 24 : -24), side(t)), d = c.getTangentAt(t); if (!p) continue; thing('whale', p, { yaw: Math.atan2(d.x, d.z), u: -i * .35, s: i === 3 ? .62 : 1 }); for (let k = 0; k < 7; k++) { const u = k / 6; addStar(p.clone().addScaledVector(d, (u - .5) * 40).setY(8 + Math.sin(u * Math.PI) * 25)); } }
    Snd.note(8);
  }
  function updAdventure(dt) {
    for (const x of [...things]) {
      if (/rock|cloud|chest/.test(x.kind) && !x.hit && x.m.position.distanceTo(hero.pos) < 7) { strike(x); continue; } // можно и протаранить
      if (x.kind === 'rock') { x.m.rotation.y += dt * .4; x.m.rotation.x += dt * .2; x.m.position.y = x.p.y + Math.sin(time.value * .9 + x.ph) * 1.4; }
      if (x.kind === 'cloud') { x.m.lookAt(hero.pos); x.m.position.y = x.p.y + Math.sin(time.value * 1.3 + x.ph) * 1.2; if (Math.random() < dt * 5) spark(tmp.copy(x.m.position).add(V(R(-4, 4), -3, 0)), 0, -9, 0, '#8fbcff', 1, .8, -8); }
      if (x.kind === 'chest') { x.m.rotation.y = hero.yaw + Math.PI + Math.sin(time.value) * .2; x.m.position.y = x.p.y + Math.sin(time.value * 1.2) * 1; if (Math.random() < dt * 6) spark(tmp.copy(x.m.position).add(V(R(-3, 3), 2, R(-2, 2))), 0, 4, 0, '#ffe27a', 1.3, 1, 0); }
      if (x.kind === 'raft' || x.kind === 'barrel') x.m.position.y = x.p.y + Math.sin(time.value * 1.4 + x.ph) * .45;
      if (x.kind === 'whale') { const u0 = x.u, y0 = x.m.position.y; x.u += dt * .42; if (x.u > 1.5) x.u = 0; const u = clamp(x.u, 0, 1), y = -13 + Math.sin(u * Math.PI) * 34, vy = Math.cos(u * Math.PI); x.m.visible = x.u > 0 && x.u < 1; x.m.position.set(x.p.x + Math.sin(x.yaw) * (u - .5) * 44, y, x.p.z + Math.cos(x.yaw) * (u - .5) * 44); x.m.rotation.set(-vy * .95, x.yaw, Math.sin(u * 6) * .15, 'YXZ'); if (u0 > 0 && x.u > u0 && y0 * y < 0 && hero.pos.distanceTo(x.p) < 260) splash(x.m.position.x, x.m.position.z, x.s);
        if (!x.met && x.m.visible && y > 8 && hero.pos.distanceTo(x.m.position) < 62) { x.met = true; for (let i = 0; i < 30; i++) spark(tmp.copy(x.m.position).add(V(0, 4, 0)), R(-3, 3), R(12, 24), R(-3, 3), '#dff6ff', 2, 1.2, -8); for (let i = 0; i < 5; i++) addStar(tmp.copy(x.m.position).add(V(0, 5, 0)), true); tone2(); } }
    }
    for (let i = things.length - 1; i >= 0; i--) if (things[i].p.distanceTo(hero.pos) > 420) { const x = things.splice(i, 1)[0]; scene.remove(x.m); x.mat?.dispose(); }
    if (route) { route.t += dt; if (route.kind === 'rush') input.boost = Math.max(input.boost, .2); while (route && route.i < route.pts.length) { const p = route.pts[route.i], d = Math.hypot(p.x - hero.pos.x, p.z - hero.pos.z), ahead = (p.x - hero.pos.x) * Math.sin(hero.yaw) + (p.z - hero.pos.z) * Math.cos(hero.yaw); if (d < 20 || ahead < 0 && d < 75) route.i++; else break; } if (route.i >= route.pts.length || route.t > route.max) route = null; }
    // В свободном полёте приключения приходят сами, одно за другим.
    if (!target && !gate && !route && !trick && (roamT -= dt) < 0) { roamT = 5; adventure(EVENTS[roamN++ % EVENTS.length]); }
  }
  const tone2 = () => Snd.purr();
  // Трюк — только красота: курс дракона не меняется. Во время трюка звёзды притягиваются издалека.
  let trick = null, trickN = 0;
  function doTrick(kind) { if (trick || frozen || mode !== 'fly') return; trick = { t: 0, kind: kind ?? (trickN++ % 2 ? 'loop' : 'roll'), s: hero.turn > 0 ? -1 : 1 }; trick.d = trick.kind === 'loop' ? 1.25 : .85; Snd.whoosh(); }
  function updTrick(dt) { if (!trick) return; trick.t += dt / trick.d; const h = heat(), c = '#' + h.b.getHexString(); for (const s of [1, -1]) { tmp.set(s * 6.6, .6, 0).applyEuler(dr.root.rotation).add(dr.root.position); spark(tmp, 0, 0, 0, c, 2.4, .9, 0); spark(tmp, R(-2, 2), R(-2, 2), R(-2, 2), '#fff', 1, .6, 0); } if (trick.t >= 1) trick = null; }

  // Геймпад: стик или крестовина — полёт, A — огонь, B — ускорение, Start — пауза. На остальных экранах команды уходят в интерфейс.
  const pad = { x: 0, y: 0, was: [], dir: '', wait: 0, seen: false };
  // Геймпадов в списке бывает несколько: у Switch датчик движения виден отдельным устройством. Берём тот, который трогали последним.
  const NIN = /057e|nintendo|switch|joy-?con|pro controller/i, rest = new Map(), dead = v => Math.abs(v) < .2 ? 0 : clamp(Math.sign(v) * (Math.abs(v) - .2) / .7, -1, 1);
  let chosenPad = -1;
  const allPads = () => { try { return [...(navigator.getGamepads?.() ?? [])].filter(g => g?.connected); } catch { return []; } };
  function pickPad() {
    const all = allPads().filter(g => g.buttons.length >= 4 && g.axes.length >= 2 && !/imu|motion|accelerometer|gyro/i.test(g.id));
    const active = all.find(g => readPad(g).busy);
    if (active && !(all.some(g => g.index === chosenPad && readPad(g).busy))) chosenPad = active.index;
    return all.find(g => g.index === chosenPad) ?? all[0];
  }
  function readPad(g) {
    const std = g.mapping === 'standard', press = g.buttons.map(b => b.pressed || b.value > .5), ax = i => g.axes[i] ?? 0, key = g.index + g.id;
    if (!rest.has(key)) rest.set(key, g.axes.map(v => !std && Math.abs(v) > .9 ? v : 0)); // курки в нестандартной раскладке в покое дают −1
    const v = i => dead(ax(i) - (rest.get(key)[i] ?? 0));
    let x = v(0), y = -v(1); if (std && Math.hypot(v(2), v(3)) > Math.hypot(x, y)) { x = v(2); y = -v(3); } // одиночный правый Joy-Con
    if (std) { x += !!press[15] - !!press[14]; y += !!press[12] - !!press[13]; }
    else if (g.axes.length === 10) { const h = ax(9); if (Math.abs(h) <= 1.01 && h !== 0) { const q = Math.round((h + 1) * 3.5) * Math.PI / 4; x += Math.sin(q); y += Math.cos(q); } } // крестовина одной осью
    else if (g.axes.length >= 8) { x += Math.round(ax(6)); y -= Math.round(ax(7)); }
    if (NIN.test(g.id)) { [press[0], press[1]] = [press[1], press[0]]; if (std) [press[2], press[3]] = [press[3], press[2]]; } // у Nintendo A/B и X/Y стоят наоборот
    if (!std) press[9] = press[9] || press[10];
    x = clamp(x, -1, 1); y = clamp(y, -1, 1); return { press, x, y, busy: press.some(Boolean) || Math.abs(x) + Math.abs(y) > .3 };
  }
  function pollPad(dt) {
    const g = pickPad(), { press, x, y } = g ? readPad(g) : { press: [], x: 0, y: 0 };
    const hit = (...n) => n.some(i => press[i] && !pad.was[i]);
    if (!!g !== pad.seen) { pad.seen = !!g; api.onPadSeen?.(pad.seen); }
    const flying = mode === 'fly' && !frozen;
    pad.x = flying ? x * Math.abs(x) * .3 + x * .6 : 0; pad.y = flying ? y * .8 : 0;
    if (flying) { if (hit(0, 2, 7)) hold('pad', true); if (!press[0] && !press[2] && !press[7]) trig.pad = false; if (hit(1, 5)) api.boost(); if (hit(4, 6)) doTrick(); }
    else {
      trig.pad = false; const dir = Math.max(Math.abs(x), Math.abs(y)) < .5 ? '' : Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'up' : 'down'; pad.wait -= dt;
      if (dir && (dir !== pad.dir || pad.wait < 0)) { pad.wait = dir === pad.dir ? .22 : .45; api.onPad?.(dir); } pad.dir = dir;
      if (hit(0)) api.onPad?.('ok'); if (hit(1)) api.onPad?.('back'); if (hit(2)) api.onPad?.('act');
    }
    if (hit(9)) api.onPad?.('pause'); if (hit(3)) api.onPad?.('listen'); pad.was = press;
  }

  // ---------- Ворота: ответ — это куда полететь. Торопить нельзя: пока он не тронул управление, дракон плывёт медленно. ----------
  let gate = null;
  const GATE = ['#4fd8ff', '#ffc93d', '#ff8ad0'];
  function gateLabel(n, dots) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#0c1f4bd9'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const pips = dots && n <= 10; g.font = `800 ${pips ? 118 : n > 99 ? 118 : 156}px Baloo, system-ui, sans-serif`; g.fillText(String(n), 128, pips ? 92 : 138);
    if (pips) { g.fillStyle = '#ffd95a'; for (let i = 0; i < n; i++) { const row = Math.floor(i / 5), len = Math.min(5, n - row * 5); g.beginPath(); g.arc(128 + (i % 5 - (len - 1) / 2) * 32, 164 + row * 32, 12, 0, 7); g.fill(); } }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  function clearGate() { if (!gate) return; for (const x of gate.list) { scene.remove(x.g); x.g.traverse(o => { if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); } gate.list = []; }
  function spawnGate() {
    clearGate(); const o = gate, to = target ?? V(), dx = to.x - hero.pos.x, dz = to.z - hero.pos.z; o.yaw = Math.hypot(dx, dz) > 120 ? Math.atan2(dx, dz) : Math.atan2(-hero.pos.x, -hero.pos.z);
    o.f = V(Math.sin(o.yaw), 0, Math.cos(o.yaw)); o.from = hero.pos.clone(); o.dist = 105; o.touched = false; o.idx = (o.options.length - 1) / 2; o.held = null; o.rep = 0; o.steer = o.shot = false; if (o.aim) o.dist = 62; const side = V(-o.f.z, 0, o.f.x); let y = Math.max(40, Math.min(hero.pos.y + 10, 80));
    for (let d = 0; d <= 150; d += 10) for (const s of [-24, 0, 24]) y = Math.max(y, World.height(hero.pos.x + o.f.x * d + side.x * s, hero.pos.z + o.f.z * d + side.z * s) + 30);
    o.list = o.options.map((n, i) => { const g = new T.Group(), c = GATE[i % 3]; g.position.copy(hero.pos).addScaledVector(o.f, o.dist).addScaledVector(side, (i - (o.options.length - 1) / 2) * (o.aim ? 19 : 27)).setY(y); g.rotation.y = o.yaw + Math.PI;
      const ring = new T.Mesh(gateG, new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .55, roughness: .3 })), label = new T.Mesh(new T.CircleGeometry(9.4, 40), new T.MeshBasicMaterial({ map: gateLabel(n, o.dots), transparent: true, depthWrite: false, toneMapped: false, fog: false })); label.renderOrder = 5; g.add(ring, label); if (o.aim) { const b = mesh(ballonG[i % 5], K.mat({ rim: .6, rough: .25 })); b.scale.setScalar(3.3); b.position.z = -7.6; g.add(b); label.scale.setScalar(.66); ring.scale.setScalar(.9); ring.visible = false; } scene.add(g); return { g, n, ring }; });
    clearLeg(); Snd.note(6);
  }
  // Шары с числами: ←/→ выбирает, огонь стреляет. Первый выстрел без выбора только показывает прицел.
  function aimShot() { const o = gate; if (o.shot) return; if (!o.touched) { o.touched = true; o.idx = Math.round(o.idx); o.at = time.value; return Snd.note(o.idx * 2); } if (time.value - o.at < .45) return; o.shot = true; const got = o.list[Math.round(o.idx)]; shoot(got.g, () => gate === o && o.list.includes(got) && resolve(got), 1.5); }
  function resolve(got) {
    const o = gate, right = got.n === o.answer, p = got.g.position.clone(), rash = !!o.aim && !o.steer; clearGate();
    if (right) { gate = null; Snd.win(); burst(p, PARTY, 120, 22, 1.8, 1.4, 0); input.boost = 1.6; if (o.next) adventure(o.next); if (o.aim) for (let i = 0; i < 8; i++) addStar(p, true); else doTrick('roll'); o.onPick(got.n, true, rash); }
    else { Snd.pop(); burst(p, ['#dff6ff', '#fff'], 40, 12, 1.4, .8, 0); o.options = o.options.filter(n => n !== got.n); if (!rash) o.miss++; if (o.miss > 1) o.options = [o.answer]; o.wait = 1.6; o.dots = true; o.onPick(got.n, false, rash); }
  }
  function updGate(dt) {
    const o = gate; if (o.wait > 0) { if ((o.wait -= dt) <= 0) spawnGate(); return null; } if (!o.list.length) return null;
    const aim = o.list[Math.round(o.idx)]; o.list.forEach(x => { const on = o.touched && x === aim; if (o.aim) x.ring.visible = on; else x.ring.scale.setScalar(lerp(x.ring.scale.x, on ? 1.12 : 1, Math.min(1, dt * 6))); x.ring.material.emissiveIntensity = on ? 1.1 : .5; });
    const along = tmp.copy(hero.pos).sub(o.from).dot(o.f);
    if (along > o.dist - 2) {
      const got = o.touched ? aim : null, side = got && Math.abs(tmp.copy(got.g.position).sub(hero.pos).dot(V(-o.f.z, 0, o.f.x)));
      if (got && !o.aim && side < 13) resolve(got); else if (o.shot) return { aim, o, along };
      else { clearGate(); o.wait = 1.6; if (++o.passed >= 2) { gate = null; if (o.next) adventure(o.next); o.onSkip(); } }
      return null;
    }
    return { aim, o, along, turn: 0 };
  }

  function updFlight(dt) {
    const k = input.keys, axis = (neg, pos) => (pos ? 1 : 0) - (neg ? 1 : 0), kx = axis(k.ArrowLeft || k.a, k.ArrowRight || k.d), ky = axis(k.ArrowDown || k.s, k.ArrowUp || k.w);
    // Клавиша поворачивает мягко: короткое нажатие чуть правит курс, долгое — крутой поворот.
    input.kx = kx ? clamp((Math.sign(input.kx) === kx ? input.kx : 0) + kx * dt * 1.1, -.8, .8) : 0; if (kx && Math.abs(input.kx) < .3) input.kx = kx * .3;
    let ix = input.x || pad.x || input.kx, iy = input.y || pad.y || ky * .75;
    // Помощь отдельно по курсу и по высоте: достаточно «влево» и «вправо», остальное дракон держит сам.
    input.freeX = Math.abs(ix) > .08 ? 0 : input.freeX + dt; input.freeY = Math.abs(iy) > .08 ? 0 : input.freeY + dt; input.boost = Math.max(0, input.boost - dt);
    const gt = gate && updGate(dt);
    if (gt) { // одно нажатие — соседние ворота; ↑ или огонь — те, что прямо. Дальше дракон летит к выбранным сам.
      const o = gt.o, dir = Math.abs(ix) > .25 ? Math.sign(ix) : 0; o.rep -= dt; if (o.held === null) { o.held = dir; o.rep = 1.2; } // уже зажатая при появлении ворот стрелка — ещё не ответ
      if (dir && (dir !== o.held || o.rep < 0)) { o.rep = .7; o.touched = o.steer = true; o.at = time.value - .45; o.idx = clamp(dir > 0 ? Math.floor(o.idx) + 1 : Math.ceil(o.idx) - 1, 0, o.list.length - 1); gt.aim = o.list[o.idx]; Snd.note(o.idx * 2); } o.held = dir;
      if (iy <= .5) o.upFree = true; if (iy > .5 && o.upFree && !o.touched) { o.touched = o.steer = true; o.idx = Math.round(o.idx); o.at = time.value - .45; } ix = 0;
    }
    if (gt) { // не тронул управление — плывём медленно и под воротами: это «не сейчас», а не ошибка
      const { o } = gt, aim = gt.aim, mid = tmp.copy(o.from).addScaledVector(o.f, o.dist), g = o.touched && !o.aim ? aim.g.position : mid, e0 = Math.atan2(g.x - hero.pos.x, g.z - hero.pos.z) - hero.yaw, e = Math.atan2(Math.sin(e0), Math.cos(e0));
      ix = clamp(-e * 2.2, -.8, .8); iy = clamp((aim.g.position.y + (o.aim ? -13 : o.touched ? 0 : -17) - hero.pos.y) * .06, -.6, .6);
      gt.turn = Math.abs(e);
      const off = Math.atan2(Math.sin(hero.yaw - o.yaw), Math.cos(hero.yaw - o.yaw)); if (off > 1) ix = Math.max(ix, .5); if (off < -1) ix = Math.min(ix, -.5); // мимо ворот не улететь
    } else if (target) {
      let aim = target, up = 24, near = 150; // ближайшее кольцо впереди, иначе маяк
      for (const r of rings) { if (r.got || route) continue; tmp.copy(r.m.position).sub(hero.pos); const d = tmp.length(), ahead = (tmp.x * Math.sin(hero.yaw) + tmp.z * Math.cos(hero.yaw)) / d; if (d < near && ahead > .75 && r.m.position.distanceTo(target) < hero.pos.distanceTo(target)) { near = d; aim = r.m.position; up = 0; } } if (route) { aim = route.pts[route.i]; up = 0; }
      const e0 = Math.atan2(aim.x - hero.pos.x, aim.z - hero.pos.z) - hero.yaw, e = Math.atan2(Math.sin(e0), Math.cos(e0));
      if (input.freeX > .35) ix = clamp(-e * 1.8, -.8, .8) * clamp((input.freeX - .35) * 1.4, 0, 1); else ix = clamp(ix + clamp(-e, -.35, .35), -1, 1); // рулит сам, но к дороге чуть тянет
      if (input.freeY > .35) iy = clamp((aim.y + up - hero.pos.y) * .05, -.6, .6);
    } else { const p = route?.pts[route.i]; if (p && input.freeX > 1.1) { const e = Math.atan2(p.x - hero.pos.x, p.z - hero.pos.z) - hero.yaw; ix = clamp(-Math.atan2(Math.sin(e), Math.cos(e)) * 1.6, -.7, .7); } if (input.freeY > .6) iy = clamp(((p?.y ?? 38) - hero.pos.y) * .04, -.5, .5); }
    const far = Math.hypot(hero.pos.x, hero.pos.z); if (far > MAX_R) { const e = Math.atan2(-hero.pos.x, -hero.pos.z) - hero.yaw; ix = clamp(-Math.atan2(Math.sin(e), Math.cos(e)) * 2, -1, 1); }
    const boost = input.boost > 0; hero.turn += (ix - hero.turn) * Math.min(1, dt * 3.6); hero.yaw -= hero.turn * 1.15 * dt;
    let wp = iy * .62; const f = V(Math.sin(hero.yaw), 0, Math.cos(hero.yaw)); let ground = 0; for (const a of [0, 14, 30]) ground = Math.max(ground, World.height(hero.pos.x + f.x * a, hero.pos.z + f.z * a) + 8 - a * .12); ground = Math.max(ground, 5);
    if (hero.pos.y < ground + 9) wp = Math.max(wp, (ground + 9 - hero.pos.y) * .07); if (hero.pos.y > 150) wp = Math.min(wp, -.2);
    hero.pitch += (clamp(wp, -.62, .95) - hero.pitch) * Math.min(1, dt * 3); hero.roll += (hero.turn * .75 - hero.roll) * Math.min(1, dt * 4); hero.speed += ((gt ? (gt.o.aim ? 3 : gt.o.touched ? (gt.turn > .3 ? 10 : 23) : gt.along > 30 ? 3 : 9) : boost ? (route?.kind === 'rush' ? 41 : 52) : 29) - hero.pitch * 7 - hero.speed) * Math.min(1, dt * 1.7);
    const cp = Math.cos(hero.pitch); hero.pos.x += f.x * cp * hero.speed * dt; hero.pos.z += f.z * cp * hero.speed * dt; hero.pos.y = Math.max(hero.pos.y + Math.sin(hero.pitch) * hero.speed * dt, World.height(hero.pos.x, hero.pos.z) + 4.5, 4);
    updAdventure(dt); dr.update(dt, { mode: boost || hero.pitch > .12 || Math.sin(time.value * .55) > .1 ? 'fly' : 'glide', turn: hero.turn });
    if (boost) for (const s of [1, -1]) spark(tmp.set(-Math.cos(hero.yaw) * s * 6.6, .6, Math.sin(hero.yaw) * s * 6.6).add(hero.pos), 0, 0, 0, '#' + heat().b.getHexString(), 1.6, .7, 0);
    if (hero.pos.y < 9 && World.height(hero.pos.x, hero.pos.z) < -2) for (let i = 0; i < 3; i++) spark(tmp.set(hero.pos.x + R(-3, 3), .4, hero.pos.z + R(-3, 3)), R(-3, 3), R(3, 8), R(-3, 3), '#dff6ff', 1.2, .8, -5);
    for (const r of rings) { r.m.rotation.z += dt * .8; if (!r.got && r.m.position.distanceTo(hero.pos) < 8.5) { r.got = true; input.boost = 1.5; Snd.note(ringRun++ % 8); gain(1); if (ringRun % 3 === 0) doTrick('roll'); burst(r.m.position, ['#ffd23d', '#fff'], 50, 18, 1.8, .9, 0); const m = r.m; tween(.5, q => m.scale.setScalar((1 + q) * (1 - q * q)), () => scene.remove(m)); } }
    if (target && !gate && !route) { const d = Math.hypot(target.x - hero.pos.x, target.z - hero.pos.z); if (d < 46) { const cb = onArrive; onArrive = null; target = null; clearLeg(); beacon.visible = false; cb?.(); } }
  }

  // ---------- Задание ----------
  let job = null;
  const COLORS = { a: '#4fd8ff', b: '#ffb42e' };
  const G = {}; const geo = (k, f) => G[k] ??= f();
  const tile = () => geo('tile', () => merge([put(paint(new T.CylinderGeometry(1.06, 1.12, .3, 24), '#e8dcc0'), 0, 0, 0), put(paint(new T.CylinderGeometry(.92, .92, .06, 24), '#5b6a8c'), 0, .17, 0)]));
  // Предметы чуть светятся: ночью их тоже легко сосчитать.
  const lit = g => { const a = g.attributes.glow.array; for (let i = 0; i < a.length; i++) a[i] = Math.max(a[i], .13); return g; };
  const itemGeo = (kind, c) => geo(kind + c, () => lit({
    crystal: () => merge([paint(new T.CylinderGeometry(.62, .42, .95, 6).translate(0, .55, 0), c, .35), paint(new T.ConeGeometry(.62, .8, 6).translate(0, 1.42, 0), c, .6)]),
    egg: () => { const k = C(c), w = C('#fff8e6'); return put(paint(new T.SphereGeometry(.78, 20, 16), v => (Math.sin(v.y * 9) > .1 ? k : w)), 0, .95, 0, 0, 0, 0, [1, 1.25, 1]); },
    crate: () => { const g = [put(paint(new T.BoxGeometry(1.35, 1.35, 1.35), '#c98d4e'), 0, .85, 0)]; for (const y of [.25, 1.45]) g.push(put(paint(new T.BoxGeometry(1.46, .22, 1.46), '#8a5a30'), 0, y, 0)); for (const x of [.64, -.64]) for (const z of [.64, -.64]) g.push(put(paint(new T.BoxGeometry(.22, 1.4, .22), '#8a5a30'), x, .85, z)); return merge(g); },
    fish: () => put(K.fishGeo(), 0, .95, 0, -.35, Math.PI * .42, 0, .92),
    torch: () => merge([put(World.cyl(.2, .3, 1.5, '#8a5a30', 8), 0, 0, 0), put(paint(new T.CylinderGeometry(.5, .3, .4, 8), '#5b6a8c'), 0, 1.6, 0)]),
    flame: () => merge([put(paint(new T.SphereGeometry(.42, 12, 10), c, 1.5), 0, 2.05, 0, 0, 0, 0, [1, 1.25, 1]), put(paint(new T.ConeGeometry(.33, .8, 10), c, 1.7), 0, 2.72, 0)]),
    rod: () => merge(Array.from({ length: 10 }, (_, i) => put(paint(new T.BoxGeometry(.78, .56, .78), c, i % 2 ? .16 : .04), 0, .35 + i * .62, 0))),
    one: () => put(paint(new T.BoxGeometry(.85, .85, .85), c, .12), 0, .55, 0),
  }[kind]()));
  const itemM = K.mat({ rim: .3, rough: .75 }); itemM.userData.keep = true;

  function task(t, { island, kind, prize, pic, onCount }) {
    endTask(); mode = 'task'; frozen = false; Object.keys(input.keys).forEach(k => input.keys[k] = 0); input.x = input.y = 0;
    const s = World.ISLES[island], g = new T.Group(); g.position.copy(s.p); g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(s.rt.clone(), V(0, 1, 0), s.f.clone())); scene.add(g); // в местных осях: x вправо, z к камере
    const pr = creature(prize); const tight = innerWidth < innerHeight, dx = tight ? 4 : 6.6, dz = tight ? -8.6 : -7.5; pr.root.position.set(dx, pr.baby ? 1.2 : .1, dz); pr.root.userData.y = pr.root.position.y; pr.root.scale.setScalar(pr.k * 1.15); g.add(pr.root);
    const dome = new T.Group(); dome.position.set(dx, 1.4, dz); dome.add(new T.Mesh(new T.IcosahedronGeometry(4.4, 1), new T.MeshPhysicalMaterial({ color: '#b58cff', emissive: '#6a3fd0', emissiveIntensity: .35, transparent: true, opacity: .3, roughness: .1, flatShading: true, depthWrite: false })));
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, m = mesh(geo('spk' + i % 3, () => World.cone(.55 + i % 3 * .16, 2.4 + i % 3 * 1.1, '#9b6bff', 6, .3)), itemM); m.position.set(Math.sin(a) * 4, -1.4, Math.cos(a) * 4); m.rotation.set(Math.cos(a) * .4, 0, -Math.sin(a) * .4); dome.add(m); } g.add(dome);
    job = { s, g, t, pr, dome, kind, items: [], left: 0, n: 0, pic: false, done: false, onCount, joy: 0 };
    const spot = s.p.clone().addScaledVector(s.rt, tight ? -3 : -5.8).addScaledVector(s.f, tight ? -10 : -8.5).add(V(0, tight ? 9.4 : 6.2, 0)), from = hero.pos.clone(), y0 = hero.yaw, y1 = Math.atan2(s.f.x + s.rt.x * .22, s.f.z + s.rt.z * .22), dy = Math.atan2(Math.sin(y1 - y0), Math.cos(y1 - y0)), p0 = hero.pitch;
    tween(1.5, k => { if (mode !== 'task') return; const e = k * k * (3 - 2 * k); hero.pos.lerpVectors(from, spot, e); hero.pos.y += Math.sin(e * Math.PI) * 5; hero.yaw = y0 + dy * e; hero.pitch = p0 * (1 - e); hero.roll *= .9; hero.turn *= .9; }, () => Snd.purr());
    if (pic) board();
  }
  // Поле «десятка»: 2 ряда по 5, как в школе. Числа больше 20 — столбики по десять и единицы.
  function cells(total) { const rows = total <= 10 ? [-1.3, 1.1] : [-4.4, -2.1, .9, 3.2]; return rows.flatMap(z => [-2, -1, 0, 1, 2].map(x => V(x * 2.35, .2, z + (total <= 10 ? .6 : 1)))); }
  function board() {
    if (!job || job.pic) return; job.pic = true; const { t, g, kind } = job, whole = t.op === '-' ? t.a : t.a + t.b;
    const add = (k, c, p, live) => { const m = mesh(itemGeo(k, c), itemM); m.position.copy(p); g.add(m); const it = { m, live, home: p.clone(), rest: m.scale.clone() }; job.items.push(it); m.scale.setScalar(.01); const d = job.items.length * .035; tween(.35 + d, q => { const e = clamp((q * (.35 + d) - d) / .35, 0, 1); m.scale.setScalar(Math.max(.01, e * (1 + Math.sin(e * Math.PI) * .25))); }); return it; };
    if (whole > 20) {
      const rods = (n, from, c, live) => { for (let i = 0; i < n; i++) add('rod', c, V((from + i - (Math.ceil(whole / 10) - 1) / 2) * 1.32, .2, -2.4), live); }, ones = (n, from, all, c, live) => { for (let i = 0; i < n; i++) add('one', c, V((from + i - (all - 1) / 2) * 1.25, .2, 2.2), live); };
      const A = Math.floor(t.a / 10), a1 = t.a % 10, B = Math.floor(t.b / 10), b1 = t.b % 10; if (t.op === '-') { rods(A, 0, COLORS.a, true); job.left = B; } else { rods(A, 0, COLORS.a, false); ones(a1, 0, a1 + b1, COLORS.a, false); rods(B, A, COLORS.b, true); ones(b1, a1, a1 + b1, COLORS.b, true); job.left = B + b1; }
      job.step = B ? 10 : 1;
    } else {
      const cs = cells(whole), slots = t.op === '?' ? whole : cs.length; cs.slice(0, slots).forEach(p => { const m = mesh(tile(), itemM); m.position.copy(p).setY(.12); m.receiveShadow = true; g.add(m); });
      for (let i = 0; i < whole; i++) { const mine = i < t.a, p = cs[i].clone().setY(.28);
        if (t.op === '?') { const it = add('torch', '', p, !mine); if (mine) light(it, COLORS.a); } else if (t.op === '-') add(kind, kind === 'crate' ? '' : COLORS.a, p, true); else add(kind, mine ? COLORS.a : COLORS.b, p, !mine); }
      job.left = t.b; job.step = 1;
    }
    // Прибавляемое парит в воздухе, пока его не позвали.
    if (t.op === '+') job.items.forEach(it => { if (it.live) it.float = true; });
    Snd.note(4);
  }
  function light(it, c) { const f = mesh(itemGeo('flame', c), itemM, false); it.m.add(f); it.flame = f; }
  function hit(it) {
    if (!it || !it.live || !job.left || job.done) return false; it.live = false; job.left--; const { t } = job, k = ++job.n, me = job;
    const count = () => { if (job !== me) return; Snd.note(k - 1); me.onCount?.(t.op === '+' ? t.a + k * me.step : k * me.step); };
    if (t.op === '-' && job.kind === 'fish' && t.a <= 20) { count(); const m = it.m, a = m.position.clone(), b = job.g.worldToLocal(dr.mouth.getWorldPosition(V())); it.gone = true; tween(.55, q => { m.position.lerpVectors(a, b, q); m.position.y += Math.sin(q * Math.PI) * 5; m.rotation.x = -q * 6; m.scale.setScalar(1 - q * .5); }, () => { m.visible = false; job && (job.nod = .5); Snd.pop(); burst(dr.mouth.getWorldPosition(V()), ['#ffd27a', '#fff'], 14, 6, 1.2, .5); }); return true; }
    shoot(it.m, () => { if (job !== me) return; count();
      if (t.op === '-') { it.gone = true; it.m.visible = false; burst(it.m.getWorldPosition(V()).add(V(0, 1, 0)), ['#ffb067', '#d98d4e', '#fff'], 46, 14, 2, .9, -9); Snd.boom(); }
      else if (t.op === '?') { light(it, COLORS.b); pop(it.m); }
      else { it.float = false; const y = it.m.position.y; tween(.3, q => { it.m.position.y = lerp(y, it.home.y, q * q); }, () => { pop(it.m); burst(it.m.getWorldPosition(V()), [COLORS.b, '#fff'], 24, 8, 1.5, .6); }); } }, .8);
    return true;
  }
  const nextLive = () => { const a = job.items.filter(x => x.live); return job.t.op === '-' ? a.at(-1) : a[0]; };
  function tap(x, y) { if (!job || !job.pic || job.done || frozen) return; let best = null, bd = 74; for (const it of job.items) { if (!it.live) continue; it.m.getWorldPosition(tmp); tmp.y += job.t.a > 20 ? 1.5 : 1; tmp.project(cam); const d = Math.hypot((tmp.x + 1) / 2 * innerWidth - x, (1 - tmp.y) / 2 * innerHeight - y); if (d < bd) { bd = d; best = it; } } hit(best); }
  // Подсказка: показать картинку и доделать действие самому.
  function demo() { if (!job) return; board(); if (job.demo) return; job.demo = true; const me = job, cb = me.onCount; me.onCount = null; const step = () => { if (job !== me || me.done || !me.left) { me.onCount = cb; return; } hit(nextLive()); tween(.5, () => {}, step); }; tween(.9, () => {}, step); }
  function crack() {
    if (!job || job.done) return; const me = job, k = me.cracks = (me.cracks ?? 0) + 1; shoot(me.dome.children[0], () => { if (job !== me) return; Snd.boom(); shake = calm ? 0 : .14; const p = me.dome.getWorldPosition(V()); shatter(p, ['#b58cff', '#9b6bff', '#e6d6ff'], 12, 17, .9); me.excite = .35 * k;
      me.dome.children.slice(1).filter(x => x.visible).slice(0, 3).forEach(x => { x.visible = false; shatter(x.getWorldPosition(V()), ['#9b6bff'], 3, 12, .7); }); me.dome.children[0].material.opacity *= .72; pop(me.dome); }, 1.6);
  }
  function solve(cb) {
    if (!job || job.done) return; const me = job; me.done = true; me.joy = 1; shake = 0;
    trig.show = .8; trig.to = me.dome.getWorldPosition(V());
    tween(.6, () => {}, () => job === me && shoot(me.dome.children[0], () => { if (job !== me) return; Snd.boom(); Snd.win(); shake = calm ? 0 : .22; const p = me.dome.getWorldPosition(V()); burst(p, ['#b58cff', '#e6d6ff', '#7ef0ff'], 120, 22, 1.8, 1.4, -5); shatter(p, ['#b58cff', '#e6d6ff', '#7ef0ff'], 22, 24, 1.2); wave(p, 12, '#e6d6ff'); me.dome.visible = false; me.free = true; const w = me.s.bloom ? me.s.bloom.value : null; if (w && w.z < 0) { w.z = 1; }
      for (let i = 0; i < 3; i++) tween(.5 + i * .55, () => {}, () => firework(me.s.p.clone().add(V(R(-22, 22), R(20, 32), 0)).addScaledVector(me.s.f, -28))); cb?.(); }, 2.4));
  }
  const endGate = () => { clearGate(); gate = null; };
  function endTask() { endGate(); if (!job) return; const g = job.g; job = null; scene.remove(g); g.traverse(x => { if (x.geometry && !Object.values(G).includes(x.geometry)) x.geometry.dispose(); }); }
  function updTask(dt) {
    dr.update(dt, { mode: 'hover', lookY: job ? .25 + Math.sin(time.value * .6) * .15 : 0, lookX: job?.nod ?? .12, excited: job?.free ? .5 : 0 }); hero.pos.y += Math.sin(time.value * 2.1) * dt * .7; if (!job) return; job.nod = lerp(job.nod ?? .12, .12, Math.min(1, dt * 4));
    job.pr.baby ? job.pr.update(dt, { mode: job.free ? 'hover' : 'sit', excited: job.free ? .8 : job.excite ?? 0 }) : job.pr.update(dt, { excited: job.free ? .8 : job.excite ?? 0 }); if (job.free && job.pr.baby) job.pr.root.position.y = lerp(job.pr.root.position.y, 4 + Math.sin(time.value * 3) * .7, dt * 3);
    job.dome.rotation.y += dt * .12; job.items.forEach((it, i) => { if (it.float) { it.m.position.y = it.home.y + 1.35 + Math.sin(time.value * 2 + i) * .22; it.m.rotation.y += dt * .8; } if (it.flame) it.flame.scale.set(1, 1 + Math.sin(time.value * 9 + i * 2) * .1, 1); });
    if (Math.random() < dt * 5 && !job.free) { tmp2.randomDirection().multiplyScalar(4.4).add(job.dome.getWorldPosition(tmp)); spark(tmp2, 0, 1.4, 0, '#c9a6ff', 1.2, 1.3, .3); }
  }

  // ---------- Рождение питомца ----------
  let show = null;
  function hatch(ev, pet, stage, island) {
    endTask(); mode = 'show'; const s = World.ISLES[island], g = new T.Group(), k = [0, .85, 1.05, 1.3][stage]; g.position.copy(s.p); g.rotation.y = Math.atan2(s.f.x, s.f.z); scene.add(g); drop(show?.g); const o = petModel(pet), y = pet.kind === 'dragon' ? 1.3 * k + .2 : .1;
    const nest = mesh(merge([...Array.from({ length: 26 }, (_, i) => put(paint(new T.CylinderGeometry(.13, .13, 2.6, 5), i % 2 ? '#b98a4e' : '#93673a'), Math.sin(i * .242) * 2.4, .3 + (i % 3) * .22, Math.cos(i * .242) * 2.4, 1.5, 0, i * .242 + 1.4))]), itemM); g.add(nest);
    o.root.position.y = y; o.root.userData.y = y; g.add(o.root); show = { g, o, pet, joy: 1 }; const at = s.p.clone().add(V(0, 3, 0));
    if (ev === 'hatch') { const e = K.egg(pet.c[2], pet.c[0]); e.position.y = 1.9; g.add(e); o.root.scale.setScalar(.01); tween(2, q => { e.rotation.z = Math.sin(q * 34) * .16 * q; if (Math.random() < .1) Snd.note(2); }, () => { e.visible = false; Snd.win(); burst(at, [pet.c[2], pet.c[0], '#fff', '#ffd23d'], 160, 18, 2.6, 1.6); tween(.6, q => o.root.scale.setScalar(k * (q + Math.sin(q * Math.PI) * .3) + .001)); }); }
    else { const k0 = stage === 2 ? .85 : 1.05; o.root.scale.setScalar(k0); tween(1.4, q => { const e = q < .5 ? 0 : (q - .5) * 2; o.root.scale.setScalar(k0 + (k - k0) * e + Math.sin(q * 20) * .03); }, () => { Snd.win(); burst(at, PARTY, 140, 20, 2.4, 1.5); }); }
  }
  function endShow() { if (!show) return; drop(show.g); show = null; }

  // ---------- Камера ----------
  let titleT = 0, breathK = 0;
  function updCam(dt) {
    let want = V(), at = V(), fov = 58, k = 3; const f = V(Math.sin(hero.yaw), 0, Math.cos(hero.yaw)), ar = innerWidth / innerHeight; for (const q in ins) ins[q] = lerp(ins[q], inset[q], Math.min(1, dt * 4));
    const fw = 1 - (ins.l + ins.r) / innerWidth, fh = Math.max(.25, 1 - (ins.t + ins.b) / innerHeight);
    if (mode === 'title') { const a = hero.yaw + .75 + Math.sin(time.value * .16) * .5, d = Math.max(15, 17 / Math.min(1, ar * fw * 1.05), 9.5 / fh); want.set(Math.sin(a) * d, 2 + Math.sin(time.value * .22) * 2.5, Math.cos(a) * d).add(hero.pos); at.copy(hero.pos).add(V(0, .6, 0)); fov = 46; k = titleT < 2 ? 2.4 : 14; titleT += dt; }
    else if (mode === 'fly') { const d = 15 + hero.speed * .07 + (ar < 1 ? 5 : 0); want.copy(hero.pos).addScaledVector(f, -d).add(V(0, 5.2 - hero.pitch * 6 + (breathK = lerp(breathK, trig.on ? 1 : 0, Math.min(1, dt * 3))) * 4.5, 0)); if (gate?.list.length) want.addScaledVector(f, ar < 1 ? -40 : -5); at.copy(hero.pos).addScaledVector(f, 14).add(V(0, 1 + hero.pitch * 9 + (gate?.list.length ? 6 : 0), 0)); fov = calm ? 60 : 56 + hero.speed * .26; k = 4.6; }
    else { const s = job?.s ?? World.ISLES[curIsland], wide = mode === 'show' ? 9 : ar < 1 ? 14 : 17.5, tall = mode === 'show' ? 9 : 15.5; fov = 42; const tn = Math.tan(fov * Math.PI / 360) * 2, d = Math.max(wide / (tn * ar * fw), tall / (tn * fh)) + 2, el = mode === 'show' ? .3 : .52; want.copy(s.p).addScaledVector(s.f, d * Math.cos(el)).add(V(0, d * Math.sin(el) + 1, 0)).addScaledVector(s.rt, Math.sin(time.value * .3) * .8); at.copy(s.p).add(V(0, mode === 'show' ? 2.6 : ar < 1 ? 4.2 : 3.6, 0)).addScaledVector(s.f, mode === 'show' ? 0 : -2.4); k = 2.6; }
    const e = 1 - Math.exp(-dt * k); camPos.lerp(want, e); camAt.lerp(at, 1 - Math.exp(-dt * k * 1.5)); camPos.y = Math.max(camPos.y, World.height(camPos.x, camPos.z) + 2.5, 2); cam.position.copy(camPos); if (shake > 0) { shake -= dt; cam.position.add(tmp.randomDirection().multiplyScalar(shake * .5)); }
    cam.up.set(0, 1, 0); cam.lookAt(camAt); if (mode === 'fly' && !calm) cam.rotateZ(-hero.turn * .1); cam.fov = lerp(cam.fov, fov, Math.min(1, dt * 3)); cam.aspect = ar; cam.setViewOffset(innerWidth, innerHeight, (ins.r - ins.l) / 2, (ins.b - ins.t) / 2, innerWidth, innerHeight); cam.updateProjectionMatrix();
  }
  const snapCam = () => { for (let i = 0; i < 60; i++) updCam(.1); };

  let curIsland = 0, party = 0;
  function tick(dt) {
    pollPad(dt); time.value += dt; updTw(dt); updShots(dt); updBreath(dt); updTrick(dt); updStars(dt); updChunks(dt); glowP *= Math.exp(-dt * 5); glow.intensity = glowP * 16;
    if (mode === 'title') { const s = World.ISLES[curIsland]; if (!frozen) { hero.a = (hero.a ?? 0) - dt * .2; } const r = 74, a = hero.a ?? 0; hero.pos.set(s.x + Math.sin(a) * r, 36 + Math.sin(time.value * .4) * 3, s.z + Math.cos(a) * r); hero.yaw = a - Math.PI / 2; hero.roll = .28; hero.turn = .3; hero.pitch = 0; hero.speed = 15; dr.update(dt, { mode: Math.sin(time.value * .6) > -.2 ? 'fly' : 'glide', turn: .3, lookY: .5 }); }
    else if (mode === 'fly') { if (frozen) dr.update(dt, { mode: 'hover' }); else updFlight(dt); }
    else updTask(dt);
    if (show) { show.pet.kind === 'dragon' ? show.o.update(dt, { mode: 'sit', excited: .3 }) : show.o.update(dt, { excited: .35 }); }
    if (party > 0) { party -= dt; if (Math.random() < dt * 2.2) firework(cam.position.clone().add(cam.getWorldDirection(V()).multiplyScalar(75)).add(V(R(-34, 34), R(8, 30), R(-14, 14)))); }
    place(); updCam(dt); updPal(dt); updResidents(dt);
    beacon.children[0].material.uniforms.uTime.value = time.value; balloons.forEach((b, i) => { b.m.position.y = b.m.userData.y + Math.sin(time.value * 1.1 + i) * 1.1; });
    if (world.night > .5 && Math.random() < dt * 14) spark(tmp.copy(cam.position).add(V(R(-40, 40), R(-14, 8), R(-40, 40))), R(-1, 1), R(0, 1), R(-1, 1), '#d8ff9a', .7, 3, 0);
    for (const s of World.ISLES) if (s.b.id === 'volcano' && Math.random() < dt * 9 && cam.position.distanceTo(s.top) < 420) spark(tmp.set(s.top.x + R(-4, 4), s.b.peak * .5, s.top.z + R(-4, 4)), R(-3, 3), R(12, 22), R(-3, 3), '#ff8a3c', 3.4, 2.6, -1.5);
    if (pt.dirty) { for (const k of ['position', 'vel', 'col', 'dat']) pt[k].needsUpdate = true; pt.dirty = false; }
    if (fl.dirty) { for (const k of ['position', 'vel', 'c1', 'c2', 'dat']) fl[k].needsUpdate = true; fl.dirty = false; }
    world.update(dt, hero.pos, cam); Snd.tick(dt, mode === 'fly' && !frozen ? hero.speed / 52 : .12);
  }

  // Качество само подстраивается под устройство.
  let last = 0, acc = 0, frames = 0;
  const LEVELS = [{ pr: 1.75, bloom: 1, sh: 1 }, { pr: 1.25, bloom: 1, sh: 1 }, { pr: 1, bloom: 1, sh: 1 }, { pr: 1, bloom: 0, sh: 1 }, { pr: .8, bloom: 0, sh: 0 }, { pr: .6, bloom: 0, sh: 0 }];
  function resize() { const q = LEVELS[quality], pr = Math.min(devicePixelRatio || 1, q.pr); ren.setPixelRatio(pr); ren.setSize(innerWidth, innerHeight); comp.setPixelRatio(pr); comp.setSize(innerWidth, innerHeight); world.sun.castShadow = !!q.sh; pt.mesh.material.uniforms.px.value = innerHeight * pr * .55; }
  function draw() { if (LEVELS[quality].bloom) { bloomP.strength = .32 + world.night * .3; comp.render(); } else ren.render(scene, cam); }
  function loop(now) {
    requestAnimationFrame(loop); if (!running || document.hidden) { last = 0; return; } const raw = last ? (now - last) / 1000 : 1 / 60; last = now; tick(Math.min(raw, .05)); draw(); api.onFrame?.();
    if (raw < .5) { acc += raw; if (++frames === 50) { const ms = acc / 50; if (ms > .027 && quality < LEVELS.length - 1) { quality++; resize(); } acc = 0; frames = 0; } }
  }

  function init(canvas, auto = true) {
    try { ren = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { return false; }
    el = canvas; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.08; ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap;
    scene = new T.Scene(); cam = new T.PerspectiveCamera(50, 1, .5, 2600); world = World.create(scene, ren); initParts(); initFlames(); ballG = new T.IcosahedronGeometry(1, 2);
    gateG = new T.TorusGeometry(10.4, .8, 12, 48); ringG = new T.TorusGeometry(6.4, .42, 10, 44); ringM = new T.MeshStandardMaterial({ color: '#ffc93d', emissive: '#ffa51f', emissiveIntensity: .85, roughness: .3 });
    ballonG = PARTY.map(c => { const g = [put(paint(new T.SphereGeometry(2, 20, 16), v => C(c).multiplyScalar(Math.sin(Math.atan2(v.x, v.z) * 6) > 0 ? 1 : .72)), 0, 0, 0, 0, 0, 0, [1, 1.15, 1]), put(paint(new T.CylinderGeometry(.5, .36, .6, 8), '#8a5a30'), 0, -3.7, 0)]; for (const a of [0, 1.57, 3.14, 4.71]) g.push(put(paint(new T.CylinderGeometry(.03, .03, 1.6, 4), '#6b4a34'), Math.sin(a) * .5, -2.7, Math.cos(a) * .5)); return merge(g); });
    beacon = new T.Group(); beacon.add(new T.Mesh(new T.CylinderGeometry(5, 9, 190, 28, 1, true).translate(0, 95, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uTime: { value: 0 } }, vertexShader: 'varying vec2 u;varying vec3 n,v;void main(){u=uv;n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);v=-normalize(q.xyz);gl_Position=projectionMatrix*q;}', fragmentShader: 'varying vec2 u;varying vec3 n,v;uniform float uTime;void main(){float e=pow(abs(dot(n,v)),1.5);float s=.75+.25*sin(u.y*40.-uTime*4.);gl_FragColor=vec4(vec3(1.,.78,.3)*1.5,e*s*pow(1.-u.y,1.4)*.75);}' }))); beacon.visible = false; scene.add(beacon);
    comp = new T.EffectComposer(ren, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 })); comp.addPass(new T.RenderPass(scene, cam)); bloomP = new T.UnrealBloomPass(new T.Vector2(256, 256), .35, .5, 1); comp.addPass(bloomP); comp.addPass(new T.OutputPass());
    ok = true; if (matchMedia('(pointer: coarse)').matches) quality = 1; resize(); addEventListener('resize', resize);
    el.addEventListener('pointerdown', e => { Snd.on(); if (mode === 'task') return tap(e.clientX, e.clientY); if (mode !== 'fly' || input.drag) return; input.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; el.setPointerCapture?.(e.pointerId); if (gate?.list.length) { let bd = 90; for (const x of gate.list) { tmp.copy(x.g.position).project(cam); const d = Math.hypot((tmp.x + 1) / 2 * innerWidth - e.clientX, (1 - tmp.y) / 2 * innerHeight - e.clientY); if (d < bd) { bd = d; gate.idx = gate.list.indexOf(x); gate.touched = gate.steer = true; gate.at = time.value - .45; } } if (bd < 90 && gate.aim) aimShot(); } api.onStick?.(e.clientX, e.clientY, 0, 0); });
    el.addEventListener('pointermove', e => { const d = input.drag; if (!d || d.id !== e.pointerId) return; const m = 62; let x = (e.clientX - d.x) / m, y = (d.y - e.clientY) / m; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } input.x = x; input.y = y; api.onStick?.(d.x, d.y, x, y); });
    const up = e => { if (input.drag?.id !== e.pointerId) return; input.drag = null; input.x = input.y = 0; api.onStick?.(null); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => Snd.on(), { capture: true });
    addEventListener('keydown', e => { if (mode !== 'fly' || e.ctrlKey || e.metaKey || e.target.closest?.('input,select')) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (k === ' ') { e.preventDefault(); if (!e.repeat) hold('key', true); return; } if (k === 'x') { if (!e.repeat) doTrick(); return; } if (k === 'Enter') { e.preventDefault(); if (!e.repeat) api.boost(); return; } if (k.startsWith('Arrow')) e.preventDefault(); input.keys[k] = 1; api.onKeys?.(input.keys); });
    addEventListener('keyup', e => { if (e.key === ' ') hold('key', false); input.keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = 0; api.onKeys?.(input.keys); }); addEventListener('blur', () => { input.keys = {}; trig.key = trig.btn = false; api.onKeys?.(input.keys); });
    el.addEventListener('webglcontextlost', e => { e.preventDefault(); running = false; api.onLost?.(); });
    if (auto) requestAnimationFrame(loop); return true;
  }

  const api = {
    SKINS, FIRES, EVENTS, Snd, init, hold, crack, trick: doTrick, adventure, get things() { return things; }, get stars() { return stars; }, get route() { return route; },
    style(i, demo) { style = i; if (demo) { trig.show = 1.3; trig.to = null; } }, tick, allPads, readPad, pickPad, act() { if (job?.pic && !frozen) hit(nextLive()); }, draw, fire, demo, solve, hatch, tap, kindOf, isDragon,
    get mode() { return mode; }, get job() { return job; }, get hero() { return hero; }, get quality() { return quality; }, set quality(q) { quality = q; resize(); },
    run(x) { running = x; last = 0; }, freeze(x) { frozen = x; trig.key = trig.pad = trig.btn = false; }, inset(x) { inset = { l: 0, t: 0, r: 0, b: 0, ...x }; }, skin: setSkin, pal: setPal, board, boost() { input.boost = 2.2; Snd.on(); }, party(s) { party = s; },
    // Сколько всего решено: острова до этого номера уже цветные.
    progress(n, sky = n) { total = n; for (const s of World.ISLES) if (s.i < n || s.i === World.N - 1) { if (s.bloom.value.z < 0) world.bloom(s.i, true); } else if (s.bloom.value.z > 0) world.bloom(s.i, false); world.time(sky); for (const [j, r] of residents) if (j >= n) { drop(r.o.root); residents.delete(j); } },
    title(island) { endTask(); endShow(); clearLeg(); const jump = mode !== 'title' || curIsland !== island; mode = 'title'; titleT = 0; curIsland = island; frozen = false; beacon.visible = false; target = null; if (jump) { tick(.016); snapCam(); titleT = 9; } },
    fly(island, cb) { endTask(); endShow(); mode = 'fly'; frozen = false; trig.key = trig.pad = trig.btn = false; trick = null; trig.show = 0; input.freeX = input.freeY = input.kx = 0; ringRun = 0; if (island == null) { target = null; onArrive = null; beacon.visible = false; freeStuff(); roamT = 4; } else { curIsland = island; target = World.ISLES[island].p; onArrive = cb; beacon.position.copy(target); beacon.visible = true; buildLeg(target); } Snd.roar(); },
    task(t, o) { curIsland = o.island; endShow(); task(t, o); },
    // Куда показывать стрелку: угол к маяку на экране, null — маяк и так виден.
    // options — числа на воротах; onPick(n, верно), onSkip — дважды пролетел мимо.
    gates(o) { endGate(); gate = { miss: 0, passed: 0, wait: 3, list: [], idx: 0, ...o }; },
    get gate() { return gate; }, after: (s, f) => tween(s, () => {}, f),
    arrow() { if (gate || route || mode !== 'fly' || !target) return null; const e = Math.atan2(target.x - hero.pos.x, target.z - hero.pos.z) - hero.yaw, a = Math.atan2(Math.sin(e), Math.cos(e)); return Math.abs(a) < .45 ? null : clamp(-a, -1.57, 1.57); },
    cam: () => cam, stats: () => ({ calls: ren.info.render.calls, tris: ren.info.render.triangles, geos: ren.info.memory.geometries, progs: ren.info.programs.length }),
  };
  return api;
})();
