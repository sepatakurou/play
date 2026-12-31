// 球を送る先：トス・アタック・フェイントのねらいと強さ
(() => {
  'use strict';
  const { addMethods, Match } = Takraw;
  const { HZ, DT, G, R, CL, CW, netTop } = Takraw; // core/constants.js
  const { V, sub, hlen, len, yawOf, clamp, lerp, smooth, wrap } = Takraw; // core/math.js
  const { ballStep, solveTo, arcTime, solveOver } = Takraw; // core/ball.js
  const { SPK } = Takraw; // motion/form-attack.js
  const { LOWT, LUCK, RAD, TOPW, FILL, AZONE, DIG, EARLY } = Takraw; // match/settings.js
  const { HIT } = Takraw; // match/strike.js

  // はじかずに当てただけのアタックの速さ（ふつうの何倍か。match/flick.js）
  const SOFT = 0.7;

  addMethods(
    Match,
    class {
      // 打球のねらい。人が操作しているときは矢印で決まる
      target(p, T, N) {
        const s = p.side,
          sd = s,
          L = this.lvl(s > 0 ? 1 : 0),
          hum = !N.auto,
          e =
            (hum
              ? N.ac !== undefined && T.n === 0
                ? lerp(0.07, 0.3, N.ac)
                : this.arm
                  ? 0.16
                  : 0.34
              : L.err * 0.55 * (T.n ? 1 : 1 + 3 * this.heavy())) * (T.n < 2 ? 1 - 0.45 * p.ab.rec : 1),
          st = hum ? (this.arm && this.arm.st) || this.stick : V(),
          g = () => this.gauss() * e;
        N.g = N.g || [g(), g(), g()];
        const [g1, g2, g3] = N.g,
          kind = N.do;
        const u = (kind === 'pass' && N.u) || 0;
        // 早く振った：足の端に当たって、味方のいないほうの横へ飛ぶ。早いほど低く遠くへ（そのまま相手コートへは返らない）
        if (u > 0.02) {
          const early = Math.min(1, u * EARLY.rate),
            mates = this.team[s > 0 ? 1 : 0].filter(q => q !== p),
            free = o => Math.min(...mates.map(q => Math.abs(p.p.z + o * EARLY.side - q.p.z))),
            w = EARLY.side * early * (free(1) + (N.vary - 0.5) * 0.4 > free(-1) ? 1 : -1);
          return {
            to: V(
              sd * lerp(N.self ? clamp(Math.abs(p.p.x) - 0.7, 1.7, 4.2) : 1.9, EARLY.x, early) + g1 * 0.4,
              lerp(0.8, R, early),
              clamp(p.p.z * lerp(0.85, 0.6, early) + st.z * 0.9 + g2 * 0.7, -2.4, 2.4) + w
            ),
            apex: lerp(3.1, EARLY.apex, early),
          };
        }

        // 遅れて低い所で拾った：低く、横へそれる
        if (u < -0.02) {
          const w = -u,
            q = this.setter && !N.self && p !== this.setter ? this.setter.p.z * 0.6 : p.p.z,
            z = p.p.z + (Math.sign(p.p.z - q) || Math.sign(p.p.z) || 1) * 2.7 * w;
          return {
            to: V(sd * clamp(Math.abs(p.p.x) - lerp(1.2, -0.3, w), 1.2, 6.5), 0.6, lerp(q, z, w) + g2 * 0.5),
            apex: lerp(2.8, 1.3, w),
          };
        }

        // 自分へ：少し前へ上げて、続けて自分で触る
        if (kind === 'pass' && (N.self || p === this.setter))
          return {
            to: V(
              sd * clamp(Math.abs(p.p.x) - 0.7, 1.7, 4.2),
              0.88,
              clamp(
                (N.self ? p.p.z * 0.85 : this.aside(s > 0 ? 1 : 0, p.p.z * 0.85, 1.2)) +
                  st.z * 0.9 +
                  g2 * 0.7,
                -2.4,
                2.4
              )
            ),
            apex: 3.2 + g3 * 0.4,
          };
        if (kind === 'pass') {
          const q = this.setter ? this.aside(s > 0 ? 1 : 0, clamp(this.setter.p.z * 0.6, -1.2, 1.2)) : 0,
            hard = Math.min(1, len(this.ball.v) / 18) + (N.slop ? 0.55 : 0);
          return {
            to: V(
              sd * clamp(this.behind(s > 0 ? 1 : 0, 1.9) + g1 * (0.6 + hard * 2.6), 0.75, 4.2),
              0.78,
              q + st.z * 0.9 + g2 * (0.8 + hard * 2.8)
            ),
            apex: 3.1 + g3 * 0.5,
          };
        }
        if (kind === 'toss' && N.c && LOWT[N.c.type]) {
          // もも・頭のトス：味方の足もとへ低く上がるだけ。次はインサイドで返す
          const q = N.self ? p : this.hitter,
            z0 = p.p.z,
            z1 = N.self ? z0 : q ? q.p.z : 0,
            hi = N.mis[0] < LUCK,
            y0 = N.c.B.y,
            r = V(
              sd *
                (N.self
                  ? clamp(Math.abs(p.p.x) - 0.5, 1.7, 4.2)
                  : clamp(lerp(Math.abs(p.p.x), q ? Math.abs(q.p.x) : 2, 0.7), 1.7, 3.2)),
              0,
              lerp(z0, z1, 0.75)
            );
          return hi
            ? {
                to: V(
                  sd * clamp(1.3 + g1 * 0.3, 0.95, 1.7),
                  2.0,
                  clamp(z1 + (N.toff < 0 ? -0.55 : 0.55), -2.3, 2.3)
                ),
                apex: 3.0 + g3 * 0.2,
              }
            : {
                to: V(r.x + g1 * 0.4, 0.8, clamp(r.z + st.z * 0.5 + g2 * 0.5, -2.4, 2.4)),
                apex: y0 + (N.c.type === 'head' ? 0.5 : 0.85) + g3 * 0.2,
              };
        }
        if (kind === 'toss' && this.quickToss(N)) return this.quickSpot(p, N, st, N.wb);
        if (kind === 'toss') {
          // アタッカーの左右へ、近いトスから走りこむトスまで散らす。ネットに背を向けて上げるほど、ねらいからずれる
          const q = N.self ? p : this.hitter,
            hz = N.self ? p.p.z : q ? (q.apr ? q.apr.hz : q.goal ? q.goal.z : q.p.z) : 0,
            of =
              Math.abs(st.z) > 0.3
                ? st.z * 1.5
                : hum
                  ? clamp(N.toff, -1, 1) *
                    Math.max(1, Math.min(Math.abs(N.toff), lerp(1.1, 2.75, this.high() / 0.4)))
                  : N.self
                    ? clamp(N.toff, -1.3, 1.3)
                    : N.toff,
            h = hz + (Math.abs(hz + of) > 2.3 && Math.abs(st.z) <= 0.3 ? -of : of),
            bk =
              N.c && N.c.yawC != null
                ? smooth((Math.abs(wrap(N.c.yawC - yawOf(V(-sd, 0, 0)))) - 0.9) / 1.6)
                : 0,
            w = N.wb;
          return {
            to: V(
              sd * clamp(1.12 + g1 * 0.35 + bk * w[2] * 0.42, 0.85 - 0.08 * bk, 1.7 + 0.45 * bk),
              2.24,
              clamp(h + g2 * 0.4 + bk * w[3] * 0.6, -2.45, 2.45)
            ),
            apex:
              (hum ? lerp(N.self ? 3.6 : 3.2, 5.6, this.high()) : N.self ? 4.6 : 4.25) +
              g3 * 0.3 +
              bk * w[0] * 0.25,
          };
        }
        const o = this.team[s > 0 ? 0 : 1];
        let ax, az;
        if (hum) {
          ax = st.x;
          az = st.z;
        } else {
          let bz = 0,
            bd = -1;
          for (let i = 0; i < 4; i++) {
            const z = N.aim[1] * 0.3 + (i - 1.5) * 1.5,
              d = Math.min(...o.map(q => Math.hypot(q.p.x + s * 4.2, q.p.z - z))) + ((i * 7 + 3) % 5) * 0.12;
            if (d > bd) {
              bd = d;
              bz = z;
            }
          }
          az = bz / 2.5;
          ax = N.aim[0] * 0.7;
          if (N.dodge && this.blk && this.blk.p.side !== s) {
            const zb = this.blk.at ?? this.blk.p.p.z;
            az = clamp((zb + (zb > 0 ? -2.3 : 2.3)) / 2.5, -0.95, 0.95);
          }
          if (this.drill === 'block') {
            az = clamp((N.c ? N.c.B.z : p.p.z) / 2.5, -0.95, 0.95);
            ax = 0;
          }
        }

        // ブロックのすぐ後ろへ落とす
        if (kind === 'feint') {
          const q = this.wall(s),
            z0 = q ? q.p.z : N.c ? N.c.B.z : p.p.z;
          return {
            to: V(
              -sd * (1.45 + (hum ? Math.max(0, ax) * 0.8 : 0.15 * N.aim[0]) + g1 * 0.35),
              R,
              clamp(z0 + (hum ? st.z * 1.1 : N.aim[1] * 0.4) + g2 * 0.4, -2.75, 2.75)
            ),
            apex: 0,
            wall: q,
          };
        }
        if (kind === 'back') return { to: V(-sd * (4.9 + ax * 1.1 + g1), R, az * 2.1 + g2), apex: 3.6 };
        if (hum) {
          const a = this.arm || {},
            pw = N.plain ? 0.55 : this.pow(),
            q = this.aimSpot({ pow: pw, ax: a.ax, az: a.az }, this.zone());
          return {
            to: V(-sd * q.x, R, q.z),
            speed:
              (15.5 + 8.5 * (a.q ? 0.5 : pw)) *
              (a.soft ? SOFT : 1) *
              p.ab.atk *
              (N.c && SPK[N.c.type] ? SPK[N.c.type].speed : 1),
          };
        }

        // attack
        return {
          to: V(-sd * (4.5 + ax * 1.7 + g1 * 1.2), R, az * 2.5 + g2 * 1.1),
          speed:
            L.spike * (0.88 + 0.24 * N.style) * p.ab.atk * (N.c && SPK[N.c.type] ? SPK[N.c.type].speed : 1),
        };
      }

      pow() {
        const a = this.arm;
        return !a ? 0.5 : a.held && a.key === 'K' && !a.q ? HIT.form : a.pow;
      }

      // 打つ力（0〜1）のうち、コートに入る範囲。速攻だけは、ゲージの緑がそのまま範囲になる
      zone() {
        const Q = this.quickGauge();
        return Q ? { lo: Q.lo, hi: Q.hi } : AZONE;
      }

      // アタックの緑の幅（秒）。ネットから近すぎ・遠すぎるトスや、走りこんで打つとき、低すぎ・高すぎるトスでは狭くなる
      greenTime(N) {
        const c = N.c,
          q = SPK[c.type]
            ? clamp(
                0.6 * clamp(Math.abs(Math.abs(c.B.x) - 1.12) / 0.6, 0, 1.4) +
                  0.35 * clamp((N.D || 0) / 2.2, 0, 1),
                0,
                1
              )
            : 0;
        return Math.max(0.14, (0.48 - 0.26 * q) * this.topWide()) * FILL;
      }

      // トスの高さによる、緑の幅の倍率：高いほど広く、高すぎると狭い
      topWide() {
        const y = this.topY;
        if (y === null) return 1;
        const i = TOPW.findIndex(p => y < p[0]);
        if (i < 0) return TOPW[TOPW.length - 1][1];
        if (!i) return TOPW[0][1];
        const [a, b] = [TOPW[i - 1], TOPW[i]];
        return lerp(a[1], b[1], (y - a[0]) / (b[0] - a[0]));
      }

      // いまの押し方で落ちる所（ネットからの距離と横の位置）
      aimSpot(o, z, srv) {
        const p = o ? (o.power ?? o.pow) : 0.5,
          ax = (o && o.ax) || 0,
          az = (o && o.az) || 0,
          d = srv ? Math.max(4.7 + ax * 1.4, Math.min(6.1, 4.7 + ax * 1.4 + this.deep(o))) : 4.5 + ax * 1.7,
          v = clamp((p - z.hi) / (1 - z.hi), 0, 1),
          x = d + (7.05 - d) * Math.min(1, v / 0.2) + Math.max(0, v - 0.2) * 2.2;
        return { x, z: az * 2.5, out: x > CL + R || Math.abs(az * 2.5) > CW + R };
      }

      // ため不足：わずかに足りなければ白帯をかすめ（ネットイン）、もっと足りなければネットにかかる。速攻は、少しでも早ければ必ずネット
      low(B, v, p, z) {
        if (p >= z.lo) return v;
        const u = (z.lo - p) / z.lo,
          h = this.overNet(B, v) - netTop(B.z + v.z * Math.abs(B.x / v.x)),
          to = this.quickGauge()
            ? lerp(-0.07, -0.35, u)
            : u < 0.22
              ? lerp(R, R * 0.3, u / 0.22)
              : lerp(-0.02, -0.35, (u - 0.22) / 0.78);
        return h > to ? this.wob(v, Math.atan2(to - h, Math.abs(B.x)), 0) : v;
      }

      // トスの高さ 0〜1：ボタンを押している長さで決まる。押さなければ普通の高さ
      high() {
        return this.arm ? clamp((this.arm.h - 0.07) / 0.55, 0, 1) : 0.44;
      }

      // いまブロックに跳んでいる相手
      wall(s) {
        const q = this.blk && this.blk.p;
        return q && q.side !== s && q.act && q.act.type === 'block' ? q : null;
      }

      // ブロックした人の体の上端と、その真上を通るボールの下端との間（最小値）
      overWall(B, v, q, kc) {
        const A = q.act,
          b = { p: { ...B }, v: { ...v } },
          s = Math.sign(B.x);
        let lo = 9;
        for (let n = 1; n < 400 && b.p.x * -s < 0.62; n++) {
          ballStep(b, true);
          if (b.p.x * -s < 0.15) continue;
          const t = (kc + n - A.kj) * DT,
            y = t < 0 ? 1.0 : Math.max(0.92, A.y0 + A.vy * t - (G * t * t) / 2);
          lo = Math.min(lo, b.p.y - R - y - 0.77);
        }
        return lo;
      }

      // 跳んだあとでも、当たる直前まではフェイントに切り替えられる
      toFeint(p, N) {
        const A = p.act;
        if (!A || !A.K || A.done || A.feint || A.meta.kind !== 'attack' || this.k > A.kc - 0.06 * HZ)
          return false;
        A.vfake = A.vread || A.vout;
        A.feint = true;
        A.fk = this.k;
        A.sa0 = { a: A.spec.a, u: A.spec.u };
        A.meta = { ...A.meta, kind: 'feint', name: 'フェイント' };
        A.launch = this.launcher(p, N, 'feint', A.kc);
        A.vout = A.launch(A.B);
        A.spec = p.spec(A.type, A, A.B, A.vout);
        A.kb = Math.min(Math.max(this.k, A.kc - Math.round(0.09 * HZ)), A.kc - 12);
        A.pb = null;
        return true;
      }

      launcher(p, N, kind, kc) {
        N.do = kind;
        return B => {
          const q = this.target(p, this.touch, N);
          // 太ももから体の上を転がした球は、低めに浮く
          if (N.lap && !(Math.abs(N.u) > 0.02))
            q.apex = Math.min(q.apex, DIG.apex + 0.16 * hlen(sub(q.to, B)));
          if (kind === 'feint') {
            let T = arcTime(B.y, R, B.y + 0.06),
              v = solveTo(B, q.to, T);
            for (let i = 0; i < 24; i++) {
              if (
                this.overNet(B, v) > netTop(0) + R + 0.2 &&
                (!q.wall || this.overWall(B, v, q.wall, kc) > 0.06)
              )
                break;
              T += 0.025;
              v = solveTo(B, q.to, T);
            }
            return v;
          }
          if (q.speed && !N.auto)
            return N.plain
              ? solveOver(B, q.to, q.speed, 0.045)
              : this.low(B, solveOver(B, q.to, q.speed, 0.045), this.pow(), this.zone());
          if (q.speed) {
            const w = this.shaky(N),
              g = N.wb;
            return this.slip(
              B,
              this.wob(solveOver(B, q.to, q.speed, 0.05), g[0] * RAD * 1.6, g[1] * RAD * 2.4),
              w,
              N.mis
            );
          }
          let T = arcTime(B.y, q.to.y, Math.max(q.apex, B.y + 0.5)),
            v = solveTo(B, q.to, T);
          if (q.to.x * B.x < 0)
            for (let i = 0; i < 12; i++) {
              const h = this.overNet(B, v);
              if (h > netTop(0) + R + 0.12) break;
              T += 0.06;
              v = solveTo(B, q.to, T);
            }
          return v;
        };
      }

      // 確率 p のミス：低く出てネットにかける（白帯をかすめればネットイン）、上へ抜けて奥へ、横へ流れてサイドへ
      slip(B, v, p, m, srv) {
        if (m[0] >= p) return v;
        const c = m[1],
          q = m[2],
          net = srv ? 0.6 : 0.45;
        if (c < net) {
          const z = B.z + v.z * Math.abs(B.x / v.x),
            h = this.overNet(B, v) - netTop(z),
            to = srv ? lerp(-0.075, 0.078, q) : lerp(-0.3, 0.05, q);
          return h > to ? this.wob(v, Math.atan2(to - h, Math.abs(B.x)), 0) : v;
        }
        if (c < net + (1 - net) * 0.55) return this.wob(v, RAD * (srv ? lerp(6, 12, q) : lerp(9, 15, q)), 0);
        const s = Math.sign(v.z || q - 0.5) * Math.sign(-B.x),
          w = RAD * (srv ? lerp(7, 13, q) : lerp(13, 24, q));
        return this.wob(v, RAD, s * w);
      }

      // アタックをミスする確率：無理な体勢、ネットから近すぎ・遠すぎるトス、強く打つほど上がる
      shaky(N) {
        const c = N.c,
          L = this.lvl(N.side),
          far = c ? clamp(Math.abs(Math.abs(c.B.x) - 1.12) / 0.6, 0, 1.4) : 0,
          run = clamp((N.D || 0) / 2.2, 0, 1),
          hard = c && c.slack != null ? clamp(1 - c.slack / 0.6, 0, 1) : 0;
        return (0.05 + 0.13 * L.err) * (0.75 + 0.9 * far + 0.3 * run + 0.5 * hard);
      }

      overNet(B, v, dip = 0) {
        const b = { p: { ...B }, v: { ...v }, dip },
          s = Math.sign(B.x);
        let n = 0;
        while (b.p.x * s > 0 && n++ < 600) ballStep(b, true);
        return b.p.y;
      }
    }
  );
})();
