// 能力が試合にどう効くか：受けやすさ、球の重さ、ブロックで落とせる強さ
(() => {
  'use strict';
  const { addMethods, Match } = Takraw;
  const { G, R, CL, CW, netTop } = Takraw; // core/constants.js
  const { V, clamp } = Takraw; // core/math.js
  const { SPK } = Takraw; // motion/form-attack.js
  const { RWIN, SERVE } = Takraw; // match/settings.js

  const PLAIN = {};

  addMethods(
    Match,
    class {
      // 打った人の能力ぶんの、受けにくさ（基本の選手なら 0）
      heavy() {
        const p = this.hitBy;
        return p
          ? (this.lastHit === 'serve' ? this.srvOf(p, this.sv) : SPK[this.lastHit] ? p.ab.atk : 1) - 1
          : 0;
      }

      // サーブの強さ：選手の能力に、狭い緑で決めたごほうび（v.got）を足す
      srvOf(p, v) {
        return p.ab.srv + SERVE.plus * ((v && v.got) || 0);
      }

      // サーブのフォームごとの性格（motion/form-serve-inside.js の play）。ふつうのサーブには無い
      playOf(p) {
        const X = p && p.sty('sv');
        return (X && X.play) || PLAIN;
      }

      // うまい選手ほど、受けるタイミングの幅が広い。相手が強いほど、球が鋭くて幅がせまい（やさしいは RWIN のまま）
      recvWin(p = this.next && this.next.p) {
        const r = p ? p.ab.rec : 0,
          g = this.lvl(1).grip,
          a = RWIN.at;
        return r || g < 1
          ? { lo: a - (a - RWIN.lo + 0.03 * r) * g, hi: a + (RWIN.hi - a + 0.08 * r) * g, at: a }
          : RWIN;
      }

      // サーブのうまい選手は、低く、深く打つ。そのぶん速い球が入る（ネットを越えて中に落ちる速さには限りがある）
      deep(o) {
        const p = this.srv;
        return p ? Math.max(0, this.srvOf(p, o) - 1) * 6.2 : 0;
      }

      // ブロックのうまい選手：当てる面を相手コートへ向けて、跳ね返りをコートの中へ落とす（うまいほど、うまくいく割合が高い）
      steer(p) {
        const b = this.ball,
          s = -p.side,
          fall = y => (y + Math.sqrt(y * y + 2 * G * Math.max(0, b.p.y - R))) / G;
        if (this.rnd() >= p.ab.blk) return;
        let vy = clamp(b.v.y, -1, 2.5),
          t = fall(vy),
          x = s * clamp(s * (b.p.x + b.v.x * t), 1.3, CL - 1.2),
          z = clamp(b.p.z + b.v.z * t, 0.7 - CW, CW - 0.7),
          vx = 0;
        for (let i = 0; i < 16; i++) {
          t = fall(vy);
          vx = (x - b.p.x) / t;
          const n = Math.max(0, -b.p.x / vx);
          if (b.p.y + vy * n - (G * n * n) / 2 > netTop(b.p.z) + R + 0.06) break;
          vy += 0.25;
        }
        b.v = V(vx, vy, (z - b.p.z) / t);
        this.path = null;
      }
    }
  );
})();
