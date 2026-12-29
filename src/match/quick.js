// 速攻：トスの前からネット際で待ち、助走なしで、低いトスをすぐに打つ
(() => {
  'use strict';
  const { addMethods, Match } = Takraw;
  const { HZ, DT } = Takraw; // core/constants.js
  const { V, hlen, sub, mul, norm, dirOf, rightOf, yawOf, clamp } = Takraw; // core/math.js
  const { arcTime } = Takraw; // core/ball.js
  const { LOWT, takeOff } = Takraw; // match/settings.js, match/predict.js

  // 山はサーブの投げ（約3.1m）より少し低く、トスから打つまでは約0.9秒（ふつうのトスは約1.4秒）
  // x = 待つ所（ネットからの距離）、side = 横はここまで、ball = トスを上げる球からの距離、room = トスを上げる人とあける間、set = これより近くまで来ていれば、いま立っている所へ上げる、go = まだ動いているとき、横はここまでしか走らせない、err = トスのぶれ、top = トスの高さ（間に合う中で、いちばん低いもの）
  const QUICK = {
    x: 1.3,
    side: 1.9,
    ball: 1.7,
    room: 1.25,
    set: 0.3,
    go: 0.8,
    err: 0.05,
    top: [2.7, 2.85, 3.05, 3.25, 3.5, 3.8, 4.2],
  };

  // 離してよいのは、打つ何秒前か（from〜to）。強い攻めなので、幅は約0.1秒（ふつうのアタックは約0.34秒）
  const QWIN = { from: 0.307, to: 0.203, end: 0.11 };

  addMethods(
    Match,
    class {
      // トスのボタンを押したまま、アタックのボタンへすべらせた。受け付けたら true
      slide() {
        const N = this.next,
          T = this.touch;
        if (this.phase !== 'rally' || T.side !== 0 || !N || N.side !== 0 || N.auto) return false;
        if (T.n === 2) {
          if (this.arm) return true;
          this.press('K');
          return !!this.arm;
        }
        if (T.n !== 1) return false;
        if (!this.arm) this.press('J');
        const a = this.arm,
          A = N.p.act;
        if (!a || a.key !== 'J') return false;

        // もう足がボールに届くところなら、トスはいつもの高さ。離すタイミングは速攻と同じ
        if (A && this.k >= A.kb - 6) a.nx = true;
        else {
          a.q = true;
          this.stepIn(this.hitter, 0);
        }
        return true;
      }

      // アタッカーは、助走をやめて先にネット際へ入る
      stepIn(h, s) {
        if (!h || h === (this.next && this.next.p)) return;
        const x = (s ? 1 : -1) * QUICK.x,
          N = this.next,
          w = clamp(h.apr ? h.apr.hz : h.goal ? h.goal.z : h.p.z, -QUICK.side, QUICK.side),
          far = (q, d) => (q ? Math.max(0, d - Math.hypot(q.x - x, q.z - z)) : 0);

        // 平らなトスになるように球から離れ、上げる人ともぶつからない所のうち、いちばん近い所で待つ
        let z = w,
          best = null;
        for (let i = 0; i <= 40; i++) {
          z = w + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.1;
          if (Math.abs(z) > QUICK.side) continue;
          const c = N && N.c,
            cost =
              Math.abs(z - w) +
              4 * far(c && c.B, QUICK.ball) +
              5 * far(N && ((c && c.rootC) || N.p.p), QUICK.room);
          if (!best || cost < best.cost) best = { z, cost };
        }
        z = best.z;
        h.apr = null;
        this.hz = z;
        this.go(h, V(x, 0, z), 5.2);
      }

      // いまのトスは速攻か
      quickToss(N) {
        const h = this.hitter;
        return (
          !!h &&
          h !== N.p &&
          !N.self &&
          !(N.c && LOWT[N.c.type]) &&
          (N.auto ? !!N.fast : !!this.arm && !!this.arm.q)
        );
      }

      // 構えた所から走らずに跳んで打てる、球の位置（踏み切る所から見て x = 前後、z = 横）
      standOff(h, type, y) {
        const s = h.side,
          K = h.spk(type),
          sg = h.dom ? 1 : -1,
          f = dirOf(yawOf(V(s, 0, 0)) + sg * K.twC),
          r = rightOf(f),
          B = V(s * QUICK.x, y, 0),
          A = { f, r, out: mul(r, sg), sg, kc: this.k },
          g = h.geom(type, A, B, h.spec(type, A, B, norm(V(-s * 0.85, -0.5, 0)))),
          run = this.runUp({ p: h, D: 0.3 }, type);
        return sub(B, takeOff(h, K, sg, g.root, run));
      }

      // 速攻のトス：構えているアタッカーの所へ、低く平らに上げる。横のどちら側へ上げるかで、ロールかシザースかが決まる
      quickSpot(p, N, st, e) {
        const h = this.hitter,
          sd = p.side,
          d = Math.abs(st.z) > 0.3 ? Math.sign(st.z) : Math.sign(N.toff) || 1,
          type = d * h.offSide(h.dom ? 1 : -1).z > 0 ? 'roll' : 'fall',
          o = this.standOff(h, type, 2.3),
          set = !h.goal || hlen(sub(h.goal, h.p)) < QUICK.set,
          w = set ? h.p : h.goal,
          z = h.p.z + clamp(w.z - h.p.z, -QUICK.go, QUICK.go),
          base = V(sd * clamp(Math.abs(w.x), 1.15, 1.7), 0, clamp(z, -QUICK.side, QUICK.side)),
          to = V(
            sd * clamp(Math.abs(base.x + o.x) + e[0] * QUICK.err, 0.85, 1.6),
            2.24,
            clamp(base.z + o.z + clamp(e[1], -1.5, 1.5) * QUICK.err, -2.45, 2.45)
          ),
          need = hlen(sub(base, h.p));
        let apex = QUICK.top[0];
        for (apex of QUICK.top) {
          const t = arcTime(0.9, 2.35, apex) - 0.3;
          if ((t < 0.35 ? 8 * t * t : 0.98 + 4.9 * (t - 0.35)) * h.ab.spd * 0.85 > need) break;
        }
        this.base = base;
        this.hz = base.z;
        return { to, apex };
      }

      // トスが上がった：押したままなら、そのままアタックのためになる
      carry(a) {
        const N = this.next;
        if (!a || !a.held || !N || N.side !== 0 || this.touch.n !== 2) return;
        if (!a.q && !a.nx) return;
        this.arm = { key: 'K', k: this.k, pow: 0, h: 0, held: true, ax: 0, az: 0, q: true };
      }

      // 速攻のゲージ：トスが 0、打つ直前が 1。緑は、打つ from〜to 秒前
      quickGauge() {
        const N = this.next,
          a = this.arm,
          c = N && (N.p.act && N.p.act.K ? N.p.act.kc : N.c && N.c.k);
        if (!a || !a.q || a.key !== 'K') return null;
        const T = c ? Math.max(0.4, (c - a.k) * DT - QWIN.end) : 0.9;
        return {
          at: clamp(((this.k - a.k) * DT) / T, 0, 1),
          lo: 1 - (QWIN.from - QWIN.end) / T,
          hi: 1 - (QWIN.to - QWIN.end) / T,
        };
      }

      // 相手チームも、ときどき速攻をしてくる。アタッカーが先にネット際へ入るのが合図
      planQuick(N, h, s) {
        N.fast = false;
        if (!this.reads || !N.auto || N.self || this.drill || N.p === h || !N.c) return;
        const left = (N.c.k - this.k) * DT,
          far = hlen(sub(V((s ? 1 : -1) * QUICK.x, 0, h.goal.z), h.p));
        if (far > 0.4 + 4 * Math.max(0, left - 0.2)) return;
        N.fast = this.rnd() < this.lvl(s).quick;
        if (N.fast) this.stepIn(h, s);
      }
    }
  );

  Object.assign(Takraw, { QUICK, QWIN });
})();
