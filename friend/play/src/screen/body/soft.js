// 服の揺れと、手の開き方
(() => {
  'use strict';
  const S = self.Takraw;
  const I = self.Takraw.IDX;
  const LifeKit = self.TakrawLife;
  const { TAU, smooth, damp, add, sub, len, mix, cross, norm, get, SIDE } = LifeKit; // screen/body/life-math.js

  // ---- 服の揺れと手の開き方（ふだんの画面とリプレイで、別々に持つ） ----
  const REG = [
    ['hem', 330, 9.5, 0.034],
    ['slL', 560, 14, 0.022],
    ['slR', 560, 14, 0.022],
    ['leL', 380, 11, 0.042],
    ['leR', 380, 11, 0.042],
  ];

  class Soft {
    constructor() {
      this.r = REG.map(() => ({ a: null, x: [0, 0, 0], v: [0, 0, 0] }));
      this.wave = 0;
      this.amp = 0;
      this.c = { L: [0.35, 0.1], R: [0.35, 0.1] };
      this.lag = REG.map(() => [0, 0, 0]);
      this.va = [0, 0, 0];
    }
    reset() {
      for (const r of this.r) r.a = null;
      this.hr0 = true;
    }
    // F：1 コマ。各部の付け根（anchor）の動きに、ばねで遅れてついていく
    tick(F, dt) {
      this.dt = dt;
      const pel = get(F, 'pel'),
        py = norm(cross(get(F, 'pelF'), norm(sub(get(F, 'hipL'), get(F, 'hipR'))))),
        arm = c => {
          const s = get(F, 'sho' + c),
            d = norm(sub(get(F, 'elb' + c), s));
          return [add(s, d, 0.15), d];
        },
        leg = c => {
          const s = get(F, 'hip' + c),
            d = norm(sub(get(F, 'kne' + c), s));
          return [add(s, d, 0.3), d];
        },
        an = [[add(pel, py, -0.04), py.map(v => -v)], arm('L'), arm('R'), leg('L'), leg('R')];
      let e = 0;
      this.r.forEach((r, i) => {
        const [a, D] = an[i],
          [, K, C, lim] = REG[i];
        if (!r.a || len(sub(a, r.a)) > 0.6 || dt > 0.2) {
          r.a = a;
          r.x = [0, 0, 0];
          r.v = [0, 0, 0];
          r.va = null;
        }
        if (dt > 1e-5) {
          const n = Math.max(1, Math.ceil(dt * 200)),
            h = dt / n,
            va = sub(a, r.a).map(v => v / dt),
            v0 = r.va || va,
            gd = -D[1],
            G = [-D[0] * gd, -1 - D[1] * gd, -D[2] * gd].map(
              (v, j) => 9.8 * (v + D[j] * Math.min(0, gd) * 0.6)
            );
          if (!r.va) r.v = [...va];
          for (let s = 1; s <= n; s++) {
            const vv = mix(v0, va, s / n);
            for (let j = 0; j < 3; j++) {
              r.v[j] += h * (-K * r.x[j] - C * (r.v[j] - vv[j]) - 1.5 * r.v[j] + G[j]);
              r.x[j] += h * (r.v[j] - vv[j]);
            }
          }
          r.va = va;
          r.a = a;
          const l = len(r.x);
          if (l > 0.3) r.x = r.x.map(v => (v * 0.3) / l);
        }
        const l = len(r.x),
          k = l > 1e-6 ? (lim * Math.tanh(l / lim)) / l : 0;
        for (let j = 0; j < 3; j++) this.lag[i][j] = r.x[j] * k;
        e = Math.max(e, (l * k) / lim);
      });
      this.amp += (e - this.amp) * damp(9, dt);
      this.wave = (this.wave + dt * (1.2 + 11 * this.amp)) % (TAU * 10);
    }
    // 指の曲げ：床に近い手は平らに、打つときは張り、走るときは軽くにぎり、休むときはゆるめる
    hands(F, dt, o) {
      for (const [c, sg] of SIDE) {
        const y = F[I['han' + c] + 1],
          ov = o.hov?.[c];
        let t = o.type
          ? S.SPK[o.type] || o.type === 'block'
            ? [-0.05, 0.8]
            : [0.18, 0.35]
          : [
              0.36 +
                0.3 * smooth(1.5, 4, o.sp || 0) +
                (o.q || 0) * (0.17 + 0.07 * Math.sin(o.id * 2.4 + sg * 1.3)),
              0.1 - 0.1 * (o.q || 0),
            ];
        if (o.cheer > 0.1 && y > F[I.nec + 1] - 0.25) t = o.id % 2 ? [1.4, 0] : [-0.08, 0.75];
        if (ov) t = [t[0] + ((ov.c ?? 0.3) - t[0]) * ov.w, t[1] * (1 - ov.w)];
        const G = o.grip && c === 'R';
        if (G) t = [0.5, 0.42];
        const f = G ? 0 : 1 - smooth(0.16, 0.42, y);
        t = [t[0] + (-0.3 - t[0]) * f, t[1] + (0.7 - t[1]) * f];
        const k = damp(f > 0.1 ? 20 : 9, dt);
        this.c[c][0] += (t[0] - this.c[c][0]) * k;
        this.c[c][1] += (t[1] - this.c[c][1]) * k;
      }
    }
  }

  Object.assign(LifeKit, { Soft });
})();
