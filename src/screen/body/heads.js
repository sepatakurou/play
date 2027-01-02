// 頭と髪：もとの顔を混ぜて、別の人の頭を作る
(() => {
  'use strict';
  const T3 = self.THREE;
  const I = self.Takraw.IDX;
  const Human = self.Human;
  if (!T3) return;
  const { V, BONES } = Human; // screen/body/bones.js
  const { Rig } = Human; // screen/body/rig.js
  const { D, arr, posOf, shared, geo, skinGeo } = Human; // screen/body/model.js
  const { brows } = Human; // screen/body/face.js

  // 6 つの顔を混ぜた、別の人の頭。髪は k の髪を、頭の形のちがう分だけずらして合わせる
  const FP = [0, 1, 2, 3, 4, 5].map(k => posOf(`face${k}.p`));
  const HEADS = {};

  // k の髪の1点ごとに、もとの顔のいちばん近い点（の番号×3）。高さの順に並べて、近い高さから外へ探すので速い。答えは髪ごとに同じなので覚えておく
  const NEAR = [];
  function nearest(k, hp) {
    if (NEAR[k]) return NEAR[k];
    const F = FP[k],
      n = F.length / 3,
      by = Uint16Array.from({ length: n }, (_, i) => i).sort((i, j) => F[i * 3 + 1] - F[j * 3 + 1]),
      Y = Float32Array.from(by, i => F[i * 3 + 1]),
      out = new Uint16Array(hp.length / 3);
    for (let i = 0; i < hp.length; i += 3) {
      const x = hp[i],
        y = hp[i + 1],
        z = hp[i + 2];
      let lo = 0,
        hi = n;
      while (lo < hi) {
        const c = (lo + hi) >> 1;
        if (Y[c] < y) lo = c + 1;
        else hi = c;
      }
      let best = 1e9,
        at = 0,
        up = lo,
        dn = lo - 1;
      const look = c => {
        const j = by[c] * 3,
          e = (F[j] - x) ** 2 + (F[j + 1] - y) ** 2 + (F[j + 2] - z) ** 2;
        if (e < best || (e === best && j < at)) {
          best = e;
          at = j;
        }
      };
      while (up < n && (Y[up] - y) ** 2 <= best) look(up++);
      while (dn >= 0 && (Y[dn] - y) ** 2 <= best) look(dn--);
      out[i / 3] = at;
    }
    return (NEAR[k] = out);
  }

  function head(o) {
    const k = o.hair,
      a = new Float32Array(FP[0].length),
      b = new Int8Array((a.length / 3) * 4),
      Ns = o.mix.map((w, j) => (w ? arr(`face${j}.n`) : null));
    for (let i = 0; i < a.length; i++) {
      let v = 0;
      o.mix.forEach((w, j) => {
        if (w) v += w * FP[j][i];
      });
      a[i] = v;
    }
    for (let i = 0; i < b.length; i++) {
      let v = 0;
      o.mix.forEach((w, j) => {
        if (w) v += w * Ns[j][i];
      });
      b[i] = Math.max(-127, Math.min(127, Math.round(v)));
    }
    const hp = posOf(`hair${k}.p`),
      F = FP[k],
      N = nearest(k, hp);
    for (let i = 0; i < hp.length; i += 3)
      for (let j = 0; j < 3; j++) hp[i + j] += a[N[i / 3] + j] - F[N[i / 3] + j];

    // 坊主：眉とまつげはそのまま、髪を頭のすぐ上まで寝かせる
    const hn = arr(`hair${k}.n`).slice();
    const brow = i => Math.abs(hp[i]) < 0.064 && hp[i + 1] > 1.622 && hp[i + 1] < 1.668 && hp[i + 2] > 0.085;
    const cap = [];
    if (o.buzz || o.shave)
      for (let i = 0; i < hp.length; i += 3) {
        if (brow(i)) continue;
        cap.push(i);
        let W = 0;
        const q = [0, 0, 0],
          m = [0, 0, 0];
        for (let j = 0, v = 0; j < a.length; j += 3, v += 4) {
          // 高さだけで遠いと分かるものは、先に外す（ほとんどがこれ）
          const e = a[j + 1] - hp[i + 1];
          if (e * e > 0.0025) continue;
          const d = (a[j] - hp[i]) ** 2 + e * e + (a[j + 2] - hp[i + 2]) ** 2;
          if (d > 0.0025) continue;
          const w = 1 / (d + 2e-5) ** 3;
          W += w;
          for (let t = 0; t < 3; t++) {
            q[t] += w * a[j + t];
            m[t] += w * b[v + t];
          }
        }
        if (!W) continue;
        const l = Math.hypot(...m) || 1,
          h = m.reduce((s, v, t) => s + (v / l) * (hp[i + t] - q[t] / W), 0) - 0.0035;
        for (let t = 0; t < 3; t++) {
          if (h > 0) hp[i + t] -= (m[t] / l) * h;
          hn[(i / 3) * 4 + t] = Math.round((127 * m[t]) / l);
        }
      }
    const eyes = [0, 1].map(e => [0, 1, 2].map(c => o.mix.reduce((v, w, j) => v + w * D.eyes[j][e][c], 0)));
    return {
      skin: skinGeo(k, a, b, o.wrap, o.shave ? shaved(a, hp, cap, o.shave) : undefined),
      hair: geo({ ...shared('hair' + k), fb: brows(hp, eyes[0][1]) }, hp, hn),
      eyes,
    };
  }

  // 剃った坊主：髪が生えていた所の肌を、そりあとの色にして（濃さ d。もみあげは残さない）、髪は頭の中へしまう
  function shaved(a, hp, cap, d) {
    const h = new Uint8Array(a.length / 3),
      on = cap.filter(j => hp[j + 1] > 1.645 || hp[j + 2] < 0.03),
      far = 0.017 ** 2;
    for (let i = 0; i < h.length; i++) {
      const x = a[i * 3],
        y = a[i * 3 + 1],
        z = a[i * 3 + 2];
      let m = far;
      for (const j of on) {
        const e = hp[j + 1] - y;
        if (e * e < m) m = Math.min(m, (hp[j] - x) ** 2 + e * e + (hp[j + 2] - z) ** 2);
      }
      const t = Math.min(1, (0.017 - Math.sqrt(m)) / 0.011);
      h[i] = Math.round(255 * d * t * t * (3 - 2 * t));
    }
    for (const j of cap) hp.set([0, 1.62, 0], j);
    return h;
  }

  const TONE = [
    [0.8, 0.66, 0.56],
    [0.62, 0.49, 0.41],
    [0.9, 0.76, 0.66],
    [0.5, 0.385, 0.32],
    [0.77, 0.635, 0.54],
    [0.68, 0.545, 0.46],
  ];
  // はじめからいる3人と、相手の3人（どちらもサーバー・トサー・アタッカーの順）。遠くからでも見分けられるように、髪の色・体つき・頭のバンド・サポーターを変える
  // 項目の意味は characters/roster.js の look と同じ。band = 頭のバンドの色、wrapc = サポーターの色（無ければ黒）
  const CAST = [
    { hairc: 0x3a322c, fit: [-0.004, -0.004, -0.002, 0], band: 0xe03a22 },
    {
      tall: 0.98,
      hairc: 0x7d4a26,
      shine: 1.5,
      fit: [0.016, 0.008, 0.016, 0.012],
      wrap: [
        ['fa', 'L', 0.66, 0.93],
        ['fa', 'R', 0.66, 0.93],
      ],
      wrapc: 0xe03a22,
    },
    {
      tall: 1.03,
      hairc: 0xc08a48,
      shine: 1.6,
      fit: [0.01, 0.006, 0.002, 0.003],
      band: 0xf6f4ee,
      wrap: [['sh', 'R', 0.08, 0.74]],
      wrapc: 0xf6f4ee,
    },
    {
      hairc: 0x332e2b,
      buzz: true,
      fit: [0.026, 0.012, 0.017, 0.012],
      wrap: [
        ['fa', 'L', 0.66, 0.93],
        ['fa', 'R', 0.66, 0.93],
      ],
      wrapc: 0xf2c21c,
    },
    {
      tall: 0.97,
      hairc: 0xe0b866,
      shine: 1.9,
      fit: [-0.004, -0.004, 0, 0.002],
      wrap: [
        ['sh', 'L', 0.08, 0.74],
        ['sh', 'R', 0.08, 0.74],
      ],
      wrapc: 0x16244f,
    },
    { tall: 1.045, hairc: 0x9c3b22, shine: 1.5, fit: [0.008, 0.005, 0.008, 0.006], band: 0xf2c21c },
  ];
  for (const s of ['L', 'R']) for (const k in D.axes[s]) D.axes[s][k] = V(...D.axes[s][k]);
  const HEA0 = V(...D.rest.slice(I.hea, I.hea + 3));
  const eyeC = k => D.eyes[k].map(e => V(...e).sub(HEA0));
  const manes = D.hair.map(l =>
    l.map((g, i) => {
      const d = V(...g.d),
        o = V(...g.o),
        h = V(...g.h),
        P = g.p < 0 ? null : l[g.p];
      return { ...g, d, o, h, s: V().crossVectors(d, o).normalize(), off: P ? h.clone().sub(V(...P.h)) : h };
    })
  );
  const rest0 = new Rig();
  rest0.eyeC = eyeC(0);
  rest0.solve(D.rest, D.axes);
  const INV = BONES.map((_, i) => new T3.Matrix4().compose(rest0.p[i], rest0.q[i], V(1, 1, 1)).invert());

  Object.assign(Human, { HEADS, head, TONE, CAST, HEA0, manes, INV });
})();
