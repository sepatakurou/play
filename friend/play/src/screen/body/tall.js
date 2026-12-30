// 身長の差：計算した骨（全員同じ身長）を、その選手の身長に合わせて伸び縮みさせる。球に触れる所と、床についた足は動かさない（motion/tall.js が、動かさない所を毎歩書き出す）
(() => {
  'use strict';
  const I = self.Takraw.IDX;
  const Human = self.Human;
  if (!self.THREE) return;
  const { smooth } = Human; // screen/body/bones.js
  const { ANK } = self.Takraw; // core/constants.js

  const LIMBS = ['kne', 'ank', 'elb', 'han', 'hip', 'sho'].flatMap(n => [n + 'L', n + 'R']);
  const POINTS = ['pel', 'che', 'nec', 'hea', ...LIMBS].map(n => I[n]);
  const old = new Float32Array(self.Takraw.FRAME);

  // 根もと a と先 c をつなぐ関節 b を、骨の長さ A・B に合わせて置き直す。曲がる向きは変えない
  function bend(F, a, b, c, A, B) {
    let dx = F[c] - F[a],
      dy = F[c + 1] - F[a + 1],
      dz = F[c + 2] - F[a + 2],
      l = Math.hypot(dx, dy, dz) || 1e-6;
    const lim = A + B - 0.003;
    dx /= l;
    dy /= l;
    dz /= l;
    if (l > lim) {
      l = lim;
      F[c] = F[a] + dx * l;
      F[c + 1] = F[a + 1] + dy * l;
      F[c + 2] = F[a + 2] + dz * l;
    }
    const x = (A * A - B * B + l * l) / (2 * l),
      h = Math.sqrt(Math.max(0, A * A - x * x));
    let px = F[b] - F[a],
      py = F[b + 1] - F[a + 1],
      pz = F[b + 2] - F[a + 2];
    const t = px * dx + py * dy + pz * dz;
    px -= dx * t;
    py -= dy * t;
    pz -= dz * t;
    const q = Math.hypot(px, py, pz) || 1e-6;
    F[b] = F[a] + dx * x + (px / q) * h;
    F[b + 1] = F[a + 1] + dy * x + (py / q) * h;
    F[b + 2] = F[a + 2] + dz * x + (pz / q) * h;
  }
  const gap = (F, a, b) => Math.hypot(F[a] - F[b], F[a + 1] - F[b + 1], F[a + 2] - F[b + 2]);

  // s = 身長（1 が計算と同じ）、hand = 右手を計算どおりの所に残す割合（球を持っているとき）
  function grow(F, s, hand) {
    if (s === 1) return;
    old.set(F);
    const f = I.fix;
    for (const i of POINTS) for (let j = 0; j < 3; j++) F[i + j] = s * F[i + j] + (1 - s) * old[f + j];
    for (const c of ['L', 'R']) {
      const h = I['hip' + c],
        k = I['kne' + c],
        a = I['ank' + c],
        w = 1 - smooth(ANK + 0.03, ANK + 0.22, old[a + 1]);
      if (w > 0) {
        F[a] += (old[a] - F[a]) * w;
        F[a + 1] += (old[a + 1] * s - F[a + 1]) * w;
        F[a + 2] += (old[a + 2] - F[a + 2]) * w;
        bend(F, h, k, a, s * gap(old, h, k), s * gap(old, k, a));
      }
    }
    if (hand > 0) {
      for (let j = 0; j < 3; j++) F[I.hanR + j] += (old[I.hanR + j] - F[I.hanR + j]) * hand;
      bend(F, I.shoR, I.elbR, I.hanR, s * gap(old, I.shoR, I.elbR), s * gap(old, I.elbR, I.hanR));
    }
  }

  // 描く骨組みは、もとの身長のまま向きを決め、最後に s 倍で置く（screen/body/figure.js）
  function unit(F, s) {
    if (s !== 1) for (const i of POINTS) for (let j = 0; j < 3; j++) F[i + j] /= s;
  }

  Object.assign(Human, { grow, unit });
})();
