// アタックのタイミング：押すとゲージが動き出し、足が球に当たる直前に離すのがいちばんいい
(() => {
  'use strict';
  const { addMethods, Match } = Takraw;
  const { HZ, DT, CW, R } = Takraw; // core/constants.js
  const { V, lerp, clamp } = Takraw; // core/math.js
  const { arcTime, solveTo } = Takraw; // core/ball.js
  const { SPK } = Takraw; // motion/form-attack.js
  const { FILL, AZONE } = Takraw; // match/settings.js

  // bar = ゲージの端から端まで（秒）、room = 緑のあとに、少なくとも残すゲージの長さ（秒）
  // best = 当たる何秒前から、いちばん強いか（ゲージの白い帯）、form = 押しているあいだ、蹴りの形を作る力
  // far = 離すのが間に合わなかった球が落ちる所（ネットから m。コートの奥のラインは 6.7）
  const HIT = { bar: 1.4, room: 0.07, best: 0.07, form: 0.66, far: 9.5 };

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

      // ふつうのアタックのゲージ。緑の場所は押した時に決まり、いつ押しても、当たる瞬間に緑のおわりへ着く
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
          a.hit = Math.min(a.p + left / HIT.bar, 1 - HIT.room / HIT.bar);
        }
        return {
          at: a.held ? clamp(a.hit - left / HIT.bar, a.p, a.p + (2 * DT) / HIT.bar) : a.p,
          lo: Math.max(0, a.hit - this.greenTime(N) / HIT.bar),
          hi: a.hit,
          mark: a.hit - HIT.best / HIT.bar,
        };
      }

      // いま離したら、どれだけの力になるか。緑の外は、外した時間の長さで決まる
      strikePow(g) {
        const s = HIT.bar / FILL,
          top = Math.max(g.lo + 0.01, g.hi - HIT.best / HIT.bar);
        if (g.at < g.lo) return Math.max(0, AZONE.lo - (g.lo - g.at) * s);
        if (g.at > g.hi) return Math.min(1, AZONE.hi + (g.at - g.hi) * s);
        return lerp(AZONE.lo, AZONE.hi, Math.min(1, (g.at - g.lo) / (top - g.lo)));
      }

      // 足が当たる瞬間で締め切る。離していれば本当の力で打ち、まだ押していたら、球をふかしてアウト
      strike(A) {
        const a = this.arm;
        if (!a || a.q || a.key !== 'K') return;
        if (a.held) {
          a.held = false;
          a.pow = 1;
          A.vout = this.sky(A);
        } else A.vout = A.launch(A.B);
      }

      // ふかした球：ブロックと相手の頭の上を越えて、奥のラインの外へ落ちる
      sky(A) {
        const s = Math.sign(A.B.x),
          to = V(-s * HIT.far, R, clamp(this.arm.az * 2.5, -CW, CW)),
          q = this.wall(s);
        let T = arcTime(A.B.y, R, A.B.y + 0.25),
          v = solveTo(A.B, to, T);
        for (let i = 0; i < 16 && q && this.overWall(A.B, v, q, A.kc) < 0.12; i++)
          v = solveTo(A.B, to, (T += 0.025));
        return v;
      }
    }
  );

  Object.assign(Takraw, { HIT });
})();
