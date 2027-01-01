// 立ったままの技：腰と足を、動きの表どおりに運ぶ
(() => {
  'use strict';
  const { addMethods, Player } = Takraw;
  const { HZ, DT, FR, HEEL, TOE, AX, ANK, REACH, FULL, HIPW } = Takraw; // core/constants.js
  const { V, add, sub, mul, len, hlen, norm, mix, perp, UP, flat, dirOf, yawOf, clamp } = Takraw; // core/math.js
  const { lerp, smooth, wrap, herm1, herm, keyAt, inWay, qdot, quatOf, frameOf } = Takraw; // core/math.js
  const { capAt } = Takraw; // motion/touch.js
  const { turnMix } = Takraw; // motion/turn.js
  const { DRAG } = Takraw; // motion/gait.js

  // 技に入るときに、体を回す速さの目安（ラジアン/秒）
  const SPIN = 11;

  addMethods(
    Player,
    class {
      // 地上の動き：お手本の形を、このコートの向きと時刻へ移す
      groundKeys(A, pre) {
        const G = A.G,
          W = v => inWay(A.wf, v);
        A.ori = G.O.map(([t, u, f]) => {
          const a = norm(W(u));
          return [t, quatOf(a, perp(W(f), a))];
        });
        for (let i = 1; i < A.ori.length; i++)
          if (qdot(A.ori[i][1], A.ori[i - 1][1]) < 0) A.ori[i][1] = A.ori[i][1].map(e => -e);
        A.dYaw = wrap(yawOf(flat(W(G.O[0][2]))) - this.yaw);
        A.arms = A.foot ? [G.A, G.B] : [G.B, G.A];
        const q = G.P[0][1],
          T = (A.kc - A.k0) * DT,
          d = sub(this.p, add(add(A.rootC, A.out, q[0]), A.f, q[1]));
        A.off = { d: flat(d), v: flat(this.v), T, u: mul(flat(d), -0.22 / T) };
        // w1 = 立った姿勢から技の形へ移る長さ。大きく向きを変えるときは、長くとって体を急に回さない
        A.w1 = Math.max(
          12,
          Math.min(Math.round(G.mix * HZ), Math.round((A.kc - A.kw) * 0.75)),
          Math.min(Math.round(((Math.abs(A.dYaw) * 1.5) / SPIN) * HZ), Math.round((A.kc - A.kw) * 0.86))
        );
        A.kp =
          A.kw +
          Math.round(
            Math.min(
              Math.max(0.13, hlen(sub(A.plant, this.feet[1 - A.foot].pos)) / 7) * HZ,
              (A.kc - A.kw) * 0.62
            )
          );

        // 構え（ready）からサーブへは、同じ形のまま続ける。フェイントは、構えの形からなめらかに移る
        if (A.ready) {
          A.kw = this.k;
          A.w1 = Math.round(0.45 * HZ);
          A.kp = A.kw + Math.round(0.24 * HZ);
          A.ke = A.kc;
          Object.assign(A.off, { T: 0.45, u: V() });
        } else if (pre && (pre.G === G || pre.G === G.like) && this.k - pre.kw >= pre.w1) {
          A.kw = Math.min(A.kw, A.k0 - Math.ceil(A.w1));
          A.keep = true;
        } else if (pre) {
          A.pa = pre.arms.map(K => inWay(pre.wf, V(...keyAt(K, -9))));
          A.pq = keyAt(pre.ori, -9);
          A.pS = inWay(pre.wf, V(...keyAt(pre.G.S, -9)));
        }
      }

      gbend(A, k) {
        return keyAt(A.G.C, (k - A.kc) * DT)[0] * smooth((k - A.kw) / A.w1);
      }

      gkey(K, k) {
        return inWay(this.act.wf, V(...keyAt(K, (k - this.act.kc) * DT)));
      }

      // 構えから続けて打つとき、投げのぶれで打つ所がずれた分を、少しずつなくす（fit = [そのまま待つ秒, なくすまでの秒]）
      fitIn(A, k) {
        return 1 - smooth(((k - A.k0) * DT - A.G.fit[0]) / A.G.fit[1]);
      }

      // 腰の位置と体の向き
      groundMove(A, k) {
        const G = A.G,
          t = (k - A.kc) * DT,
          o = A.off,
          q = keyAt(G.P, t),
          T = o.T,
          s = clamp(((k - A.k0) * DT) / T, 0, 1),
          d = t <= 0 ? herm(o.d, o.v, V(), o.u, T, s) : mul(o.u, 0.06 * (1 - Math.exp(-t / 0.06))),
          n = add(add(add(A.rootC, A.out, q[0]), A.f, q[1]), flat(d));
        this.v = mul(sub(n, this.p), HZ);
        this.p = n;
        const yb = A.yaw0 + herm1(0, A.yr0, A.dYaw, 0, T, s);
        let y = yb;
        if (k >= A.kw) {
          const w = smooth((k - A.kw) / A.w1),
            qk = keyAt(A.ori, t);
          let F = frameOf(qk);
          if (w < 1)
            F = A.pq
              ? frameOf(A.pq.map((e, i) => e * (qdot(A.pq, qk) < 0 ? -1 : 1) * (1 - w) + qk[i] * w))
              : turnMix(A, yb, qk, w);
          this.fr = F;
          y = this.yaw + wrap(yawOf(flat(F.f)) - this.yaw);
          if (A.pj === undefined) A.pj = this.pelY;
          const yk = A.py + keyAt(G.Y, t)[0],
            S = this.feet[1 - A.foot];
          let h = lerp(A.pj, yk, smooth((k - A.kw) / A.w1));
          if (A.keep && G.fit) h += (A.dh ??= A.pj - h) * this.fitIn(A, k);
          // 専用の構えからのフェイント：軸足が床から浮かない高さに腰を保つ
          if (A.pq && t <= 0) {
            const c = capAt(add(this.p, F.r, S.sg * HIPW), A.plant) - F.r.y * S.sg * HIPW - 0.015;
            if (h > c) h -= (h - c) * smooth((k - A.kw) / (A.kp - A.kw)) * (1 - smooth((t + 0.12) / 0.1));
          }
          // 軸足が床を離れても、腰を急に上げない
          if (S.hold && S.plant && t > 0) {
            const h0 = h;
            h = Math.min(h, capAt(add(this.p, F.r, S.sg * HIPW), S.plant) - F.r.y * S.sg * HIPW + 0.1);
            if (G.lift && t < G.lift.t[0]) A.cp = h - h0;
          } else if (A.cp && t > 0)
            h += A.cp * (1 - smooth((t - (G.trail ? G.trail.t : G.lift.t[0])) / 0.25));
          this.pelV = (h - this.pelY) * HZ;
          this.pelY = h;
        }
        this.yawR = (y - this.yaw) * HZ;
        this.yaw = y;
      }

      // 足の向きを、すねの向きとひざの皿の向きから決める。p = すねの延長から、つま先が起きている角度（小さいほど甲が伸びる）
      footOf(F, p, kn) {
        const s = kn ? norm(sub(kn, F.pos)) : this.shinDir(F),
          kd = perp(F.kd || F.pole || this.fr.f, s),
          c = Math.cos(p),
          n = Math.sin(p);
        return [add(mul(s, -c), kd, n), add(mul(kd, c), s, n)];
      }

      // つま先もかかとも床にもぐらせない
      offFloor(F) {
        F.pos.y = Math.max(F.pos.y, FR + AX * F.u.y - Math.min(HEEL * F.a.y, TOE * F.a.y));
      }

      // 選手だけのサーブ：床を離れた足を、お手本の道すじ（丸の中の打つ所が原点。[蹴り足の側, 足首の高さ, ネットへ]）で運び、最後は床に着けて残す
      stepTo(F, A, q, t, k) {
        // hl = つま先から着く角度
        const L = ((A.st ||= [])[F.i] ||= { p: { ...F.pos }, a: F.a, u: F.u, pl: F.pl || A.f, y: F.pos.y }),
          at = v => add(add(add(A.rootC, A.out, v[0]), A.f, v[2]), UP, v[1]),
          T1 = q.t[1],
          hl = q.hl || 0;
        if (t >= T1) {
          if (!F.hold) {
            const e = at(q.K[q.K.length - 1][1]);
            F.pos = V(e.x, ANK, e.z);
            F.a = norm(flat(this.gkey(q.T, k)));
            F.u = { ...UP };
            this.land(F);
            F.st = 'kick';
            F.hold = true;
          }
          F.heel = hl * (1 - smooth((t - T1) / 0.2));
          F.pole = add(add(mul(F.a, 0.8), this.fr.f, 0.4), UP, 0.1);
          return;
        }
        const w = smooth((t - q.t[0]) / (q.b || 0.09)),
          z = smooth((t - T1 + 0.09) / 0.09),
          p = mix(L.p, at(keyAt(q.K, t)), w),
          c1 = Math.cos(hl),
          s1 = Math.sin(hl);
        p.y = Math.max(ANK, lerp(p.y, ANK + TOE * s1 - AX * (1 - c1), z));
        // つま先から着く形の足首の位置へ、着く前に合わせる
        {
          const o = mul(norm(flat(this.gkey(q.T, k))), z * (TOE * (1 - c1) + AX * s1));
          p.x += o.x;
          p.z += o.z;
        }
        F.hold = false;
        F.tc = null;
        F.heel = 0;
        F.pos = p;
        const [fa, fu] = this.footOf(F, q.pf || 0.7),
          a = norm(
            mix(mix(L.a, fa, w), add(mul(norm(flat(this.gkey(q.T, k))), Math.cos(hl)), UP, -Math.sin(hl)), z)
          );
        F.a = norm(mix(F.a, a, 0.35));
        F.u = perp(mix(F.u, mix(mix(L.u, fu, w), UP, z), 0.35), F.a);
        this.offFloor(F);
        F.fp = [q.pf || 0.7, w * (1 - z)];
        // 着く前に、ひざの向きを着いた後の向きへ寄せておく
        F.pole = norm(
          mix(
            mix(L.pl, this.gkey(q.Q, k), w),
            norm(add(add(mul(norm(flat(this.gkey(q.T, k))), 0.8), this.fr.f, 0.4), UP, 0.1)),
            smooth((t - T1 + 0.2) / 0.2)
          )
        );
      }

      groundFoot(F, A, Q, k, kick) {
        const G = A.G,
          t = (k - A.kc) * DT,
          S = A.spec,
          B = this.fr,
          c0 = V(this.p.x, this.pelY, this.p.z),
          w = smooth((k - A.kw) / A.w1);
        {
          const q = kick ? G.go : G.lift;
          if (q && q.K && t >= q.t[0]) return this.stepTo(F, A, q, t, k);
        }

        // 軸足：置いたら、つま先を中心に回る
        if (!kick) {
          // 前へ倒れる体に引かれて、軸足は床を離れて後ろへ流れる
          const R = G.trail;
          if (R && t >= R.t && t < G.lift.t[1]) {
            const q = G.lift,
              L = (A.lf ||= { p: { ...F.pos }, a: F.a, u: F.u }),
              w1 = smooth((t - R.t) / 0.14),
              z = smooth((t - q.t[0]) / (q.t[1] - q.t[0])),
              hp = add(c0, B.r, F.sg * HIPW),
              to = add(add(add(A.rootC, A.out, q.to[0]), A.f, q.to[1]), UP, ANK),
              d = dirOf(yawOf(A.f) - 0.12 * A.sg);
            let p = mix(L.p, add(c0, this.gkey(R.L, k)), w1);
            p = mix(p, to, z);
            p.y = Math.max(p.y, ANK + 0.04 * (1 - z));
            // つま先は後ろへ流す
            const up = norm(sub(hp, p)),
              bk = norm(add(mul(up, -0.75), UP, -0.35));
            F.hold = false;
            F.tc = null;
            F.pos = p;
            F.a = norm(mix(mix(L.a, bk, w1), d, z));
            F.u = perp(mix(mix(L.u, add(up, B.f, 0.4), w1), UP, z), F.a);
            F.heel = 0;
            F.pole = mix(add(B.f, UP, 0.1), A.f, z);
            return;
          }

          // 前へ流れた体を追って、軸足も一歩前へ出す
          if (G.lift && t >= G.lift.t[0]) {
            const q = G.lift,
              e = clamp((t - q.t[0]) / (q.t[1] - q.t[0]), 0, 1),
              z = smooth(e),
              L = (A.lf ||= { p: { ...F.pos }, a: F.a, u: F.u }),
              to = add(add(add(A.rootC, A.out, q.to[0]), A.f, q.to[1]), UP, ANK),
              d = dirOf(yawOf(A.f) - 0.12 * A.sg);
            if (e < 1) {
              F.hold = false;
              F.pos = mix(L.p, to, z);
              F.pos.y += 0.09 * Math.sin(Math.PI * e);
              F.a = norm(mix(L.a, d, z));
              F.u = perp(mix(L.u, UP, z), F.a);
              F.tc = null;
            } else if (!F.hold) {
              F.pos = to;
              F.a = d;
              F.u = { ...UP };
              this.land(F);
              F.st = 'kick';
              F.hold = true;
            }
            F.heel = 0;
            F.pole = add(B.f, UP, 0.1);
            return;
          }
          const y = yawOf(A.f) + keyAt(G.sy, t)[0] * A.sg,
            a = dirOf(y);
          if (!F.hold) {
            const s = clamp((k - A.kw) / (A.kp - A.kw), 0, 1),
              e = smooth(s);
            F.pos = mix(Q.p, A.plant, e);
            F.pos.y =
              ANK +
              (Q.p.y - ANK) * (1 - e) +
              Math.min(0.12, 0.02 + hlen(sub(A.plant, Q.p)) * 0.13) * Math.sin(Math.PI * s);
            F.a = norm(mix(Q.a, a, e));
            F.u = perp(mix(Q.u, UP, e), F.a);
            if (s >= 1) {
              F.pos = { ...A.plant };
              F.a = a;
              F.u = { ...UP };
              this.land(F);
              F.st = 'kick';
              F.hold = true;
            }
          }
          if (F.hold) {
            if (!F.tc) F.tc = add(F.plant, dirOf(F.ay), 0.09);
            F.ay = F.ay + clamp(wrap(y - F.ay), -9 * DT, 9 * DT);
            F.plant = add(F.tc, dirOf(F.ay), -0.09);
            F.pos = { ...F.plant };
            F.a = dirOf(F.ay);
            F.u = { ...UP };
          }
          F.heel = G.hl ? keyAt(G.hl, t)[0] : 0;
          F.pole = add(add(mul(dirOf(F.hold ? F.ay : y), 0.8), B.f, 0.4), UP, 0.1);
          return;
        }

        // 振り抜いた足が床に着いたら、その場に残す
        if (G.down && t >= G.down) {
          if (!F.hold) {
            F.pos.y = ANK;
            F.a = norm(flat(F.a));
            F.u = { ...UP };
            this.land(F);
            F.st = 'kick';
            F.hold = true;
          }
          F.pole = G.trail
            ? add(A.f, A.out, 0.12)
            : G.pr
              ? add(add(A.f, A.out, 0.45), UP, 0.35)
              : add(B.f, UP, 0.1);
          return;
        }
        const e = sub(S.ank, add(add(A.rootC, UP, A.py), this.gkey(G.K, A.kc))),
          b = t <= 0 ? smooth(1 + t / 0.17) : 1 - smooth(t / 0.2);
        let pos = add(add(c0, this.gkey(G.K, k)), e, b);
        if (w < 1) {
          const l = hlen(sub(pos, Q.p));
          pos = mix(add(Q.p, Q.v, Math.min(0.04, (k - A.kw) * DT * 0.6)), pos, w);
          pos.y += Math.min(0.06, l * 0.2) * Math.sin(Math.PI * w);
          // 構えに入る足は、軸足の後ろを回す
          if (A.ready) pos = add(pos, A.f, -0.2 * Math.sin(Math.PI * w));
        }
        if (G.down) {
          const q = smooth((t - G.down + 0.12) / 0.12);
          pos.y = lerp(pos.y, ANK, q);
        }
        let tp = 0,
          ta = null,
          tu = null;
        // つま先を床の1点に着けたまま、かかとだけ上げ下げする
        if (G.tap) {
          const q = Array.isArray(G.tap)
            ? G.tap.find(e => t < e.t[1] + 0.05) || G.tap[G.tap.length - 1]
            : G.tap;
          tp = smooth((t - q.t[0] + 0.07) / 0.07) * (1 - smooth((t - q.t[1]) / 0.05)) * (G.pf ? w : 1);
          if (tp > 0) {
            const e = keyAt(q.ph, clamp(t, q.t[0], q.t[1]))[0],
              h = norm(inWay(A.wf, V(...q.dir)));
            ta = add(mul(h, Math.cos(e)), UP, -Math.sin(e));
            tu = perp(UP, ta);
            pos = mix(
              pos,
              add(add(add(add(add(A.rootC, A.out, q.at[0]), A.f, q.at[1]), UP, 0.015), ta, -0.17), tu, 0.075),
              tp
            );
          }
        }
        if (A.keep && G.fit) pos = add(pos, (A.df ??= sub(F.pos, pos)), this.fitIn(A, k));
        // 走りながら受けるとき、後ろに残った足を床に引きずらない。当たる前には、もとの道すじへもどす
        let low = ANK;
        if (A.type !== 'serve' && t < 0) {
          const go = clamp((hlen(sub(pos, F.prev)) * HZ - DRAG.from) * DRAG.up, 0, DRAG.most);
          F.cl = (F.cl || 0) + (go - (F.cl || 0)) * 45 * DT;
          low += F.cl * smooth(-t / 0.08);
        }
        pos.y = Math.max(low, pos.y);
        F.ex = 0;
        // 当たる少し前から振り抜くまで、ひざを伸ばしきる
        if (G.st) {
          const h = add(c0, B.r, F.sg * HIPW),
            d = sub(pos, h),
            l = len(d),
            q =
              smooth((t - G.st[0]) / (G.st[1] - G.st[0])) * (1 - smooth((t - G.st[2]) / (G.st[3] - G.st[2])));
          if (q > 0) {
            F.ex = lerp(REACH + 0.006, FULL, q);
            pos = add(h, d, lerp(l, lerp(FULL, A.fl, b), q) / l);
          }
        }
        F.pos = pos;
        F.hold = false;
        const sh = this.shinDir(F);
        let a, u;
        if (G.pf) [a, u] = this.footOf(F, keyAt(G.pf, t)[0]);
        else {
          a = norm(this.gkey(G.T, k));
          u = perp(add(sh, UP, 0.15), a);
        }
        const z = S.a ? (t <= 0 ? smooth(1 + t / 0.1) : 1 - smooth(t / 0.1)) : 0;
        if (z > 0) {
          a = norm(mix(a, S.a, z));
          u = perp(mix(u, S.u, z), a);
        }
        if (G.down) {
          const q = smooth((t - G.down + 0.1) / 0.1);
          a = norm(mix(a, norm(flat(a)), q));
          u = perp(mix(u, UP, q), a);
        }
        a = norm(mix(Q.a, a, w));
        u = perp(mix(Q.u, u, w), a);
        if (tp > 0) {
          a = norm(mix(a, ta, tp));
          u = perp(mix(u, tu, tp), a);
        }
        const bl = Math.abs(k - A.kc) < 8 ? 1 : lerp(0.35, 1, tp);
        F.a = norm(mix(F.a, a, bl));
        F.u = perp(mix(F.u, u, bl), F.a);
        if (G.pf) {
          this.offFloor(F);
          F.fp = [
            keyAt(G.pf, t)[0],
            (1 - z) * w * (1 - tp) * (G.down ? 1 - smooth((t - G.down + 0.1) / 0.1) : 1),
          ];
        }
        F.pole = this.gkey(G.Q, k);
        if (G.st) F.hard = 0.5 * smooth((t + 0.3) / 0.1);
        if (S.d) {
          const q = t <= 0 ? smooth(1 + t / 0.08) : 1 - smooth(t / 0.1);
          F.pole = mix(F.pole, S.d, q);
          F.hard = q;
        }
      }
    }
  );
})();
