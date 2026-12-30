// 編みボール
(() => {
  'use strict';
  const S = self.Takraw;
  const T3 = self.THREE;
  const View = self.TakrawView;
  if (!T3) return;
  const { canvasTex } = View; // screen/world/parts.js

  // ---- 編みボール：6 本の帯が交差し、12 個の穴があく ----

  function makeBall(scene) {
    const p = (1 + Math.sqrt(5)) / 2,
      ax = [
        [0, 1, p],
        [0, 1, -p],
        [1, p, 0],
        [1, -p, 0],
        [p, 0, 1],
        [-p, 0, 1],
      ].map(a => {
        const l = Math.hypot(...a);
        return a.map(e => e / l);
      }),
      W = 0.305;
    const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
      pair = ax.map((a, i) => ax.map((b, j) => cr(a, b)));
    const mk = bump =>
      canvasTex(
        1024,
        512,
        (c, w, h) => {
          const im = c.createImageData(w, h);
          for (let y = 0; y < h; y++)
            for (let x = 0; x < w; x++) {
              const t = ((y + 0.5) / h) * Math.PI,
                f = (x / w) * 2 * Math.PI,
                P = [-Math.cos(f) * Math.sin(t), Math.cos(t), Math.sin(f) * Math.sin(t)],
                on = [];
              for (let i = 0; i < 6; i++) {
                const d = P[0] * ax[i][0] + P[1] * ax[i][1] + P[2] * ax[i][2];
                if (Math.abs(d) < W) on.push([i, d]);
              }
              const o = (y * w + x) * 4;
              if (!on.length) {
                im.data[o] = im.data[o + 1] = im.data[o + 2] = bump ? 0 : 60;
                im.data[o + 3] = bump ? 255 : 0;
                continue;
              }
              let T = on[0],
                under = 0;
              for (const q of on.slice(1)) {
                const [i, j] = T[0] < q[0] ? [T[0], q[0]] : [q[0], T[0]],
                  n = pair[i][j],
                  s = P[0] * n[0] + P[1] * n[1] + P[2] * n[2];
                if (s > 0 === (q[0] === i)) T = q;
              }
              const u = ((T[1] / W + 1) / 2) * 5,
                k = u - Math.floor(u),
                str = Math.pow(Math.sin(Math.PI * k), 0.45),
                e = Math.min(1, (1 - Math.abs(T[1]) / W) / 0.06),
                v = str * (0.55 + 0.45 * e),
                ln = Math.floor(u);
              if (bump) {
                const b = 60 + 195 * v;
                im.data[o] = im.data[o + 1] = im.data[o + 2] = b;
              } else {
                const c1 = ln === 2 ? [214, 60, 34] : [250, 196, 48],
                  q = 0.42 + 0.58 * v;
                im.data[o] = c1[0] * q;
                im.data[o + 1] = c1[1] * q;
                im.data[o + 2] = c1[2] * q;
              }
              im.data[o + 3] = 255;
            }
          c.putImageData(im, 0, 0);
        },
        !bump
      );
    const map = mk(false),
      bm = mk(true),
      g = new T3.Group(),
      geo = new T3.SphereGeometry(S.R, 48, 32),
      a = new T3.Mesh(
        geo,
        new T3.MeshStandardMaterial({ map, bumpMap: bm, bumpScale: 1.2, roughness: 0.5, alphaTest: 0.5 })
      ),
      b = new T3.Mesh(
        geo,
        new T3.MeshStandardMaterial({
          map,
          roughness: 0.9,
          alphaTest: 0.5,
          side: T3.BackSide,
          color: 0x9a8a70,
        })
      );
    a.castShadow = true;
    g.add(b, a);
    scene.add(g);
    return g;
  }

  Object.assign(View, { makeBall });
})();
