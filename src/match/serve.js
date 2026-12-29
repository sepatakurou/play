// サーブとフェイントサーブ
(() => {
  'use strict';
  const { addMethods, Match } = Takraw;
  const { R, CL, CW, SERVE_X, netTop } = Takraw; // core/constants.js
  const { V, add, UP, rightOf, clamp, lerp, smooth } = Takraw; // core/math.js
  const { solveTo, arcTime } = Takraw; // core/ball.js
  const { DZONE } = Takraw; // match/settings.js

  addMethods(
    Match,
    class {
      // フェイントサーブの落ちる所：緑で離せば、引くほどネットの近く、引かないと奥へ浮く。緑を過ぎたら必ずエンドラインの外まで飛ぶ
      dinkSpot(o) {
        const p = o.power,
          b = clamp(-(o.ax || 0) / 0.75, 0, 1),
          over = clamp((p - DZONE.hi) / (1 - DZONE.hi), 0, 1),
          x =
            p > DZONE.hi ? CL + 0.55 + over * 0.9 : lerp(3.3, 1.12, smooth(b)) + Math.max(0, o.ax || 0) * 1.6,
          z = (o.az || 0) * 2;
        return { x, z, out: x > CL + R || Math.abs(z) > CW + R, short: x < 1.75 };
      }

      // フェイントサーブの軌道：ネットの上を、いちばん低い山なりで越える
      dinkOver(B, v, hum, L, e, mis) {
        const sd = B.x > 0 ? 1 : -1;
        let q,
          p = v.power;
        if (hum) q = this.dinkSpot(v);
        else {
          const er = this.drill === 'recv' ? 0.35 : L.err;
          q = {
            x: clamp(1.25 + e[0] * er * 0.7, 0.85, 2.8),
            z: clamp(v.az * 1.5 + e[1] * er * 0.6, -2.5, 2.5),
          };
          p = this.drill !== 'recv' && mis[0] < 0.06 + 0.16 * L.err ? DZONE.lo * mis[1] : 0.5;
        }

        // ため不足：緑の手前で離したら、必ずネットにかかる
        if (p < DZONE.lo) {
          const u = (DZONE.lo - p) / DZONE.lo,
            y = netTop(0) + lerp(-0.07, -0.42, u),
            z = B.z + (q.z - B.z) * 0.8;
          return solveTo(B, V(0, y, z), 0.8);
        }
        const to = V(-sd * q.x, R, q.z);
        let T = arcTime(B.y, R, B.y + (q.out ? 1.3 : 0.2)),
          w = solveTo(B, to, T);
        for (let i = 0; i < 40 && this.overNet(B, w) < netTop(0) + R + 0.17; i++) {
          T += 0.025;
          w = solveTo(B, to, T);
        }
        return w;
      }

      // 選手だけのサーブは、打つ高さも変わる
      serveSpot() {
        const sd = this.server ? 1 : -1,
          f = V(-sd, 0, 0),
          out = rightOf(f),
          c = V(sd * SERVE_X, 0, -0.1),
          X = this.srv && this.srv.sty('sv'),
          a = X ? X.at : [0.54, 0.18, 1.93];
        return add(add(add(c, f, a[0]), out, a[1]), UP, X && X.fy && this.sv && this.sv.feint ? X.fy : a[2]);
      }

      startServe(power, ax, az, feint) {
        if (this.phase !== 'hold') return;
        this.phase = 'throw';
        this.t = 0;
        this.sv = { power, ax, az, feint: !!feint };
      }

      judgeTiming(q) {
        const Q = this.qt;
        Q.at = q;
        Q.res = q < Q.lo ? 'early' : q <= Q.hi ? 'good' : q <= Q.hi + 0.14 ? 'late' : 'none';
        this.events.push({ t: 'timing', res: Q.res });
        return Q.res;
      }
    }
  );
})();
