// 跳ぶ技：踏み切り、空中の体の向き、ブロックの跳び方
(() => {
  'use strict';
  const { SIT } = Takraw; // motion/form-ready.js
  const { addMethods, Player } = Takraw;
  const { HZ, DT, G, R, FR, AX, ANK, HR, THIGH, SHIN, FULL, HIPW, TH } = Takraw; // core/constants.js
  const { V, add, sub, mul, dot, cross, hlen, norm, mix, perp, UP, flat, dirOf, rightOf } = Takraw; // core/math.js
  const { yawOf, clamp, smooth, wrap, herm1, spin, keyAt, inWay, qdot, quatOf, frameOf } = Takraw; // core/math.js
  const { footSpec } = Takraw; // motion/touch.js
  const { turnMix } = Takraw; // motion/turn.js
  const { GF } = Takraw; // motion/form-ground.js
  const { ROLLG } = Takraw; // motion/form-roll.js
  const { FALLE, FALLG } = Takraw; // motion/form-scissors.js
  const { FBLK, BACKL, BACKK } = Takraw; // motion/form-block-head.js
  const { BLATE } = Takraw; // match/settings.js

  addMethods(
    Player,
    class {
      // 走りこみロールの座標：[走る向き, 上, ネットから離れる向き]
      wayFrame(sg) {
        return [this.offSide(sg), UP, V(this.side, 0, 0)];
      }

      // 体の向きを、動画から写した時刻ごとの形でつなぐ（四元数）
      slideKeys(A, yL) {
        A.ax = norm(cross(UP, mul(dirOf(yL), -1)));
        const W = v => inWay(A.wf, v),
          tu = (A.kc - A.kj) * DT,
          td = (A.kl - A.kc) * DT,
          end = (th, t) => {
            const B = this.frameAt(th, yL, A.ax);
            return [t, quatOf(B.u, B.f)];
          },
          K = A.K;
        A.ori = [
          ...this.frm(A.type).O.map(([t, u, f]) => {
            const a = norm(W(u));
            return [t <= 0 ? t : t < 1 ? t * tu : tu + (t - 1) * td, quatOf(a, perp(W(f), a))];
          }),
          ...(A.type === 'fall'
            ? (A.X ? A.X.E : FALLE).map(([t, u, f]) => {
                const a = norm(W(u));
                return [tu + td + t, quatOf(a, perp(W(f), a))];
              })
            : [end(K.thL, tu + td), end(K.thL + K.wL * 0.05, tu + td + 0.05)]),
        ];
        for (let i = 1; i < A.ori.length; i++)
          if (qdot(A.ori[i][1], A.ori[i - 1][1]) < 0) A.ori[i][1] = A.ori[i][1].map(e => -e);
      }

      slideFrame(k) {
        const A = this.act,
          q = keyAt(A.ori, (k - A.kj) * DT),
          s = smooth(
            (k - A.kg) /
              (A.quick
                ? Math.max(
                    26,
                    Math.abs(A.tw + A.dYaw) * 18,
                    A.kj - A.kg
                  ) /* 大きく向きを変えるときほど、時間をかけて回る */
                : A.kj - A.kg)
          );
        return s >= 1 ? frameOf(q) : turnMix(A, this.yaw, q, s);
      }

      // ネットに背を向けたとき、蹴り足と反対側になる向き
      offSide(sg) {
        return mul(rightOf(V(this.side, 0, 0)), -sg);
      }

      // 踏み切りから着地まで：体の重心は放物線でしか動かない
      jump(A, up, y0, yc, yl = 0.86) {
        const t = up * DT;
        A.kj = A.kc - up;
        A.y0 = y0;
        A.vy = (yc - y0) / t + (G * t) / 2;
        A.kl = A.kj + Math.round(((A.vy + Math.sqrt(A.vy * A.vy + 2 * G * (y0 - yl))) / G) * HZ);
        A.rootJ = add(A.rootC, A.vh, -t);
        A.rk = A.kj;
        A.kg = Math.max(this.k, A.kj - Math.round(((A.K && A.K.step) || 0.22) * HZ));
        A.kw = A.kg;
        A.ke = A.kl;
        A.pj = null;
      }

      // どの面を、ボールのどこへ当てるか
      spec(type, A, B, vout) {
        // 構えのときは、まだ球が上がっていないので、いつもの落ち方で考える
        const { f, out, sg } = A,
          dv = norm(sub(vout, A.ready ? add(add(mul(f, -2.45), out, -1.6), UP, -4.9) : this.m.velAt(A.kc)));

        // 正面の太もも：少し前へ下がった太ももの、まん中より少しお腹寄りにのせる
        if (type === 'thigh' && A.G === GF.lap) {
          const d = norm(add(add(f, out, -0.12), UP, clamp((B.y - 1.08) / 0.32, -0.42, 0.1))),
            n = perp(add(UP, f, -0.1), d),
            hip = add(add(B, n, -(TH + R)), d, -0.56 * THIGH),
            s = norm(add(add(mul(out, 0.08), f, -0.72), UP, -0.69));
          return { n, d, hip, ank: add(add(hip, d, THIGH), s, SHIN), hit: add(B, n, -R) };
        }

        // グラウンダー：つま先を下げ、足の甲で前へ押し出す
        if (type === 'instep' && A.G === GF.ground) {
          const n = norm(add(f, UP, clamp(dv.y / (hlen(dv) || 1), 0.45, 0.95)));
          return footSpec(B, n, perp(add(add(mul(UP, -1), f, 0.75), out, 0.12), n), 0.1, n);
        }

        // 足の甲：つま先を少し起こし、甲の上に球をのせる
        if (type === 'instep') {
          const n = norm(add(UP, f, -0.2));
          return footSpec(B, n, perp(add(add(f, UP, 0.3), out, 0.05), n), 0.115, n);
        }

        // 太もも：ひざを上げ、ももの上でボールをはね上げる
        if (type === 'thigh') {
          const n0 = norm(V(dv.x, Math.max(1.1, dv.y), dv.z)),
            dy = clamp((B.y - 1.075) / 0.3, -0.2, 0.5),
            d = norm(add(add(mul(out, 0.42), f, 0.9), UP, dy)),
            n = perp(n0, d),
            hip = add(add(B, n, -(TH + R)), d, -0.68 * THIGH),
            s = norm(add(add(mul(out, 0.05), f, -0.28), UP, -0.96));
          return { n, d, hip, ank: add(add(hip, d, THIGH), s, SHIN), hit: add(B, n, -R) };
        }
        if (type === 'inside' && A.G === GF.toss) {
          const n = norm(V(dv.x, Math.max(0.75, dv.y), dv.z));
          return footSpec(
            B,
            n,
            perp(add(add(mul(out, 0.75), f, 0.6), UP, 0.1), n),
            0.05,
            add(add(mul(f, -0.6), UP, 0.4), out, 0.1)
          );
        }
        if (type === 'inside') {
          const n = norm(V(dv.x, Math.max(0.62, dv.y), dv.z));
          return footSpec(B, n, perp(add(mul(f, 0.9), out, 0.35), n), 0.05, add(mul(out, 0.85), UP, 0.45));
        }
        if (type === 'head') {
          let n = norm(V(dv.x, clamp(dv.y, -0.1, 0.85), dv.z));
          if (dot(n, f) < 0.25) n = norm(add(n, f, 0.4));
          return { n, head: add(B, n, -(R + HR)), hit: add(B, n, -R) };
        }
        const d = norm(vout);

        // インサイドサーブ：つま先を起こして体のほうへ向け、足の内側の土ふまずでとらえる
        if (type === 'serve' && A.G.ins) {
          const n = A.feint
            ? norm(V(dv.x, clamp(dv.y, 0.35 * hlen(dv), 0.8 * hlen(dv)), dv.z))
            : norm(add(d, UP, 0.12));
          return footSpec(B, n, perp(add(mul(out, -0.8), UP, 0.6), n), 0.06, add(mul(out, -0.5), UP, -0.86));
        }

        // フェイントサーブ：つま先を上へ向け、足裏で押し出す
        if (type === 'serve' && A.feint) {
          const n = norm(V(dv.x, clamp(dv.y, 0.35 * hlen(dv), 1.1 * hlen(dv)), dv.z)),
            a = perp(add(UP, out, 0.18), n),
            c = add(B, n, -(R + FR));
          return { n, a, u: mul(n, -1), ank: add(add(c, a, -0.05), n, -AX), hit: add(B, n, -R) };
        }

        // 専用サーブ：つま先を伸ばし、足の甲（インステップ）の真ん中でとらえる
        if (type === 'serve' && A.G.pf) {
          const n = norm(add(d, UP, 0.12));
          return footSpec(B, n, perp(add(mul(out, A.G.ta || 0.2), UP, 0.97), n), 0.075, n);
        }

        // 足の甲の内側でとらえる
        if (type === 'serve') {
          const n = norm(add(d, UP, 0.12));
          return footSpec(
            B,
            n,
            perp(add(mul(out, 0.3), UP, 0.95), n),
            0.06,
            add(add(mul(n, 0.8), out, -0.45), UP, -0.3)
          );
        }
        let leg = norm(add(add(mul(UP, 0.9), V(-this.side, 0, 0), this.spk(type).leg), norm(flat(d)), 0.08));
        // シザースは利き足側の肩の上、ロールは反対の肩の上でボールをとらえる
        if (this.spk(type).side) leg = norm(add(leg, this.offSide(sg), -this.spk(type).side));

        // フェイント：アタックと同じ振り上げから、つま先をネットへ向けて足首を返し、足裏でボールを押し出す
        if (A.feint) {
          const n = norm(V(dv.x, Math.max(0.75, dv.y), dv.z)),
            a = perp(add(V(-this.side * 0.9, 0, 0), this.offSide(sg), -0.35), n),
            c = add(B, n, -(R + FR));
          return { n, a, u: mul(n, -1), ank: add(add(c, a, -0.05), n, -AX), hit: add(B, n, -R), leg };
        }
        return { ...footSpec(B, d, perp(add(mul(leg, 0.75), out, 0.55), d), 0.07, mul(leg, -1)), leg };
      }

      geom(type, A, B, S) {
        const { f, r, out, sg } = A,
          side = (o, l) => {
            const c = add(add(V(B.x, 0, B.z), f, -o), out, -l);
            return c;
          };
        if (A.G) {
          const G = A.G;
          let pel;
          if (type === 'thigh') {
            const o0 = G.O.find(e => e[0] === 0),
              u = norm(inWay(A.wf, o0[1])),
              ff = perp(inWay(A.wf, o0[2]), u);
            pel = add(S.hip, cross(ff, u), -sg * HIPW);
          } else pel = add(S.ank, inWay(A.wf, V(...keyAt(G.K, 0))), -1);
          const c = flat(pel);
          // 腰の高さを、ひざを伸ばした足がちょうど球に届く所に合わせる
          if (G.st) {
            const o0 = G.O.find(e => e[0] === 0),
              u = norm(inWay(A.wf, o0[1])),
              hr = mul(cross(perp(inWay(A.wf, o0[2]), u), u), sg * HIPW),
              d = sub(S.ank, add(c, hr)),
              z = d.x * d.x + d.z * d.z;
            pel.y = clamp(d.y - Math.sqrt(FULL * FULL - z), G.h[0], G.h[1]);
            A.fl = Math.min(FULL, Math.hypot(d.x, d.y - pel.y, d.z));
          }
          return {
            root: c,
            py: clamp(pel.y, G.h[0], G.h[1]),
            plant: add(add(add(c, out, G.pl[0]), f, G.pl[1]), UP, ANK),
          };
        }
        if (type === 'head' && A.sit) {
          // 腰の高さで合わせ、足りないぶんだけ上体をたおす
          const T = SIT.trunk,
            hip = clamp(S.head.y - T * Math.cos(SIT.lean), ...SIT.hip),
            an = Math.acos(clamp((S.head.y - hip) / T, 0.3, 0.95)),
            c = add(V(S.head.x, 0, S.head.z), f, -T * Math.sin(an) - 0.02);
          A.sit.tilt = Math.tan(an);
          return { root: c, plant: add(c, UP, ANK), py: hip };
        }
        if (type === 'head') {
          const c = add(V(S.head.x, 0, S.head.z), f, -0.1);
          return { root: c, plant: add(add(c, out, -0.12), UP, ANK), py: 0.955 };
        }
        // スパイク：頭をネット側（シザースは少し横）へ倒しながら、肩の上のボールへ足を振り上げる
        const K = this.spk(type);
        A.ax = norm(cross(UP, add(mul(V(-this.side, 0, 0), K.dn), this.offSide(sg), K.dl)));
        A.thC = K.thC;
        const M = this.frm(type),
          wf = M ? this.wayFrame(sg) : null,
          pr = wf ? norm(cross(inWay(wf, M.C[2]), inWay(wf, M.C[1]))) : spin(r, A.ax, A.thC),
          hip = add(S.ank, S.leg, -(K.ext || 0.81) + (A.feint ? 0.02 : 0)),
          pel = add(hip, pr, -sg * HIPW);
        return { root: flat(pel), py: pel.y, plant: V() };
      }

      // quick = おそく押したぶん（秒）。踏み切りの準備を短くして、すばやく跳ぶ
      startBlock(dz, kind = 'back', vin = null, quick = 0) {
        // back = 背中ブロック（背を向けてまっすぐ跳ぶ） / foot = 足ブロック（横向きで、ネット側の脚をネットに沿って上げ、体全体で壁を作る）
        const net = V(-this.side, 0, 0),
          back = kind === 'back',
          S = t => Math.round(t * HZ),
          kc = this.k + S(0.455 - quick);

        // 背中は、跳ね返りが相手コートの中へ向くよう少し内側へ向ける
        const to = norm(V(-this.side * 4.2, 0, -this.p.z)),
          n0 = vin && Math.abs(vin.x) > 3 ? norm(add(to, norm(flat(vin)), -1)) : norm(add(net, to)),
          aim = dirOf(yawOf(net) + clamp(wrap(yawOf(n0) - yawOf(net)), -0.45, 0.45));
        const s = Math.sign(dz) || 1,
          f = back ? mul(aim, -1) : V(0, 0, s),
          r = rightOf(f),
          foot = back || dot(r, net) > 0 ? 1 : 0,
          sg = foot ? 1 : -1;
        const turn = wrap(yawOf(f) - this.yaw),
          mxT = 1 - (0.75 * quick) / BLATE,
          dYaw = back ? clamp(turn, -1.1 * mxT, 1.1 * mxT) : clamp(turn, -1.5 * mxT, 1.5 * mxT),
          K = this.m.blk,
          run = !back && K && K.run && K.p === this ? clamp(s * this.v.z, 0, 4.5) : 0,
          go = 0.195 + 0.1845 * run,
          vh0 = back ? V() : V(0, 0, s * (0.6 + 0.26 * run));
        // 走りこんだときは、その勢いで横へ長く跳ぶ
        let vh = vh0;
        let root = V(
          this.side * (back ? 0.4 : 0.54),
          0,
          clamp(
            this.p.z +
              (back
                ? dz
                : run
                  ? s * clamp(s * dz - 0.34, go * 0.85, go * 1.2)
                  : clamp(dz - s * 0.34, -0.4 * (1 + 0.5 * this.ab.blk), 0.4 * (1 + 0.5 * this.ab.blk))),
            -2.7 + (s < 0 ? 0.3 * (0.26 * run) : 0),
            2.7 - (s > 0 ? 0.3 * (0.26 * run) : 0)
          )
        );

        // おそく押したとき：立っている所から、ふだんと同じ速さで寄りながら踏み切り、残りは跳びながら寄る（横を先に合わせる）
        if (quick > 0) {
          const w = quick / BLATE,
            up = 0.325 - 0.4 * quick,
            T = (kc - this.k) * DT,
            D = flat(sub(root, this.p)),
            st = 4.4 * (T - up),
            z = clamp(D.z, -st, st),
            x = clamp(D.x, -Math.sqrt(Math.max(0, st * st - z * z)), Math.sqrt(Math.max(0, st * st - z * z)));
          let v = V((D.x - x) / 0.6, 0, (D.z - z) / up);
          const l = hlen(v);
          if (l > 2.8) v = mul(v, 2.8 / l);
          vh = mix(vh0, v, w);
          root = mix(root, add(V(this.p.x + x, 0, this.p.z + z), v, up), w);
        }
        const A = (this.act = {
          type: 'block',
          kind,
          quick,
          foot,
          sg,
          k0: this.k - 1,
          kc,
          yaw0: this.yaw,
          yr0: this.yawR,
          dYaw,
          tw: turn - dYaw,
          f,
          r,
          out: mul(r, sg),
          p0: { ...this.p },
          v0: { ...this.v },
          vh,
          rootC: root,
          done: true,
          ax: r,
          thC: back ? 0.08 : 0.5,
          keys: back ? [BACKL, BACKK] : foot ? [FBLK.L, FBLK.K] : [FBLK.K, FBLK.L],
        });
        if (!back) {
          A.wf = [f, UP, net];
          A.hi = true;
          A.jf = [0, -0.02];
          A.arms = foot ? [FBLK.A, FBLK.B] : [FBLK.B, FBLK.A];
        }
        A.outJ = mul(rightOf(dirOf(this.yaw + dYaw)), sg);
        this.jump(A, S(0.325 - 0.4 * quick), 0.98, 1.5 + 0.1 * this.ab.blk);
        if (!back) {
          const tu = (A.kc - A.kj) * DT,
            td = (A.kl - A.kc) * DT;
          A.ori = FBLK.O.map(([t, u, g]) => {
            const a = norm(inWay(A.wf, u));
            return [t <= 0 ? t : t < 1 ? t * tu : tu + (t - 1) * td, quatOf(a, perp(inWay(A.wf, g), a))];
          });
          for (let i = 1; i < A.ori.length; i++)
            if (qdot(A.ori[i][1], A.ori[i - 1][1]) < 0) A.ori[i][1] = A.ori[i][1].map(e => -e);
        }
      }

      fallAt(t) {
        const A = this.act,
          K = A.K,
          G = A.X ? A.X.G : FALLG,
          s = t / 0.12;
        return t < 0.12
          ? [herm1(K.yl, A.vl, G[0][1][0], A.X ? A.X.gs : -2, 0.12, s), 0, G[0][1][2] * smooth(s), 0]
          : keyAt(G, t);
      }

      riseAt(t) {
        const A = this.act,
          K = A.K,
          G = ROLLG[0][1],
          s = t / 0.12;
        return t < 0.12
          ? [herm1(K.yl, A.vl, G[0], 0, 0.12, s), herm1(K.thL, K.wL, G[1], 0, 0.12, s), G[2] * smooth(s), 0]
          : keyAt(ROLLG, t);
      }

      landSpot(F) {
        const A = this.act;
        return add(
          add(
            A && A.kj ? add(A.rootC, A.vh, (A.kl - A.kc) * DT) : flat(this.p),
            rightOf(dirOf(this.yaw)),
            F.sg * 0.15
          ),
          dirOf(this.yaw),
          F.i ? 0.06 : -0.04
        );
      }

      frameAt(th, yaw = this.yaw, ax = this.ax) {
        const f = dirOf(yaw),
          r = rightOf(f);
        return th ? { f: spin(f, ax, th), u: spin(UP, ax, th), r: spin(r, ax, th) } : { f, u: UP, r };
      }

      // 空中：腰から見た足の位置（体と一緒に回る）
      keyPos(F, k) {
        const A = this.act,
          t = (k - A.kj) * DT,
          K = A.keys[F.i],
          q = A.wf
            ? null
            : keyAt(
                K.map(e => [
                  e[0] <= 0
                    ? e[0]
                    : e[0] < 1
                      ? e[0] * (A.kc - A.kj) * DT
                      : (A.kc - A.kj + (e[0] - 1) * (A.kl - A.kc)) * DT,
                  e[1],
                ]),
                t
              ),
          B = this.fr;
        if (A.wf) return add(V(this.p.x, this.pelY, this.p.z), this.wayKey(K, k));
        const hip = add(V(this.p.x, this.pelY, this.p.z), B.r, F.sg * HIPW);
        return add(add(add(hip, B.f, q[0]), B.u, q[1]), B.r, F.sg * q[2]);
      }

      // 走りこみロール：コートから見た向きで決めた手足の位置
      wayKey(K, k) {
        const q = keyAt(K, this.jumpAt(k));
        return inWay(this.act.wf, V(q[0], q[1], q[2]));
      }

      // 動きの表の時刻：0 = 踏み切り、1 = 当たり、2 = 着地（踏み切りの前は秒）
      jumpAt(k) {
        const A = this.act;
        return k <= A.kj
          ? (k - A.kj) * DT
          : k <= A.kc
            ? (k - A.kj) / (A.kc - A.kj)
            : 1 + (k - A.kc) / (A.kl - A.kc);
      }

      lift(F, s0 = 0) {
        F.tg = null;
        F.st = 'swing';
        F.s = F.s0 = s0;
        F.from = { ...F.pos };
        F.g = null;
        F.cl = 0;
        F.hold = false;
      }

      land(F) {
        F.st = 'stance';
        F.arc = false;
        F.age = 0;
        F.pos.y = ANK;
        F.plant = { ...F.pos };
        F.ay = yawOf(F.a);
      }

      // 上げた脚が自分の頭に当たらないよう、腰から見て頭の方向から離す
      offHead(h, d, f) {
        const H = norm(sub(this.heaP, h)),
          c = dot(d, H),
          m = 0.5;
        if (c < Math.cos(m)) return d;
        return add(mul(H, Math.cos(m)), norm(add(add(d, H, -c), f, 0.15)), Math.sin(m));
      }

      // 膝は必ず体の前側へ曲がる
      airPole(F, out) {
        const B = this.fr,
          h = add(V(this.p.x, this.pelY, this.p.z), B.r, F.sg * HIPW);
        F.pole = add(cross(B.r, norm(sub(F.pos, h))), B.r, F.sg * out);
      }
    }
  );
})();
