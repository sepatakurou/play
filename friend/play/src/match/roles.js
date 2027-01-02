// ボールを持たない選手の動き：だれが受けるか、助走、守りの位置
(() => {
  'use strict';
  const { addMethods, Match } = Takraw;
  const { HZ, DT, CL, CW } = Takraw; // core/constants.js
  const { V, sub, mul, dot, hlen, flat, rightOf, yawOf, clamp, lerp, smooth, wrap } = Takraw; // core/math.js
  const { keyAt } = Takraw; // core/math.js
  const { SPK } = Takraw; // motion/form-attack.js
  const { CROUCH, SIT } = Takraw; // motion/form-ready.js
  const { LOWT, snug, JOB, APR, STAND, TIP } = Takraw; // match/settings.js

  addMethods(
    Match,
    class {
      // いま球を触りにいってよい選手か（ミニゲームでは、役が決まっている）
      may() {
        return true;
      }

      // ボールの行き先が変わるたびに呼ぶ
      assign() {
        this.next = null;
        const L = (this.land = this.landing());
        if (!L || this.phase !== 'rally') return;
        const s = L.x > 0 ? 1 : 0,
          T = this.touch;
        if (s && this.bench) return;
        if (T.side !== s) {
          T.side = s;
          T.n = 0;
          T.last = null;
        }
        if (T.n >= 3) return;
        const cross = this.lastSide !== s;
        this.leave = cross && this.isOut(L) && (Math.abs(L.x) > CL + 0.25 || Math.abs(L.z) > CW + 0.2);

        // 頭の上を越されたブロッカーは、自分では取りにいかずよける
        const dw = cross && this.dink && this.dink.wall,
          near = dw && Math.abs(dw.p.z - L.z) < 0.35 ? dw : null;
        let best = null;
        for (const p of this.team[s]) {
          if (p === near || !this.may(p) || p.airborne || (p.act && p.act.grd && p.act.done)) continue;
          const o = [this.find(p, 'inside'), this.find(p, 'thigh'), this.find(p, 'head')];
          if (this.toes(p)) o.push(this.find(p, 'instep'));
          if (T.n === 2) {
            const q = this.findSpike(p);
            if (q) q.cost -= 1.2;
            o.push(q);
          }
          // トスと、低いトスの返球は、インサイドで届くかぎりインサイド
          const only = (T.n === 1 || this.lob) && snug(o[0]);
          for (const c of o)
            if (c && !(only && LOWT[c.type])) {
              const w =
                c.cost +
                (T.n === 1 && LOWT[c.type] ? 8 : 0) +
                (this.solo === p ? -1 : T.last === p && !(T.n === 1 && p.job === 'T') ? 0.7 : 0) +
                JOB[T.n][p.job] +
                c.need * 0.12 -
                (c.type === 'head' && this.headFirst(p) ? 0.3 : 0);
              if (!best || w < best.w) best = { p, w, c };
            }
        }
        if (!best) {
          const p = this.team[s]
            .filter(q => q !== near)
            .sort((a, b) => Math.hypot(a.p.x - L.x, a.p.z - L.z) - Math.hypot(b.p.x - L.x, b.p.z - L.z))[0];
          this.next = { p, c: null, side: s, t0: this.k };
        } else this.next = { p: best.p, c: best.c, side: s, t0: this.k };
        this.share(s, this.next.p);
        const N = this.next,
          L0 = this.lvl(s);
        N.auto = !(this.human && s === 0);
        N.whiff =
          cross &&
          this.rnd() < (N.auto ? Math.max(0, L0.miss * (1 - 0.5 * N.p.ab.rec) + 1.1 * this.heavy()) : 0.2);
        N.dodge = this.rnd() < L0.dodge;
        // 1人で続けて触ってもよいので、ときどき自分で続ける
        N.self =
          N.auto &&
          !!N.c &&
          !SPK[N.c.type] &&
          (T.n === 0
            ? this.rnd() < 0.06 && Math.abs(N.c.rootC.x) < 5.2
            : T.n === 1 && this.rnd() < 0.088 && Math.abs(N.c.rootC.x) < 3.3);
        if (this.size === 1) N.self = T.n < 2;
        N.spk = N.c && SPK[N.c.type] ? N.c.type : null;
        N.style = this.rnd();
        N.vary = this.rnd();
        if (N.c && !T.n)
          N.c =
            this.special(N.p, N, this.find(N.p, 'inside'), this.find(N.p, 'thigh'), this.find(N.p, 'head')) ||
            N.c;
        N.wb = [this.gauss(), this.gauss(), this.gauss(), this.gauss()];
        N.mis = [this.rnd(), this.rnd(), this.rnd()];
        {
          const q = this.rnd(),
            w = this.rnd();
          N.toff =
            (this.rnd() < 0.5 ? -1 : 1) *
            (q < 0.22
              ? 0.45 + 0.25 * w
              : q < 0.5
                ? 0.75 + 0.45 * w
                : q < 0.74
                  ? 1.25 + 0.6 * w
                  : 2 + 0.7 * w);
        }
        if (N.spk) N.D = Math.abs(N.c.B.z - (this.fast ? this.base.z : N.p.apr ? N.p.apr.hz : N.p.p.z));
        N.aim = [this.rnd() * 2 - 1, this.rnd() * 2 - 1];
        if (s === 0) {
          this.user = N.p;
        }
        this.arm = null;
        // 読みが外れて逆へ動いた選手は、切り返すぶん遅れる。読んで先に動いた選手はすぐ反応できる
        if (this.dink && cross) {
          const q = this.dink.wall,
            read = this.rnd() < L0.cover + (this.rd ? 0.2 : 0) + (s ? this.coverMore() : 0),
            late = this.rnd();
          // あなたのチームはいつも同じ：ブロックに跳ばなければすぐ、跳んだら一拍おくれて取りにいく
          N.wait = N.auto
            ? q && !read
              ? 0.47 + L0.read * 0.55 + 0.12 * late
              : 0.08 + L0.read * 0.3
            : TIP[q ? 1 : 0];
        } /* ブロックの陰に隠れたフェイントは、後ろの選手が気づくのが遅れる */ else if (cross && this.rd)
          N.wait = this.rd.p === N.p ? 0.12 + L0.read * 0.5 : this.rd.q === N.p ? 0 : 0.08 + L0.read * 0.5;
        this.rd = null;
        // フェイントサーブ：強いサーブに備えていた分、出足が遅れやすい。人のチームは J のタイミングで決まる
        if (this.dink && this.dink.serve && cross) {
          const F = L.n * DT;
          N.slop = false;
          if (N.auto) {
            const f =
              this.rnd() < L0.fool * (this.playOf(this.srv).trick || 1) * (Math.abs(L.x) < 1.8 ? 1 : 0.15);
            N.wait = f ? Math.max(0.2, F - 0.32 - 0.09 - 0.18 * this.rnd()) : 0.1 + L0.read * 0.7;
            N.slop = f;
          } else {
            if (!this.qt && !this.walk) {
              const w = this.lvl(1).rz;
              this.qt = { k0: this.k, n: L.n, lo: 0.5 - w, hi: 0.5 + w, res: null, go: false };
            }
            N.wait = 0;
            N.whiff = false;
          }
        }
        // サーブは蹴る前から構えているので、早く反応できる
        if (this.headFirst(N.p)) N.wait = Math.min(L0.read, 0.1);
        N.man = this.manual && s === 0 && T.n === 0;
        if (N.man) this.setRecv(N, L);
        this.support(s);
        // 跳んだ人は横へよけて、ボールの落ちる所を空ける
        {
          const w = this.dink && cross && this.dink.wall;
          if (w && w !== N.p) {
            const o = w.p.z - this.land.z;
            this.go(
              w,
              V(w.side * 0.7, 0, w.p.z + (Math.abs(o) > 0.12 ? Math.sign(o) : w.p.z > 0 ? -1 : 1) * 0.75),
              3
            );
          }
        }
      }

      // サーブを待つアタッカーは、低く構える。頭で受けるなら低いまま足で動いて受け、ほかの受け方なら動き出したら起き上がる
      crouch(p) {
        const ph = this.phase,
          N = this.next,
          sit = p.act
            ? !!p.act.sit
            : ph === 'rally' &&
              !!N &&
              N.p === p &&
              this.headFirst(p) &&
              !!N.c &&
              N.c.type === 'head' &&
              N.c.B.y < SIT.top,
          on =
            sit ||
            (p.job === 'A' &&
              this.size > 2 &&
              (p.side > 0 ? 1 : 0) !== this.server &&
              !this.feed &&
              !(this.bench && p.side > 0) &&
              !p.act &&
              hlen(p.v) < CROUCH.go &&
              (ph === 'hold' ||
                ph === 'throw' ||
                (ph === 'rally' &&
                  (this.lastHit === 'serve' || this.lastHit === 'dink') &&
                  this.k - this.hitK < CROUCH.stay * HZ)));
        p.lowT = !on ? 0 : sit && !p.act ? clamp(1.15 - hlen(p.v) / (SIT.fast * 3), 0.5, 1) : 1;
        p.low += (p.lowT - p.low) * (on ? CROUCH.down : CROUCH.up) * DT;
        if (!on && p.low < 1e-3) p.low = 0;
        const kn = on && !this.released && p.low > 0.3 ? 1 : 0;
        p.knel += (kn - p.knel) * (kn ? CROUCH.grip : CROUCH.free) * DT;
        if (p.knel < 1e-3) p.knel = 0;
      }

      // アタックの前に構える側（z の向き）：シザースが得意なら後ろから見て右、ロールが得意なら左（左足で蹴る選手なら、どちらも逆）。どちらでもなければ 0
      stance(h) {
        const k = h && h.ab.like;
        return k ? Math.sign(h.offSide(h.dom ? 1 : -1).z) * (k === 'scis' ? 1 : -1) : 0;
      }

      // 構える側とは逆にいて、ネット沿いを横切る選手か（外へふくらんで助走する選手は、横切らずに待つ）
      along(p, w) {
        return !!w && !p.ab.curve && p.p.z * w < 0.3;
      }

      // トサーの横の位置：アタッカーが構える側を空ける。most = ずらす長さは、ここまで
      aside(s, z, most = 9) {
        const w = this.stance(this.man(s, 'A'));
        return w ? z - w * clamp(w * z + STAND.gap, 0, most) : z;
      }

      // トサーの前後の位置：アタッカーがネット沿いを通るなら、その分だけネットから離れる
      behind(s, x) {
        const A = this.man(s, 'A');
        return this.along(A, this.stance(A)) ? x + STAND.back : x;
      }

      // 構える所：間に合わない分は、行けるところまで。ネット沿いを通れないときは、いまの側
      reach(h, N, z) {
        const left = (N.c ? N.c.k - this.k : this.land.n) * DT + STAND.late,
          busy = h.act ? Math.max(0, (h.act.ke - this.k) * DT) : 0,
          q = N.c ? N.c.rootC : this.land;
        let d = Math.max(0, left - busy) * STAND.run[1] * h.ab.spd;
        if (this.along(h, Math.sign(z))) {
          if (Math.abs(q.x) < STAND.shut) return clamp(h.p.z * 0.7, -STAND.z, STAND.z);
          d = Math.max(0, d - 0.7 * Math.max(0, Math.abs(h.p.x) - STAND.lane));
        }
        return clamp(z, h.p.z - d, h.p.z + d);
      }

      // 味方が受けているあいだの、アタッカーとトサーの待つ所。左へ横切るアタッカーは、先にネットへ寄っておく
      ready(p, sd) {
        const w = p.job === 'A' ? this.stance(p) : 0;
        if (this.along(p, w)) return V(sd * STAND.lane, 0, -w * STAND.wait);
        return {
          ...V(
            sd * (w && p.ab.curve ? this.back(p) : 2.3),
            0,
            (w && this.lastHit !== 'serve' ? w : -sd) * 1.7
          ),
          wary: !!w,
        };
      }

      // 横切る速さ：時間があれば早歩き、なければ小走り
      pace(h, N, z) {
        const left = (N.c ? N.c.k - this.k : this.land.n) * DT,
          way = Math.abs(z - h.p.z) + 0.7 * Math.max(0, Math.abs(h.p.x) - STAND.lane);
        return clamp(way / Math.max(0.3, left), ...STAND.run);
      }

      // cross = 構える所へ横切る人。先にネットへ寄り、トスを上げる人の前を通ってから、構える所へ出る
      pass(h) {
        const g = h.goal,
          N = this.next;
        if (!g || !g.cross) return;
        g.via = null;
        if (h.act) return;
        const d = Math.sign(g.z - h.p.z),
          on =
            N && N.p !== h && N.p.side === h.side
              ? [N.p.p, N.c ? N.c.rootC : this.land].filter(
                  q => d * (q.z - h.p.z) > -STAND.gate && d * (g.z - q.z) > -0.2
                )
              : [];
        if (!on.length) return;
        const x = clamp(Math.min(...on.map(q => Math.abs(q.x))) - STAND.room, 0.6, STAND.lane),
          edge = d * Math.min(...on.map(q => d * q.z)) - d * STAND.gate,
          deep = Math.abs(h.p.x) - x;
        // ネットへ寄りきるまでは、トスを上げる人の手前まで
        g.via = V(h.side * x, 0, deep > 0.3 ? h.p.z + d * Math.max(0, d * (edge - h.p.z)) : g.z);
      }

      // ボールに触らない選手の動き
      support(s) {
        const N = this.next,
          T = this.touch,
          sd = s ? 1 : -1;
        if (!N) return;
        const o = this.team[s].filter(p => p !== N.p);
        if (T.n === 0) {
          this.setter = this.man(s, 'T');
          for (const p of o)
            this.go(
              p,
              p === this.setter
                ? V(sd * this.behind(s, 2.0), 0, this.aside(s, clamp(p.p.z, -1.4, 1.4) * 0.6))
                : p.role
                  ? this.ready(p, sd)
                  : V(sd * 4.2, 0, 0),
              this.along(p, p.job === 'A' ? this.stance(p) : 0) ? STAND.run[1] : 4.6
            );
        } else if (T.n === 1) {
          const h = (this.hitter = this.man(s, N.p.job === 'A' ? 'T' : 'A')),
            w = this.stance(h);
          const m = Math.abs(N.toff),
            far = m > 1.2 && N.style < 0.3;
          let z0 = clamp(h.p.z * 0.7, -1.3, 1.3);
          if (w) {
            z0 = this.reach(h, N, w * STAND.z);
            // 得意な打ち方になる側へ多めに上げる。シザースは、体から少し離して上げる
            const good = N.toff * w < 0 || (z0 * w > 0 && (far || N.vary < STAND.mine));
            N.toff = good
              ? -w * Math.max(m, h.ab.like === 'scis' ? 0.9 + 0.5 * N.style : 0)
              : w * Math.min(m, 1);
          } else if (far) N.toff = -(Math.sign(h.p.z) || 1) * m;
          // 遠いトスは、反対側から走りこむ
          let hz = clamp(z0, Math.max(-1.75, -2.25 - N.toff), Math.min(1.75, 2.25 - N.toff));
          // トスを上げる人のすぐ横には立たない
          {
            const q = N.c ? N.c.rootC : this.land,
              e = hz - q.z;
            if (Math.abs(q.x) < 3 && Math.abs(e) < 0.95)
              hz = clamp(
                q.z +
                  (Math.sign(e) || sd) * 0.95 * (Math.abs(q.z + (Math.sign(e) || sd) * 0.95) > 2.2 ? -1 : 1),
                -2.2,
                2.2
              );
          }
          const cross = this.along(h, Math.sign(hz)) && hz * w > 0;
          for (const p of o)
            this.go(
              p,
              p === h ? { ...V(sd * STAND.x, 0, hz), cross, wary: !!w } : V(sd * 4.2, 0, 0),
              cross && p === h ? this.pace(h, N, hz) : 4.9
            );
          this.hz = hz;
          this.setAppr(h, hz, N);
          if (h.apr) h.goal.x = sd * this.back(h);
          this.planQuick(N, h, s);
        } else {
          // トスのあと、トサーはアタッカーのいない側へよける
          const w = this.stance(this.man(s, 'A'));
          for (const p of o)
            this.go(
              p,
              V(
                sd * (p.role ? 2.6 : 4.4),
                0,
                p.role ? (w && p.job === 'T' ? -w : Math.sign(p.p.z || 1)) * 1.6 : 0
              ),
              4.6
            );
        }
        this.home(1 - s, true);
        const pre = this.blk;
        this.blk = null;
        if ((T.n === 1 || T.n === 2) && this.size > 1 && !(this.bench && !s)) {
          const d = 1 - s,
            z = this.land.z,
            f = this.blocker(d, T.n, T.n === 2 && pre && pre.p.side === -sd ? pre.p : null);
          // 低いトスほどブロックは間に合いにくい
          this.blk = {
            p: f,
            err: this.gauss() * (0.3 + this.lvl(d).read) * (1 - 0.5 * f.ab.blk),
            face: -(Math.sign(z) || 1),
            go:
              (d === 0 && this.human) || this.lob === 'low'
                ? false
                : this.rnd() <
                  this.lvl(d).block *
                    (1 + 0.3 * f.ab.blk) *
                    (d && this.reads && T.n === 2
                      ? this.goBlock(this.land.n * DT, z)
                      : clamp(1 + (this.land.n * DT - 1.77) * 1.2, 0.6, 1.35)),
            jumped: false,
            far: T.n === 2 && Math.abs(clamp(z, -2.3, 2.3) - f.p.z) > 0.9,
            run: false,
          };
          const on = this.blk.go || (d === 0 && this.human),
            w = clamp(z, -2.3, 2.3);
          this.blk.at = on ? w : null;
          // 遠い側へ上がったトスには、すぐには寄らない
          this.go(
            f,
            V(
              (d ? 1 : -1) * (T.n === 2 && !on ? 1.8 : 0.95),
              0,
              T.n === 1 ? this.waitAt(f, d) : this.blk.far ? clamp(f.p.z, -1.15, 1.15) : w
            ),
            4.4
          );
          if (d === 0 && this.human) this.user = f;
        }
      }

      // トスが上がる前に、ブロックする人が待つ横の位置。相手は、あなたがよくトスを上げる側へ少し寄る（速攻ばかりなら、アタッカーの正面へ）
      waitAt(f, d) {
        const z = clamp(f.p.z, -1.15, 1.15),
          L = d ? this.lean() : null,
          q = d ? this.known(o => o.how === 'quick') : 0;
        if (q) return lerp(z, clamp(this.hz, -1.7, 1.7), 0.8 * q);
        return L && L.w ? lerp(z, clamp(this.hz + L.side * 1.2, -1.7, 1.7), 0.8 * L.w) : z;
      }

      // 助走の前に待つ深さ：後ろにいるなら、前へ出ずにそこで待つ
      back(p) {
        return clamp(Math.abs(p.p.x), APR.x1, APR.x0);
      }

      // 外へふくらむ助走は、専用の選手（ab.curve）だけ。hz = トスを待つ所（トスのねらいと打ち方は、今までどおりここを基準にする）
      setAppr(h, hz, N) {
        h.apr =
          !h.ab.curve || N.p === h
            ? null
            : { hz, e: Math.sign(N.toff), m: Math.abs(N.toff), t: APR.t0, k: 0, p0: null, d: 0, vr: 0 };
      }

      // 余裕があれば助走を始める。始められないときは、待つ所へ行くだけ
      startAppr(p, a) {
        const N = this.next,
          sd = p.side,
          q = N.c.rootC,
          far = clamp((a.m - 1) / 1.6, 0, 1),
          left = (a.k - this.k) * DT - 0.32 * far;
        a.sh = 0.32 * far;
        if (left < 0.7 || (N.auto && (q.z - p.p.z) * a.e < 0.2)) return false;
        if (p.act || p.airborne || left > -APR.t0) return null;
        const st = (this.arm && this.arm.st) || this.stick;
        if (!N.auto && Math.abs(st.z) > 0.3) a.e = Math.sign(st.z);
        // トスを上げる人のほうへ入っていくときだけ。反対側へ上がるトス（ロール側）は、いつもの助走
        if ((q.z - p.p.z) * a.e < 0.4) return false;
        let w = lerp(1.35, 0.75, far);
        if (Math.abs(q.x) < 3 && (q.z - a.hz) * a.e < 0) w = Math.min(w, Math.abs(q.z - a.hz) - 0.95);
        const zO = clamp(a.hz - a.e * w, -2.55, 2.55),
          out = V(sd * 1.45, 0, zO);
        // 遠いトスほど、早めにふくらんで早く入る。トスを上げる人には近づかない
        if ((a.hz - zO) * a.e < 0.45 || hlen(sub(out, p.p)) > 2.7 * (left - 0.1)) return false;
        a.out = out;
        a.n = dot(rightOf(V(0, 0, a.e)), V(-sd, 0, 0)) > 0 ? 1 : 0;
        const p0 = { ...p.p };
        a.at = t => {
          const q = keyAt(APR.P, t);
          return V(lerp(p0.x, out.x, q[1]), 0, lerp(p0.z, zO, q[0]));
        };
        a.p0 = p0;
        return true;
      }

      // 助走を進める：体の通り道・向き・沈みこみ
      appr(p) {
        const a = p.apr,
          N = this.next,
          T = this.touch;
        if (
          this.phase !== 'rally' ||
          !N ||
          N.side !== (p.side > 0 ? 1 : 0) ||
          !(T.n === 1
            ? this.hitter === p && N.p !== p && !(N.c && LOWT[N.c.type])
            : T.n === 2 && N.p === p && a.p0) ||
          (p.act && a.p0)
        ) {
          p.apr = null;
          return;
        }
        if (a.vr) return;
        if (T.n === 1 && N.c) a.k = N.c.k;
        if (!a.p0) {
          if (!N.c) return;
          const go = this.startAppr(p, a);
          if (go === false) {
            p.apr = null;
            this.go(p, V(p.side * 1.6, 0, a.hz), 4.9);
          }
          if (!go) return;
        }
        const left = (a.k - this.k) * DT - a.sh;
        a.t = Math.min(APR.load, a.t + DT * (a.t < 0 ? clamp(-a.t / Math.max(left, 0.02), 0.85, 1.7) : 1));
        const v = a.t < APR.load ? mul(sub(a.at(Math.min(APR.load, a.t + 0.01)), a.at(a.t - 0.01)), 50) : V(),
          y = (keyAt(APR.Y, a.t)[0] * Math.PI) / 180,
          yi = yawOf(V(p.side * Math.sin(y), 0, a.e * Math.cos(y)));
        p.goal = { ...a.at(a.t), vel: v, cap: 4 };
        p.faceT += wrap(yi - p.faceT) * smooth((a.t + 1.05) / 0.35);
        p.sq = Math.max(p.sq || 0, keyAt(APR.Q, a.t)[0]);
      }

      // ブロックに出る人：基本はアタッカー。ネットから遠くて間に合わないときだけ、間に合うほかの人が行く
      blocker(d, n, now) {
        const N = this.next,
          at = V((d ? 1 : -1) * 0.95, 0, clamp(this.land.z, -2.3, 2.3)),
          left = (N && N.c ? (N.c.k - this.k) * DT : this.land.n * DT - 0.3) + (n === 1 ? 1.1 : 0) - 0.36,
          need = p =>
            hlen(sub(at, p.p)) / (4.4 * p.ab.spd) +
            0.22 +
            (p.act ? Math.max(0, (p.act.ke - this.k) * DT) : 0);
        return (
          [now, this.man(d, 'A'), this.man(d, 'T'), this.man(d, 'S')].find(p => p && need(p) <= left) ||
          [...this.team[d]].sort((a, b) => need(a) - need(b))[0]
        );
      }

      // 遠い側のトスへのブロック：その場で打つ人を見て待ち、打点の時刻に合わせて走りこむ
      runIn() {
        const K = this.blk,
          q = K.p,
          N = this.next;
        if (q.act || !N) return;
        const A = N.p.act,
          hum = q.side < 0 && this.human;
        if (!K.go && !hum) return;
        const c = A && A.K ? A : N.c;
        if (!c || !c.B) return;
        const mine = this.human && N.p.side < 0,
          z = clamp(
            (A && A.K ? (mine ? (N.gz ?? A.B.z) : this.courseZ(A, q)) : c.B.z) + K.err * (hum ? 0 : 1),
            -2.4,
            2.4
          ),
          left = ((A && A.K ? A.kc : c.k) - this.k) * DT - (hum ? 0.42 : 0.36);
        K.at = z;

        // 近ければ軽く、遠ければ速く
        if (!K.run) {
          K.s = Math.sign(z - q.p.z) || 1;
          K.V = clamp(
            (Math.sqrt(0.034 + Math.max(0, Math.abs(z - q.p.z) - 0.535) / 7) - 0.1845) * 14,
            0.8,
            4
          );
        }
        const D = K.s * (z - q.p.z) - 0.535 - 0.1845 * K.V;
        if (!K.run) {
          q.faceT = yawOf(flat(sub(N.p.p, q.p)));
          if (left > Math.max(0, D) / K.V + K.V / 28 + 0.06) return;
          K.run = true;
        }
        if (left > 0)
          q.goal = {
            ...V(q.side * 0.95, 0, q.p.z),
            vel: V(0, 0, K.s * clamp(D / Math.max(left, 0.08), K.V * 0.45, 4.6)),
            cap: 4.6,
          };
        else q.goal = { ...V(q.side * 0.95, 0, z), top: 4.4 };
        q.faceT = yawOf(V(-q.side * 0.35, 0, K.s));
      }
    }
  );
})();
