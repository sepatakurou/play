// 選手1人の土台：技を始める、走る、1歩（1/240秒）進める
(() => {
  'use strict';
  const { SIT } = Takraw; // motion/form-ready.js
  const { STYLE } = Takraw;
  const { HZ, DT, G, FR, HEEL, TOE, AX, ANK, HR } = Takraw; // core/constants.js
  const { V, add, sub, mul, dot, hlen, norm, mix, UP, flat, dirOf, rightOf, yawOf } = Takraw; // core/math.js
  const { clamp, lerp, smooth, wrap, herm1, herm, inWay } = Takraw; // core/math.js
  const { footGap, thighGap, headGap } = Takraw; // motion/touch.js
  const { FRAME, RING } = Takraw; // motion/skeleton.js
  const { SPK } = Takraw; // motion/form-attack.js
  const { GF } = Takraw; // motion/form-ground.js
  const { SCISL, FALLZ, SCISK } = Takraw; // motion/form-scissors.js
  const { FORM } = Takraw; // motion/form-table.js
  const { HEADK } = Takraw; // motion/form-block-head.js
  const { AB0 } = Takraw; // ability/base.js
  const { RAD, EASE } = Takraw; // match/settings.js

  class Player {
    constructor(m, side, role) {
      this.ab = AB0;
      this.m = m;
      this.side = side;
      this.role = role;
      // ネットに向かって右がアタッカー（A）、真ん中がサーバー（S）、左がトサー（T）
      this.job = role ? (side < 0 === (role === 2) ? 'A' : 'T') : 'S';
      this.p = V(side * [4.25, 2, 2][role], 0, [0, -1.7, 1.7][role]);
      this.v = V();
      this.vd = V();
      this.yaw = side < 0 ? 0 : Math.PI;
      this.yawR = 0;
      this.yawT = this.yaw;
      this.pelY = 0.9;
      this.pelV = 0;
      this.lean = V();
      this.acc = V();
      this.twist = 0;
      this.th = 0;
      this.ax = V(0, 0, 1);
      this.look = V(0, 0, 0);
      this.act = null;
      this.ready = 1;
      // サーブを待つ低い構え：low = いまの低さ、lowT = 向かう先、knel = 手をひざに置いている度合い
      this.low = this.lowT = this.knel = 0;
      // となりの人と手を合わせる（左手, 右手）：pat = 度合い、patT = 向かう先、patAt = 手の行き先
      this.pat = [0, 0];
      this.patT = [0, 0];
      this.patAt = [V(), V()];
      this.spread = 0.3;
      this.tz = null;
      this.goal = null;
      this.cheer = 0;
      const f = dirOf(this.yaw),
        r = rightOf(f);
      this.feet = [0, 1].map(i => {
        const pos = add(add(this.p, r, (i ? 1 : -1) * 0.14), UP, ANK);
        return {
          i,
          sg: i ? 1 : -1,
          st: 'stance',
          age: 9,
          pos,
          plant: { ...pos },
          prev: { ...pos },
          vel: V(),
          a: { ...f },
          u: { ...UP },
          s: 0,
          s0: 0,
          from: pos,
          ay: this.yaw,
          top: 0,
        };
      });
      this.cur = new Float32Array(FRAME);
      this.old = new Float32Array(FRAME);
      this.ring = new Float32Array(FRAME * RING);
      this.heaP = V(this.p.x, 1.6, this.p.z);
      this.pose();
      this.keepFix();
      this.old.set(this.cur);
    }

    get k() {
      return this.m.k;
    }

    // その選手だけの形（なければ、みんなと同じ形）
    sty(t) {
      const X = STYLE[this.ab.form];
      return X && X[t];
    }

    spk(t) {
      const X = this.sty(t);
      return X ? X.S : SPK[t];
    }

    frm(t) {
      return this.sty(t) || FORM[t];
    }

    // 近いほうの回り方で、向きたいほうへ体を回す。合間（easy）は、回りはじめをやわらかくし、真うしろの前後で回る向きを入れかえない
    turnTo(to) {
      let e = wrap(to - this.yaw);
      if (!this.easy) {
        this.yawR = clamp(this.yawR + (144 * e - 24 * this.yawR) * DT, -10, 10);
      } else {
        const [w, top, acc] = EASE.yaw[this.easy],
          s = Math.abs(this.yawR) > 0.5 ? Math.sign(this.yawR) : this.inner();
        if (Math.abs(e) > 2.3 && e * s < 0) e += 2 * Math.PI * s;
        // 技から残った速い回転は、いきなり切らずに落とす
        const most = Math.max(top, Math.abs(this.yawR) - acc * DT);
        this.yawR = clamp(this.yawR + clamp(w * w * e - 2 * w * this.yawR, -acc, acc) * DT, -most, most);
      }
      this.yaw += this.yawR * DT;
    }

    // 真うしろへ回るときは、コートのまん中（味方）を見ながら回る。返すのは回る向き
    inner() {
      return Math.cos(this.yaw) * this.p.z > 0 ? -1 : 1;
    }

    get airborne() {
      const A = this.act;
      return !!(A && A.kj && this.k > A.kj && this.k <= A.kl);
    }

    // きき足：1 = 右、0 = 左
    get dom() {
      return this.ab.foot === 'L' ? 0 : 1;
    }

    // --- 打つ動作の開始。n ステップ後に B の位置のボールへ触れる ---
    begin(type, n, B, foot, yawC, launch, meta) {
      const pre = this.act && this.act.ready ? this.act : null;
      if (pre) for (const F of this.feet) if (F.hold) F.st = 'stance';
      const sg = foot ? 1 : -1,
        f = dirOf(yawC),
        r = rightOf(f),
        out = mul(r, sg),
        kc = this.k + n;
      const A = (this.act = {
        type,
        foot,
        sg,
        k0: this.k - 1,
        kc,
        B: { ...B },
        yaw0: this.yaw,
        yr0: this.yawR,
        dYaw: wrap(yawC - this.yaw),
        f,
        r,
        out,
        p0: { ...this.p },
        v0: { ...this.v },
        launch,
        meta,
        done: false,
        feint: !!meta && ((!!SPK[type] && meta.kind === 'feint') || !!meta.dink),
      });
      A.G =
        GF[
          type === 'inside'
            ? meta && meta.kind === 'toss'
              ? 'toss'
              : 'pass'
            : A.feint && type === 'serve'
              ? 'dink'
              : type === 'thigh' && meta && meta.lap
                ? 'lap'
                : type === 'instep' && meta && meta.low
                  ? 'ground'
                  : type
        ];
      {
        const X = type === 'serve' && this.sty(A.feint ? 'dk' : 'sv');
        if (X) A.G = X;
      }
      A.ready = !!meta && !!meta.ready;
      if (A.G) A.wf = [out, UP, f];
      if (type === 'head' && B.y < SIT.top && this.m.headFirst(this)) A.sit = {};
      A.vout = launch(B);
      A.spec = this.spec(type, A, B, A.vout);
      const g = this.geom(type, A, B, A.spec);
      A.rootC = g.root;
      A.plant = g.plant;
      A.py = g.py;
      const W = A.G
          ? [A.G.pre, 0.12, A.G.post]
          : {
              head: A.sit ? [0.42, 0.1, SIT.stay] : [0.3, 0.1, 0.14],
              roll: [0.34, 0.05, 0.1],
              slide: [0.34, 0.06, 0.1],
              scis: [0.27, 0.12, 0.1],
              fall: [0.33, 0.1, 0.1],
            }[type],
        S = t => Math.round(t * HZ);
      A.kw = kc - Math.min(n, S(W[0]));
      A.kb = kc - Math.min(S(W[1]), Math.round(n * 0.5));
      A.ke = kc + S(W[2]);
      A.kp = kc - Math.max(S(0.07), Math.round((kc - A.kw) * 0.4));
      A.rk = kc;
      A.vh = V();
      if (A.G) this.groundKeys(A, pre);
      if (A.sit) this.sitFeet(A);
      if (type === 'head') {
        const rise = A.spec.head.y - 1.585;
        if (rise > 0.05) {
          const vy = Math.sqrt(2 * G * rise);
          this.jump(A, Math.min(n - 24, S(vy / G)), 0.955, A.py + rise);
          A.keys = [HEADK, HEADK];
        }
      }
      const K = this.spk(type);
      if (K) {
        A.X = this.sty(type);
        const left = this.offSide(sg),
          yJ = yawC + (K.twJ - K.twC) * sg,
          turn = K.face
            ? {
                ...K,
                twL: K.face.reduce(
                  (o, b) => {
                    const y = yawOf(
                      add(mul(left, -Math.sin(b * RAD)), V(this.side, 0, 0), Math.cos(b * RAD))
                    );
                    return [y, o[1] + wrap(y - o[0]) * sg];
                  },
                  [yawC, K.twC]
                )[1],
              }
            : type === 'fall'
              ? {
                  ...K,
                  twL:
                    K.twC +
                    (wrap(yawOf(add(mul(left, -0.906), V(this.side, 0, 0), -0.423)) - yawC) +
                      wrap(
                        yawOf(add(mul(left, -0.469), V(this.side, 0, 0), -0.883)) -
                          yawOf(add(mul(left, -0.906), V(this.side, 0, 0), -0.423))
                      )) *
                      sg,
                }
              : K;
        // 倒れ込みは、体をネットのほうへねじりながら蹴り足と反対側へ倒れ、最後は蹴り足の側・ネット寄りを向いて立つ
        A.K = turn;
        A.vh = add(
          mul(left, meta && meta.run !== undefined ? meta.run : K.run),
          V(this.side, 0, 0),
          K.away || 0
        );
        A.dYaw = wrap(yJ - this.yaw);
        A.outJ = mul(rightOf(dirOf(yJ)), sg);
        this.jump(A, S(K.up), K.y0, A.py, K.yl);
        const M = this.frm(type);
        A.keys = M ? [M.L, M.K] : [SCISL, SCISK];
        A.grd = type !== 'scis';
        if (!foot) A.keys.reverse();
        if (M) {
          A.wf = this.wayFrame(sg);
          A.arms = foot ? [M.A, M.B] : [M.B, M.A];
        }

        // 着地点は放物線から先に決まる。手足をそこへ合わせる
        if (A.grd) {
          const yL = yawC + (A.K.twL - K.twC) * sg,
            fL = (A.fL = dirOf(yL)),
            rL = rightOf(fL),
            PL = (A.PL = add(A.rootC, A.vh, (A.kl - A.kc) * DT)),
            oS = mul(rightOf(dirOf(yL + 1.1 * sg)), sg);
          A.vl = A.vy - G * (A.kl - A.kj) * DT;
          if (type === 'fall') {
            const Q = add(PL, A.vh, 0.05),
              at = (l, y, a) => add(Q, inWay(A.wf, V(l, y, a))),
              o = mul(rL, sg);
            A.fg = norm(inWay(A.wf, V(-0.88, 0, -0.47)));
            const Z = M.Z || FALLZ;
            A.at = at;
            A.leadG = Z.lead ? at(...Z.lead) : null; // 書いていなければ、逆の足は宙に上げたまま着地する
            A.kickG = at(...Z.kick);
            A.hands = [-1, 1].map(s => (s === sg ? at(...Z.h1) : at(...Z.h0)));
            A.PS = at(...Z.ps);
            A.kick2 = add(A.PS, o, 0.13);
            A.lead2 = add(A.PS, o, -0.13);
            A.ke = A.kl + S(1);
            this.slideKeys(A, yL);
          } else if (type === 'roll') {
            A.kickG = add(add(PL, fL, -0.3), rL, sg * 0.1);
            A.hands = [-1, 1].map(s => add(add(add(PL, fL, 0.55), rL, s * 0.2), UP, 0.028));
            A.PS = add(PL, fL, 0.36);
            A.kick2 = add(A.PS, oS, 0.13);
            A.lead2 = add(A.PS, oS, -0.13);
            A.leadG = add(add(PL, fL, -0.42), rL, -sg * 0.06);
            A.ke = A.kl + S(0.8);
            this.slideKeys(A, yL);
          } else {
            A.kickG = add(add(PL, fL, -0.05), rL, sg * 0.12);
            A.hands = [-1, 1].map(s => add(add(add(PL, fL, 0.52), rL, s * 0.25 + sg * 0.08), UP, 0.028));
            A.PS = add(A.kickG, oS, -0.13);
            A.leadG = add(A.PS, oS, -0.13);
            A.ke = A.kl + S(0.62);
            this.slideKeys(A, yL);
          }
        }
      }
      return A;
    }

    // --- 体の移動 ---
    move() {
      const A = this.act,
        v0 = this.v,
        k = this.k;
      if (A && A.G) this.groundMove(A, k);
      else if (A && k <= A.rk) {
        const T = (A.rk - A.k0) * DT,
          s = (k - A.k0) / (A.rk - A.k0),
          to = A.kj ? A.rootJ : A.rootC,
          n = flat(herm(A.p0, A.v0, to, A.kj ? A.vh : mul(sub(to, A.p0), 0.25 / T), T, s));
        this.v = mul(sub(n, this.p), HZ);
        this.p = n;
        const y = A.yaw0 + herm1(0, A.yr0, A.dYaw, 0, T, s);
        this.yawR = (y - this.yaw) * HZ;
        this.yaw = y;
      } else if (this.airborne) {
        this.v = { ...A.vh };
        this.p = add(this.p, this.v, DT);
        this.yawR = 0;
        if (A.tw) this.yaw = A.yaw0 + A.dYaw + A.tw * smooth((k - A.kj + 4) / (A.kc - A.kj));
        if (A.K)
          this.yaw =
            A.yaw0 +
            A.dYaw +
            A.sg *
              ((A.K.twC - A.K.twJ) * smooth((k - A.kj) / (A.kc - A.kj)) +
                (A.K.twL - A.K.twC) * smooth((k - A.kc) / (A.kl - A.kc)));
      } else if (A && A.type === 'fall' && k > A.kl) {
        // 逆の足→両手→蹴り足の順に着き、腕立てのように沈んでから立つ
        const t = (k - A.kl) * DT,
          g = this.fallAt(t),
          n = mix(add(A.PL, A.vh, 0.05 * (1 - Math.exp(-t / 0.05))), A.PS, g[2]),
          y = A.yaw0 + A.dYaw + A.sg * (A.K.twL - A.K.twJ + g[3]);
        this.v = mul(sub(n, this.p), HZ);
        this.p = n;
        this.yawR = (y - this.yaw) * HZ;
        this.yaw = y;
      } else if (A && A.type === 'roll' && k > A.kl) {
        // 両手で支えて足を入れかえ、ネットの方を向いて立つ
        const t = (k - A.kl) * DT,
          g = this.riseAt(t),
          n = mix(add(A.PL, A.vh, 0.05 * (1 - Math.exp(-t / 0.05))), A.PS, g[2]),
          y = A.yaw0 + A.dYaw + A.sg * (A.K.twL - A.K.twJ + g[3]);
        this.v = mul(sub(n, this.p), HZ);
        this.p = n;
        this.yawR = (y - this.yaw) * HZ;
        this.yaw = y;
      } else if (A && A.type === 'slide' && k > A.kl) {
        // 三点着地から起き上がる
        const q = (k - A.kl) / (A.ke - A.kl),
          t = (k - A.kl) * DT,
          n = mix(add(A.PL, A.vh, 0.04 * (1 - Math.exp(-t / 0.04))), A.PS, smooth((q - 0.22) / 0.78)),
          y = A.yaw0 + A.dYaw + A.sg * (A.K.twL - A.K.twJ + 1.1 * smooth((q - 0.42) / 0.58));
        this.v = mul(sub(n, this.p), HZ);
        this.p = n;
        this.yawR = (y - this.yaw) * HZ;
        this.yaw = y;
      } else {
        const g = this.goal;
        let vd = V();
        this.yawT = this.faceT ?? this.yaw;
        if (this.stick) {
          const l = hlen(this.stick);
          vd = mul(this.stick, ((this.dash ? 6 : 4.9) * this.ab.spd) / Math.max(1, l));
          if (hlen(vd) > 1 && !(this.m.blk && this.m.blk.p === this && this.m.touch.n === 2)) {
            const b = sub(this.m.ball.p, this.p);
            this.yawT = yawOf(flat(b));
          }
        }

        // 助走
        else if (g && g.vel) {
          vd = add(g.vel, flat(sub(g, this.p)), 7);
          const l = hlen(vd),
            cap = g.cap || 6;
          if (l > cap) vd = mul(vd, cap / l);
        } else if (g) {
          // via = 途中で通る所
          const d = sub(g.via || g, this.p),
            L = hlen(sub(g, this.p));
          if (L > 0.05) {
            const sp = this.pace
              ? Math.min((g.top || 5.2) * this.ab.spd, this.pace, Math.sqrt(2 * EASE.stop * L), L * 6)
              : Math.min(
                  this.slow || 9,
                  (g.top || 5.2) * this.ab.spd,
                  Math.max(L * 4.5, g.t > 0 ? (L / Math.max(0.12, g.t - 0.1)) * 1.1 : 0)
                );
            vd = mul(norm(flat(d)), Math.min(sp, L * 9));
            if (g.t !== undefined) g.t -= DT;
          }
        }
        if (this.av && !this.stick) {
          const w = norm(this.av),
            o = dot(vd, w);
          vd = add(add(vd, w, o < 0 ? -o : 0), this.av);
        }
        if (A) vd = mul(vd, A.sit ? 0.05 : 0.2);
        this.vd = vd;
        // 合間は、前の技の勢いを持ちこしすぎない
        if (this.pace && hlen(this.v) > EASE.most) this.v = mul(this.v, EASE.most / hlen(this.v));
        const dv = sub(vd, this.v),
          l = hlen(dv),
          sp = hlen(this.v),
          a = lerp(20, 13, clamp(sp / 6, 0, 1)) * this.ab.spd * DT;
        // 合間（pace）は、ゆっくり走り出して、ゆっくり止まる
        this.v = add(
          this.v,
          dv,
          this.pace
            ? Math.min(1, (EASE.run * DT) / (l || 1))
            : l < a
              ? 1
              : Math.min(1, 11 * DT + (a / l) * 0.35)
        );
        this.p = add(this.p, this.v, DT);
        this.turnTo(this.yawT);
      }
      const lim = this.side;
      // ネットは越えない
      if (this.p.x * lim < 0.28) {
        this.p.x = lim * 0.28;
        if (this.pace && this.v.x * lim < 0) this.v.x = 0;
      }
      const a = mul(sub(this.v, v0), HZ),
        al = hlen(a);
      this.acc = mix(this.acc, mul(a, al > 22 ? 22 / al : 1), 14 * DT);
      // 体の傾き・回転
      let th = 0;
      if (A) {
        if (A.type === 'fall' && k > A.kj) {
          this.ax = A.ax;
          th = Math.acos(clamp(this.slideFrame(k).u.y, -1, 1));
        } else if (A.K && k > A.kj) {
          const K = A.K;
          this.ax = (A.type === 'roll' || A.type === 'fall') && k > A.kl ? rightOf(dirOf(this.yaw)) : A.ax;
          const u = (A.kc - A.kj) * DT,
            d = (A.kl - A.kc) * DT;
          th =
            k <= A.kc
              ? herm1(0, K.w0, K.thC, K.wC, u, (k - A.kj) / (A.kc - A.kj))
              : k <= A.kl
                ? herm1(K.thC, K.wC, K.thL, K.wL, d, (k - A.kc) / (A.kl - A.kc))
                : A.type === 'roll'
                  ? this.riseAt((k - A.kl) * DT)[1]
                  : K.thL +
                    0.07 * (1 - Math.exp((-(k - A.kl) * DT * K.wL) / 0.07)) +
                    (2 * Math.PI - K.thL - 0.07) * smooth(((k - A.kl) / (A.ke - A.kl) - 0.14) / 0.86);
        } else if (A.type === 'block' && k > A.kj) {
          this.ax = A.ax;
          th = A.thC * Math.sin(Math.PI * clamp((k - A.kj) / (A.kl - A.kj), 0, 1)) ** 0.8;
        }
      }
      this.th = A ? th : this.th * (1 - 9 * DT);
      if (A && k >= A.ke) {
        if (A.grd) this.th = 0;
        else if (A.kj) {
          this.pelV = Math.max(-3.2, this.vyNow);
          if (A.type !== 'scis' && !A.hi) this.th = 0;
          if (A.hi) {
            this.th = 0;
            this.sq = 0.75;
          }
          for (const F of this.feet) {
            if ((A.type === 'scis' || A.hi) && F.i === A.foot) {
              F.arc = true;
              continue;
            }
            F.pos = add(this.landSpot(F), UP, ANK);
            F.a = dirOf(this.yaw);
            F.u = { ...UP };
            this.land(F);
          }
        }
        this.act = null;
      }
    }

    // ボールが当たる体の形
    solids() {
      const o = [
        ['背中', this.pel, this.nec, 0.125, 0.45, mul(sub(this.shos[1], this.shos[0]), 0.4)],
        ['頭', this.heaP, this.heaP, HR, 0.5],
      ];
      for (const F of this.feet) {
        const c = add(F.pos, F.u, -AX),
          i = F.i;
        o.push(
          ['足', add(c, F.a, HEEL), add(c, F.a, TOE), FR, 0.55],
          ['脚', this.knees[i], F.pos, 0.055, 0.5],
          ['脚', this.hips[i], this.knees[i], 0.08, 0.5]
        );
      }
      return o;
    }

    gap(A) {
      return A.type === 'head'
        ? headGap(this.heaP, this.m.ball.p)
        : A.type === 'thigh'
          ? thighGap(this.hips[A.foot], this.knees[A.foot], this.m.ball.p)
          : footGap(this.feet[A.foot].pos, this.feet[A.foot].a, this.feet[A.foot].u, this.m.ball.p);
    }

    step() {
      this.old.set(this.cur);
      if (this.sq) this.sq *= 1 - 4.5 * DT;
      for (const i of [0, 1]) {
        const w = this.pat[i] + (this.patT[i] - this.pat[i]) * 8 * DT;
        this.pat[i] = w < 1e-3 ? 0 : w;
        this.patT[i] = 0;
      }
      this.move();
      this.legs();
      this.pose();
      this.keepFix();
      this.ring.set(this.cur, (this.k % RING) * FRAME);
    }
  }

  Object.assign(Takraw, { Player });
})();
