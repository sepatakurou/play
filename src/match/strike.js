// アタックのタイミング：押すとゲージが動き出し、足が球に当たる瞬間に離すのがいちばんいい
(() => {
  'use strict';
  const { addMethods, Match } = Takraw;
  const { HZ, DT, CL, CW, R } = Takraw; // core/constants.js
  const { V, sub, len, lerp, clamp, smooth } = Takraw; // core/math.js
  const { solveTo } = Takraw; // core/ball.js
  const { SPK } = Takraw; // motion/form-attack.js
  const { FILL, AZONE } = Takraw; // match/settings.js

  // bar = ゲージの端から端まで（秒）、after = 当たったあと、離すのが遅れても間に合う秒数、best = 当たる何秒前から、いちばん強いか、form = 押しているあいだ、蹴りの形を作る力
  // end = 球が伸びるのは当たった何秒後までか、deep = 緑のおわりで落ちる所（ネットから m）、far = 離さなかったときに落ちる所
  const HIT = { bar: 1.4, after: 0.07, best: 0.03, form: 0.66, end: 0.11, deep: 6.3, far: 9.5 };

  addMethods(
    Match,
    class {
      // 押したボタンのゲージを進める
      tickArm() {
        const a = this.arm,
          Q = this.quickGauge(),
          g = Q || this.ballGauge();
        a.h += DT;
        if (!g) return;
        a.p = g.at;
        a.pow = Q ? Q.at : this.strikePow(g);
      }

      // ふつうのアタックのゲージ。緑の場所は押した時に決まり、いつ押しても、当たる瞬間に hit へ着く
      ballGauge() {
        const a = this.arm,
          N = this.next,
          c = N && N.c;
        if (!a || a.key !== 'K' || a.q || !N || N.auto || !c || !(SPK[c.type] || c.type === 'head'))
          return null;
        const kc = N.p.act && !N.p.act.done ? N.p.act.kc : c.k,
          left = (kc - this.k) * DT;
        if (a.kc === undefined || Math.abs(kc - a.kc) > 0.05 * HZ) {
          a.p = a.p || 0;
          a.kc = kc;
          a.hit = Math.min(a.p + left / HIT.bar, 1 - HIT.after / HIT.bar);
        }
        const hi = a.hit + HIT.after / HIT.bar,
          p = a.hit - left / HIT.bar;
        return {
          at: a.held ? clamp(p, a.p, a.p + (2 * DT) / HIT.bar) : a.p,
          lo: Math.max(0, hi - this.greenTime(N) / HIT.bar),
          hi,
          hit: a.hit,
        };
      }

      // いま離したら、どれだけの力になるか。緑の外は、外した時間の長さで決まる
      strikePow(g) {
        const s = HIT.bar / FILL,
          top = Math.max(g.lo + 0.01, g.hit - HIT.best / HIT.bar);
        if (g.at < g.lo) return Math.max(0, AZONE.lo - (g.lo - g.at) * s);
        if (g.at > g.hi) return Math.min(1, AZONE.hi + (g.at - g.hi) * s);
        return lerp(AZONE.lo, AZONE.hi, Math.min(1, (g.at - g.lo) / (top - g.lo)));
      }

      // 足が当たる瞬間：本当の力で打つ。まだ押していたら、いちばん強く打っておいて、離すのを少しだけ待つ
      strike(p, A) {
        const a = this.arm;
        if (!a || a.q || a.key !== 'K') return;
        if (a.held) {
          const g = this.ballGauge();
          a.held = false;
          a.pow = AZONE.hi;
          if (g) this.lateHit = { k: this.k, p, g, a: { ...a }, held: true };
        }
        A.vout = A.launch(A.B);
        if (this.lateHit) this.lateHit.v = len(A.vout);
      }

      // 当たったあとも押しているあいだ、球は押しているぶんだけ奥へ伸びる。緑のうちは入り、過ぎるとアウト
      lateSpot(L, t) {
        const q = this.aimSpot(L.a, AZONE),
          x = lerp(q.x, Math.max(q.x, HIT.deep), smooth((t - 0.02) / (HIT.after - 0.02)));
        q.x = lerp(x, HIT.far, clamp((t - HIT.after) / (HIT.end - HIT.after), 0, 1));
        q.out = q.out || q.x > CL + R;
        return q;
      }

      tickLate() {
        const L = this.lateHit,
          b = this.ball;
        if (!L || this.k === L.k) return;
        const t = (this.k - L.k) * DT,
          free = this.phase === 'rally' && this.hitBy === L.p && this.hitK === L.k && !this.offBlk && !b.net;
        if (free && L.held) {
          const q = this.lateSpot(L, t),
            to = V(-L.p.side * q.x, R, clamp(q.z, -CW, CW));
          b.v = solveTo(b.p, to, len(sub(to, b.p)) / L.v);
          this.path = null;
          if (t < HIT.end) return;
        }
        this.lateHit = null;
        if (free) this.reread();
      }

      // 伸びた球を、相手が見直す。気づくまでの時間は、打たれた時から数える
      reread() {
        const o = this.next;
        this.path = null;
        this.assign();
        if (o && this.next) Object.assign(this.next, { t0: o.t0, whiff: o.whiff });
      }
    }
  );

  Object.assign(Takraw, { HIT });
})();
