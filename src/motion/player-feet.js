// 跳ぶ技の足先：振り上げ、着地、起き上がり
(() => {
  'use strict';
  const { addMethods, Player } = Takraw;
  const { HZ, DT, ANK, HIPW } = Takraw; // core/constants.js
  const { V, add, sub, mul, dot, cross, len, norm, mix, perp, UP, flat, dirOf, rightOf } = Takraw; // core/math.js
  const { clamp, lerp, smooth, herm, spin, keyAt, inWay } = Takraw; // core/math.js
  const { ROLLR } = Takraw; // motion/form-roll.js
  const { BLATE } = Takraw; // match/settings.js

  // 空振り：当たる何歩前から足が球の手前へずれ始めるか、どれだけ手前を通るか（m）
  const MISS = { n: 14, by: 0.2 };

  addMethods(
    Player,
    class {
      // 跳ぶ動き：踏み切り → 空中 → 着地
      airFoot(F, A, Q, k, kick) {
        if (k > A.kl) {
          this[A.type === 'fall' ? 'fallFoot' : A.type === 'roll' ? 'rollFoot' : 'riseFoot'](F, A, k, kick);
          return;
        }
        let jf = add(add(A.rootJ, A.outJ || A.out, F.i === A.foot ? 0.1 : -0.12), UP, ANK);
        if (A.wf) {
          const o = A.jf || A.K.foot;
          jf = add(add(add(A.rootJ, A.wf[0], o[0]), A.wf[2], o[1]), UP, ANK);
        }
        const both = !A.K && !A.hi;
        if (k <= A.kj) {
          // 踏み切り足
          if (A.hi ? !kick : kick || both) {
            // すばやく跳ぶとき：足を置き直さず、立っている所から踏み切る
            if (A.quick) {
              const n = A.kj - A.kg - 14 * (1 - A.quick / BLATE),
                g = V(
                  Q.p.x + (jf.x - Q.p.x) * (1 - A.quick / BLATE),
                  ANK,
                  Q.p.z + (jf.z - Q.p.z) * (1 - A.quick / BLATE)
                );
              jf = g;
              const s = clamp((k - A.kg) / Math.max(6, n), 0, 1),
                e = smooth(s);
              if (!F.hold) {
                F.pos = mix(Q.p, jf, e);
                if (s >= 1) {
                  F.a.y = 0;
                  F.a = norm(F.a);
                  F.u = { ...UP };
                  F.pos = { ...jf };
                  this.land(F);
                  F.st = 'kick';
                  F.hold = true;
                }
              }
              if (k === A.kj) {
                for (const X of this.feet) X.jp = null;
              }
              return;
            }
            const kp = Math.min(A.kj - 14, A.kg + Math.round(((A.K && A.K.plant) || 0.1) * HZ)),
              s = clamp((k - A.kg) / Math.max(1, kp - A.kg), 0, 1),
              e = smooth(s);
            if (!F.hold) {
              F.pos = mix(Q.p, jf, e);
              F.pos.y = ANK + (Q.p.y - ANK) * (1 - e) + 0.09 * Math.sin(Math.PI * s);
              F.a = norm(mix(Q.a, dirOf(A.yaw0 + A.dYaw), e));
              F.u = perp(mix(Q.u, UP, e), F.a);
              if (s >= 1) {
                F.a.y = 0;
                F.a = norm(F.a);
                F.u = { ...UP };
                F.pos = { ...jf };
                this.land(F);
                F.st = 'kick';
                F.hold = true;
              }
            }
          } else if (A.wf) {
            F.pos = mix(
              add(Q.p, Q.v, Math.min(0.05, (k - A.kg) * DT) * 0.6),
              this.keyPos(F, k),
              smooth((k - A.kg) / 26)
            );
            F.pos.y = Math.max(ANK, F.pos.y);
            const s = this.shinDir(F),
              a = norm(
                add(
                  mul(A.type === 'fall' ? this.toeDir(F, s, smooth((k - A.kg) / 20)) : this.fr.f, 0.7),
                  s,
                  -0.45
                )
              );
            F.a = norm(mix(F.a, a, 0.16));
            F.u = perp(mix(F.u, perp(s, F.a), 0.2), F.a);
            this.airPole(F, 0.2); // 走りこみ・足ブロック：逆の脚を体の下から前へ振り上げる
          } else {
            const e = (k - A.kg) / (A.kj - A.kg);
            F.pos = herm(
              Q.p,
              Q.v,
              this.keyPos(F, A.kj),
              A.wf ? add(mul(UP, 1.4), A.vh, 0.6) : mul(UP, 2.5),
              (A.kj - A.kg) * DT,
              e
            );
            F.pos.y = Math.max(ANK, F.pos.y);
          }
          if (k === A.kj) {
            for (const X of this.feet) X.jp = null;
          }
          return;
        }
        if (!F.jp) {
          F.jp = { ...F.pos };
          F.jv = { ...F.vel };
          F.hold = false;
        }
        let pos = this.keyPos(F, k);
        const w0 = smooth((k - A.kj) / 26);
        if (w0 < 1) pos = mix(add(F.jp, F.jv, Math.min(0.03, (k - A.kj) * DT * 0.5)), pos, w0);
        const S = A.spec,
          hitter = kick && !!A.K,
          tgt = A.K
            ? A.wf
              ? A.type === 'fall'
                ? A.X
                  ? kick
                    ? A.kickG
                    : A.leadG
                  : kick
                    ? null
                    : A.leadG
                : kick
                  ? A.kickG
                  : null
              : kick
                ? null
                : A.leadG || this.landSpot(F)
            : A.hi && kick
              ? null
              : this.landSpot(F),
          fl = A.fL || dirOf(this.yaw);
        if (hitter && k > A.kb && k <= A.kc) {
          if (!A.pb) {
            A.pb = { ...F.prev };
            A.pv = mul(F.vel, 0.8);
            A.kb2 = k - 1;
          }
          const Ts = (A.kc - A.kb2) * DT,
            d = A.feint ? S.n : norm(A.vout);
          A.fs = A.feint ? 1.8 : Math.min(14, (2.6 * len(sub(S.ank, A.pb))) / Ts);
          if (A.feint && k === A.kb2 + 1) {
            const l = len(A.pv),
              mx = (2.4 * len(sub(S.ank, A.pb))) / Ts;
            if (l > mx) A.pv = mul(A.pv, mx / l);
          }
          pos = herm(A.pb, A.pv, S.ank, mul(d, A.fs), Ts, (k - A.kb2) / (A.kc - A.kb2));
        } else if (hitter && k > A.kc) {
          const q = (k - A.kc) / (A.feint ? 48 : 30),
            d = A.feint ? S.n : norm(A.vout);
          if (q < 1) pos = mix(add(S.ank, d, A.fs * 0.5 * (k - A.kc) * DT * (1 - q * 0.5)), pos, smooth(q));
          if (A.K.ext) {
            const h = add(V(this.p.x, this.pelY, this.p.z), this.fr.r, F.sg * HIPW),
              st = 1 - smooth((k - A.kc - 12) / 24);
            // 当たった瞬間の実際の脚の長さから続ける
            if (!A.fe) A.fe = len(sub(S.ank, h));

            // 打った勢いのまま弧を描き、次の姿勢へ戻る
            if (A.type === 'scis') {
              const key = sub(this.keyPos(F, k), h);
              if (!A.fd) {
                A.fd = norm(sub(S.ank, h));
                A.fw = mul(cross(S.leg, mul(d, A.fs)), 0.7 / A.K.ext);
              }
              const g = norm(key),
                c = cross(A.fd, g),
                cl = len(c),
                er = mul(c, Math.atan2(cl, dot(A.fd, g)) / Math.max(cl, 1e-4));
              A.fw = add(A.fw, add(mul(er, 800), A.fw, -40), DT);
              const w = len(A.fw),
                wc = Math.min(w, 21);
              if (w > 1e-3) A.fd = norm(spin(A.fd, mul(A.fw, 1 / w), wc * DT));
              A.fd = this.offHead(h, A.fd, this.fr.f);
              pos = add(h, A.fd, lerp(len(key), A.fe, st));
            } else {
              const dd = sub(pos, h),
                l = len(dd),
                L = lerp(l, A.fe, st);
              if (L > l) pos = add(h, dd, L / l);
            }
          }
        } // 振り抜き：膝を伸ばしたまま腰を中心に振る
        if (hitter && (A.short || A.sh > 0)) {
          // 球に合わせられなかった蹴り：当たる直前から、足が球の手前を通る
          const go = A.short && k <= A.kc,
            left = go ? MISS.n : k <= A.kc ? A.kc - k : 2 * MISS.n;
          A.sh = go ? smooth((k - A.kc + MISS.n) / MISS.n) : Math.max(0, (A.sh || 0) * (1 - 1 / (left + 1)));
          const h = add(V(this.p.x, this.pelY, this.p.z), this.fr.r, F.sg * HIPW);
          pos = add(pos, norm(sub(h, pos)), MISS.by * A.sh);
        }
        const l = tgt ? smooth((k - (A.kl - 34)) / 34) : 0;
        if (l > 0) pos = mix(pos, add(tgt, UP, ANK), l);
        pos.y = Math.max(ANK, pos.y);
        F.pos = pos;
        const s = this.shinDir(F),
          B = this.fr;
        let a = norm(
            add(
              mul(A.type === 'fall' ? this.toeDir(F, s, 1 - smooth((k - A.kc + 4) / 24)) : B.f, 0.6),
              s,
              -0.75
            )
          ),
          u = perp(s, a);
        if (hitter) {
          const w =
            k <= A.kc ? smooth((k - A.kj - 20) / (A.kc - A.kj - 26)) : 1 - smooth((k - A.kc - 4) / 26);
          const e = A.fk ? smooth((k - A.fk) / Math.max(1, A.kc - A.fk - 3)) : 1;
          a = norm(mix(a, e < 1 ? mix(A.sa0.a, S.a, e) : S.a, w));
          u = perp(mix(u, e < 1 ? mix(A.sa0.u, S.u, e) : S.u, w), a);
        }

        // 足ブロック：足の裏を走る向きへ向けて立てる
        if (A.kind === 'foot' && kick) {
          const w = smooth((k - A.kj + 4) / 34) * (1 - smooth((k - A.kc - 34) / 30));
          a = norm(mix(a, add(UP, A.f, 0.1), w));
          u = perp(mix(u, mul(A.f, -1), w), a);
        }
        if (l > 0) {
          const q = hitter && A.X && A.X.Z.kf;
          a = norm(mix(a, q ? inWay(A.wf, V(...q)) : fl, l));
          u = perp(mix(u, q ? inWay(A.wf, V(...A.X.Z.ku)) : UP, l), a);
        }
        const bl = hitter && Math.abs(k - A.kc) < 10 ? 1 : l > 0.5 ? 0.4 : 0.18;
        F.a = norm(mix(F.a, a, bl));
        F.u = perp(mix(F.u, u, bl), F.a);
        this.airPole(F, hitter ? 0.35 : 0.2);
        // 倒れ込みの蹴り脚は、ひざを先に胸の前へ上げ、すねはその下から大きく振り上げる。ひざの皿は 上 → 外 → 前 の順に回る
        if (hitter && A.type === 'fall') {
          const r = rightOf(norm(flat(mix(A.wf[2], this.fr.f, 0.3)))),
            h = add(V(this.p.x, this.pelY, this.p.z), this.fr.r, F.sg * HIPW),
            up = add(cross(r, norm(sub(F.pos, h))), r, F.sg * 0.12),
            t = k - A.kc;
          F.pole = mix(
            F.pole,
            mix(
              A.X ? this.wayKey(A.X.Q, k) : mix(up, mul(A.wf[0], -1), smooth((t + 30) / 16)),
              add(mul(this.fr.f, 0.9), this.fr.u, 0.5),
              smooth((t + 10) / 18)
            ),
            smooth((k - A.kj) / 34)
          );
        }
        if (A.X && !A.X.free && k > A.kc) this.kneeUp(F, A, k);
        // 踏み切った脚は、ひざをネットから離れる側へ曲げてたたむ
        if (A.hi && !kick)
          F.pole = add(
            add(F.pole, A.wf[2], -0.9 * smooth((k - A.kj) / 30) * (1 - smooth((k - A.kl + 40) / 40))),
            UP,
            0.1
          );
      }

      // 倒れ込みの着地後：逆の足は着いたまま、蹴り足は後ろへ伸ばして着き、順に手の間へ寄せて立つ
      fallFoot(F, A, k, kick) {
        const t = (k - A.kl) * DT,
          B = this.fr,
          toe = dirOf(this.yaw + 0.2 * F.sg),
          i = F.i,
          W = (A.walk ||= [{}, {}]),
          w = W[i];
        const set = (id, to, a) => {
          if (w.on === id) return;
          w.on = id;
          F.pos = add(to, UP, ANK);
          F.a = a;
          F.u = { ...UP };
          this.land(F);
          F.st = 'kick';
          F.hold = true;
        };
        const step = (id, t0, t1, to, up, d = toe) => {
          if (w.sw !== id) {
            w.sw = id;
            w.p = { ...F.pos };
          }
          const s = clamp((t - t0) / (t1 - t0), 0, 1);
          F.hold = false;
          F.pos = mix(w.p, add(to, UP, ANK), smooth(s));
          F.pos.y += up * Math.sin(Math.PI * s);
          F.a = norm(mix(F.a, add(d, UP, -5 * up * Math.sin(Math.PI * Math.min(1, s * 1.15))), 0.14));
          F.u = perp(mix(F.u, UP, 0.14), F.a);
        };

        // 選手だけの形：両足を同時に着け、決めた順に踏みかえて立つ
        if (A.X) {
          const P = kick ? A.X.W.k : A.X.W.l;
          let n = P.length - 1;
          while (n >= 0 && t < P[n].t[0]) n--;
          if (n < 0) {
            set('land', kick ? A.kickG : A.leadG, { ...A.fg });
            if (kick && A.X.Z.kf) {
              F.a = norm(inWay(A.wf, V(...A.X.Z.kf)));
              F.u = perp(inWay(A.wf, V(...A.X.Z.ku)), F.a);
            }
          } else {
            const q = P[n],
              to = q.to ? A.at(...q.to) : kick ? A.kick2 : A.lead2,
              d = q.d ? norm(inWay(A.wf, V(...q.d))) : toe;
            if (t >= q.t[1]) set('s' + n, to, d);

            // 宙へ浮かせてから、体の下へ引き寄せる
            else if (q.p) {
              const z = smooth((t - q.t[1] + 0.14) / 0.14),
                s0 = this.shinDir(F);
              F.hold = false;
              F.pos = add(mix(A.at(...keyAt(q.p, t)), to, z), UP, ANK);
              // 上げたまま着地した足は、宙にあった場所と速さから続ける
              if (!q.t[0]) {
                w.o ||= [
                  sub(F.prev, F.pos),
                  sub(F.vel, mul(sub(A.at(...keyAt(q.p, DT)), A.at(...keyAt(q.p, 0))), HZ)),
                ];
                F.pos = add(F.pos, herm(w.o[0], w.o[1], V(), V(), 0.2, Math.min(1, t / 0.2)));
              }
              const a = norm(mix(norm(add(mul(B.f, 0.6), s0, -0.6)), d, z));
              F.a = norm(mix(F.a, a, 0.12));
              F.u = perp(mix(F.u, mix(s0, UP, z), 0.16), F.a);
            } else step(n, q.t[0], q.t[1], to, q.up, d);
            F.heel = q.h ? q.h * smooth((t - q.t[1]) / 0.08) : 0;
          }
          this.airPole(F, 0.2);
          if (!A.X.free) this.kneeUp(F, A, this.k);
          this.kneeOff(F);
          return;
        }
        if (!kick) {
          if (t < 0.6) set('land', A.leadG, { ...A.fg });
          else if (t < 0.78) step('in', 0.6, 0.78, A.lead2, 0.05);
          else set('stand', A.lead2, toe);
        } else if (t < 0.17) {
          if (!w.p0) {
            w.p0 = { ...F.pos };
            w.v0 = mul(F.vel, 0.8);
          }
          const e = t / 0.17,
            to = add(A.kickG, UP, ANK);
          F.hold = false;
          F.pos = herm(w.p0, w.v0, to, V(0, -1.2, 0), 0.17, e);
          F.pos.y = Math.max(ANK, F.pos.y);
          const s0 = this.shinDir(F),
            a = norm(add(mul(A.fg, 0.6), UP, -0.75));
          F.a = norm(mix(F.a, a, 0.12));
          F.u = perp(mix(F.u, s0, 0.2), F.a);
        } else if (t < 0.4) set('land', A.kickG, { ...A.fg });
        else if (t < 0.57) step('in', 0.4, 0.57, A.kick2, 0.05);
        else set('stand', A.kick2, toe);
        this.airPole(F, 0.45);
        // お腹を上にして沈むので、ひざは上・つま先の側へ曲がる
        {
          const q = smooth((t - 0.02) / 0.12) * (1 - smooth((t - 0.5) / 0.2));
          F.pole = mix(
            F.pole,
            add(add(mul(rightOf(dirOf(this.yaw)), F.sg * 0.3), UP, 0.8), dirOf(this.yaw), 0.7),
            q
          );
        }
      }

      // ロールの着地後：両手で支えるあいだに、逆の足を後ろへ下ろし、蹴り足を手の間へ引き寄せ、最後に逆の足も寄せて立つ
      rollFoot(F, A, k, kick) {
        const t = (k - A.kl) * DT,
          B = this.fr,
          toe = dirOf(this.yaw + 0.2 * F.sg),
          i = F.i,
          W = (A.walk ||= [{}, {}]),
          w = W[i];
        const set = (id, to, a) => {
          if (w.on === id) return;
          w.on = id;
          F.pos = add(to, UP, ANK);
          F.a = a;
          F.u = { ...UP };
          this.land(F);
          F.st = 'kick';
          F.hold = true;
        };
        const step = (id, t0, t1, to, up) => {
          if (w.sw !== id) {
            w.sw = id;
            w.p = { ...F.pos };
          }
          const s = clamp((t - t0) / (t1 - t0), 0, 1);
          F.hold = false;
          F.pos = mix(w.p, add(to, UP, ANK), smooth(s));
          F.pos.y += up * Math.sin(Math.PI * s);
          F.a = norm(mix(F.a, add(toe, UP, -5 * up * Math.sin(Math.PI * Math.min(1, s * 1.15))), 0.14));
          F.u = perp(mix(F.u, UP, 0.14), F.a);
        };
        if (kick) {
          if (t < 0.24) set('land', A.kickG, { ...A.fL });
          else if (t < 0.46) step('in', 0.24, 0.46, A.kick2, 0.1);
          else set('stand', A.kick2, toe);
        } else if (t < 0.4) {
          const e = smooth((t - 0.24) / 0.16),
            s0 = this.shinDir(F);
          F.hold = false;
          F.pos = mix(
            add(V(this.p.x, this.pelY, this.p.z), inWay(A.wf, V(...keyAt(ROLLR, t)))),
            add(A.leadG, UP, ANK),
            e
          );
          F.pos.y = Math.max(ANK, F.pos.y);
          const a = norm(mix(norm(add(mul(B.f, 0.6), s0, -0.75)), toe, e));
          F.a = norm(mix(F.a, a, e > 0.6 ? 0.3 : 0.15));
          F.u = perp(mix(F.u, mix(s0, UP, e), 0.25), F.a);
        } else if (t < 0.52) set('land', A.leadG, toe);
        else if (t < 0.78) step('in', 0.52, 0.78, A.lead2, 0.13);
        else set('stand', A.lead2, toe);
        this.airPole(F, 0.3);
      }

      // 走りこみロールの着地後：蹴り足は床に残し、逆の足を横へ下ろして立つ
      riseFoot(F, A, k, kick) {
        if (kick) {
          if (!F.hold) {
            F.pos = add(A.kickG, UP, ANK);
            F.a = { ...A.fL };
            F.u = { ...UP };
            this.land(F);
            F.st = 'kick';
            F.hold = true;
          }
        } else if (!F.hold) {
          if (!A.lp) A.lp = { p: { ...F.pos }, a: F.a, u: F.u };
          const s = clamp((k - A.kl) / (A.ke - A.kl) / 0.66, 0, 1),
            e = smooth(s),
            to = dirOf(this.yaw + 0.3 * F.sg * (1 - s));
          F.pos = mix(A.lp.p, add(A.leadG, UP, ANK), e);
          F.pos.y = ANK + (A.lp.p.y - ANK) * (1 - e) + 0.07 * Math.sin(Math.PI * s);
          if (A.wf) F.pos = add(F.pos, A.X ? A.fL : A.wf[2], -0.5 * Math.sin(Math.PI * e)); // 頭と反対の側を回す
          F.a = norm(mix(A.lp.a, to, smooth(s * 1.1)));
          F.u = perp(mix(A.lp.u, UP, smooth(s * 1.1)), F.a);
          if (s >= 1) {
            F.a = to;
            F.u = { ...UP };
            this.land(F);
            F.st = 'kick';
            F.hold = true;
          }
        }
        this.airPole(F, 0.45);
      }
    }
  );
})();
