// 全身の姿勢：腰・背中・腕・手・頭を組み立てて、骨の位置を書き出す
(() => {
  'use strict';
  const { addMethods, Player } = Takraw;
  const { HZ, DT, G, R, HEEL, TOE, AX, HR, THIGH, SHIN, REACH, HIPW, ARM, FORE } = Takraw; // core/constants.js
  const { V, add, sub, mul, dot, cross, len, hlen, norm, mix, perp, UP, flat, dirOf } = Takraw; // core/math.js
  const { rightOf, yawOf, clamp, lerp, smooth, wrap, herm1, spin, keyAt } = Takraw; // core/math.js
  const { capAt } = Takraw; // motion/touch.js
  const { IDX } = Takraw; // motion/skeleton.js
  const { FALLT } = Takraw; // motion/form-scissors.js
  const { CROUCH, SIT } = Takraw; // motion/form-ready.js
  const { palm, THROW, THS } = Takraw; // motion/form-throw.js
  const { RAD } = Takraw; // match/settings.js

  // 首（ラジアン）：look = 見ようとして回す範囲、most = 体に残されてねじれる限界、back = ここより先は真うしろ、pull = 限界で体に引かれる速さ（毎秒）
  const NECK = { look: 1.15, most: 1.3, back: 2.3, pull: 20 };
  // 技の切りかわり：jolt = これより大きくずれたら（m）、settle = この秒数でなじませる
  const EASE = { jolt: 0.012, settle: 0.22 };

  addMethods(
    Player,
    class {
      pose() {
        const A = this.act,
          k = this.k,
          sp = hlen(this.v),
          [L, Q] = this.feet,
          air = this.airborne;
        if (!this.fr) this.fr = this.frameAt(0);
        const f0 = dirOf(this.yaw),
          run = clamp(sp / 5, 0, 1),
          Z = this.tz,
          zw = Z ? smooth(Z.w) : 0,
          ze = Z ? smooth(Z.c) : 0,
          zk = n =>
            Z.r === null ? THS[n].map((v, i) => lerp(v, THROW[n][0][1][i], ze)) : keyAt(THROW[n], Z.r),
          // しゃがむ深さ。自分で投げて打つ人（2対2・1対1）は、ひざを軽く曲げるだけ
          zD = Z
            ? zw * (Z.r === null ? ze : keyAt(THROW.D, Z.r + 0.05)[0]) * (this.m.srv === this ? 0.3 : 1)
            : 0;
        if (air) {
          const t = (k - A.kj) * DT;
          this.pelY = A.y0 + A.vy * t - (G * t * t) / 2;
          this.vyNow = A.vy - G * t;
        } else if (A && A.G && k >= A.kw) // 地上の動き：腰の高さは groundMove で決めてある
        ;
        else if (A && A.type === 'fall' && k > A.kl) {
          const y = this.pelY;
          this.pelY = this.fallAt((k - A.kl) * DT)[0];
          this.pelV = (this.pelY - y) * HZ;
        } else if (A && A.type === 'roll' && k > A.kl) {
          const y = this.pelY;
          this.pelY = this.riseAt((k - A.kl) * DT)[0];
          this.pelV = (this.pelY - y) * HZ;
        } else if (A && A.wf && k > A.kl) {
          const t = (k - A.kl) * DT,
            T = (A.ke - A.kl) * DT,
            y = this.pelY,
            yb = A.K.yb || 0.47;
          this.pelY =
            t < 0.1
              ? herm1(A.K.yl, A.vl, yb, 0, 0.1, t / 0.1)
              : herm1(yb, 0, 0.87, 0.3, T - 0.1, (t - 0.1) / (T - 0.1));
          this.pelV = (this.pelY - y) * HZ;
        } else if (A && A.kj && k > A.kg) {
          if (A.pj === null) A.pj = [this.pelY, this.pelV];
          this.pelY = herm1(A.pj[0], A.pj[1], A.y0, A.vy, (A.kj - A.kg) * DT, (k - A.kg) / (A.kj - A.kg));
        } else {
          let base = lerp(0.925, 0.89, run) - 0.075 * this.ready * (1 - run * 0.5);
          const fl = L.st === 'swing' && Q.st === 'swing';
          if (fl) base += 0.025;
          base += (0.045 + 0.07 * this.ready) * zw - 0.4 * (this.sq || 0) - 0.48 * zD;
          base = lerp(base, CROUCH.hip, smooth(this.low));
          const hc = A && A.type === 'head' && !A.kj ? clamp(1.4 - A.spec.head.y, 0, 0.4) : 0;
          if (A && A.sit) base = lerp(CROUCH.hip, A.py, smooth((k - A.k0) / (0.85 * (A.kc - A.k0))));
          else if (A && A.type === 'head' && !A.kj)
            base = Math.min(0.93, 0.955 + A.spec.head.y - 1.585 + hc * 0.22);
          let low = base;
          for (const F of this.feet)
            if (F.st === 'stance' || F.hold) {
              const o = mul(this.th > 0.01 ? this.fr.r : rightOf(f0), F.sg * HIPW),
                h = add(this.p, o),
                fr = dot(sub(h, F.plant), dirOf(F.ay)) < 0;
              low = Math.min(
                low,
                Math.max(0.68 - 0.25 * (this.sq || 0) - hc, capAt(h, F.plant) - o.y + (fr ? 0.01 : 0.09))
              );
            }
          this.pelV += (lerp(260, 900, zw) * (low - this.pelY) - lerp(30, 58, zw) * this.pelV) * DT;
          this.pelY += this.pelV * DT;
        }
        const act = A && k >= A.kw,
          df = dot(sub(Q.pos, L.pos), f0);
        this.twist = lerp(this.twist, act ? 0 : clamp(df, -0.9, 0.9) * run, 18 * DT);
        const B =
          act || this.th > 0.01
            ? this.fr
            : {
                f: dirOf(this.yaw - this.twist * 0.22),
                u: UP,
                r: rightOf(dirOf(this.yaw - this.twist * 0.22)),
              };
        const c0 = V(this.p.x, this.pelY, this.p.z),
          hips = this.feet.map(F => add(c0, B.r, F.sg * HIPW));

        // 支持脚：かかと（つま先）を上げて脚の長さを合わせる
        for (const F of this.feet)
          if (F.st === 'stance' || (F.st === 'kick' && F.hold)) {
            const hl = (F.act && F.heel) || (zD > 0.02 && !F.i ? 0.85 * zD : 0),
              a = dirOf(F.ay),
              front = !hl && dot(sub(hips[F.i], F.plant), a) < 0,
              piv = front ? HEEL : TOE,
              sg = front ? 1 : -1,
              tc = add(add(F.plant, a, piv), UP, -AX);
            const at = th => {
              const c = Math.cos(th),
                q = sg * Math.sin(th),
                a2 = add(mul(a, c), UP, q),
                u2 = add(mul(UP, c), a, -q);
              return { a2, u2, p: add(add(tc, a2, -piv), u2, AX) };
            };
            let lo = hl,
              hi = front ? 0.5 : 1.15,
              o = at(hl);
            if (len(sub(hips[F.i], o.p)) > REACH) {
              for (let i = 0; i < 9; i++) {
                const m = (lo + hi) / 2;
                if (len(sub(hips[F.i], at(m).p)) > REACH) lo = m;
                else hi = m;
              }
              o = at(hi);
            }

            // かかと上げとつま先上げが入れかわるときも、足を急に飛ばさない
            if ((!F.act || (A && A.G && F.i !== A.foot)) && F.pd) {
              const d = sub(o.p, F.pd),
                l = len(d),
                mx = F.act || F.age > 0.12 ? 0.022 : 0.009; // 着いたばかりのかかとは、ゆっくり上げる
              if (l > mx && l < 0.4) {
                o = {
                  p: add(F.pd, d, mx / l),
                  a2: norm(mix(F.a, o.a2, 0.25)),
                  u2: norm(mix(F.u, o.u2, 0.25)),
                };
                o.u2 = perp(o.u2, o.a2);
              }
            }
            F.pos = o.p;
            F.a = o.a2;
            F.u = o.u2;
          }
        const knees = [];
        for (const F of this.feet) {
          const h = hips[F.i];
          let d = sub(F.pos, h),
            l = len(d);
          const mx = (F.act && F.ex) || REACH + 0.006;
          if (l > mx) {
            d = mul(d, mx / l);
            l = mx;
            F.pos = add(h, d);
          }
          if (l < 0.2) {
            d = l > 0.01 ? mul(d, 0.2 / l) : mul(UP, -0.2);
            l = 0.2;
            F.pos = add(h, d);
          }
          const dn = mul(d, 1 / l),
            x = clamp((THIGH * THIGH - SHIN * SHIN + l * l) / (2 * l), -THIGH, THIGH),
            y = Math.sqrt(Math.max(0, THIGH * THIGH - x * x)),
            pole =
              F.pole ||
              add(
                add(
                  B.f,
                  B.r,
                  F.sg * (0.14 + 0.16 * this.ready + (F.i ? 0.1 : 0.75) * zD + CROUCH.knee * this.low)
                ),
                UP,
                0.12 - (F.i ? 0 : 0.3) * zD
              );
          F.pl = F.pl ? norm(mix(F.pl, norm(pole), Math.max(26 * DT, (F.act && F.hard) || 0))) : norm(pole);
          if (!F.act) F.hard = 0;
          let kd = perp(F.pl, dn);
          if (F.kd) {
            const o = perp(F.kd, dn),
              an = Math.atan2(dot(cross(o, kd), dn), dot(o, kd));
            if (Math.abs(an) > 36 * DT) kd = spin(o, dn, clamp(an, -36 * DT, 36 * DT));
          }
          F.kd = kd;
          // 膝の向きも急に裏返さない
          knees[F.i] = add(add(h, dn, x), kd, y);

          // 足首は、いま決まったひざとすねの向きに合わせる（足だけがねじれて見えないように）
          if (F.fp) {
            const [p, w] = F.fp;
            F.fp = null;
            if (w > 0) {
              const [fa, fu] = this.footOf(F, p, knees[F.i]);
              F.a = norm(mix(F.a, fa, w));
              F.u = perp(mix(F.u, fu, w), F.a);
            }
          }
        }
        // 上半身
        const g = add(mul(this.acc, 0.014), this.v, 0.02);
        this.lean = mix(this.lean, air ? V() : A && A.G && k >= A.kw ? mul(g, 0.25) : g, 10 * DT);
        const big = A && (!!A.K || A.type === 'block');
        const fl0 =
          (A && A.wf
            ? A.G
              ? 0.03
              : 0.08
            : big && (air || A.type === 'fall')
              ? 0.3
              : 0.05 + 0.2 * this.ready * (1 - run * 0.6)) +
          0.5 * (this.sq || 0) +
          CROUCH.lean * this.low;
        // 低い構えでは、動き出しや止まるときにも上体をゆらさない
        const calm = 1 - 0.85 * this.low;
        // 前傾は急に切り替えない
        this.fwd =
          this.fwd === undefined
            ? fl0
            : this.fwd + ((A && A.sit ? A.sit.tilt : fl0) - this.fwd) * (A && A.sit ? 12 : 16) * DT;
        let up = norm(add(add(B.u, this.lean, calm), B.f, this.fwd));
        if (act && A.G && A.G.S)
          up = norm(
            add(up, A.pS ? mix(A.pS, this.gkey(A.G.S, k), smooth((k - A.kw) / A.w1)) : this.gkey(A.G.S, k))
          );
        if (Z) {
          const q = zk('S');
          up = norm(add(add(up, B.f, q[0] * zw), B.r, q[1] * zw));
        }
        // 専用のアタック：腰はそのままで、胸から上だけを前へ起こす（背中が丸まる）。round = [胸を起こす強さ, あごを引く強さ]
        const rd = A && A.X && A.X.round ? keyAt(A.X.round, this.jumpAt(k)) : null,
          low = up;
        if (rd && rd[0] > 0) up = norm(add(up, B.f, rd[0]));
        const xt =
            A && A.type === 'fall' && k > A.kl - 10
              ? (keyAt(A.X ? A.X.T : FALLT, (k - A.kl) * DT)[0] * Math.PI) / 180
              : 0,
          cf = perp(
            xt ? add(mul(B.f, Math.cos(xt)), B.r, Math.sin(xt) * A.sg) : add(B.f, B.r, this.twist * 0.34),
            up
          ),
          cr = norm(cross(cf, up)),
          pel = add(c0, B.u, 0.05);
        const bn = A && A.G && A.G.C && k >= A.kw ? this.gbend(A, k) : 0;
        // 専用サーブ：腰に近い背骨は骨盤の向きへ寄せ、胸は起こす（背中が横に曲がる）
        let che = add(pel, bn > 0 ? norm(add(up, B.u, bn)) : low, 0.27),
          nec = add(che, up, 0.235);

        // 投げる人は、投げ上げるまでサーバーを見る（自分で投げて打つ人は、ネットの向こうを見る）
        const wl =
            Z && !(Z.r > -0.15 && Z.r !== null) && this.m.srv
              ? this.m.srv === this
                ? V(this.side * -3, 1.4, 0)
                : this.m.srv.heaP
              : this.look,
          lk = norm(sub(wl, add(nec, UP, 0.13))),
          tilt =
            A && A.G
              ? clamp(Math.acos(clamp(B.u.y, -1, 1)) - 0.35, 0, 0.5)
              : clamp(Math.abs(wrap(this.th)) * 1.3, 0, 1) * (rd ? smooth((k - A.kj) / 36) : 1),
          cy = yawOf(cf),
          dy0 = wrap(yawOf(lk) - cy);
        // 球が真うしろのあいだは、いま向いている側から見つづける（左右へ首を振りなおさない）
        if (Math.abs(dy0) < NECK.back || !this.hs) this.hs = dy0 < 0 ? -1 : 1;
        const dy = Math.abs(dy0) < NECK.back ? clamp(dy0, -NECK.look, NECK.look) : this.hs * NECK.look,
          pit = clamp(Math.asin(clamp(lk.y, -1, 1)), -0.85, 0.62);
        const tuck =
          A && A.kind === 'back' && air
            ? 0.75 * smooth((k - A.kj) / 40) * (1 - smooth((k - A.kc - 40) / 30))
            : rd
              ? rd[1]
              : 0;
        let hf =
          tilt > 0.5 || tuck > 0.3
            ? norm(add(add(mul(cf, 0.7), lk, 0.6 * (1 - tuck)), up, -0.7 * tuck))
            : norm(add(mul(dirOf(yawOf(cf) + dy), Math.cos(pit)), UP, Math.sin(pit)));
        const pr = A && A.G && (A.G.trail || A.G.pr) ? smooth((0.36 - up.y) / 0.34) : 0;
        if (pr > 0) hf = norm(mix(hf, norm(add(mul(cf, 0.6), up, 0.8)), pr));
        // 体が速く回っても、首は限界より先へねじれない。体に引かれて、前を通って向きなおる
        if (this.hf && tilt <= 0.5 && tuck <= 0.3 && !(pr > 0)) {
          const q = wrap(yawOf(this.hf) - cy),
            side = Math.abs(q) > NECK.back ? this.ho || this.hs : Math.sign(q),
            over = Math.abs(q) > NECK.most ? wrap(side * NECK.most - q) : 0;
          if (over) this.hf = spin(this.hf, UP, -Math.sign(over) * Math.min(Math.abs(over), NECK.pull * DT));
          this.ho = Math.sign(wrap(yawOf(this.hf) - cy)) || 1;
        }
        this.hf = this.hf ? norm(mix(this.hf, hf, 12 * DT)) : hf;
        hf = this.hf;
        let hu0 = norm(add(mix(norm(add(mul(UP, 0.7), up, 0.3)), up, tilt), cf, 0.55 * tuck));
        if (pr > 0) hu0 = norm(mix(hu0, norm(add(mul(up, 0.8), cf, -0.6)), pr));
        const hu = perp(hu0, hf);
        let hea = add(add(nec, norm(add(up, hu0)), 0.135), hf, 0.03);

        // 技が切りかわる所で上体の形がずれていたら、そのずれを少しずつなくす（1歩で飛ばさない）
        {
          const X = [che, nec, hea];
          if (this.top0 && this.topA !== A) {
            const d = X.map((v, i) => sub(add(pel, this.top0[i]), v));
            if (len(d[2]) > EASE.jolt) this.jolt = { d, t: 0 };
          }
          if (this.jolt) {
            const w = 1 - smooth((this.jolt.t += DT) / EASE.settle);
            if (w <= 0) this.jolt = null;
            else [che, nec, hea] = X.map((v, i) => add(v, this.jolt.d[i], w));
          }
          this.topA = A;
          this.top0 = [che, nec, hea].map(v => sub(v, pel));
        }

        // 頭をボールへ持っていく（背骨全体を少しずつ曲げる）
        if (A && A.type === 'head' && k >= A.kw) {
          const s = (k - A.kw) / (A.kc - A.kw),
            q = k <= A.kc ? 1 : 1 - smooth((k - A.kc) / 40),
            back =
              k <= A.kc
                ? 0.13 * Math.pow(Math.min(1, (A.kc - k) / (0.1 * HZ)), 1.2)
                : -0.05 * Math.sin(Math.PI * Math.min(1, (k - A.kc) / 40)),
            // 低いまま受けるときは、頭を振らない。体がまだ届いていないぶんは、足が運ぶ
            D = A.sit
              ? mul(sub(add(A.spec.head, sub(this.p, A.rootC)), hea), k <= A.kc ? smooth(s * 1.05) : q)
              : mul(sub(add(A.spec.head, A.spec.n, -back), hea), k <= A.kc ? smooth(s * 1.05) : q);
          if (k > A.kc) D.y *= 1 - 0.6 * smooth((k - A.kc) / 22);
          hea = add(hea, D);
          nec = add(nec, D, 0.8);
          che = add(che, D, 0.4);
        }

        // 落ちてくるボールから顔をよける
        if (
          !(A && (A.K || A.type === 'head' || A.type === 'block')) &&
          !(Z && !this.m.released) &&
          this.m.ball
        ) {
          const b = this.m.ball,
            d = sub(hea, b.p),
            dy = d.y - 0.03 * clamp(b.v.y, -9, 9),
            w = R + HR + 0.035,
            hz = Math.abs(dy) < w * 1.9 ? w * Math.sqrt(1 - (dy / (w * 1.9)) ** 2) : 0,
            h = flat(d),
            l = hlen(d),
            want = Math.max(0, hz - l),
            dir = norm(add(l > 0.02 ? mul(h, 1 / l) : V(), cf, l > 0.02 ? -0.35 : -1));
          this.dod = mix(this.dod || V(), mul(dir, want), 34 * DT);
        } else this.dod = mul(this.dod || V(), 1 - 14 * DT);
        if (hlen(this.dod) > 0.002) {
          hea = add(hea, this.dod);
          nec = add(nec, this.dod, 0.75);
          che = add(che, this.dod, 0.3);
        }
        this.heaP = hea;
        const tsp =
          A && k >= A.kw - 20
            ? {
                roll: 1.2,
                slide: 1.2,
                scis: 1.15,
                fall: 1.2,
                serve: 0.6,
                block: 1.0,
                inside: 0.5,
                instep: 0.5,
                thigh: 0.5,
                head: 0.6,
              }[A.type]
            : 0.3 + 0.14 * this.ready;
        this.spread += (tsp - this.spread) * 9 * DT;
        this.bigS = (this.bigS || 0) + ((big ? 1 : 0) - (this.bigS || 0)) * 14 * DT;
        const arms = [],
          ap = this.apr;
        this.aw =
          (this.aw || 0) +
          ((ap && ap.p0 && !A ? smooth((ap.t + 0.85) / 0.3) : 0) - (this.aw || 0)) * (A ? 16 : 9) * DT;
        if (!ap && this.aw < 1e-3) this.aw = 0;
        const aw = this.aw;
        if (ap) this.an = ap.n;
        for (const s of [-1, 1]) {
          const tw = -this.twist * s,
            sw = clamp(tw * (tw > 0 ? 0.62 : 1.05), -1, 0.7) + 0.3 * this.ready * (1 - run),
            sh = add(add(nec, up, -0.035), cr, s * 0.185),
            ua = norm(add(add(mul(up, -Math.cos(sw)), cf, Math.sin(sw)), cr, s * this.spread));
          let el = add(sh, ua, ARM);
          const fl =
              lerp(0.5, 1.4, run) * (1 - 0.5 * this.bigS) +
              Math.max(0, tw) * 0.4 +
              0.35 * this.ready * (1 - run),
            fwd = perp(add(cf, cr, -s * 0.25), ua);
          let ha = add(el, add(mul(ua, Math.cos(fl)), fwd, Math.sin(fl)), FORE);
          const tl = A && A.hands ? (k - A.kl) * DT : 0,
            hw = !(A && A.hands)
              ? 0
              : A.type === 'fall'
                ? A.X
                  ? (q => smooth((tl - q[0]) / q[1]) * (1 - smooth((tl - q[2]) / q[3])))(
                      s === A.sg ? A.X.h1 : A.X.h0
                    )
                  : s === A.sg
                    ? smooth((tl + 0.03) / 0.19) * (1 - smooth((tl - 0.48) / 0.16))
                    : smooth((tl - 0.13) / 0.14) * (1 - smooth((tl - 0.44) / 0.16))
                : A.type === 'roll'
                  ? smooth((tl + 0.16) / 0.16) * (1 - smooth((tl - (s === A.sg ? 0.26 : 0.36)) / 0.16))
                  : k <= A.kl
                    ? smooth((k - A.kl + 46) / 45)
                    : 1 - smooth(((k - A.kl) / (A.ke - A.kl) - 0.24) / 0.3),
            bk =
              A && A.G
                ? smooth((k - A.kw) / (A.ready && A.G.EL ? 105 : 34)) * (1 - smooth((k - A.ke + 44) / 44))
                : A && A.arms
                  ? (k <= A.kl
                      ? smooth((k - A.kg) / 60)
                      : A.type === 'roll' || A.type === 'fall'
                        ? 1 - smooth((tl - (A.type === 'fall' ? 0.78 : 0.62)) / 0.18)
                        : 0) * (A.kind ? 1 - smooth((k - A.kl + 30) / 30) : 1)
                  : A && A.kind === 'back'
                    ? smooth((k - A.kg) / 40) * (1 - smooth((k - A.kl + 34) / 34))
                    : 0,
            T0 =
              bk > 0.01
                ? A.G
                  ? add(sh, this.gkey(A.arms[s < 0 ? 0 : 1], k))
                  : A.arms
                    ? k > A.kl
                      ? mix(
                          add(sh, this.wayKey(A.arms[s < 0 ? 0 : 1], k)),
                          add(
                            add(add(sh, UP, -0.47), f0, A.type === 'fall' ? 0.18 : 0.12),
                            cr,
                            s * (A.type === 'fall' ? 0.17 : 0.06)
                          ),
                          A.type === 'fall' ? smooth((tl - 0.36) / 0.22) : 1
                        )
                      : add(sh, this.wayKey(A.arms[s < 0 ? 0 : 1], k))
                    : add(add(pel, cf, 0.2), cr, s * 0.15)
                : null,
            tc = smooth(this.cheer * 1.8) /* 両手を上げて喜ぶ */,
            jy = smooth((this.cheer - 0.12) / 0.88),
            jb = Math.sin(k * DT * 15 + this.role * 2.1 + s * 0.25),
            si1 = s === (this.dom ? 1 : -1) ? smooth(this.sig || 0) : 0,
            kn = smooth(
              smooth(this.knel)
            ) /* まっすぐな腕は、少し曲げるだけでひじが大きく動く。出だしを特にゆっくりに */,
            pt = smooth(this.pat[s < 0 ? 0 : 1]),
            gd = A && A.sit ? smooth((k - A.kw) / 40) * (1 - smooth((k - A.kc - 6) / 50)) : 0,
            T1 = tc > 1e-4 || zw > 1e-4 || si1 > 1e-4 || kn > 1e-4 || pt > 1e-4 || gd > 1e-4,
            w1 = Math.max(bk, tc, zw, si1, aw),
            wq = Math.max(
              kn,
              pt,
              gd,
              smooth(this.low / CROUCH.turn)
            ) /* ひじの向きは、手より先に回しはじめる */,
            T = T0 || T1 || wq > 1e-4 || hw > 0 || aw > 0 || (A && A.pa && k < A.kc);
          const si = s < 0 ? 0 : 1,
            rol = false,
            ep = (this.ep ||= [null, null]);
          if (T || ep[si]) {
            if (T1) {
              // 上げるときも下ろすときも、手は体の前を通る。上では、ひじを使って2、3回つき上げる
              ha = mix(
                ha,
                add(
                  add(
                    add(sh, up, lerp(-0.3, 0.45 + 0.045 * jb, jy)),
                    cr,
                    s * lerp(0.1, 0.15 - 0.03 * jb, jy)
                  ),
                  cf,
                  lerp(0.2, 0.06, jy) + 0.55 * jy * (1 - jy)
                ),
                tc
              );
              if (zw > 0) {
                const r0 = rightOf(f0),
                  q = zk(s > 0 ? 'H' : 'O'),
                  e = q[0] * RAD,
                  l = q[1];
                ha = mix(
                  ha,
                  s > 0
                    ? add(add(add(sh, UP, -l * Math.cos(e)), f0, l * Math.sin(e)), r0, q[2])
                    : add(add(add(sh, UP, -0.49), r0, -q[0]), f0, -q[1]),
                  zw
                );
              }
              ha = mix(ha, add(add(sh, UP, 0.36), cf, 0.3), si1);

              // となりの人と手を合わせる
              if (pt > 0) ha = mix(ha, this.patAt[si], pt);

              // 低いまま頭で受けるときは、両手を胸の前に軽く出しておく
              if (gd > 0) {
                const [x, z, y] = SIT.hand;
                ha = mix(ha, add(add(add(sh, f0, x), cr, s * z), UP, -y), gd);
              }

              // サーブを待つ低い構え：手をひざの上に置く
              if (kn > 0) {
                const F = this.feet[si],
                  th = norm(sub(hips[si], knees[si]));
                ha = mix(ha, add(add(knees[si], th, CROUCH.hand[0]), perp(F.kd, th), CROUCH.hand[1]), kn);
              }
            }
            if (aw > 0)
              ha = mix(
                ha,
                (s > 0 ? 1 : 0) === this.an
                  ? add(add(add(sh, UP, -0.3), cf, 0.3), cr, -s * 0.03)
                  : add(add(add(sh, UP, -0.35), cf, 0.27), cr, -s * 0.06),
                aw
              );
            if (A && A.pa && k < A.kc) ha = mix(ha, add(sh, A.pa[si]), 1 - smooth((k - A.kc + 60) / 50));
            if (T0) ha = mix(ha, T0, bk);
            // 構えに入る手は、体の前を回す
            if (T0 && A && A.ready && A.G.EL) ha = add(ha, cf, 0.3 * Math.sin(Math.PI * bk));
            // サーブのあと、軸足側の手を床へ
            if (A && A.G && (s === A.sg ? A.G.hk : A.G.hd) && k > A.kc) {
              const q = s === A.sg ? A.G.hk : A.G.hd,
                t = (k - A.kc) * DT,
                w = smooth((t - q.t[0]) / (q.t[1] - q.t[0])) * (1 - smooth((t - q.t[2]) / (q.t[3] - q.t[2])));
              if (w > 0)
                ha = mix(ha, add(add(add(A.rootC, A.out, q.at[0]), A.f, q.at[1]), UP, q.y || 0.17), w);
            }
            if (hw > 0)
              ha = mix(ha, add(A.hands[si], UP, A.type === 'roll' ? 1.3 * Math.max(0, -tl) : 0), hw);
            if (A && (A.X || (A.G && A.G.pr))) ha = V(ha.x, Math.max(0.034, ha.y), ha.z);
            let d = sub(ha, sh),
              l = len(d);
            // 待つ構えの腕は、のびきる手前からやわらかく止める（急に止まると、ひじだけがはねる）
            if (l > 0.48 && wq > 0) {
              const to = lerp(
                l,
                0.48 + 0.055 * Math.tanh((l - 0.48) / 0.055),
                smooth(wq) * (1 - pt) * (1 - gd)
              );
              d = mul(d, to / l);
              l = to;
            }
            if (l > 0.545) {
              d = mul(d, 0.545 / l);
              l = 0.545;
            }
            if (l < 0.1) {
              d = mul(cf, 0.1);
              l = 0.1;
            }
            ha = add(sh, d);
            const dn = mul(d, 1 / l),
              x = (ARM * ARM - FORE * FORE + l * l) / (2 * l),
              y = Math.sqrt(Math.max(0, ARM * ARM - x * x));
            const te = A && A.G && A.G.E && s === A.sg ? (k - A.kc) * DT : 9,
              EK = !(A && A.G) ? null : s === A.sg ? A.G.E : A.G.EL,
              we =
                A && A.G && A.G.EL
                  ? bk
                  : bk *
                    smooth((te + 0.8) / 0.2) *
                    (1 -
                      smooth(
                        (te - 0.36) / 0.2
                      )) /* サーブ：蹴り足側の腕（選手だけのサーブは両腕）はひじの向きも決める */,
              qe = (A && A.G && A.G.EL ? 30 : 13) * DT,
              pk0 = perp(
                add(
                  add(add(mul(up, -1), cr, s * (0.6 + CROUCH.elbow * kn)), cf, -0.2),
                  UP,
                  A && A.type === 'fall' ? (A.X ? A.X.el : 1.4) * hw : 0
                ),
                dn
              ),
              pk = we > 0 ? perp(mix(pk0, this.gkey(EK, k), we), dn) : pk0,
              pf = perp(sub(el, sh), dn),
              // 待つ構え・手合わせ・低いレシーブの手は、ひじの向きも少しずつ移す（途中で切りかえると細かくゆれる）
              to =
                rol || Math.max(w1, hw) > 0.3
                  ? pk
                  : wq > 0
                    ? spin(pf, dn, Math.atan2(dot(cross(pf, pk), dn), dot(pf, pk)) * smooth(wq))
                    : pf;
            // 肘の向きは急に裏返らないよう、回す速さに上限をつけて追いかける
            let pl = to;
            if (!rol) {
              const o = perp(ep[si] || pf, dn),
                an = Math.atan2(dot(cross(o, to), dn), dot(o, to));
              pl = spin(o, dn, clamp(an, -qe, qe));
              ep[si] = T || Math.abs(an) > qe ? pl : null;
            } else ep[si] = pk;

            // ひじが床に入らないよう、上へよける
            if (A && (A.X || (A.G && A.G.pr)) && y > 0.01) {
              const uP = perp(UP, dn),
                c = uP.y * y,
                q = (0.056 - sh.y - dn.y * x) / Math.max(c, 1e-3);
              if (c > 1e-3 && dot(pl, uP) < q) {
                const e = Math.min(1, q),
                  o = cross(dn, uP);
                pl = add(mul(uP, e), o, (dot(pl, o) < 0 ? -1 : 1) * Math.sqrt(1 - e * e));
                if (ep[si]) ep[si] = pl;
              }
            }
            el = add(add(sh, dn, x), pl, y);
          }
          arms.push([sh, el, ha]);
        }
        const put = (n, v) => {
          const i = IDX[n];
          this.cur[i] = v.x;
          this.cur[i + 1] = v.y;
          this.cur[i + 2] = v.z;
        };
        put('pel', pel);
        put('che', che);
        put('nec', nec);
        put('hea', hea);
        put('pelF', B.f);
        put('cheF', cf);
        put('heaF', hf);
        put('heaU', hu);
        {
          const e = arms[1],
            d = norm(sub(e[2], e[1]));
          put('palR', zw > 0 ? mix(cf, cross(d, palm(d, this.yaw)), smooth(zw * 2)) : cf);
        }
        // 床につく左手の、指先の向き（長さは強さ。0 なら腕の流れにまかせる）
        put('palL', A && A.X && A.X.palm && A.sg > 0 ? this.wayKey(A.X.palm, k) : V());
        ['L', 'R'].forEach((c, i) => {
          const F = this.feet[i],
            o = this.footOut(F),
            h = hips[i],
            ap = this.hipOut(F, h, knees[i], low, rd ? perp(cf, low) : cf, cr),
            T = v => (ap ? spin(v, cr, ap) : v),
            at = v => (ap ? add(h, spin(sub(v, h), cr, ap)) : v);
          put('hip' + c, h);
          put('kne' + c, at(knees[i]));
          {
            const q = IDX['kne' + c],
              a = at(F.pos),
              g = this.legIn(F, h, at(knees[i]), a, T(o.a), T(o.u), B.f, B.r);
            F.kn = V(this.cur[q], this.cur[q + 1], this.cur[q + 2]);
            put('kne' + c, g[0]);
            put('ank' + c, a);
            put('a' + c, g[1]);
            put('u' + c, g[2]);
          }
          put('sho' + c, arms[i][0]);
          put('elb' + c, arms[i][1]);
          put('han' + c, arms[i][2]);
        });
        for (const F of this.feet) {
          F.vel = mul(sub(F.pos, F.prev), HZ);
          const l = len(F.vel);
          F.top = l;
          if (l > 20) F.vel = mul(F.vel, 20 / l);
          F.prev = { ...F.pos };
          F.pd = F.prev;
        }
        this.knees = knees;
        this.hips = hips;
        this.nec = nec;
        this.pel = pel;
        this.shos = [arms[0][0], arms[1][0]];
      }
    }
  );
})();
