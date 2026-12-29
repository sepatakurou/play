// 速攻：トスの前からネット際で待ち、助走なしで、低いトスをすぐに打つ
(() => {
  'use strict';
  const { addMethods, Match } = Takraw;
  const { HZ, DT } = Takraw; // core/constants.js
  const { V, hlen, sub, clamp } = Takraw; // core/math.js
  const { arcTime } = Takraw; // core/ball.js
  const { LOWT } = Takraw; // match/settings.js

  // トスから打つまでは約1秒（お手本の動画は約1.15秒、ふつうのトスは約1.4秒）
  // x = 待つ所（ネットからの距離）、room = トスを上げる人とあける間、off = 待つ所から横へどれだけずらして上げるか、top = トスの高さ（間に合う中で、いちばん低いもの）
  const QUICK = { x: 1.3, room: 1.15, off: 0.55, top: [3.05, 3.25, 3.5, 3.8, 4.2] };

  // 離してよいのは、打つ何秒前か（from〜to）。ふつうのアタックより短い
  const QWIN = { from: 0.36, to: 0.15, end: 0.11 };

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
          t = this.next && this.next.p,
          at = t && ((this.next.c && this.next.c.rootC) || t.p),
          w = clamp(h.apr ? h.apr.hz : h.goal ? h.goal.z : h.p.z, -1.7, 1.7);

        // トスを上げる人とぶつからないように、横へ1歩あける（コートの端なら、反対側へ）
        let z = w;
        if (at && Math.hypot(at.x - x, at.z - w) < QUICK.room) {
          const d = Math.sqrt(Math.max(0, QUICK.room ** 2 - (at.x - x) ** 2)),
            sg = w === at.z ? Math.sign(h.p.z - at.z) || 1 : Math.sign(w - at.z);
          z = at.z + sg * d;
          if (Math.abs(z) > 1.9) z = at.z - sg * d;
        }
        h.apr = null;
        this.hz = z;
        this.go(h, V(x, 0, clamp(z, -1.9, 1.9)), 5.2);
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

      // 速攻のトス：待っているアタッカーのすぐ横へ、低く上げる
      quickSpot(p, N, st, e) {
        const h = this.hitter,
          sd = p.side,
          hz = clamp(h.goal ? h.goal.z : h.p.z, -1.9, 1.9),
          d = Math.abs(st.z) > 0.3 ? Math.sign(st.z) : Math.sign(N.toff) || 1,
          to = V(
            sd * clamp(1.12 + e[0] * 0.25, 0.9, 1.5),
            2.24,
            clamp(hz + d * QUICK.off + e[1] * 0.25, -2.45, 2.45)
          ),
          need = hlen(sub(V(sd * QUICK.x, 0, to.z), h.p));
        let apex = QUICK.top[0];
        for (apex of QUICK.top) {
          const t = arcTime(0.9, 2.35, apex) - 0.3;
          if ((t < 0.35 ? 8 * t * t : 0.98 + 4.9 * (t - 0.35)) * h.ab.spd * 0.85 > need) break;
        }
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
        if (N.fast) {
          N.toff = Math.sign(N.toff) * QUICK.off;
          this.stepIn(h, s);
        }
      }
    }
  );

  Object.assign(Takraw, { QUICK, QWIN });
})();
