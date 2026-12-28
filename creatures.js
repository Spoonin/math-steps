// Модели из кода: драконы, динозавры, рыбы. Все смотрят в сторону +z.
const Creatures = (() => {
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z), C = c => new T.Color(c);
  const lerp = T.MathUtils.lerp, clamp = T.MathUtils.clamp, smooth = T.MathUtils.smoothstep;
  const time = { value: 0 };

  // Общий материал: цвет вершин, свечение (атрибут glow), контровой свет, ветер, «расколдовывание» острова волной.
  function mat({ rim = 0, sway = 0, bloom = null, side = T.FrontSide, flat = false, rough = .75, ...o } = {}) {
    const m = new T.MeshStandardMaterial({ vertexColors: true, side, flatShading: flat, roughness: rough, ...o });
    m.onBeforeCompile = s => {
      s.uniforms.uTime = time; if (bloom) s.uniforms.uBloom = bloom;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute float glow; varying float vGlow; varying vec3 vW; uniform float uTime;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        vGlow = glow; vec4 w4 = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          w4 = instanceMatrix * w4;
        #endif
        w4 = modelMatrix * w4; vW = w4.xyz;
        ${sway ? `transformed.x += sin(uTime * 1.6 + w4.x * .12 + w4.z * .1) * position.y * position.y * ${sway.toFixed(4)};` : ''}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying float vGlow; varying vec3 vW; uniform float uTime; ${bloom ? 'uniform vec3 uBloom;' : ''}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float live = 1.;
        ${bloom ? `float bd = distance(vW.xz, uBloom.xy) + sin(vW.x * .6) * 1.5 + sin(vW.z * .7) * 1.5; live = smoothstep(uBloom.z, uBloom.z - 7., bd);
        float gray = dot(diffuseColor.rgb, vec3(.3, .55, .15)); diffuseColor.rgb = mix(vec3(.16, .19, .3) * (.55 + gray * 1.6), diffuseColor.rgb, live);` : ''}`)
        .replace('#include <opaque_fragment>', 'outgoingLight = min(outgoingLight, vec3(3.));\n#include <opaque_fragment>') // огонь вплотную не слепит
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += vColor.rgb * vGlow * live;
        ${bloom ? 'totalEmissiveRadiance += vec3(1., .8, .35) * smoothstep(5., 0., abs(bd - uBloom.z + 3.)) * step(1., uBloom.z) * step(uBloom.z, 190.) * .7;' : ''}
        ${rim ? `totalEmissiveRadiance += vec3(.5, .72, 1.) * pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.) * ${rim.toFixed(2)};` : ''}`);
    };
    m.customProgramCacheKey = () => [rim, sway, !!bloom].join();
    return m;
  }

  // Красит геометрию одним цветом (или функцией от вершины) и ставит свечение.
  function paint(g, color, glow = 0) {
    if (g.index) g = g.toNonIndexed();
    const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), v = V(), k = C(0), fn = typeof color === 'function';
    if (!fn) k.copy(C(color));
    for (let i = 0; i < n; i++) { if (fn) k.copy(color(v.fromBufferAttribute(p, i), i)); k.toArray(c, i * 3); }
    g.setAttribute('color', new T.BufferAttribute(c, 3));
    g.setAttribute('glow', new T.BufferAttribute(new Float32Array(n).fill(glow), 1));
    g.deleteAttribute('uv');
    return g;
  }
  const put = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => {
    const k = Array.isArray(s) ? V(...s) : V(s, s, s);
    return g.applyMatrix4(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), k));
  };
  const merge = a => T.mergeGeometries(a);

  // Гладкое тело по сечениям [z, y, rx, ry]. bones: кости по оси z, чтобы шея и хвост изгибались.
  function loft(sec, { seg = 18, steps = 6, top, belly, spots = 0, bones = null } = {}) {
    const rows = [], cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    for (let i = 0; i < sec.length - 1; i++) for (let s = 0; s < steps + (i === sec.length - 2); s++) {
      const [a, b, c, d] = [sec[Math.max(0, i - 1)], sec[i], sec[i + 1], sec[Math.min(sec.length - 1, i + 2)]];
      rows.push([0, 1, 2, 3].map(k => k ? (k > 1 ? Math.max(.012, cr(a[k], b[k], c[k], d[k], s / steps)) : cr(a[k], b[k], c[k], d[k], s / steps)) : lerp(b[0], c[0], s / steps)));
    }
    const pos = [], col = [], idx = [], si = [], sw = [], A = C(top), B = C(belly ?? top), k = C(0);
    rows.forEach(([z, y, rx, ry], r) => {
      for (let j = 0; j <= seg; j++) {
        const a = j / seg * Math.PI * 2, u = Math.sin(a);
        pos.push(rx * Math.cos(a), y + ry * u, z);
        const under = smooth(-u, .25, .5);
        k.copy(A).multiplyScalar(1 + (u > .75 ? -.22 : 0) + (spots ? Math.sin(z * 5.1 + j * 2.3) * Math.sin(z * 2.7 - j) * spots : 0));
        k.lerp(B, under); if (under > .5) k.multiplyScalar(.9 + .1 * Math.sign(Math.sin(z * 11)));
        col.push(k.r, k.g, k.b);
        if (bones) { let b = 0; while (b < bones.length - 2 && z < bones[b + 1]) b++; const t = clamp((bones[b] - z) / (bones[b] - bones[b + 1]), 0, 1); si.push(b, b + 1, 0, 0); sw.push(1 - t, t, 0, 0); }
        if (r && j) { const w = seg + 1, q = r * w + j; idx.push(q, q - 1, q - w, q - 1, q - w - 1, q - w); }
      }
    });
    const g = new T.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new T.Float32BufferAttribute(a, s));
    f('position', pos, 3); f('color', col, 3); f('glow', new Float32Array(pos.length / 3), 1);
    if (rows[0][0] > rows.at(-1)[0]) for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]];
    g.setIndex(idx); g.computeVertexNormals();
    if (bones) { g.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4)); f('skinWeight', sw, 4); }
    return g;
  }
  const mesh = (g, m, shadow = true) => { const x = new T.Mesh(g, m); x.castShadow = shadow; return x; };
  const horn = (len, r, bend, color) => { // изогнутый рог вдоль +y с наклоном назад
    const g = new T.ConeGeometry(r, len, 8, 6); g.translate(0, len / 2, 0);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / len; p.setZ(i, p.getZ(i) - bend * t * t); }
    g.computeVertexNormals(); return paint(g, color);
  };

  // Улыбка: дуга, лежащая на морде.
  const smile = (r, w, y, z, color) => { const c = new T.CatmullRomCurve3([-1, -.6, 0, .6, 1].map(t => V(t * r, y - .16 + t * t * .2, z + (1 - t * t) * r * .95))); return paint(new T.TubeGeometry(c, 20, w * .55, 6), color); };
  const skinMat = () => mat({ rim: .26, rough: .62 });
  function eye(r, color, slit = true) {
    const g = new T.Group(), glowEye = slit ? .55 : 0;
    g.add(mesh(paint(new T.SphereGeometry(r, 20, 16), slit ? color : '#ffffff', glowEye), mat({ rough: .15 }), false));
    const pupil = mesh(paint(new T.SphereGeometry(r * .62, 14, 12), '#07080d'), mat({ rough: .1 }), false); pupil.scale.set(slit ? .55 : 1, 1.12, .5); pupil.position.z = r * .72;
    const shine = mesh(paint(new T.SphereGeometry(r * .2, 8, 8), '#ffffff', 1), mat(), false); shine.position.set(r * .22, r * .34, r * .96);
    const shine2 = shine.clone(); shine2.scale.setScalar(.5); shine2.position.set(-r * .2, -r * .25, r * .96);
    g.add(pupil, shine, shine2); return g;
  }

  // ---------- Дракон ----------
  function dragon(skin, { baby = false, rider = false } = {}) {
    const root = new T.Group(), body = new T.Group(), m = skinMat(); root.add(body);
    const { c, d, w, eye: ey } = skin;
    const bz = [3.6, 2.7, 1.8, .6, -.8, -2.2, -3.4, -4.6, -5.8, -7, -8.2];
    const g = loft([[3.7, .62, .5, .5], [2.9, .48, .56, .58], [1.9, .12, .84, .86], [.6, -.04, 1.12, 1.02], [-.7, 0, .98, .9], [-2, .08, .66, .6], [-3.5, .06, .42, .38], [-5, 0, .27, .24], [-6.6, 0, .15, .13], [-8.2, 0, .04, .04]],
      { top: c, belly: d, spots: .12, bones: bz, steps: 5 });
    const bones = bz.map((z, i) => { const b = new T.Bone(); b.position.z = i ? z - bz[i - 1] : z; if (i) bz; return b; });
    // Корень скелета — в груди: вперёд идёт шея, назад — хвост.
    const mid = 3; bones.forEach((b, i) => { b.position.z = i === mid ? bz[mid] : i < mid ? bz[i] - bz[i + 1] : bz[i] - bz[i - 1]; });
    for (let i = 0; i < bones.length; i++) if (i < mid) bones[i + 1].add(bones[i]); else if (i > mid) bones[i - 1].add(bones[i]);
    const sm = new T.SkinnedMesh(g, m); sm.castShadow = true; sm.frustumCulled = false; sm.add(bones[mid]); sm.bind(new T.Skeleton(bones)); body.add(sm);

    const head = new T.Group(); head.position.set(0, .62, .15); bones[0].add(head);
    const hd = loft([[-.75, -.02, .3, .32], [-.3, .08, .82, .62], [.35, .1, 1.02, .74], [1, 0, .92, .58], [1.6, -.1, .72, .42], [2.05, -.16, .42, .27], [2.22, -.18, .03, .03]], { top: c, belly: d, spots: .08 });
    head.add(mesh(hd, m));
    const parts = [], both = f => [1, -1].forEach(s => parts.push(f(s)));
    both(s => put(horn(1.7, .24, .75, w), s * .5, .5, -.25, -1.0, 0, -s * .38));
    both(s => put(horn(.95, .18, .4, w), s * .82, .22, -.35, -1.25, 0, -s * .8));
    both(s => put(horn(.4, .11, .1, w), s * .42, .56, .72, -.7, 0, -s * .2));
    both(s => put(paint(new T.SphereGeometry(.075, 8, 6), '#0a0b10'), s * .24, .06, 2.02)); parts.push(smile(.62, .06, -.06, 1.52, baby ? '#0c1226' : '#080a12'));
    head.add(mesh(merge(parts), m));
    const eyes = [1, -1].map(s => { const e = eye(.34, ey); e.position.set(s * .67, .34, .94); e.rotation.y = s * .62; e.rotation.x = -.12; head.add(e);
      const lid = mesh(paint(new T.SphereGeometry(.375, 16, 8, 0, Math.PI * 2, 0, Math.PI * .5), c), m, false); lid.position.copy(e.position); lid.rotation.set(-.9, s * .62, 0, 'YXZ'); head.add(lid); return { e, lid }; });
    const mouth = new T.Object3D(); mouth.position.set(0, -.15, 2.5); head.add(mouth);

    // Гребень вдоль спины и плавники хвоста сидят на своих костях.
    bones.forEach((b, i) => { if (i === 0 || i > 9) return; const top = [0, .98, .95, .98, .82, .55, .37, .26, .18, .12][i], k = [0, .55, .5, .62, .6, .5, .42, .34, .28, .2][i];
      if (rider && (i === 3)) return; b.add(mesh(put(horn(k * 1.25, k * .3, .35, w), 0, top, 0, -.6), m)); });
    const fin = (r, len) => { const s = new T.Shape(); s.moveTo(0, .1); s.bezierCurveTo(r * .6, .1, r, -len * .35, r * .75, -len); s.bezierCurveTo(r * .4, -len * .7, .1, -len * .6, 0, -len * .3); const q = new T.ShapeGeometry(s, 8); q.rotateX(Math.PI / 2); return paint(q, v => C(w).lerp(C(c), clamp(1 - Math.abs(v.x) / r, 0, 1) * .8)); };
    const mm = mat({ rim: .35, side: T.DoubleSide, rough: .6 });
    [1, -1].forEach(s => { const f = mesh(fin(1.5, 2.1), mm); f.scale.x = s; f.rotation.z = s * .12; bones[9].add(f); const h = mesh(fin(1.25, 1.5), mm); h.scale.x = s; h.position.set(s * .5, .05, 0); h.rotation.z = s * .1; bones[5].add(h); });

    const legs = [[1, 1.35, .82], [-1, 1.35, .82], [1, -1.25, 1], [-1, -1.25, 1]].map(([s, z, k]) => {
      const l = new T.Group(); l.position.set(s * .72, -.35, z);
      const gg = [put(paint(new T.SphereGeometry(.46, 12, 10), c), s * .1, -.15, 0, 0, 0, 0, [.8, 1.25, 1]), put(paint(new T.CapsuleGeometry(.2, .6, 4, 8), c), s * .12, -.85, -.1, .25), put(paint(new T.SphereGeometry(.27, 10, 8), c), s * .12, -1.25, .1, 0, 0, 0, [1, .6, 1.5])];
      for (const t of [-1, 0, 1]) gg.push(put(paint(new T.ConeGeometry(.07, .26, 6), '#efe9dc'), s * .12 + t * .16, -1.31, .55, 1.6));
      l.scale.setScalar(k); l.add(mesh(merge(gg), m)); body.add(l); return l;
    });

    // Крыло: сетка (u вдоль размаха, v поперёк) + пальцы. Изгиб считаем сами: волна бежит от плеча к кончику.
    const SPAN = 7.4, NU = 36, NV = 5, tips = [.34, .56, .78, 1];
    const lead = u => u < .34 ? lerp(.5, 1.25, u / .34) : 1.25 - 2.9 * Math.pow((u - .34) / .66, 1.7);
    const trail = u => { const i = u < .34 ? 0 : u < .56 ? 1 : u < .78 ? 2 : 3, a = [0, .34, .56, .78][i], t = (u - a) / (tips[i] - a); return -2.7 + .9 * u * u + (i === 3 ? .15 * t : 0) + Math.sin(Math.PI * t) * [.75, .8, .7, .5][i]; };
    const wings = [1, -1].map(s => {
      const P = [], col = [], idx = [], A = C(w), B = C(c).lerp(C(w), .45);
      for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { const u = i / NU, v = j / NV; P.push([u, lerp(lead(u), Math.min(trail(u), lead(u)), v), 0]); const k = B.clone().lerp(A, v * .7 + .3 * u); col.push(k.r, k.g, k.b); if (i && j) { const q = i * (NV + 1) + j, p = q - NV - 1; s > 0 ? idx.push(q, p, p - 1, q, p - 1, q - 1) : idx.push(p, q, p - 1, p - 1, q, q - 1); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(P.length * 3), 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('glow', new T.Float32BufferAttribute(new Float32Array(P.length).fill(.1), 1)); g.setIndex(idx);
      const bonesG = [], line = (a, b, r0, r1, bow = 0) => { const N = 9, K = 6, pts = []; for (let i = 0; i <= N; i++) { const t = i / N, r = lerp(r0, r1, t), u = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t) + Math.sin(t * Math.PI) * bow; for (let k = 0; k <= K; k++) { const q = k / K * 6.283; pts.push([u, z + Math.cos(q) * r, Math.sin(q) * r]); } } bonesG.push({ pts, N, K }); };
      const el = [.34, 1.25]; line([0, .3], el, .24, .17); tips.forEach((t, i) => i ? line(el, [t, trail(t - 1e-6)], .13, .035, i === 3 ? .35 : .12) : line(el, [.34, trail(.34 - 1e-6)], .1, .03));
      const Q = [], qi = [], qc = [], cc = C(c); for (const { pts, N, K } of bonesG) { const o = Q.length; pts.forEach(p => { Q.push(p); qc.push(cc.r, cc.g, cc.b); }); for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const a = o + i * (K + 1) + k, b = a + K + 1; qi.push(a, b, a + 1, b, b + 1, a + 1); } }
      const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(Q.length * 3), 3)); g2.setAttribute('color', new T.Float32BufferAttribute(qc, 3)); g2.setAttribute('glow', new T.Float32BufferAttribute(new Float32Array(Q.length), 1)); g2.setIndex(qi);
      const grp = new T.Group(); grp.position.set(s * .62, .5, .9); const a = mesh(g, mm), b = mesh(g2, mat({ rim: .5, side: T.DoubleSide, rough: .5 })); a.frustumCulled = b.frustumCulled = false; grp.add(a, b); body.add(grp);
      return { s, P, Q, g, g2, grp };
    });
    const X = new Float32Array(25), Y = new Float32Array(25), Z = new Float32Array(25), Ang = new Float32Array(25);
    function flap(ph, amp, fold, glide) {
      const L = SPAN / 24; X[0] = Y[0] = Z[0] = 0;
      for (let i = 0; i <= 24; i++) { const u = i / 24; Ang[i] = glide + amp * Math.sin(ph - u * 1.5) * (.55 + u * .75) + fold * (u < .34 ? 1.0 : -.35) - (1 - fold) * u * .22;
        if (i) { X[i] = X[i - 1] + Math.cos(Ang[i]) * L * (1 - fold * .55); Y[i] = Y[i - 1] + Math.sin(Ang[i]) * L * (1 - fold * .4); Z[i] = Z[i - 1] - fold * L * (u < .34 ? .1 : .75); } }
      for (const { s, P, Q, g, g2 } of wings) for (const [pts, geo] of [[P, g], [Q, g2]]) { const a = geo.attributes.position.array;
        for (let i = 0; i < pts.length; i++) { const [u, z, h] = pts[i], f = Math.min(23.999, u * 24), k = f | 0, t = f - k, an = Ang[k]; a[i * 3] = s * (lerp(X[k], X[k + 1], t) - Math.sin(an) * h); a[i * 3 + 1] = lerp(Y[k], Y[k + 1], t) + Math.cos(an) * h; a[i * 3 + 2] = z * (1 - fold * .35) + lerp(Z[k], Z[k + 1], t); }
        geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); }
    }

    let kid = null, scarf = null;
    if (rider) {
      kid = new T.Group(); kid.position.set(0, .93, .95); const q = [], sk = '#f0bf96';
      q.push(put(paint(new T.CapsuleGeometry(.36, .5, 6, 14), '#2e9e8f'), 0, .62, 0, .12), put(paint(new T.CylinderGeometry(.385, .4, .14, 14), '#7a4a26'), 0, .36, -.02),
        put(paint(new T.SphereGeometry(.4, 20, 16), sk), 0, 1.42, .1), put(paint(new T.SphereGeometry(.44, 20, 12, 0, 6.3, 0, 1.45), '#7b4b2a'), 0, 1.46, .05, -.25), put(paint(new T.TorusGeometry(.42, .07, 8, 20), '#d9a441'), 0, 1.5, .06, 1.32));
      for (const s of [1, -1]) q.push(put(horn(.5, .11, .1, '#f4ead2'), s * .38, 1.62, 0, 0, 0, -s * .75), put(paint(new T.CapsuleGeometry(.12, .5, 4, 8), '#2e9e8f'), s * .42, .72, .3, -1.05, 0, s * .12), put(paint(new T.SphereGeometry(.13, 8, 8), sk), s * .38, .56, .66),
        put(paint(new T.CapsuleGeometry(.17, .55, 4, 8), '#5b4636'), s * .62, .12, .15, -.7, 0, s * .5), put(paint(new T.SphereGeometry(.18, 8, 8), '#7a4a26'), s * .9, -.32, .35, 0, 0, 0, [1, .8, 1.4]), put(paint(new T.SphereGeometry(.05, 8, 8), '#20160f'), s * .15, 1.42, .48));
      q.push(put(smile(.15, .05, 0, 0, '#7a3328'), 0, 1.38, .36));
      q.push(put(paint(new T.SphereGeometry(.62, 16, 8, 0, 6.3, 0, 1.2), '#8a5530'), 0, -.12, -.05, 0, 0, 0, [1.05, .42, 1.25]));
      kid.add(mesh(merge(q), mat({ rough: .7, rim: .25 })));
      const sg = paint(new T.PlaneGeometry(.34, 2.2, 1, 12).rotateX(-Math.PI / 2).translate(0, 0, -1.1), '#ff5a3c', .15); scarf = mesh(sg, mat({ side: T.DoubleSide })); scarf.position.set(0, 1.08, -.25); scarf.userData.base = sg.attributes.position.array.slice(); kid.add(scarf);
      body.add(kid);
    }
    if (baby) { head.scale.setScalar(1.75); eyes.forEach(({ e, lid }) => { e.scale.setScalar(1.25); lid.scale.setScalar(1.25); }); wings.forEach(x => x.grp.scale.setScalar(.72)); bones[5].scale.setScalar(.72); legs.forEach(l => l.scale.multiplyScalar(1.15)); }

    const st = { ph: 0, fold: 0, amp: .6, glide: 0, blink: 2, look: 0, nod: 0, leg: 0 };
    // mode: fly | glide | hover | sit; turn −1..1
    function update(dt, { mode = 'fly', turn = 0, lookY = 0, lookX = 0, excited = 0 } = {}) {
      const t = time.value, to = (k, v, s) => st[k] += (v - st[k]) * Math.min(1, dt * s);
      to('fold', mode === 'sit' ? 1 : 0, 4); to('amp', { fly: .5, glide: .1, hover: .62, sit: .04 }[mode], 3); to('glide', { fly: .1, glide: .16, hover: .22, sit: .25 }[mode], 3); to('look', lookY, 5); to('nod', lookX, 5); to('leg', mode === 'sit' ? 1 : mode === 'hover' ? .45 : 0, 4);
      st.ph += dt * ({ fly: 6.2, glide: 2, hover: 6.6, sit: 1.6 }[mode] + excited * 5);
      flap(st.ph, st.amp, st.fold, st.glide); body.position.y = -Math.sin(st.ph) * st.amp * .5;
      bones.forEach((b, i) => { if (i > mid) { b.rotation.y = Math.sin(t * 2 - i * .55) * .07 * (1 + excited) - turn * .09; b.rotation.x = Math.sin(st.ph - i * .5) * .05 * (1 + st.amp) + st.leg * (i < 6 ? -.05 : .1); } else if (i < mid) { b.rotation.y = turn * -.14 + st.look * .3; b.rotation.x = -st.leg * .16 + Math.sin(t * 1.3 + i) * .02; } });
      head.rotation.set(st.nod + st.leg * .42 + Math.sin(t * 1.1) * .03, st.look * .3, turn * .1 + Math.sin(t * .8) * .03);
      legs.forEach((l, i) => { l.rotation.x = lerp(i < 2 ? 1.05 : 1.25, 0, st.leg) + Math.sin(t * 2 + i) * .04; });
      st.blink -= dt; if (st.blink < -.16) st.blink = 2.2 + Math.random() * 3; const sh = st.blink < 0 ? 1 : 0; eyes.forEach(({ lid }) => { lid.rotation.x += ((sh ? .55 : -.75) - lid.rotation.x) * Math.min(1, dt * 22); });
      if (scarf) { const a = scarf.geometry.attributes.position.array, b0 = scarf.userData.base; for (let i = 0; i < a.length; i += 3) { const z = -b0[i + 2]; a[i + 1] = Math.sin(t * 7 - z * 2.6) * .16 * z + z * .12; a[i] = b0[i] + Math.sin(t * 5 - z * 2) * .1 * z; } scarf.geometry.attributes.position.needsUpdate = true; }
    }
    update(.5, { mode: 'fly' });
    return { root, body, head, mouth, update, setRider: x => { if (kid) kid.visible = x; } };
  }

  // ---------- Динозавры ----------
  const DINO = { rex: ['#f0913a', '#ffe1ad', '#8a3f12'], frill: ['#e2635c', '#ffd9c4', '#ffc65c'], plates: ['#86b83f', '#f1f3bd', '#ff8f4a'], long: ['#4fa9d8', '#d6f2ff', '#2d6fb0'], raptor: ['#a56be0', '#f0dcff', '#ffcf5a'] };
  function dino(look, colors = DINO[look]) {
    const root = new T.Group(), body = new T.Group(), m = skinMat(), [c, b, x] = colors, legs = []; root.add(body);
    const two = look === 'rex' || look === 'raptor', H = two ? 2.1 : 1.7, long = look === 'long';
    const tail = [[-.9, 0, .8, .78], [-2, .12, .48, .45], [-3.2, .35, .24, .22], [-4.4, .7, .03, .03]];
    const front = long ? [[1.2, .15, .7, .72], [1.7, .9, .42, .5], [2, 2, .34, .42], [2.25, 3.1, .3, .4], [2.5, 3.7, .26, .3]] : two ? [[.9, .35, .75, .8], [1.5, .95, .52, .6], [1.9, 1.5, .44, .5], [2.1, 1.7, .3, .3]] : [[1.1, .1, .8, .8], [1.8, .35, .5, .52], [2.2, .5, .3, .3]];
    body.add(mesh(loft([...front.reverse(), [.1, 0, 1.0, 1.0], ...tail], { top: c, belly: b, spots: .2, steps: 5 }), m)); body.position.y = H;
    const head = new T.Group(), hp = long ? [0, 3.8, 2.5] : two ? [0, 1.95, 2.0] : [0, .65, 2.2]; head.position.set(...hp); body.add(head);
    const k = long ? .72 : look === 'rex' ? 1.18 : .95; head.scale.setScalar(k);
    head.add(mesh(loft([[-.7, 0, .35, .35], [-.2, .12, .82, .72], [.5, .1, .88, .74], [1.2, -.1, .7, .5], [1.75, -.18, .44, .32], [1.95, -.2, .03, .03]], { top: c, belly: b }), m));
    [1, -1].forEach(s => { const e = eye(.3, '#fff', false); e.position.set(s * .57, .38, .76); e.rotation.y = s * .55; head.add(e); });
    const p = [], both = f => [1, -1].forEach(s => p.push(f(s)));
    both(s => put(paint(new T.SphereGeometry(.06, 6, 6), '#33201a'), s * .2, .02, 1.82)); p.push(smile(.56, .045, -.08, 1.25, '#33201a'));
    if (look === 'frill') { p.push(put(paint(new T.CylinderGeometry(1.35, 1.0, .16, 22), x), 0, .75, -.35, 1.15, 0, 0, [1, 1, .9]), put(paint(new T.CylinderGeometry(1.1, .8, .2, 22), c), 0, .74, -.3, 1.15, 0, 0, [1, 1, .9])); both(s => put(horn(1.1, .15, -.2, '#fff6e0'), s * .42, .62, .5, .75, 0, -s * .15)); p.push(put(horn(.5, .13, 0, '#fff6e0'), 0, .12, 1.5, .5)); }
    if (look === 'rex') for (let i = -2; i <= 2; i++) p.push(put(paint(new T.ConeGeometry(.06, .2, 5), '#fff'), i * .16, -.42, 1.62 - Math.abs(i) * .12, Math.PI));
    if (look === 'raptor') for (let i = 0; i < 4; i++) p.push(put(horn(.7 - i * .1, .1, .3, x), 0, .72 - i * .1, .1 - i * .25, -.6 - i * .2));
    head.add(mesh(merge(p), m));
    const back = [];
    if (look === 'plates') for (let i = 0; i < 7; i++) { const z = 1.4 - i * .62, h = [.5, .85, 1.1, 1.05, .8, .55, .35][i]; back.push(put(paint(new T.CylinderGeometry(.5, .5, .1, 5), x), i % 2 ? .12 : -.12, [.85, .95, 1, .95, .7, .5, .45][i] + h * .45, z, 0, 0, Math.PI / 2, [h, 1, h * .8])); }
    if (look === 'rex') for (let i = 0; i < 6; i++) back.push(put(paint(new T.ConeGeometry(.14, .34, 5), x), 0, [1.1, 1.05, 1, .85, .62, .5][i], .7 - i * .55, -.4));
    if (back.length) body.add(mesh(merge(back), m));
    const leg = (s, z, h, r) => { const l = new T.Group(); l.position.set(s * .62, H - .35, z); const q = [put(paint(new T.SphereGeometry(r * 1.7, 12, 10), c), 0, -.1, 0, 0, 0, 0, [.75, 1.2, 1]), put(paint(new T.CapsuleGeometry(r, h, 4, 10), c), s * .04, -h * .62, 0), put(paint(new T.SphereGeometry(r * 1.25, 10, 8), c), s * .04, -H + .55, .14, 0, 0, 0, [1, .55, 1.35])]; for (const t of [-1, 0, 1]) q.push(put(paint(new T.SphereGeometry(r * .3, 6, 6), '#fff6e0'), s * .04 + t * r * .7, -H + .48, r * 1.7)); l.add(mesh(merge(q), m)); root.add(l); legs.push(l); };
    if (two) { [1, -1].forEach(s => { leg(s, -.1, 1.3, .3); const a = mesh(put(paint(new T.CapsuleGeometry(.13, .42, 4, 8), c), 0, -.3, .15, -.7), m); a.position.set(s * .62, .75, 1.35); body.add(a); }); }
    else [1, -1].forEach(s => { leg(s, .95, .9, .28); leg(s, -.75, .9, .3); });
    const ph = Math.random() * 6;
    function update(dt, { walk = 0, excited = 0 } = {}) {
      const t = time.value * (1 + excited) + ph;
      body.position.y = H + Math.sin(t * 2.2) * .05 + Math.abs(Math.sin(t * 5)) * .1 * walk; body.rotation.y = Math.sin(t * 1.3) * .05; root.position.y = root.userData.y ?? 0; if (excited) root.position.y += Math.abs(Math.sin(t * 3.4)) * 1.6 * excited;
      head.rotation.set(Math.sin(t * 1.7) * .08 - excited * .2, Math.sin(t * .7) * .35 * (1 - excited), Math.sin(t * .9) * .08);
      legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 7 + (i % 3 ? Math.PI : 0)) * .5 * walk; });
    }
    return { root, body, head, update };
  }
  function egg(c, spot) {
    const pts = Array.from({ length: 20 }, (_, i) => { const a = i / 19 * Math.PI; return new T.Vector2(Math.sin(a) * (1.05 + .18 * Math.cos(a)), -Math.cos(a) * 1.45); });
    const A = C(c), B = C(spot), dots = Array.from({ length: 22 }, () => V().randomDirection());
    return mesh(paint(new T.LatheGeometry(pts, 40), v => dots.some(d => d.angleTo(v) < .24) ? B : A), mat({ rough: .3, rim: .5 }));
  }
  const fishGeo = () => { const g = loft([[1, 0, .03, .05], [.75, 0, .2, .3], [.2, 0, .32, .52], [-.4, 0, .2, .32], [-.85, 0, .06, .1], [-1, 0, .02, .05]], { top: '#ff9a3d', belly: '#ffe9c4', steps: 3, seg: 12 }).toNonIndexed(); const f = [put(paint(new T.ConeGeometry(.42, .55, 3), '#ff6a3d'), 0, 0, -1.15, Math.PI / 2, 0, 0, [.25, 1, 1]), put(paint(new T.ConeGeometry(.25, .4, 4), '#ff6a3d'), 0, .55, .05, -.4, 0, 0, [.25, 1, 1])]; for (const s of [1, -1]) f.push(put(paint(new T.SphereGeometry(.12, 8, 8), '#ffffff'), s * .22, .13, .6), put(paint(new T.SphereGeometry(.075, 6, 6), '#111'), s * .3, .14, .65)); return merge([g, ...f]); };

  const whaleGeo = () => { const g = loft([[11, .2, .1, .1], [10, .3, 2, 1.7], [7, .5, 3.6, 3.2], [2, .4, 4, 3.6], [-4, .5, 2.8, 2.5], [-9, 1.1, 1.1, 1], [-12, 1.8, .4, .35]], { top: '#2f78bd', belly: '#eaf8ff', spots: .12, steps: 5, seg: 22 }).toNonIndexed(), f = [put(horn(2.6, .9, 1.4, '#2768a6'), 0, 3, -4.4, -.5, 0, 0, [.35, 1, 1]), put(paint(new T.SphereGeometry(.5, 10, 8), '#1d4f86'), 0, 3.9, 4.5, 0, 0, 0, [1, .3, 1])];
    for (const s of [1, -1]) f.push(put(paint(new T.SphereGeometry(2.6, 14, 8), '#2768a6'), s * 2.2, 1.9, -12.8, 0, s * .5, 0, [1, .14, .5]), put(paint(new T.SphereGeometry(2.4, 14, 8), '#2768a6'), s * 4.4, -1.4, 3, .2, s * -.6, s * -.55, [1, .16, .5]), put(paint(new T.SphereGeometry(.62, 14, 10), '#ffffff', .2), s * 3.25, .75, 7.3), put(paint(new T.SphereGeometry(.4, 10, 8), '#0d1420'), s * 3.62, .75, 7.5), put(paint(new T.SphereGeometry(.13, 6, 6), '#ffffff', 1), s * 3.9, .95, 7.7)); f.push(smile(3, .28, -.5, 7.4, '#1d4f86')); return merge([g, ...f]); };

  return { whaleGeo, mat, paint, put, merge, loft, horn, mesh, dragon, dino, egg, fishGeo, time, V, C, DINO };
})();
