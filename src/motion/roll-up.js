// 太ももで受けた球が、お腹から胸の少し下まで体の上を転がり上がる道すじ。離れるまでが1回の接触
(() => {
  'use strict';
  const { addMethods, Player } = Takraw;
  const { HZ, DT, R } = Takraw; // core/constants.js
  const { V, add, sub, mul, dot, cross, len, norm, mix, perp, UP, clamp, smooth } = Takraw; // core/math.js
  const { herm1, keyAt, frameOf } = Takraw; // core/math.js

  // 胴の太さ（player.js の solids と同じ）と、背骨の長さ（player-pose.js と同じ）
  const TRUNK = 0.125;
  const SPINE = 0.505;

  addMethods(
    Player,
    class {
      // 当たってから t 秒後の、胴の下の端と、背骨の向き、前の向き
      trunkAt(A, t) {
        const G = A.G,
          F = frameOf(keyAt(A.ori, t)),
          q = keyAt(G.P, t),
          c = add(add(add(A.rootC, A.out, q[0]), A.f, q[1]), mul(A.off.u, 0.06 * (1 - Math.exp(-t / 0.06)))),
          u = norm(add(add(F.u, this.lean), F.f, this.fwd));
        return { o: add(V(c.x, A.py + keyAt(G.Y, t)[0], c.z), F.u, 0.05), u, n: perp(F.f, u) };
      }

      // 胴の前の面にのった球の中心。高さ y から決まる
      onTrunk(A, t, y) {
        const { o, u, n } = this.trunkAt(A, t),
          s = (y - o.y - (TRUNK + R) * n.y) / u.y;
        return add(add(o, u, s), n, TRUNK + R);
      }

      // ball に、転がる道すじ（1歩ごとの位置）と、離れるときの速さを持たせる
      rollUp(A, ball) {
        const g = A.G.roll,
          B = ball.p;
        let y1 = 1.3,
          T = 0.1,
          v1 = V();
        // 離れる所と速さと時間は、互いに決め合う
        for (let i = 0; i < 4; i++) {
          const { o, u } = this.trunkAt(A, T);
          y1 = o.y + (SPINE - g.below) * u.y;
          v1 = A.launch(add(this.onTrunk(A, T, y1), A.out, dot(sub(B, A.rootC), A.out)));
          T = clamp((2 * (y1 - B.y)) / ((1 + g.slow) * Math.max(3, v1.y)), 0.06, 0.13);
        }
        const n = Math.round(T * HZ);
        T = n * DT;
        const vy = v1.y,
          at = i => {
            const t = i * DT;
            return this.onTrunk(A, t, herm1(B.y, g.slow * vy, y1, vy, T, i / n));
          },
          off = sub(B, at(0)),
          side = mul(A.out, dot(off, A.out)),
          end = sub(at(n), at(n - 1)),
          P = [];
        // 太ももから胴へは、なめらかに移る。最後は、飛んでいく向きへ体を離れる
        for (let i = 0; i <= n; i++) {
          const w = smooth(i / (0.45 * n)),
            z = Math.max(0, i * DT - T + 0.035),
            p = add(at(i), mix(off, side, w));
          p.x += ((v1.x - end.x * HZ) * z * z) / 0.07;
          p.z += ((v1.z - end.z * HZ) * z * z) / 0.07;
          P.push(p);
        }
        const v = A.launch(P[n]);
        ball.ride = { P, v, w: mul(cross(A.f, UP), (0.55 * vy) / R) };
        ball.ri = 0;
        ball.v = mul(sub(P[1], P[0]), HZ);
        ball.w = mul(cross(A.f, UP), len(sub(P[n], P[0])) / T / R);
      }
    }
  );
})();
