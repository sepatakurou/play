// 読み合い：相手はあなたの攻め方のくせを覚え、守り方を変える
(() => {
  'use strict';
  const { addMethods, Match } = Takraw;
  const { HZ } = Takraw; // core/constants.js
  const { clamp, lerp } = Takraw; // core/math.js

  // 新しいものほど強く覚え、6本前より前は忘れる。混ぜて攻めれば、くせとは見なされない
  const KEEP = 6;
  const FADE = 0.72;

  const third = (z, w) => (Math.abs(z) < w ? 0 : Math.sign(z));
  const share = (list, f) => {
    let hit = 0,
      all = 1.2,
      w = 1;
    for (const o of list) {
      if (f(o)) hit += w;
      all += w;
      w *= FADE;
    }
    return hit / all;
  };
  const add = (list, o) => {
    list.unshift(o);
    if (list.length > KEEP) list.pop();
  };

  addMethods(
    Match,
    class {
      // あなたのアタックを1本おぼえる。side = アタッカーのどちら側へ上げたか、to = ねらった側、how = 打ち方
      noteAttack(A, quick) {
        if (!this.reads) return;
        const L = this.landing();
        add(this.diary, {
          side: third(A.B.z - this.hz, 0.25),
          to: A.feint || !L ? null : third(L.z, 0.7),
          how: A.feint ? 'feint' : quick ? 'quick' : 'spike',
        });
      }

      // 相手のアタックに、あなたが跳んだかどうか
      noteBlock() {
        if (this.reads) add(this.hops, { hop: !!this.hop && this.k - this.hop < 0.6 * HZ });
      }

      // くせとして読まれている強さ 0〜1（相手が強いほど、はっきり読む）
      known(f) {
        return this.reads ? clamp((share(this.diary, f) - 0.4) / 0.28, 0, 1) * this.lvl(1).learn : 0;
      }

      // よく上げる側と、その読まれ方
      lean() {
        let best = { side: 0, w: 0 };
        for (const side of [-1, 1]) {
          const w = this.known(o => o.side === side);
          if (w > best.w) best = { side, w };
        }
        return best;
      }

      // 相手がブロックに跳ぶ割合：トスが高いほど待たれ、読まれた側や速攻には先回りされる
      goBlock(T, z) {
        const L = this.lean(),
          side = !L.w ? 1 : L.side === third(z - this.hz, 0.25) ? 1 + 0.9 * L.w : 1 - 0.6 * L.w,
          feint = 1 - 0.45 * this.known(o => o.how === 'feint'),
          tempo = this.fast
            ? lerp(
                0.3,
                1.4,
                this.known(o => o.how === 'quick')
              )
            : clamp(1 + (T - 1.77) * 1.9, 0.4, 1.5);
        return tempo * side * feint;
      }

      // コースの読み：同じ側ばかりねらうと当てられ、散らすと外れやすい
      sureOf(z) {
        return this.reads
          ? lerp(
              0.75,
              2.2,
              this.known(o => o.to === third(z, 0.7))
            )
          : 1;
      }

      // フェイントばかりだと、前で待たれる
      coverMore() {
        return 0.5 * this.known(o => o.how === 'feint');
      }

      // 跳んでばかりいると、相手はフェイントを落としてくる
      feintMore() {
        return this.reads
          ? lerp(
              0.7,
              1.6,
              share(this.hops, o => o.hop)
            )
          : 1;
      }
    }
  );
})();
