// 身長の差：体を大きく（小さく）描くとき、どこを動かさずに伸び縮みさせるか。ふだんは足もと、球に触れるときは触れる所。計算は全員同じ身長のまま
(() => {
  'use strict';
  const { addMethods, Player } = Takraw;
  const { HZ, DT } = Takraw; // core/constants.js
  const { IDX } = Takraw; // motion/skeleton.js
  const { V, add, sub, mul, mix, smooth } = Takraw; // core/math.js

  // 触れる所へ移り始める秒数、触れたあと保つ秒数、足もとへもどる秒数
  const HOLD = { on: 0.24, keep: 0.03, off: 0.26, lap: 0.34 };

  addMethods(
    Player,
    class {
      // 球に触れる所（足の甲のあたり・もも・頭・背中）
      touchAt(A) {
        const F = this.feet[A.foot];
        if (A.type === 'head') return this.heaP;
        if (A.type === 'thigh') return mix(this.hips[A.foot], this.knees[A.foot], 0.7);
        if (A.type === 'block' && A.kind !== 'foot') return mix(this.pel, this.nec, 0.7);
        return add(add(F.pos, F.a, 0.07), F.u, -0.05);
      }

      // 1コマ分の記録の、いちばん後ろに書く
      keepFix() {
        const o = this.fixed(),
          i = IDX.fix;
        this.cur[i] = o.x;
        this.cur[i + 1] = o.y;
        this.cur[i + 2] = o.z;
      }

      // 触れる少し前から、触れる所へ移る。触れたあとは、技が終わっても、ゆっくり足もとへもどる
      fixed() {
        const o = V(this.p.x, 0, this.p.z),
          A = this.act,
          k = this.k;
        let d = V();
        if (this.fx) {
          const X = this.fx,
            t = (k - X.k) * DT;
          if (X.A === A) X.d = sub(this.touchAt(A), o);
          if (t < HOLD.off) d = mul(X.d, 1 - smooth(t / HOLD.off));
          else this.fx = null;
        }
        if (!A) return add(o, d);
        if (k <= A.kc) {
          const on = A.kj ? Math.max(A.kj, A.kc - HOLD.on * 1.4 * HZ) : A.kc - HOLD.on * HZ,
            w = smooth((k - on) / Math.max(1, A.kc - on - 4));
          if (w > 0) d = mix(d, sub(this.touchAt(A), o), w);
          if (k === A.kc)
            this.fx = { A, k: k + Math.round((A.meta && A.meta.lap ? HOLD.lap : HOLD.keep) * HZ), d };
        }
        return add(o, d);
      }
    }
  );
})();
