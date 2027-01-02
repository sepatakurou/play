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
    // 色の絵（map）と、でこぼこの絵（bm）。1点ずつ、いちばん上を通る帯を探して塗る。104万点あるので、入れ物を作らない書き方で2枚いっぺんに
    const X = 1024,
      Y = 512,
      ink = [new Uint8ClampedArray(X * Y * 4), new Uint8ClampedArray(X * Y * 4)];
    const cosF = [],
      sinF = [];
    for (let x = 0; x < X; x++) {
      const f = (x / X) * 2 * Math.PI;
      cosF[x] = -Math.cos(f);
      sinF[x] = Math.sin(f);
    }
    for (let y = 0; y < Y; y++) {
      const t = ((y + 0.5) / Y) * Math.PI,
        st = Math.sin(t),
        py = Math.cos(t);
      for (let x = 0; x < X; x++) {
        const px = cosF[x] * st,
          pz = sinF[x] * st,
          o = (y * X + x) * 4;
        let T = -1,
          D = 0;
        for (let i = 0; i < 6; i++) {
          const d = px * ax[i][0] + py * ax[i][1] + pz * ax[i][2];
          if (Math.abs(d) >= W) continue;
          if (T >= 0) {
            const n = pair[T][i];
            if (px * n[0] + py * n[1] + pz * n[2] > 0) continue;
          }
          T = i;
          D = d;
        }
        if (T < 0) {
          ink[0][o] = ink[0][o + 1] = ink[0][o + 2] = 60; // 穴
          ink[1][o + 3] = 255;
          continue;
        }
        const u = ((D / W + 1) / 2) * 5,
          ln = Math.floor(u),
          str = Math.pow(Math.sin(Math.PI * (u - ln)), 0.45),
          e = Math.min(1, (1 - Math.abs(D) / W) / 0.06),
          v = str * (0.55 + 0.45 * e),
          q = 0.42 + 0.58 * v;
        ink[0][o] = (ln === 2 ? 214 : 250) * q;
        ink[0][o + 1] = (ln === 2 ? 60 : 196) * q;
        ink[0][o + 2] = (ln === 2 ? 34 : 48) * q;
        ink[1][o] = ink[1][o + 1] = ink[1][o + 2] = 60 + 195 * v;
        ink[0][o + 3] = ink[1][o + 3] = 255;
      }
    }
    const mk = k => canvasTex(X, Y, c => c.putImageData(new ImageData(ink[k], X, Y), 0, 0), !k);
    const map = mk(0),
      bm = mk(1),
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
