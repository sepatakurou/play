// 脚：腰と足の位置から、ひざの向きを無理なく決める
(() => {
  'use strict';
  const { addMethods, Player } = Takraw;
  const { HZ, DT, ANK, THIGH, SHIN, HIPW } = Takraw; // core/constants.js
  const { V, add, sub, mul, dot, cross, len, hlen, norm, mix, perp, UP, dirOf, rightOf } = Takraw; // core/math.js
  const { clamp, lerp, smooth, wrap, herm, spin, inWay } = Takraw; // core/math.js
  const { CROUCH, SIT } = Takraw; // motion/form-ready.js
  const { cyc, dutyOf, dg, LEG, DRAG, easeTo } = Takraw; // motion/gait.js
  const { APR } = Takraw; // match/settings.js

  addMethods(
    Player,
    class {
      // 描く足の向き：向きが一瞬で変わる所（着地など）は、変わった分を 0.1 秒かけて戻す。当たり判定や着地の計算は F.a, F.u のまま
      footOut(F) {
        const o = (F.out ||= { a: F.a, u: F.u, ra: F.a, ru: F.u, w: 0, v: null, t: 0, T: 0 }),
          ang = (a, b) => Math.acos(clamp(dot(a, b), -1, 1)),
          w = Math.max(ang(F.a, o.ra), ang(F.u, o.ru));

        // もとの向き → いまの向きの回転を覚える
        if (w > 0.2 || (w > 0.1 && w > 1.8 * o.w + 0.05)) {
          const A = this.act,
            left = A && A.foot === F.i && this.k < A.kc ? (A.kc - this.k) * DT : 1,
            T = Math.min(0.1, left);
          if (T > 0.012) {
            const r1 = cross(F.u, F.a),
              r0 = cross(o.u, o.a),
              c = clamp((dot(F.a, o.a) + dot(F.u, o.u) + dot(r1, r0) - 1) / 2, -1, 1),
              ax = add(add(cross(F.a, o.a), cross(F.u, o.u)), cross(r1, r0));
            o.v = len(ax) > 1e-3 ? norm(ax) : F.u;
            o.th = Math.acos(c);
            o.t = 0;
            o.T = T;
          }
        }
        o.w = w;
        o.ra = F.a;
        o.ru = F.u;
        if (o.T && (o.t += DT) < o.T) {
          const th = o.th * (1 - smooth(o.t / o.T));
          o.a = spin(F.a, o.v, th);
          o.u = spin(F.u, o.v, th);
        } else {
          o.T = 0;
          o.a = F.a;
          o.u = F.u;
        }
        return o;
      }

      // 描く脚：太ももが胴にめり込むほど深く曲がるときは、股関節で少し前へ開く（球に当たるころと、足が床にあるときはそのまま）
      hipOut(F, h, kn, up, cf, cr) {
        const A = this.act,
          d = sub(kn, h),
          sd = dot(d, cr) / THIGH,
          away =
            smooth((F.pos.y - 0.16) / 0.3) *
            (A && A.foot === F.i ? smooth((this.k - A.kc - 14) / 50) + smooth((A.kc - this.k - 14) / 40) : 1);
        let th = Math.atan2(dot(d, cf), dot(d, up));
        if (th < -1.2) th += 2 * Math.PI;
        const min = 0.8 * (1 - smooth((Math.abs(sd) - 0.45) / 0.35)),
          q = Math.max(0.3 - Math.abs(th - min), 0) / 0.3,
          want = away > 0 ? (Math.max(th, min) + q * q * 0.075 - th) * away : 0;
        F.ho = (F.ho || 0) + clamp(want - (F.ho || 0), -9 * DT, 9 * DT);
        return Math.abs(F.ho) > 1e-4 ? -F.ho : 0;
      }

      // 描く脚：股関節・ひざ下・足首のひねりを、人の関節が動く範囲に収める。形だけの直しで、球との当たり、着地、試合の計算には使わない
      // どれだけ回すか（legGoal）は 4 歩に 1 回だけ測り、毎歩そこへなめらかに近づける
      legIn(F, h, k, a, A, U, f, r) {
        const X = (F.fx ||= { x: 0, v: 0, q: V(), t: LEG.out0, tn: LEG.out0, gx: 0, gv: 0, gq: null }),
          sg = F.sg,
          go = (s, g, R) => s + clamp((g - s) * 0.14, -R * DT, R * DT),
          down = smooth((U.y - 0.9) / 0.08) * (1 - smooth((a.y - ANK - 0.01) / 0.05)),
          W = this.act;

        // つま先の開きは、足が浮いているあいだに変える
        if (down < 1)
          X.t +=
            clamp(
              (W
                ? W.K
                  ? LEG.out1
                  : X.t
                : lerp(lerp(LEG.out0, CROUCH.toe, this.lowT), LEG.out1, smooth((hlen(this.v) - 0.8) / 2.2))) -
                X.t,
              -4 * DT,
              4 * DT
            ) *
            (1 - down);
        if (((this.k + this.role + F.i * 2) & 3) === 0) this.legGoal(F, X, h, k, a, A, U, f, r, down);
        X.tn = go(X.tn, X.t * (1 - (X.near || 0)), 12);
        A = spin(A, U, -sg * X.tn);
        X.x = go(X.x, X.gx, 9);
        if (Math.abs(X.x) > 1e-3) {
          const d = sub(a, h);
          k = add(h, spin(sub(k, h), mul(d, 1 / len(d)), sg * X.x));
        }
        X.v = go(X.v, X.gv, 16);
        if (Math.abs(X.v) > 1e-3) {
          const ys = norm(sub(k, a)),
            Y = down > 0.01 ? norm(mix(ys, U, down)) : ys;
          A = spin(A, Y, sg * X.v);
          U = spin(U, Y, sg * X.v);
        }
        if (X.gq || len(X.q) > 1e-3) {
          const d = sub(X.gq || V(), X.q),
            D = len(d);
          if (D > 1e-6) X.q = add(X.q, d, Math.min(0.14, (14 * DT) / D));
          const Q = len(X.q);
          if (Q > 1e-3) {
            const o = mul(X.q, 1 / Q);
            A = spin(A, o, Q);
            U = spin(U, o, Q);
          }
        }
        return [k, A, U];
      }

      legGoal(F, X, h, k, a, A, U, f, r, down) {
        // 球に触れるころは、足の向きを変えない
        const W = this.act,
          ball = this.m.ball,
          t = W && W.foot === F.i ? (this.k - W.kc) * DT : 9,
          sg = F.sg,
          near = (X.near = Math.max(
            t < 0 ? smooth(1 + t / 0.1) : 1 - smooth((t - 0.03) / 0.12),
            ball ? 1 - smooth((len(sub(ball.p, add(a, A, 0.05))) - 0.2) / 0.3) : 0
          ));
        const td = norm(sub(k, h)),
          bend = Math.acos(clamp(dot(td, norm(sub(a, k))), -1, 1)) * dg,
          on = smooth((bend - 2) / 8);
        if (bend < 0.5) return;
        A = spin(A, U, -sg * X.t * (1 - near));

        // tw＝すねに対する足のねじれ（＋が外）
        const tw = K => {
            const p = norm(sub(K, h)),
              d = norm(sub(a, K)),
              z = perp(p, d),
              ys = mul(d, -1),
              xs = cross(ys, z),
              xf = cross(U, A);
            return -sg * Math.atan2(dot(A, xs) - dot(xf, z), dot(xf, xs) + dot(A, z)) * dg - LEG.mid;
          },
          over = e => e - easeTo(e, LEG.in, LEG.out);
        let v = over(tw(k)),
          gx = 0;
        if (Math.abs(v) > 0.01) {
          // H＝股関節のひねり（＋が外）
          const dn = mul(norm(cross(r, f)), -1),
            kf = perp(sub(k, a), td),
            c = dot(dn, td),
            r0 = cross(dn, td),
            r1 = cross(r0, f),
            rf = perp(add(add(f, r1), cross(r0, r1), 1 / (1 + c + 1e-3)), td),
            H = -sg * Math.atan2(dot(cross(rf, kf), mul(td, -1)), dot(rf, kf)) * dg;

          // まず、腰と足首を結ぶ線のまわりにひざを回して（股関節で）分け合う。深く曲がったひざは少しだけ
          const M = lerp(LEG.free, LEG.bent, smooth((bend - 20) / 60)),
            w = smooth((c + 0.85) / 0.35),
            x = clamp(v, -M, M) * (1 - smooth((Math.abs(v) - 90) / 60)) * on,
            room = x > 0 ? Math.max(0, LEG.hipO - H) : Math.max(0, H - LEG.hipI);
          gx = (Math.sign(x) * lerp(Math.abs(x), Math.min(Math.abs(x), room), w)) / dg;
        }
        X.gx = gx;
        if (Math.abs(X.x) > 1e-3) {
          const d = sub(a, h);
          k = add(h, spin(sub(k, h), mul(d, 1 / len(d)), sg * X.x));
          v = over(tw(k));
        }
        const ys = norm(sub(k, a)),
          w = (1 - near) * (1 - 0.5 * down) * on;
        v += 360 * Math.round(((X.v * dg) / Math.max(w, 0.3) - v) / 360);
        if (Math.abs(v) > 210) v -= 360 * Math.sign(v);
        // 残りは、足をすねのまわりに回して戻す
        X.gv = (v * w) / dg;
        X.gq = null;
        if (near < 1 && down < 1) {
          // 宙にある足：足首の曲げのばしと、足うらの傾きも収める
          if (X.v) {
            A = spin(A, ys, sg * X.v);
            U = spin(U, ys, sg * X.v);
          }
          const c0 = cross(ys, U),
            cl = len(c0);
          if (cl > 0.05) {
            const th = Math.acos(clamp(dot(U, ys), -1, 1)),
              p = perp(ys, U),
              ca = dot(p, A),
              si = dot(p, cross(U, A)) * sg,
              R =
                Math.hypot(ca / (ca < 0 ? LEG.point : LEG.flex), si / (si > 0 ? LEG.inv : LEG.eve)) * th * dg;
            if (R > 0.75)
              X.gq = mul(
                c0,
                (-(1 - (1 - 0.25 * Math.exp((0.75 - R) / 0.25)) / R) *
                  th *
                  (1 - near) *
                  (1 - down) *
                  smooth((3 - th) / 0.6)) /
                  cl
              );
          }
        }
      }

      // 低いまま頭で受けるときの、足を着く所と順番。動く向きの足が前に出る。まっすぐなら、いま前にある足
      sitFeet(A) {
        const { f, r, rootC: c, sit: S } = A,
          d = dot(sub(c, this.p), r),
          [q0, q1] = this.feet.map(F => dot(sub(F.pos, this.p), f)),
          n = Math.abs(d) > 0.12 ? (d > 0 ? 1 : 0) : q0 > q1 + 0.05 ? 0 : 1;
        S.feet = this.feet.map(F => {
          const on = F.i === n,
            [x, z] = on ? SIT.lead : SIT.rear;
          return {
            to: add(add(add(c, f, x), r, F.sg * z), UP, ANK),
            go: on ? SIT.go.lead : SIT.go.rear,
            knee: on ? SIT.knee.lead : SIT.knee.rear,
          };
        });
      }

      shinDir(F) {
        const c = F.kn || F.pos,
          d = V(c.x - F.pos.x, c.y - F.pos.y, c.z - F.pos.z);
        return len(d) > 0.05 ? norm(d) : UP;
      }

      legs() {
        const f = dirOf(this.yaw),
          r = rightOf(f),
          sp = hlen(this.v),
          vdir = sp > 0.3 ? mul(this.v, 1 / sp) : f,
          A = this.act,
          k = this.k,
          wide = lerp(0.115 + 0.05 * this.ready, CROUCH.wide, this.lowT);
        const Z = this.tz,
          zw = Z ? smooth(Z.w) : 0;
        const moving = (!A && (sp > 0.35 || hlen(this.vd) > 0.5)) || (A && k < A.kw && sp > 0.35),
          push = clamp(hlen(sub(this.vd, this.v)) / 4, 0, 1),
          C = cyc(Math.max(sp, push * 4)) * (1 - 0.3 * push),
          du = dutyOf(sp);
        if (!(A && A.G && k >= A.kw))
          this.fr =
            A && A.ori && k > A.kg && (k <= A.kl || A.type === 'fall')
              ? this.slideFrame(k)
              : this.frameAt(this.th);
        const order = this.feet
          .map(F => ({ F, b: dot(sub(add(this.p, r, F.sg * HIPW), F.pos), vdir) }))
          .sort((a, b) => b.b - a.b);

        // 助走の足：お手本の順に、決まった所へ
        const AR = this.apr && this.apr.p0 && !A ? this.apr : null,
          AP = AR && !AR.vr ? AR : null;
        if (AP)
          APR.F.forEach(([n, up, dn, l, x], j) => {
            if (AP.d & (1 << j) || APR.F.some((e, i) => i < j && e[0] === n && !(AP.d & (1 << i)))) return;
            const F = this.feet[n ? AP.n : 1 - AP.n],
              O = this.feet[1 - F.i],
              h = add(this.p, r, F.sg * HIPW);
            if (AP.t > dn) {
              AP.d |= 1 << j;
              return;
            }
            if (
              F.st === 'swing'
                ? AP.t < up || F.s > 0.55
                : AP.t < up && !(AP.t > up - 0.25 && hlen(sub(h, F.pos)) > 0.42 && O.st === 'stance')
            )
              return;
            const c = AP.at(dn);
            if (!j) {
              l = clamp((O.pos.z - c.z) * -AP.e - 0.2, -0.34, l);
              x = clamp((O.pos.x - c.x) * this.side + 0.24, x, 0.4);
            }
            const v0 = F.st === 'swing' ? mul(F.vel, 0.8) : V();
            this.lift(F);
            F.tg = {
              t0: AP.t,
              t: Math.max(dn, AP.t + 0.13),
              v0,
              p: V(c.x + this.side * x, ANK, c.z - AP.e * l),
            };
            AP.d |= 1 << j;
          });
        for (const { F, b } of order) {
          const O = this.feet[1 - F.i];
          F.act = false;
          F.pole = null;
          if (A && k >= A.kw) {
            if (!A.begun) {
              A.begun = true;
              for (const Q of this.feet) {
                Q.k0 = { p: { ...Q.pos }, v: { ...Q.vel }, a: Q.a, u: Q.u };
                Q.hold = Q.arc = false;
              }
              for (const Q of this.feet) {
                Q.tc = null;
                Q.heel = 0;
              }
              if (A.sit)
                for (const Q of this.feet)
                  Q.hold = Q.st === 'stance' && hlen(sub(Q.pos, A.sit.feet[Q.i].to)) < 0.09;
              else if (!A.kj) {
                const S = this.feet[1 - A.foot];
                S.hold =
                  A.keep ||
                  (S.st === 'stance' &&
                    hlen(sub(S.pos, A.plant)) < (A.ready ? 0.008 : A.type === 'serve' ? 0.055 : 0.07));
              }
            }
            F.act = true;
            F.st = 'kick';
            const Q = F.k0,
              kick = F.i === A.foot;
            if (A.G) this.groundFoot(F, A, Q, k, kick);
            else if (A.kj) this.airFoot(F, A, Q, k, kick);
            else {
              const S = A.sit && A.sit.feet[F.i],
                [kf, kr, ku] = S ? S.knee : [];
              if (S) F.pole = add(add(mul(A.f, kf), A.r, F.sg * kr), UP, ku);
              const to = S ? S.to : kick ? add(add(A.rootC, A.out, 0.13), UP, ANK) : A.plant;
              if (!S && kick && !F.hold && F.k0 && Q.p.y < ANK + 0.02 && hlen(sub(Q.p, to)) < 0.16)
                ((F.hold = true), (F.plant = { ...Q.p, y: ANK }));
              if (!F.hold) {
                const T = A.kc - A.kw,
                  kv = S ? A.kw + S.go[0] * T : A.kw,
                  kp = S ? A.kw + S.go[1] * T : kick ? A.kp + 10 : A.kp,
                  s = clamp((k - kv) / (kp - kv || 1), 0, 1),
                  e = smooth(s);
                F.pos = mix(Q.p, to, e);
                F.pos.y =
                  ANK +
                  (Q.p.y - ANK) * (1 - e) +
                  Math.min(S ? 0.07 : 0.13, 0.03 + hlen(sub(to, Q.p)) * 0.13) * Math.sin(Math.PI * s);
                F.a = norm(mix(Q.a, dirOf(A.yaw0 + A.dYaw), smooth(s * 1.15)));
                F.u = perp(mix(Q.u, UP, smooth(s * 1.15)), F.a);
                if (k >= kp) {
                  F.pos = { ...to };
                  F.a.y = 0;
                  F.a = norm(F.a);
                  F.u = { ...UP };
                  this.land(F);
                  F.st = 'kick';
                  F.hold = true;
                }
              }
            }
            continue;
          }
          if (F.st === 'kick') {
            if (F.hold) F.st = 'stance';
            else this.lift(F, 0.1);
          }
          if (F.st === 'stance') {
            F.age += DT;
            const far = hlen(sub(add(this.p, r, F.sg * HIPW), F.pos)),
              ok = !O.act && (O.st === 'stance' || O.s >= Math.min(0.92, 0.5 / (1 - du)));
            if (AP) {
              if (far > 0.66 && O.st === 'stance') this.lift(F);
            } else if (moving) {
              if ((ok && F.age >= du * C && b > -0.02) || b > 0.5 || far > 0.58) this.lift(F);
            } else {
              const h = add(
                add(this.p, r, F.sg * lerp(wide, 0.15, zw)),
                f,
                F.i ? 0.05 + 0.06 * zw : -0.05 - 0.1 * zw
              );
              if (
                O.st === 'stance' &&
                !O.act &&
                (hlen(sub(h, F.pos)) > 0.12 || Math.abs(wrap(F.ay - this.yaw)) > 0.55) &&
                F.age > 0.05
              )
                this.lift(F);
            }
          }
          if (F.st === 'swing') {
            // 両足が浮いたら急いで下ろす。急ぎはじめは、なめらかに
            F.hs =
              (F.s ? F.hs || 0 : 0) +
              clamp(
                (O.st !== 'stance' && !O.act && sp < 3.8 && F.s > 0.35 ? 1 : 0) - (F.hs || 0),
                -12 * DT,
                12 * DT
              );
            const D = (moving ? (1 - du) * C : 0.24) * lerp(1, 0.45, F.hs);
            F.s = Math.min(
              1,
              F.s +
                (AP && F.tg ? Math.max(0, clamp((AP.t - F.tg.t0) / (F.tg.t - F.tg.t0), 0, 1) - F.s) : DT / D)
            );
            const s = F.s,
              e = smooth((s - F.s0) / (1 - F.s0)),
              tr = (1 - s) * D;
            let g = add(
              add(this.p, this.v, tr),
              r,
              F.sg * (moving ? lerp(lerp(0.13, 0.06, clamp(sp / 5, 0, 1)), SIT.wide, this.lowT) : wide)
            );
            g = moving
              ? add(g, vdir, Math.min(0.33, sp * du * C * 0.5))
              : add(add(g, f, F.i ? 0.05 + 0.06 * zw : -0.05 - 0.1 * zw), r, F.sg * (0.15 - wide) * zw);
            if (AP && F.tg) g = { ...F.tg.p };
            else if (AR && moving) {
              const w = V(vdir.z, 0, -vdir.x),
                q = Math.sign(dot(w, V(-this.side, 0, 0))) || 1;
              g = add(
                add(
                  add(add(this.p, this.v, tr), vdir, Math.min(0.33, sp * du * C * 0.5)),
                  w,
                  q * (F.i === AR.n ? 0.13 : -0.13)
                ),
                UP,
                0
              );
            }
            F.g = g = F.g ? mix(F.g, g, 1 - Math.exp(-DT * 45)) : g;
            const up = lerp(0.06, 0.34, clamp((sp - 0.5) / 5.5, 0, 1)) * (1 - 0.75 * this.lowT);
            F.pos = AP && F.tg ? herm(F.from, F.tg.v0, g, V(), F.tg.t - F.tg.t0, s) : mix(F.from, g, e);
            if (AP && F.tg)
              F.pos.y = Math.max(ANK, F.pos.y + 0.075 * Math.sin(Math.PI * Math.pow(s, 0.9)) ** 2);
            else
              F.pos.y =
                ANK +
                (F.from.y - ANK) * (1 - e) +
                up *
                  Math.sin(Math.PI * Math.pow((s - F.s0) / (1 - F.s0), 0.85)) *
                  (1 - F.s0) *
                  (1 - 0.65 * smooth((s - 0.62) / 0.38)); // 着く直前は、そっと下ろす

            // 高く上げた足は、腰の前を回して下ろす
            if (F.arc) {
              const h = add(V(this.p.x, this.pelY, this.p.z), r, F.sg * HIPW),
                dd = add(sub(F.pos, h), f, 0.5 * Math.sin(Math.PI * clamp(e, 0, 1))),
                l = len(dd),
                to = this.offHead(h, norm(dd), f),
                d0 = norm(sub(F.prev, h)),
                c = cross(d0, to),
                cl = len(c),
                an = Math.atan2(cl, dot(d0, to)),
                mx = 15 * DT,
                dir = an > mx ? norm(spin(d0, cl > 0.02 ? mul(c, 1 / cl) : r, mx)) : to,
                L0 = len(sub(F.prev, h)),
                L1 = clamp(Math.max(l, 0.42), L0 - 0.035, L0 + 0.035);
              F.pos = add(h, dir, L1);
              F.pos.y = Math.max(ANK, F.pos.y);
              if (hlen(sub(F.pos, g)) > 0.06 || F.pos.y > ANK + 0.015) F.s = Math.min(F.s, 0.96);
            }
            // 置く場所が急に変わっても、足を床に引きずらない。速く運ぶあいだは少し上げて、そこへ着いてから下ろす
            if (!(AP && F.tg)) {
              const go = hlen(sub(F.pos, F.prev)) * HZ;
              F.cl = (F.cl || 0) + (clamp((go - DRAG.from) * DRAG.up, 0, DRAG.most) - (F.cl || 0)) * 45 * DT;
              F.pos.y = Math.max(F.pos.y, ANK + F.cl);
              if (F.cl > 0.012 && hlen(sub(F.pos, g)) > 0.03) F.s = Math.min(F.s, 0.97);
            }
            const pit =
                -clamp(sp / 5, 0.25, 1) *
                Math.max(0, dot(vdir, f)) *
                1.1 *
                (1 - 0.7 * this.lowT) *
                Math.pow(1 - s, 1.4) *
                Math.sin(Math.PI * Math.min(1, s * 1.5 + 0.25)),
              bl = s > 0.88 ? 1 - Math.exp(-DT * 90) : 1 - Math.exp(-DT * 26);
            F.a = norm(mix(F.a, add(mul(f, Math.cos(pit)), UP, Math.sin(pit)), bl));
            F.u = perp(mix(F.u, add(mul(UP, Math.cos(pit)), f, -Math.sin(pit)), bl), F.a);
            if (F.s >= 1) {
              F.a.y = 0;
              F.a = norm(F.a);
              F.u = { ...UP };
              this.land(F);
            }
          }
        }
      }

      // つま先は、ひざの皿と同じ側へ向ける
      toeDir(F, s, w) {
        return F.kd && w > 0 ? norm(mix(this.fr.f, perp(F.kd, s), w)) : this.fr.f;
      }

      // ひざが床に入らないところまで、ひざの向きを上へまわす
      kneeOff(F) {
        const h = add(V(this.p.x, this.pelY, this.p.z), this.fr.r, F.sg * HIPW),
          d = sub(F.pos, h),
          l = Math.min(len(d), THIGH + SHIN - 0.004),
          D = mul(d, 1 / len(d)),
          a = (THIGH * THIGH - SHIN * SHIN + l * l) / (2 * l),
          H = Math.sqrt(Math.max(1e-4, THIGH * THIGH - a * a)),
          e = perp(UP, D),
          g = cross(D, e),
          p = perp(F.pole, D),
          c = dot(p, e),
          n = clamp((0.108 - h.y - D.y * a) / (H * Math.max(0.05, e.y)), -1, 1);
        if (c < n) F.pole = add(mul(e, n), g, Math.sqrt(Math.max(0, 1 - n * n)) * (dot(p, g) < 0 ? -1 : 1));
      }

      // 着地の前後は、逆のひざを山の形に立て、蹴り脚のひざはネット側へ寝かせる
      kneeUp(F, A, k) {
        const u = 1 + (k - A.kc) / (A.kl - A.kc),
          t = (k - A.kl) * DT,
          q = smooth((u - 1.42) / 0.3) * (1 - smooth((t - 0.06) / 0.14));
        if (q > 0)
          F.pole = mix(
            F.pole,
            inWay(
              A.wf,
              F.i === A.foot ? V(0.1, lerp(0.6, 0, smooth((t + 0.09) / 0.12)), -1) : V(-0.1, 1, 0.05)
            ),
            q
          );
      }
    }
  );
})();
