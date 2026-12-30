// ボールの軌跡
(() => {
  'use strict';
  const S = self.Takraw;
  const T3 = self.THREE;
  const View = self.TakrawView;
  if (!T3) return;
  const { V3 } = View; // screen/world/parts.js

  // ---- ボールの軌跡 ----

  function makeTrail(scene) {
    const n = 22,
      g = new T3.BufferGeometry(),
      P = new Float32Array(n * 6),
      C = new Float32Array(n * 8),
      ix = [],
      base = [],
      c = new T3.Color(),
      wide = new Uint8Array(n);
    let mine = base,
      now = null,
      cut = -1e9,
      dirty = true;
    for (let i = 0; i < n; i++) {
      const a = Math.pow(1 - i / (n - 1), 1.6);
      base.push([1, 0.86, 0.5, a * 0.5]);
      for (const j of [0, 1]) C.set(base[i], (i * 2 + j) * 4);
      if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    }
    g.setAttribute('position', new T3.BufferAttribute(P, 3));
    g.setAttribute('color', new T3.BufferAttribute(C, 4));
    g.setIndex(ix);
    const m = new T3.Mesh(
      g,
      new T3.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: T3.DoubleSide,
        toneMapped: false,
      })
    );
    m.userData.flat = true;
    m.frustumCulled = false;
    scene.add(m);
    const d = V3(),
      e = V3(),
      s = V3();
    // 自分のチームが触ったあとの部分だけ、選んだ軌跡の色にする。f = その色（t: 0 球のそば〜1 後ろ）、k = こさ
    m.tint = (f, k) => {
      mine = f
        ? base.map((_, i) => {
            const t = i / (n - 1),
              [r, q, b] = f(t);
            c.setRGB(r / 255, q / 255, b / 255, T3.SRGBColorSpace);
            return [c.r, c.g, c.b, Math.pow(1 - t, 0.75) * k];
          })
        : base;
      now = null;
    };
    m.side = (own, k) => {
      if (k < cut) {
        cut = -1e9;
        dirty = true;
      }
      if (own !== now) {
        cut = now === null ? -1e9 : k;
        now = own;
        dirty = true;
      }
      if (!dirty) return;
      for (let i = 0; i < n; i++) {
        const v = (k - i * 2 >= cut ? own : !own) ? mine : base;
        wide[i] = v !== base;
        C.set(v[i], i * 8);
        C.set(v[i], i * 8 + 4);
      }
      g.attributes.color.needsUpdate = true;
      dirty = k - cut <= n * 2;
    };
    m.update = (at, eye) => {
      for (let i = 0; i < n; i++) {
        const p = at(i),
          q = at(i + 1);
        d.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
        e.set(eye.x - p[0], eye.y - p[1], eye.z - p[2]);
        s.crossVectors(d, e);
        const l = s.length(),
          w =
            l > 1e-7
              ? (S.R *
                  (wide[i] ? 1.05 * Math.sqrt(1 - i / n) /* 選んだ軌跡は少し太く */ : 0.8 * (1 - i / n))) /
                l
              : 0;
        for (const j of [0, 1]) {
          const k = (i * 2 + j) * 3,
            z = j ? -w : w;
          P[k] = p[0] + s.x * z;
          P[k + 1] = p[1] + s.y * z;
          P[k + 2] = p[2] + s.z * z;
        }
      }
      g.attributes.position.needsUpdate = true;
    };
    return m;
  }

  Object.assign(View, { makeTrail });
})();
