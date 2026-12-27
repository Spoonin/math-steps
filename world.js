// Мир: 12 островов в море, небо, вода, погода. Остров сер, пока на нём не спасли малыша.
const World = (() => {
  const T = THREE, K = Creatures, { V, C, paint, put, merge, mat } = K, { lerp, clamp, smoothstep: smooth } = T.MathUtils;
  const N = 12, rnd = seed => () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;
  const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
  const fbm = (x, z) => noise(x, z) * .5 + noise(x * 2.1, z * 2.1) * .3 + noise(x * 4.3, z * 4.3) * .2;

  const BIOMES = [
    { id: 'jungle', low: '#d9c07a', mid: '#3fae52', top: '#1f7a45', rock: '#7d7a66', peak: 46, props: { tree: 58, bush: 40, flower: 110, palm: 10 } },
    { id: 'volcano', low: '#6b5a58', mid: '#7d4f42', top: '#4a3a40', rock: '#3b3036', peak: 74, props: { spike: 26, lavarock: 34, cactus: 14, rock: 20 } },
    { id: 'crystal', low: '#b9a5e8', mid: '#7a68cf', top: '#5146a8', rock: '#4a3f86', peak: 52, props: { crystal: 34, shroom: 34, flower: 60 } },
    { id: 'snow', low: '#cfdde8', mid: '#eef6ff', top: '#ffffff', rock: '#7f93ad', peak: 80, props: { pine: 62, rock: 16, ice: 16 } },
    { id: 'desert', low: '#f4cf86', mid: '#eaa85a', top: '#c9713f', rock: '#a9552f', peak: 44, props: { cactus: 30, bone: 3, rock: 22, flower: 26 } },
    { id: 'beach', low: '#f7dd9a', mid: '#79c94f', top: '#3f9a4a', rock: '#a08a72', peak: 38, props: { palm: 26, bush: 34, flower: 90, rock: 12 } },
  ];
  const ISLES = Array.from({ length: N }, (_, i) => {
    const a = i / N * Math.PI * 2, R = i % 2 ? 440 : 610, x = Math.sin(a) * R, z = Math.cos(a) * R, r = 82 + hash(i, 3) * 16;
    return { i, x, z, r, b: BIOMES[i % 6], yaw: a + Math.PI * .75 + hash(i, 7), seed: i * 97 + 13, ph: 9 };
  });
  for (const s of ISLES) { s.f = V(Math.sin(s.yaw), 0, Math.cos(s.yaw)); s.rt = V(s.f.z, 0, -s.f.x); s.p = V(s.x, s.ph, s.z).addScaledVector(s.f, s.r * .3); s.top = V(s.x, 0, s.z).addScaledVector(s.f, -s.r * .42); }

  function isleH(s, x, z) {
    const d = Math.hypot(x - s.x, z - s.z) / s.r; if (d > 1.25) return -14;
    const n = fbm(x * .035 + s.seed, z * .035), rim = 1 - smooth(d + (n - .5) * .35, .55, 1.02);
    let h = -14 + rim * 20 + n * rim * 9;
    const q = Math.hypot(x - s.top.x, z - s.top.z) / (s.r * .5), ridge = 1 - Math.abs(fbm(x * .05 + 9, z * .05 + s.seed) * 2 - 1);
    if (s.b.id === 'desert') { const t = Math.pow(Math.max(0, 1 - q), .5) * s.b.peak * (.65 + n * .5); h += rim * Math.floor(t / 9) * 9 + rim * smooth(t % 9, 6, 9) * 9; }
    else { let t = Math.pow(Math.max(0, 1 - q), 1.45) * s.b.peak * (.8 + ridge * .45); if (s.b.id === 'volcano') t = Math.min(t, s.b.peak * .62 - Math.max(0, .2 - q) * 90); h += t * rim; }
    const pd = Math.hypot(x - s.p.x, z - s.p.z); return lerp(s.ph, h, smooth(pd, 19, 36));
  }
  const height = (x, z) => { let h = -14; for (const s of ISLES) if (Math.abs(x - s.x) < 125 && Math.abs(z - s.z) < 125) h = Math.max(h, isleH(s, x, z)); return h; };

  function terrain(s, m) {
    const g0 = new T.PlaneGeometry(s.r * 2.3, s.r * 2.3, 74, 74).rotateX(-Math.PI / 2), p = g0.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + (hash(i, 1) - .5) * 1.4, z = p.getZ(i) + (hash(i, 2) - .5) * 1.4; p.setXYZ(i, x, isleH(s, x + s.x, z + s.z), z); }
    const g = g0.toNonIndexed(), q = g.attributes.position, b = s.b, c = Object.fromEntries(['low', 'mid', 'top', 'rock'].map(k => [k, C(b[k])]));
    const col = [], gl = [], keep = [], k = C(0), A = V(), B = V(), D = V(), n = V();
    for (let i = 0; i < q.count; i += 3) {
      A.fromBufferAttribute(q, i); B.fromBufferAttribute(q, i + 1); D.fromBufferAttribute(q, i + 2); const y = (A.y + B.y + D.y) / 3; if (y < -9) continue;
      n.copy(B).sub(A).cross(D.sub(A)).normalize(); const cx = A.x + s.x, cz = A.z + s.z, j = hash(i, s.seed), dt = Math.hypot(cx - s.top.x, cz - s.top.z), pd = Math.hypot(cx - s.p.x, cz - s.p.z);
      k.copy(c.low).lerp(c.mid, smooth(y + j * 2, 3.5, 7)).lerp(c.top, smooth(y + j * 5, 14, 32)); let glow = 0;
      if (n.y < .72) k.lerp(c.rock, smooth(.78 - n.y, 0, .12) * (b.id === 'snow' ? .75 : .9));
      if (b.id === 'volcano') { const v = fbm(cx * .07, cz * .07 + 5), lava = Math.abs(v - .5) < .017 && y > 11 || dt < s.r * .115; if (lava) { k.set('#ff6a1c'); glow = 1.5; } }
      if (pd < 17) k.lerp(c.low, .35); k.multiplyScalar(.93 + j * .13);
      for (let v = 0; v < 3; v++) { keep.push(q.getX(i + v), q.getY(i + v), q.getZ(i + v)); col.push(k.r, k.g, k.b); gl.push(glow); }
    }
    const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(keep, 3)); o.setAttribute('color', new T.Float32BufferAttribute(col, 3)); o.setAttribute('glow', new T.Float32BufferAttribute(gl, 1)); o.computeVertexNormals();
    const x = new T.Mesh(o, m); x.position.set(s.x, 0, s.z); x.receiveShadow = true; return x;
  }

  // Растения и камни: одна геометрия на вид, много копий.
  const blob = (r, c, x, y, z, q = 1) => { const g = new T.IcosahedronGeometry(r, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = .86 + hash(Math.round(p.getX(i) * 9), Math.round(p.getY(i) * 9 + p.getZ(i) * 5)) * .28; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * q, p.getZ(i) * k); } g.computeVertexNormals(); const a = C(c); return put(paint(g, v => a.clone().multiplyScalar(.78 + .3 * clamp(v.y / r + .5, 0, 1))), x, y, z); };
  const cyl = (a, b, h, c, n = 7) => paint(new T.CylinderGeometry(a, b, h, n).translate(0, h / 2, 0), c);
  const cone = (r, h, c, n = 7, glow = 0) => paint(new T.ConeGeometry(r, h, n).translate(0, h / 2, 0), c, glow);
  const PROPS = {
    palm() { const g = []; let x = 0; for (let i = 0; i < 6; i++) { g.push(put(cyl(.3 - i * .025, .36 - i * .025, 1.7, i % 2 ? '#a9784a' : '#94683f'), x, i * 1.55, 0, 0, 0, -.06 * i)); x += .09 * i * 1.5; }
      for (let i = 0; i < 8; i++) { const l = new T.PlaneGeometry(1.1, 5, 2, 6).rotateX(-Math.PI / 2).translate(0, 0, 2.5), p = l.attributes.position; for (let k = 0; k < p.count; k++) { const z = p.getZ(k), t = z / 5; p.setY(k, 1.1 * t - 3.1 * t * t - Math.abs(p.getX(k)) * .5); p.setX(k, p.getX(k) * Math.sin(Math.PI * (t * .85 + .12))); } l.computeVertexNormals(); g.push(put(paint(l, i % 2 ? '#4fbf4a' : '#3aa344'), x, 9.3, 0, 0, i * .785)); }
      g.push(blob(.38, '#8a5a2c', x + .4, 9, .3), blob(.38, '#8a5a2c', x - .3, 8.9, .4)); return [merge(g), .0035, 1]; },
    tree() { return [merge([cyl(.35, .55, 4, '#7d5534'), blob(2.4, '#3fa34a', 0, 5.4, 0, .85), blob(1.8, '#57bd55', 1.3, 6.8, .4, .85), blob(1.7, '#2f8f45', -1.3, 6.5, -.5, .85)]), .0022, 1.15]; },
    pine() { return [merge([cyl(.3, .45, 2, '#6b4a34'), ...[0, 1, 2, 3].flatMap(i => [put(cone(2.3 - i * .5, 2.6, '#2c6e5c', 8), 0, 1.4 + i * 1.5, 0, 0, i), put(cone(1.75 - i * .42, 1.5, '#f4fbff', 8), 0, 2.52 + i * 1.5, 0, 0, i)])]), .0015, 1.1]; },
    bush() { return [merge([blob(1, '#4db052', 0, .5, 0, .8), blob(.75, '#66c95c', .8, .4, .3, .8), ...[0, 1, 2, 3].map(i => blob(.16, '#ff5d73', Math.cos(i * 1.7) * .9, .9 + i * .1, Math.sin(i * 1.7) * .8))]), .02, 1]; },
    flower() { return [merge([cyl(.05, .06, .8, '#3f9a4a', 4), ...[0, 1, 2, 3, 4].map(i => put(paint(new T.SphereGeometry(.2, 6, 5), '#ffffff'), Math.cos(i * 1.257) * .24, .86, Math.sin(i * 1.257) * .24, 0, 0, 0, [1, .4, 1])), put(paint(new T.SphereGeometry(.14, 6, 5), '#ffd23d', .3), 0, .92, 0)]), .12, 1.2]; },
    rock() { return [merge([blob(1.4, '#97908a', 0, .3, 0, .8), blob(.8, '#a8a19a', 1.3, .1, .5, .8)]), 0, 1]; },
    lavarock() { return [merge([blob(1.3, '#3a3038', 0, .3, 0, .9), put(paint(new T.IcosahedronGeometry(.7, 0), '#ff6a1c', 1.6), .5, .5, .6)]), 0, 1]; },
    spike() { return [merge([put(cone(1.3, 7, '#453842', 5), 0, 0, 0, .1), put(cone(.9, 4.5, '#5a4650', 5), 1.4, 0, .4, 0, 0, -.25), put(cone(.8, 3.6, '#372c35', 5), -1.1, 0, -.6, .2, 0, .3)]), 0, 1]; },
    cactus() { const q = '#4f9d58'; return [merge([put(paint(new T.CapsuleGeometry(.5, 3, 4, 10), q), 0, 1.9, 0), put(paint(new T.CapsuleGeometry(.3, .9, 4, 8), q), .95, 2.6, 0), put(paint(new T.CapsuleGeometry(.26, .6, 4, 8), q), .6, 2, 0, 0, 0, 1.57), put(paint(new T.CapsuleGeometry(.28, .7, 4, 8), q), -.9, 2, 0), put(paint(new T.CapsuleGeometry(.24, .5, 4, 8), q), -.55, 1.55, 0, 0, 0, 1.57), blob(.3, '#ff6fae', 0, 4, 0)]), .002, 1]; },
    crystal() { const o = [['#7ef0ff', 0, 0, 1, 5.5], ['#c58bff', 1.2, .3, .7, 3.6], ['#ff8fe0', -1, -.3, .65, 3.1], ['#7ef0ff', .2, 1.1, .5, 2.2]]; return [merge(o.map(([c, x, z, r, h]) => merge([put(paint(new T.CylinderGeometry(r * .8, r * .55, h * .7, 6).translate(0, h * .35, 0), c, .55), x, 0, z, z * .3, 0, -x * .28), put(paint(new T.ConeGeometry(r * .8, h * .3, 6).translate(0, h * .85, 0), c, .8), x, 0, z, z * .3, 0, -x * .28)]))), 0, 1]; },
    ice() { return [merge([put(cone(1, 4.6, '#9fe4ff', 6, .15), 0, 0, 0, .08), put(cone(.7, 3, '#c8f1ff', 6, .15), 1, 0, .4, 0, 0, -.3)]), 0, 1]; },
    shroom() { return [merge([cyl(.35, .5, 2.6, '#f2e6ff', 9), put(paint(new T.SphereGeometry(1.7, 16, 8, 0, 6.3, 0, 1.6), '#ff5fc4', .35), 0, 2.3, 0, 0, 0, 0, [1, .8, 1]), ...[0, 1, 2, 3, 4].map(i => put(paint(new T.SphereGeometry(.28, 8, 6), '#fff4b0', 1), Math.cos(i * 1.3) * 1.05, 3.25, Math.sin(i * 1.3) * 1.05, 0, 0, 0, [1, .6, 1]))]), .006, 1]; },
    bone() { const q = '#f3ead2', g = []; for (let i = 0; i < 6; i++) for (const s of [1, -1]) g.push(put(paint(new T.TorusGeometry(3.6 - Math.abs(i - 2.5) * .5, .26, 6, 12, 1.9), q), s * .1, 1.4, i * 2 - 5, 0, s > 0 ? 0 : Math.PI, 0)); g.push(put(cyl(.35, .35, 13, q), 0, 5, -6.5, Math.PI / 2), blob(1.7, q, 0, 3.6, 8.5, .8)); return [merge(g), 0, 1.5]; },
  };
  const TINT = ['#ffffff', '#ffd0e0', '#ffe9a0', '#d0dcff', '#ffb9a0'];
  function scatter(s, scene) {
    const r = rnd(s.seed + 5), M = new T.Matrix4(), Q = new T.Quaternion(), up = V(0, 1, 0), g = new T.Group();
    for (const [name, count] of Object.entries(s.b.props)) {
      const [geo, sway, k] = PROPS[name](), im = new T.InstancedMesh(geo, mat({ sway, bloom: s.bloom, flat: name !== 'flower', side: name === 'palm' ? T.DoubleSide : T.FrontSide }), count); let n = 0;
      for (let t = 0; t < 3000 && n < count; t++) {
        const a = r() * 6.283, d = Math.sqrt(r()) * s.r * .92, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, y = isleH(s, x, z);
        const dx = x - s.p.x, dz = z - s.p.z, front = dx * s.f.x + dz * s.f.z, sideways = Math.abs(dx * s.rt.x + dz * s.rt.z), small = name === 'flower';
        if (Math.hypot(dx, dz) < (small ? 15 : 19) || front > 0 && sideways < 17 + front * .45) continue;
        const e = 1.5, sl = Math.abs(isleH(s, x + e, z) - y) + Math.abs(isleH(s, x, z + e) - y); if (y < 2.2 || sl > (name === 'spike' || name === 'ice' ? 3.2 : 1.7) || name === 'bone' && (y > 13 || sl > .8) || y > 46) continue;
        const q = k * (.7 + r() * .65); M.compose(V(x, y - .15, z), Q.setFromAxisAngle(up, r() * 6.283), V(q, q * (.85 + r() * .3), q)); im.setMatrixAt(n, M); im.setColorAt(n, small ? C(TINT[n % 5]) : C('#fff').multiplyScalar(.85 + r() * .25)); n++;
      }
      im.count = n; im.castShadow = !(name === 'flower'); im.receiveShadow = true; im.computeBoundingSphere(); g.add(im);
    }
    scene.add(g); return g;
  }

  const SKY = [
    { top: '#0b56c8', hor: '#8fd4ff', fog: '#a5d8f5', sun: '#fff0cf', si: 3.1, hs: '#c4e4ff', hg: '#7d8a5e', hi: 1.25, dir: [.45, .7, .5], night: 0, w1: '#0b6fa8', w2: '#3fd0d0' },
    { top: '#38458f', hor: '#ffb27a', fog: '#f3ad8c', sun: '#ffb56b', si: 3.1, hs: '#d3a9d0', hg: '#7a5a5a', hi: 1.15, dir: [-.6, .26, .55], night: .12, w1: '#3c4f8f', w2: '#e08f86' },
    { top: '#0a1238', hor: '#2d5f92', fog: '#27466f', sun: '#b4ccff', si: 1.9, hs: '#6f92e6', hg: '#3a4a7a', hi: 1.35, dir: [.4, .6, -.55], night: 1, w1: '#0c2b56', w2: '#2f86a0' },
    { top: '#5f9ae6', hor: '#ffdce0', fog: '#e6d3e2', sun: '#ffe2bd', si: 2.9, hs: '#dcdcff', hg: '#8a7f6e', hi: 1.25, dir: [.7, .32, .3], night: 0, w1: '#2f7fb0', w2: '#8fd8d6' },
  ];

  function create(scene, renderer) {
    const sunDir = V(), cur = {}; for (const [k, v] of Object.entries(SKY[0])) cur[k] = typeof v === 'string' ? C(v) : Array.isArray(v) ? V(...v) : v;
    scene.fog = new T.Fog('#fff', 180, 1250);
    const sun = new T.DirectionalLight(), hemi = new T.HemisphereLight(); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 420 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .5; scene.add(sun, sun.target, hemi);

    const skyU = { top: { value: cur.top }, hor: { value: cur.hor }, sunC: { value: cur.sun }, dir: { value: sunDir }, night: { value: 0 }, uTime: K.time };
    const sky = new T.Mesh(new T.SphereGeometry(1900, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: skyU, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 top,hor,sunC,dir;uniform float night,uTime;
      float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
      float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(vec3(i,1.)),h(vec3(i+vec2(1,0),1.)),f.x),mix(h(vec3(i+vec2(0,1),1.)),h(vec3(i+1.,1.)),f.x),f.y);}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.7,y),.5));float s=max(dot(v,dir),0.);
      c+=sunC*(pow(s,7.)*.16+pow(s,90.)*.35)*(1.-night*.6);c+=sunC*smoothstep(.9991,.9995,s)*mix(5.,2.2,night);
      vec3 g=floor(v*170.);float st=h(g);vec3 q=fract(v*170.)-.5;c+=vec3(.9,.95,1.)*step(.9965,st)*smoothstep(.42,.0,length(q))*(.65+.35*sin(uTime*1.3+st*900.))*night*smoothstep(.02,.25,v.y)*2.;
      float a=v.x*3.+sin(v.z*4.+uTime*.12)*.5;float band=n2(vec2(a*2.2+uTime*.06,uTime*.04))*exp(-pow((v.y-.42-.09*sin(a*1.7+uTime*.1))*5.5,2.));
      c+=(mix(vec3(.1,.95,.55),vec3(.5,.25,1.),smoothstep(.35,.7,v.y))*band*(.6+.4*n2(vec2(a*14.,uTime*.3))))*night*.85;
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);

    const wU = { ...T.UniformsUtils.merge([T.UniformsLib.fog]), c1: { value: cur.w1 }, c2: { value: cur.w2 }, hor: { value: cur.hor }, top: { value: cur.top }, sunC: { value: cur.sun }, dir: { value: sunDir }, uTime: K.time, isl: { value: ISLES.map(s => V(s.x, s.z, s.r)) } };
    const water = new T.Mesh(new T.PlaneGeometry(4200, 4200, 1, 1).rotateX(-Math.PI / 2), new T.ShaderMaterial({ fog: true, uniforms: wU, vertexShader: `varying vec3 vW;
      #include <fog_pars_vertex>
      void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`, fragmentShader: `varying vec3 vW;uniform vec3 c1,c2,hor,top,sunC,dir,isl[${N}];uniform float uTime;
      #include <common>
      #include <fog_pars_fragment>
      float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
      void main(){vec2 p=vW.xz;float dist=length(cameraPosition-vW),lod=smoothstep(700.,60.,dist);
      float a=n(p*.09+uTime*.35)+n(p*.23-uTime*.5)*.5,b=n(p*.09+vec2(1.3,0.)+uTime*.35)+n(p*.23+vec2(.8,0.)-uTime*.5)*.5,c=n(p*.09+vec2(0.,1.3)+uTime*.35)+n(p*.23+vec2(0.,.8)-uTime*.5)*.5;
      vec3 nrm=normalize(vec3((a-b)*.34*lod,1.,(a-c)*.34*lod));vec3 v=normalize(cameraPosition-vW);
      float sh=9.;for(int i=0;i<${N};i++)sh=min(sh,length(p-isl[i].xy)/isl[i].z);sh+=(n(p*.05)-.5)*.16;
      vec3 col=mix(c1,c2,smoothstep(1.55,.92,sh)*.85+a*.1);
      float fr=pow(1.-max(dot(nrm,v),0.),4.);vec3 r=reflect(-v,nrm);col=mix(col,mix(hor,top,clamp(r.y*1.4,0.,1.)),fr*.72);
      float sp=max(dot(r,dir),0.);col+=sunC*(pow(sp,240.)*2.4+pow(sp,24.)*.14)*(.35+.65*lod);
      float w=sin((sh*26.)-uTime*.9+n(p*.12)*4.);float foam=smoothstep(.55,.95,w)*smoothstep(1.3,1.0,sh)*smoothstep(.35,.62,n(p*.35+uTime*.15));foam+=smoothstep(.79,.85,n(p*.5+uTime*.2)*.6+a*.28)*.35*lod;
      col=mix(col,vec3(1.)*(.35+.65*hor),clamp(foam,0.,.85));gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
      }` })); scene.add(water);

    for (const s of ISLES) { s.bloom = { value: V(s.p.x, s.p.z, -20) }; const m = mat({ flat: true, bloom: s.bloom, rough: .95 }); s.mesh = terrain(s, m); scene.add(s.mesh); s.props = scatter(s, scene); }

    // Облака и летающие скалы
    const cg = merge([[2.6, 0, 0, 0], [2, 2.6, -.2, .5], [1.7, -2.5, -.3, -.3], [1.4, 1.1, 1, -.5], [1.3, 4.3, -.6, 0], [1.2, -4, -.7, .4]].map(([r, x, y, z]) => put(paint(new T.IcosahedronGeometry(r, 2), '#ffffff'), x, y, z, 0, 0, 0, [1, .62, 1])));
    const cloudM = new T.MeshLambertMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: .5, transparent: true, opacity: .93 }), clouds = new T.InstancedMesh(cg, cloudM, 70), r = rnd(77), M = new T.Matrix4(), cl = Array.from({ length: 70 }, () => ({ x: (r() - .5) * 2000, y: 105 + r() * 120, z: (r() - .5) * 2000, s: 5 + r() * 9, a: r() * 6 })); clouds.frustumCulled = false; scene.add(clouds);
    const fm = mat({ flat: true, rim: .2 }), rocks = [], fr = rnd(5);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .3, R = 120 + fr() * 130, q = 5 + fr() * 7, g = merge([put(cone(1, 2.1, '#8d7a78', 8).rotateX(Math.PI), 0, 0, 0), put(paint(new T.CylinderGeometry(1.04, 1, .3, 8), '#63bb55'), 0, .1, 0), put(PROPS[['tree', 'crystal', 'palm'][i % 3]]()[0], 0, .2, 0, 0, 0, 0, .13), put(PROPS.bush()[0], .5, .2, .4, 0, 0, 0, .2)]); const x = K.mesh(g, fm); x.scale.setScalar(q); x.position.set(Math.sin(a) * R, 48 + fr() * 60, Math.cos(a) * R); x.userData.y = x.position.y; scene.add(x); rocks.push(x); }

    let want = 0, first = true; const tmp = V(), tc = C(0);
    return {
      sun, hemi, sky, isles: ISLES,
      time: i => { want = i % 4; }, get night() { return cur.night; }, cur,
      bloom(i, on) { ISLES[i].bloom.value.z = on ? 400 : -20; },
      update(dt, focus, cam) {
        const w = SKY[want], k = first ? 1 : 1 - Math.exp(-dt * .55); first = false;
        for (const [key, v] of Object.entries(w)) if (typeof v === 'string') cur[key].lerp(tc.set(v), k); else if (Array.isArray(v)) cur[key].lerp(tmp.set(...v), k); else cur[key] = lerp(cur[key], v, k);
        sunDir.copy(cur.dir).normalize(); skyU.night.value = cur.night; sun.color.copy(cur.sun); sun.intensity = cur.si; hemi.color.copy(cur.hs); hemi.groundColor.copy(cur.hg); hemi.intensity = cur.hi; scene.fog.color.copy(cur.fog);
        sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(sunDir, 210); sky.position.copy(cam.position); water.position.set(cam.position.x, 0, cam.position.z); cloudM.color.copy(cur.hor).lerp(tc.set('#fff'), .7 - cur.night * .6); cloudM.emissive.copy(cloudM.color); cloudM.emissiveIntensity = .5 - cur.night * .25;
        cl.forEach((c, i) => { c.x += dt * 1.6; if (c.x > 1000) c.x -= 2000; M.makeRotationY(c.a).scale(tmp.set(c.s, c.s * .8, c.s)).setPosition(c.x, c.y, c.z); clouds.setMatrixAt(i, M); }); clouds.instanceMatrix.needsUpdate = true;
        rocks.forEach((x, i) => { x.position.y = x.userData.y + Math.sin(K.time.value * .5 + i) * 2; x.rotation.y += dt * .03; });
        for (const s of ISLES) { const b = s.bloom.value; if (b.z > 0 && b.z < 400) b.z = Math.min(400, b.z + dt * (14 + b.z * .55)); }
      },
    };
  }
  return { create, height, ISLES, N, noise, cyl, cone, blob };
})();
