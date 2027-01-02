// 次に触る選手の判断：いつ、どの技を始めるか（自分の味方も相手も同じ）
(() => {
  'use strict';
  const { addMethods, Match } = Takraw;
  const { HZ, DT } = Takraw; // core/constants.js
  const { V, add, sub, mul, dot, hlen, flat, yawOf, clamp, smooth, wrap } = Takraw; // core/math.js
  const { ballStep } = Takraw; // core/ball.js
  const { KIND, LOCK } = Takraw; // motion/skeleton.js
  const { SPK } = Takraw; // motion/form-attack.js
  const { aimStep, LATE, snug, APR, WIDE } = Takraw; // match/settings.js
  const { takeOff } = Takraw; // match/predict.js
  const { WALK } = Takraw; // match/walk.js

  addMethods(
    Match,
    class {
      think() {
        this.clear();
        if (this.phase !== 'rally') {
          for (const p of this.all) {
            p.stick = null;
          }
          if (this.human && this.phase === 'dead') return;
          return;
        }
        const N = this.next,
          T = this.touch,
          b = this.ball;
        for (const p of this.all) {
          p.stick = null;
          p.faceT = yawOf(flat(sub(b.p, p.p)));
          if (hlen(sub(b.p, p.p)) < 0.5) p.faceT = p.yaw;
        }
        for (const p of this.all) {
          if (p.apr) this.appr(p);
          this.pass(p);
        }

        // 横向きで待ち、跳びながら背を向ける
        if (
          this.blk &&
          this.touch.n === 2 &&
          !this.blk.p.act &&
          Math.abs(this.blk.p.p.x) < 1.6 &&
          hlen(this.blk.p.v) < 2.5
        )
          this.blk.p.faceT = yawOf(V(-this.blk.p.side * 0.25, 0, this.blk.face));
        if (this.blk && this.blk.far && this.touch.n === 2) this.runIn();
        if (this.flicks) this.readyToHit();
        if (this.arm && this.arm.held) {
          this.tickArm();
        }
        // rt = 同じ方向をねらい続けている時間
        if (this.arm && this.arm.key === 'K') {
          const a = this.arm,
            A = N && N.p.act;
          if (!A || !A.K || A.feint || this.k < A.kb - 2) aimStep(a, this.stick, DT);
          if (Math.abs(a.az - (a.rz || 0)) > 0.3) {
            a.rz = a.az;
            a.rt = 0;
          } else a.rt = (a.rt || 0) + DT;
        }
        if (this.human && this.blk && this.user === this.blk.p && !this.user.act && hlen(this.stick) > 0.15) {
          this.user.stick = this.stick;
          this.user.goal = { ...this.user.p };
        }
        if (this.blk && this.blk.go && !this.blk.jumped && N && N.p.act && N.p.act.K) {
          const p0 = N.p.side < 0 ? 0 : 1,
            A = N.p.act,
            q = this.blk.p,
            mine = this.human && p0 === 0,
            bz = (mine ? (N.gz ?? A.B.z) : this.courseZ(A, q)) + this.blk.err;
          if (!this.blk.far) this.go(q, V(q.side * 0.95, 0, bz));
          if (A.kc - this.k < 0.36 * HZ && !q.act) {
            this.blk.jumped = true;
            this.block(q, bz, clamp(bz - q.p.z, -0.4, 0.4), (mine && N.gv) || A.vfake || A.vread || A.vout);
          } else if (!q.act && Math.abs(bz - q.p.z) > 0.25) this.blk.face = Math.sign(bz - q.p.z);
        }

        // 守備側は相手の体の向きからコースを読んで動き出す
        if (!N) return;
        const p = N.p,
          s = p.side;
        if (
          !this.bench &&
          p.act &&
          !N.seen &&
          (N.do === 'attack' || N.do === 'feint') &&
          this.k > p.act.kc - 0.5 * HZ
        ) {
          N.seen = true;
          const d = s < 0 ? 1 : 0,
            L = this.lvl(d),
            b2 = { p: { ...p.act.B }, v: { ...(p.act.vfake || p.act.vread || p.act.vout) } };
          let n = 0;
          while (b2.p.y > 0.75 && n++ < 500) ballStep(b2, true);
          const e = 0.12 + L.read * 2.2,
            mine = this.human && s < 0,
            go = !mine || this.guess(N, L, b2),
            sure = mine && N.read,
            g = sure
              ? V(
                  Math.sign(b2.p.x) *
                    clamp(Math.abs(b2.p.x) + 0.28 + this.gauss() * (0.04 + L.read * 1.6), 1.2, 6.4),
                  0,
                  clamp(b2.p.z + this.gauss() * (0.04 + L.read * 1.6), -2.8, 2.8)
                )
              : V(
                  Math.sign(b2.p.x) * clamp(Math.abs(b2.p.x) + this.gauss() * e, 1.2, 6.2),
                  0,
                  clamp(b2.p.z + this.gauss() * e, -2.8, 2.8)
                );
          const q = this.team[d]
            .filter(q => !this.blk || q !== this.blk.p || !this.blk.go)
            .sort((a, c) => hlen(sub(a.p, g)) - hlen(sub(c.p, g)))[0];
          if (mine) {
            this.rd = { p: go && !sure ? q : null, q: sure ? q : null };
            for (const e of this.team[d]) if (e !== this.rd.p) e.quick = p.act.kc + 0.3 * HZ;
          }
          if (q && go) {
            this.go(q, g, 5.4);
            if (d === 0 && this.human && !(this.blk && !this.blk.p.act)) this.user = q;
          }
        }

        // L = 自分へ上げて続けて触る
        if (!N.auto && this.arm && T.n < 2) N.self = this.size < 2 || this.arm.key === 'L';

        // 振り始めるまでは、矢印でねらいを変えられる
        if (p.act) {
          const A = p.act;
          // 相手もブロックを見てフェイントに切り替える
          if (N.auto && A.K && !A.done && !N.fd && this.k >= A.kc - 0.12 * HZ) {
            N.fd = true;
            const q = this.wall(s);
            if (
              q &&
              Math.abs(q.p.z - A.B.z) < 0.8 &&
              this.rnd() < this.lvl(s > 0 ? 1 : 0).feint * (s > 0 ? this.feintMore() : 1)
            )
              this.toFeint(p, N);
          }
          if (!N.auto && this.k === A.kc && !A.done && !A.feint && A.meta.kind === 'attack')
            this.strike(p, A);
          // まだはじいていないあいだは、足が球の手前を通る（はじいた瞬間に届く）
          if (!N.auto && A.K && !A.done) A.short = !!A.whiff || this.waiting(A);
          if ((!N.auto || A.feint) && !A.done && A.launch && this.k < A.kb - 2 && this.k % 6 === 0) {
            A.vout = A.launch(A.B);
            A.spec = p.spec(A.type, A, A.B, A.vout);
            if (A.vread && !A.feint) {
              A.vread = this.look(p, N, A.B);
              N.do = 'attack';
            }
          }
          return;
        }
        const hum = !N.auto,
          L = this.lvl(s > 0 ? 1 : 0);
        if (
          this.k - N.t0 < (N.wait ?? L.read * (SPK[this.lastHit] ? 0.3 : 1)) * HZ &&
          // 自分で押したらすぐ動く。ただし、フェイントのアタックは、押しても出足は変わらない
          (N.auto || !((this.arm && !(this.dink && !this.dink.serve)) || hlen(this.stick) > 0.15)) &&
          (T.n === 0 || this.offBlk)
        )
          return;
        // 反応が遅れたぶん、間に合うかを計算し直す
        if (N.wait && !N.woke) {
          N.woke = true;
          N.c = null;
        }
        if (this.leave && !(hum && this.arm)) {
          p.goal = null;
          if (hum && this.walk) p.stick = { ...this.stick };
          return;
        }

        // フェイントサーブ：いいタイミングで押せばすぐ走り出す。早すぎ・押さないと出足が止まる
        if (hum && this.qt && T.n === 0) {
          // 迷っているあいだは、じりじり前へ
          const Q = this.qt,
            q = this.timing();
          if (!Q.res && q > Q.hi + 0.14) this.judgeTiming(q);
          if (!Q.go) {
            if (Q.res === 'good' || Q.res === 'late' || (Q.res && q > 0.72)) {
              Q.go = true;
              N.c = null;
              N.slop = Q.res !== 'good';
              p.quick = this.k + HZ;
            } else {
              const l = this.land,
                d = Math.hypot(l.x - p.p.x, l.z - p.p.z),
                u = Math.max(0, d - 0.95) / (d || 1);
              this.go(p, V(p.p.x + (l.x - p.p.x) * u, 0, p.p.z + (l.z - p.p.z) * u), 1.1);
              p.stick = null;
              return;
            }
          }
        }
        // いま何をするか
        const want = hum ? (this.arm ? this.arm.key : null) : 'auto';
        let kind = T.n === 0 ? 'pass' : T.n === 1 ? 'toss' : 'back',
          type = null;
        if (T.n === 2) {
          if (hum) kind = want === 'K' ? 'attack' : want === 'L' ? 'feint' : 'back';
          else kind = N.style < 0.97 || this.drill === 'block' ? 'attack' : 'feint';
        }
        if (T.n === 1 && hum && want === 'K') kind = this.arm.f ? 'feint' : 'attack';

        // 自分で押すレシーブ：足に来る直前は、受ける場所と形を決めて構えておく
        const nl = N.man && N.c ? (N.c.k - this.k) * DT : 0,
          keep = nl >= LATE && nl < 0.21 && !(N.c.type === 'head' && N.c.B.y > 1.6);
        if (!keep && ((this.k + p.role) % 4 === 0 || !N.c || N.c.k <= this.k)) {
          if ((kind === 'attack' || kind === 'feint') && T.n === 1 && !N.spk) {
            const q = this.findSpike(p);
            if (q) {
              N.spk = q.type;
              N.D = Math.abs(q.B.z - p.p.z);
            }
          }

          // 高いトスで準備の時間があれば倒れ込み、なければスタンディング
          const sp = N.spk
              ? (N.spk === 'scis' &&
                  T.n === 2 &&
                  !this.lob &&
                  (hum || N.vary < 0.6) &&
                  this.find(p, 'fall', SPK.fall.late)) ||
                (N.spk === 'roll' && N.D >= WIDE && this.find(p, 'slide', SPK.slide.late)) ||
                this.find(p, N.spk, SPK[N.spk].late)
              : null,
            i0 = this.find(p, 'inside'),
            i1 = this.find(p, 'thigh'),
            i = i0 && i1 ? (i1.cost < i0.cost ? i1 : i0) : i0 || i1,
            h = this.find(p, 'head');
          let c = kind === 'pass' ? this.special(p, N, i0, i1, h) : null;
          if (sp && (kind === 'attack' || kind === 'feint' || (hum && !this.arm))) c = sp;
          const hd =
            h && this.headFirst(p)
              ? N.style < 0.94
                ? 1.6
                : 0
              : h && T.n === 0 && N.style < 0.5 && h.slack > 0.05
                ? 1
                : h && T.n === 2 && h.B.y > 1.7 && Math.abs(h.B.x) < 2.6
                  ? 0.8
                  : 0;
          if (!c && (T.n === 1 || (T.n === 2 && this.lob)) && snug(i0)) c = i0;
          // 自分で走ったトス：間に合うなら、足の内側でていねいに上げる
          if (!c && T.n === 1 && i0 && this.onFoot(N)) c = i0;
          if (!c) c = i && h ? (i.cost <= h.cost - hd ? i : h) : i || h;
          if (!c && kind !== 'attack') c = sp && kind === 'attack' ? sp : null;
          if (c) N.c = c;
          else if (N.c && N.c.k < this.k + 50) N.c = null;
        }
        const c = N.c;
        if (N.man && c && !this.arm && (N.ik - this.k) * DT > 0.2) {
          N.ik = c.k;
          N.it = c.type;
        }
        const foot = this.onFoot(N);
        if (!c) {
          if (N.man && (N.ik - this.k) * DT < 0.2) {
            if (N.it) p.goal = { ...p.p, top: 3 };
            else this.go(p, V(this.land.x, 0, this.land.z));
            if (this.arm && !N.sw) {
              N.sw = true;
              if (this.rq.res !== 'none') this.rq.res = 'none';
              this.swing(p, N);
            }
            return;
          }
          if (foot) this.stroll(p, N, this.meet());
          else this.go(p, V(this.land.x, 0, this.land.z));
          return;
        }
        const K = p.spk(c.type),
          run = K ? this.runUp(N, c.type) : 0,
          left0 = (c.k - this.k) * DT;

        // 助走：トスと同じ側から入り、ボールを追い越さずに踏み切る
        if (K) {
          const sg = c.foot ? 1 : -1,
            e = mul(p.offSide(sg), Math.sign(run)),
            v = Math.abs(run),
            J = takeOff(p, K, sg, c.rootC, run),
            tj = (c.k - this.k) * DT - K.up,
            cur = dot(sub(J, p.p), e),
            AP = p.apr,
            lk = LOCK[c.type] - K.up,
            vn =
              c.type === 'slide'
                ? clamp(0.9 + N.D, 2, 3.4)
                : c.type === 'roll'
                  ? clamp(0.6 + 1.1 * N.D, 0.9, 2.4)
                  : K.vr
                    ? clamp(1.2 + 0.9 * N.D, 1.6, 3) /* 横から走りこみ、大きな一歩で止めて跳ぶ */
                    : v,
            vr = AP
              ? AP.vr ||
                clamp(
                  (cur - (v * lk) / 2) /
                    (clamp((c.k - AP.k) * DT - K.up - APR.load + AP.sh, 0.45, 0.9) - lk / 2),
                  vn,
                  3.4
                ) /* ふくらんだ所から、踏み切りに間に合う速さで */
              : vn,
            u = vr * Math.max(0, tj) - ((vr - v) / 2) * Math.min(Math.max(0, tj), LOCK[c.type] - K.up),
            /* 走りこみは、最後の一歩で踏んばって勢いを上へ変える */ go = u < cur + v * 0.12,
            back = Math.max(cur, v * 0.16 + 0.06);
          if (AP && !AP.vr) {
            if (!go) return;
            AP.vr = vr;
          }

          // 正面ぎみのロールは、ネットのそばから離れる向きへ踏みこむ
          p.goal = {
            ...add(
              add(J, e, -(go ? Math.max(u, 0) : back)),
              V(s, 0, 0),
              c.type === 'roll' ? -0.8 * clamp(tj, 0, 0.42) : 0.2 * smooth((tj - 0.1) / 0.3)
            ),
            vel: add(go ? mul(e, vr) : V(), V(s, 0, 0), c.type === 'roll' && tj < 0.42 ? 0.8 : 0),
          };
          const y0 = yawOf(V(s, 0, 0)) + K.twJ * sg;
          p.faceT =
            y0 +
            wrap(yawOf(e) - y0) * (AP ? 0.5 : 0.75) * clamp((vr - 1) / 1, 0, 1) * smooth((tj - 0.18) / 0.25);
        } else {
          p.goal = { ...c.rootC, t: N.man ? Math.max(0.01, left0 - 0.12) : left0, top: 5.6 };
          if (N.man && left0 < 0.6) p.faceT = c.yawC;
        } /* 自分で押すときは、少し早めに着いて向きも合わせておく */
        // 自分で走る：球のそばにいれば、当たる少し前から足をそろえる
        if (foot && !K) {
          const d = hlen(sub(c.rootC, p.p)),
            g = WALK.grab[Math.min(1, T.n)],
            e = WALK.neat[Math.min(1, T.n)];
          if (left0 > WALK.snap || d > g) this.stroll(p, N, c.rootC);
          if (d > g) return;
          if (N.man && this.arm && !p.act) N.ac = Math.max(N.ac || 0, clamp((d - e) / (g - e), 0, 1));
        } else if (hum && !this.arm && !K && hlen(this.stick) > 0.15 && !(N.man && left0 < 0.6)) {
          p.stick = this.stick;
          p.dash = this.dash;
        }
        const left = (c.k - this.k) * DT,
          lock = LOCK[c.type];
        if (
          left > lock ||
          left <
            (K
              ? K.late - 0.03
              : N.man && (c.type !== 'head' || keep)
                ? LATE - 0.005
                : p.quick > this.k
                  ? 0.125
                  : 0.2)
        )
          return;
        if (N.whiff && !(hum && this.arm)) {
          p.goal = null;
          return;
        }
        let go = !hum || !!this.arm;
        if (hum && !go) {
          if (K) return;
          // ブロックに跳んだすぐあとは味方が拾い、アタックの練習では味方がトスを上げる
          go = N.man ? N.cov : this.assist || (T.n === 1 && this.drill === 'spike');
        }
        if (
          go &&
          N.man &&
          this.arm &&
          !(this.qt && this.qt.res === 'good') &&
          !(N.it === 'head' && c.type !== 'head') &&
          (c.k - N.ik) * DT > 0.025 &&
          N.u <= 0
        ) {
          N.u = Math.min(N.u, -clamp(((c.k - N.ik) * DT - 0.02) / 0.05, 0, 1));
          if (this.rq) this.rq.res = 'late';
        }
        if (!go) return;
        if (kind === 'feint' && !K) kind = 'back';
        if (kind === 'attack' && !K)
          kind = c.type === 'head' && c.B.y > 1.62 && Math.abs(c.B.x) < 2.6 ? 'attack' : 'back';
        const fake = kind === 'feint' ? this.look(p, N, c.B) : null,
          read = hum && kind === 'attack' ? this.look(p, N, c.B) : null;
        N.lap = !!c.lap && kind === 'pass';
        p.begin(c.type, c.k - this.k, c.B, c.foot, c.yawC, this.launcher(p, N, kind, c.k), {
          lap: N.lap,
          name: {
            pass: 'レシーブ',
            toss: N.self ? '自分へトス' : 'トス',
            back: '返球',
            feint: 'フェイント',
            attack: K ? KIND[c.type] : 'ヘディングアタック',
          }[kind],
          kind,
          run,
        });
        p.act.vread = read;
        if (fake) {
          p.act.vfake = fake;
          p.act.kb = Math.min(p.act.kb, p.act.kc - Math.round(0.09 * HZ));
        }
      }
    }
  );
})();
