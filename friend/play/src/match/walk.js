// 自分で動く遊び方（設定の「動き：自分で」）：受ける人とトスする人はスティックで走らせ、アタックの打ち方は自分でえらぶ。this.walk = この遊び方か
(() => {
  'use strict';
  const { addMethods, Match } = Takraw;
  const { DT } = Takraw; // core/constants.js
  const { V, add, sub, mul, hlen, flat, clamp } = Takraw; // core/math.js
  const { SPK } = Takraw; // motion/form-attack.js
  const { WIDE } = Takraw; // match/settings.js

  // 球が来るまでの秒数で、体が自動で動く割合が決まる：fast より短ければ全部（速いアタックは体が反応する）、slow より長ければ自分だけ。dink = フェイントサーブ、tip = フェイントのアタックで助ける割合（いつも同じ）
  // grab = ここまで近づいていれば、足を出したときに届く（m）、snap = 当たる何秒前から、球へ足をそろえ始めるか、neat = これより近ければ乱れない（m）、y = 足で受ける球の高さ、foot = 球から見て立つ所（うしろへ、横へ。m）。grab・neat・y・foot は [レシーブ, トス]
  const WALK = {
    fast: 0.58,
    slow: 0.95,
    dink: 0.3,
    tip: 0.45,
    grab: [0.62, 0.85],
    snap: 0.42,
    neat: [0.3, 0.5],
    y: [0.74, 0.88],
    foot: [
      [0.32, 0.29],
      [0.8, 0.21],
    ],
  };

  addMethods(
    Match,
    class {
      // いま、自分で走らせる番か
      onFoot(N) {
        return !!this.walk && !!N && !N.auto && this.touch.n < 2;
      }

      // 受ける（トスする）のにちょうどいい所：足で受ける高さまで落ちてくる球の、少しうしろ
      meet() {
        const N = this.next;
        if (!N || !this.land) return null;
        if (!N.mt || N.mtK !== this.hitK || this.path?.k !== N.mtP) {
          let n = 0;
          const i = Math.min(1, this.touch.n),
            y = WALK.y[i],
            s = N.p.side;
          while (n < this.land.n && !(this.predict(n).p.y < y && this.predict(n).v.y < 0)) n++;
          const b = this.predict(n).p;
          N.mt = {
            x: s * Math.max(0.3, b.x * s + WALK.foot[i][0]),
            y: 0,
            z: b.z + s * (N.p.dom ? 1 : -1) * WALK.foot[i][1],
            k: this.k + n,
          };
          N.mtK = this.hitK;
          N.mtP = this.path.k;
        }
        return N.mt;
      }

      // 足が届く所にいるか
      inReach() {
        const N = this.next,
          q = this.meet();
        return !!q && hlen(sub(q, N.p.p)) < WALK.grab[Math.min(1, this.touch.n)];
      }

      // スティックで走る。速い球では、体が自動で反応するぶんを足す
      stroll(p, N, to) {
        const d = flat(sub(to, p.p)),
          l = hlen(d),
          q = this.meet(),
          T = q ? (q.k - (this.hitK || this.k)) * DT : 1,
          D = this.dink,
          h =
            D && !D.serve
              ? WALK.tip
              : Math.max(clamp((WALK.slow - T) / (WALK.slow - WALK.fast), 0, 1), D ? WALK.dink : 0);
        p.goal = null;
        p.stick = h > 0 && l > 0.05 ? add(this.stick, d, (h * Math.min(1, l / 0.4)) / l) : { ...this.stick };
        const s = hlen(p.stick);
        if (s > 1) p.stick = mul(p.stick, 1 / s);
      }

      // いま、打ち方をえらべるか
      mayPick() {
        return !!this.walk && this.myTouch() === 2 && !this.arm && !this.next.p.act && this.lob !== 'low';
      }

      // 打ち方をえらぶ：t = 'roll'・'scis'。間に合わなければ、いまのトスに合うほうになる
      pickForm(t) {
        if (!this.mayPick()) return false;
        const N = this.next,
          p = N.p,
          q =
            this.find(p, t, SPK[t].late) ||
            this.find(p, t === 'roll' ? 'slide' : 'fall', SPK[t === 'roll' ? 'slide' : 'fall'].late);
        if (q) {
          p.apr = null;
          N.spk = t;
          N.D = Math.abs(q.B.z - p.p.z);
          if (t === 'roll' && q.type === 'slide') N.D = Math.max(N.D, WIDE);
          N.c = null;
        }
        N.pick = t;
        return true;
      }

      // 画面のボタンやスライドで、アタックに跳ぶ。t がなければ、トスに合う打ち方
      jumpIn(t) {
        if (!this.mayPick() || (t && !this.pickForm(t))) return false;
        this.press('K', true);
        if (this.arm) this.arm.auto = true;
        return !!this.arm;
      }
    }
  );

  Object.assign(Takraw, { WALK });
})();
