// ボタンを押した・離したときに、選手が何をするか
(() => {
  'use strict';
  const { addMethods, Match } = Takraw;
  const { HZ, DT } = Takraw; // core/constants.js
  const { clamp } = Takraw; // core/math.js
  const { LATE, BLATE } = Takraw; // match/settings.js

  addMethods(
    Match,
    class {
      // J 味方へレシーブ・トス / K 攻撃・ブロック / L 1・2本目は自分へ、3本目はフェイント
      press(key, chosen) {
        if (this.restSkip() || this.phase !== 'rally') return;

        // 自分で動く遊び方では、3本目の J はロール、K はシザース
        if (!chosen && (key === 'J' || key === 'K') && this.pickForm(key === 'J' ? 'roll' : 'scis'))
          key = 'K';

        // 打たれた直後（ほぼ同時）に押したときも、まだ間に合う
        if (
          key === 'K' &&
          !this.blk &&
          this.lateB &&
          this.k - this.lateB.k <= 0.035 * HZ &&
          !this.lateB.b.p.act &&
          (!this.next || this.next.p !== this.lateB.b.p)
        ) {
          const L = this.lateB,
            q = L.b.p,
            z = this.courseZ(L.A, q, 0.8);
          this.hop = this.k;
          this.lateB = null;
          this.blk = L.b;
          this.block(q, z, clamp(z - q.p.z, -0.3, 0.3), L.A.vout, BLATE);
          this.blk = null;
          return;
        }
        const d = this.touch.side === 0;
        if (this.qt && d && this.touch.n === 0 && !this.qt.go && !this.leave) {
          if (key === 'K' || this.qt.res || this.judgeTiming(this.timing()) === 'early') return;
        }

        // 打たれる直前のひと押しを覚えておく。連打では、最初に押した時刻で決まる
        if (!d && this.manual && key !== 'K') {
          const P = this.pre;
          this.pre =
            P && this.k - P.last < 0.45 * HZ ? { ...P, last: this.k } : { key, k: this.k, last: this.k };
        }
        if (d) this.tried = key;
        if (this.next && d && this.next.side === 0) {
          const N = this.next;
          if (N.man && !this.arm && !N.p.act) {
            if (!(this.qt && this.qt.res === 'good')) this.judgeRecv(N, this.k);
            if (N.c && (N.c.k - this.k) * DT < LATE) N.c = null;
          }
          if (!this.arm)
            this.arm = {
              key,
              k: this.k,
              pow: 0,
              h: 0,
              held: true,
              ax: this.stick.x * 0.4,
              az: this.stick.z * 0.4,
            };
          else if (key === 'L' && this.arm.key === 'K' && this.touch.n >= 1) {
            if (this.next.p.act) this.toFeint(this.next.p, this.next);
            else if (this.touch.n === 1) this.arm.f = true;
            else this.arm.key = 'L';
          } else if (key === 'K' && this.arm.key === 'J' && this.arm.held && this.touch.n === 1) this.slide();
          else if (key !== 'K' && this.arm.key !== 'K' && this.touch.n < 2) this.arm.key = key;
        } else if (
          key === 'K' &&
          this.blk &&
          this.blk.p.side < 0 &&
          !this.blk.p.act &&
          Math.abs(this.blk.p.p.x) < 2.2
        ) {
          this.hop = this.k;
          const q = this.blk.p,
            P = this.next && this.next.p,
            late = P && P.act && P.act.K ? clamp(BLATE + 0.02 - (P.act.kc - this.k) * DT, 0, BLATE) : 0,
            z =
              P && P.act && P.act.B
                ? this.courseZ(P.act, q, Math.max((0.8 * late) / BLATE, 0.8 * q.ab.blk))
                : P
                  ? P.p.z
                  : q.p.z;
          this.block(
            q,
            z,
            Math.abs(this.stick.z) > 0.2
              ? this.stick.z * 0.35
              : clamp(z - q.p.z, -0.3 * (1 + 0.5 * q.ab.blk), 0.3 * (1 + 0.5 * q.ab.blk)),
            P && P.act && (P.act.vfake || P.act.vread || P.act.vout),
            late
          );
        }
      }

      // キーボードの速攻では、J を離しても K を押しているあいだは続く
      release(key) {
        const v = this.sv;
        if (this.phase === 'throw' && v.live && (!key || key === v.key)) v.held = false;
        if (this.arm && !(key === 'J' && (this.arm.q || this.arm.nx))) this.arm.held = false;
      }
    }
  );
})();
