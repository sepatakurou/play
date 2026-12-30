// アタックのタイミング：押すとゲージが動き出し、足が球に当たる直前に離すのがいちばんいい
(() => {
  'use strict';
  const { addMethods, Match } = Takraw;
  const { HZ, DT, G, R } = Takraw; // core/constants.js
  const { V, lerp, clamp } = Takraw; // core/math.js
  const { solveOver } = Takraw; // core/ball.js
  const { SPK } = Takraw; // motion/form-attack.js
  const { FILL, AZONE } = Takraw; // match/settings.js

  // bar = ゲージの端から端まで（秒）、room = 緑のあとに、少なくとも残すゲージの長さ（秒）
  // best = 当たる何秒前から、いちばん強いか（ゲージの白い帯）、form = 押しているあいだ、蹴りの形を作る力
  // long = 離すのが間に合わなかった球が落ちる所（ネットから m。コートの奥のラインは 6.7）、wide = その横の範囲
  const HIT = { bar: 1.4, room: 0.07, best: 0.07, form: 0.66, long: 7.6, wide: 2.8 };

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

      // 足が当たる瞬間で締め切る。離していれば本当の力で打ち、まだ押していたら、鋭いまま奥のラインを越える
      strike(p, A) {
        const a = this.arm;
        if (!a || a.key !== 'K') return;
        if (a.q) {
          A.whiff = this.flicks && a.held && !this.lastFlick();
          return;
        }
        // スライド操作：はじいている途中なら、ここではじいたことにする。はじかなければ、足が球に届かない（空振り）
        if (a.held && a.auto && !this.lastFlick()) {
          a.held = false;
          if (A.K) A.whiff = true;
          else a.soft = true;
        }
        if (a.soft) {
          a.pow = 0.5;
          A.vout = A.launch(A.B);
        } else if (A.whiff) return;
        else if (a.held) {
          a.held = false;
          a.pow = 1;
          A.vout = this.longShot(p, A);
        } else A.vout = A.launch(A.B);
      }

      // 少しだけ長いアタック：ブロックや相手の体に当たって得点にならないよう、すき間か頭の上を通す。できるだけ速く、ねらいの近くへ
      longShot(p, A) {
        const s = p.side,
          a = this.arm,
          B = A.B,
          { speed } = this.target(p, this.touch, this.next),
          w = this.wall(s),
          x = HIT.long + 0.3 * a.ax,
          z0 = clamp(a.az * 2.5, -HIT.wide, HIT.wide);
        let best = null;
        for (const k of [1, 0.9, 0.8, 0.7, 0.6, 0.5])
          for (let i = 0; i <= 36; i++) {
            const z = z0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.15;
            if (Math.abs(z) > HIT.wide) continue;
            const T = Math.hypot(x + Math.abs(B.x), z - B.z) / (k * speed),
              vy = (R - B.y + (G * T * T) / 2) / T;
            let cost = 0.35 * Math.abs(z - z0) + 2.5 * (1 - k);
            for (const q of this.team[s > 0 ? 0 : 1]) {
              const u = (q.p.x - B.x) / (-s * x - B.x),
                t = u * T,
                K = q.act;
              if (u <= 0 || u >= 1) continue;
              const y = B.y + vy * t - (G * t * t) / 2 - R,
                tk = w === q ? t + (A.kc - K.kj) * DT : 0,
                top = w === q ? Math.max(0.92, K.y0 + K.vy * tk - (G * tk * tk) / 2) + 0.85 : 1.85,
                near = 1 - Math.abs(lerp(B.z, z, u) - q.p.z) / (w === q ? 0.9 : 0.6);
              if (near > 0 && y < top) cost += 4 * near + 1;
            }
            if (!best || cost < best.cost) best = { cost, z, v: k * speed };
          }
        return solveOver(B, V(-s * x, R, best.z), best.v, 0.045);
      }
    }
  );

  Object.assign(Takraw, { HIT });
})();
