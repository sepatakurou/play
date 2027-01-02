// ダブルス（2対2）とシングルス（1対1）の試合の決まり：だれがサーブを打つか、立つ所、役の入れかわり
// サーブは、エンドラインのうしろから、自分で投げて自分で蹴る。1点ごとに相手と交代し、2人は順番に打つ
(() => {
  'use strict';
  const { HZ, CL } = Takraw; // core/constants.js
  const { V, add, sub, mul, flat, hlen, yawOf } = Takraw; // core/math.js
  const { Match } = Takraw; // match/match.js

  // 出る人：3人チームの並びのうち、トサーとアタッカー（シングルスはアタッカー）
  const CAST = { 2: ['T', 'A'], 1: ['A'] };
  // back = エンドラインから、立つ足のまん中までの距離（両足とも線のうしろ）、z = ダブルスで打つ所（まん中から右へ）、hand = 手を離れる所 [体の前へ, 高さ, 右へ]
  // mate = 打たない人が待つ所、wait = 受ける側、def = ラリー中の守り [ネットから, まん中から]（m）
  const FEW = {
    back: 1.05,
    z: 0.9,
    hand: [0.46, 1.41, 0.2],
    mate: [2.3, 1.3],
    wait: { 2: [4.5, 1.45], 1: [4.5, 0] },
    def: { 2: [4.1, 1.5], 1: [4.3, 0] },
    near: 0.5, // 試合のあとに並ぶとき、まん中から（m）
    room: 0.85, // 2人がこれより近づいたら、よける（m）
  };

  class Few extends Match {
    // 3人ずつ作ったうちの、出る人だけで試合をする。six = 画面の並び（出ない人も、番号はそのまま）
    lineup() {
      this.six = this.all;
      this.team = this.team.map(T => CAST[this.size].map(j => T.find(p => p.job === j)));
      this.all = this.team.flat();
      for (const p of this.six) if (!this.all.includes(p)) p.p = V(p.side * 40, 0, 0);
    }

    // サーブを打つ人：チームの中で、打つたびに交代する
    server1(s) {
      const n = (this.turns = this.turns || [0, 0]);
      return this.team[s][n[s] % this.size];
    }

    newPoint() {
      if (this.phase === 'dead' && this.won !== undefined) this.turns[this.was]++;
      this.was = this.server;
      super.newPoint();
    }

    // サーブは自分で投げる
    roles(s) {
      this.srv = this.feeder = this.server1(s);
      this.six.forEach(p => (p.job = p.job0 = p.job0 || p.job));
    }

    serveX() {
      return CL + FEW.back;
    }

    serveZ() {
      return this.size === 2 ? (this.srv === this.team[this.server][0] ? -1 : 1) * FEW.z : 0;
    }

    // 投げた球が手を離れる所
    handAt() {
      const sd = this.server ? 1 : -1,
        [f, y, r] = FEW.hand;
      return V(sd * (this.serveX() - f), y, this.serveZ() - sd * r);
    }

    places() {
      const s = this.server,
        sd = s ? 1 : -1;
      for (const p of this.team[s])
        this.go(
          p,
          p === this.srv
            ? V(sd * this.serveX(), 0, this.serveZ())
            : V(sd * FEW.mate[0], 0, -Math.sign(this.serveZ()) * FEW.mate[1]),
          3.2
        );
      this.home(1 - s);
      this.feeder.tz = { w: 0, c: 0, s: 0, r: null };
    }

    // 守りの並び：2人なら横に分かれる（いまの左右のまま）。1人ならまん中
    home(s, def) {
      const sd = s ? 1 : -1,
        [x, z] = FEW[def ? 'def' : 'wait'][this.size],
        T = [...this.team[s]].sort((a, b) => a.p.z - b.p.z);
      T.forEach((p, i) => {
        if (p === this.next?.p) return;
        this.go(
          p,
          V(sd * x, 0, T.length > 1 ? (i ? 1 : -1) * z : 0),
          p === this.srv && this.k - this.kServe < 2.4 * HZ ? 3.6 : 4.6
        );
      });
    }

    // 試合のあと：2人なら、あいだの所で肩を並べる（輪になって手を重ねるのは3人のときだけ）
    huddle(p) {
      const T = this.team[p.side > 0 ? 1 : 0];
      if (T.length < 2) return;
      const [a, b] = T.map(q => q.p),
        i = (a.z < b.z ? 0 : 1) === T.indexOf(p) ? -1 : 1;
      this.joinAt = this.joinAt || V((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
      p.goal = { ...V(this.joinAt.x, 0, this.joinAt.z + i * FEW.near), top: 2.4 };
      // 着いたら、となりの人のほうへ少し向く
      p.faceT = yawOf(V(-p.side, 0, -0.5 * i));
    }

    praise() {}

    // 味方と重ならないように、行く先へ向かいながら横へよける。技の途中の人と、これから球をさわる人は、よけない
    heading(p) {
      const q = this.size === 2 && this.team[p.side > 0 ? 1 : 0].find(o => o !== p);
      if (q && !p.act && !p.apr && this.next?.p !== p) {
        const d = flat(sub(p.p, q.p)),
          l = hlen(d);
        if (l < FEW.room) {
          const away = l > 0.02 ? mul(d, 1 / l) : V(0, 0, p.role % 2 ? 1 : -1),
            g = p.goal && flat(sub(p.goal, p.p)),
            to = g && hlen(g) > 0.1 ? mul(g, 1 / hlen(g)) : V(0, 0, 0),
            w = (1.6 * (FEW.room - l)) / FEW.room;
          this.aims.push([p, p.goal]); // もとの行き先は、1コマごとに戻す
          // 正面からすれちがうときは、どちらも自分の右へよける
          const by = V(-to.z * w, 0, to.x * w);
          p.goal = {
            ...add(p.p, add(add(mul(away, w), by), to)),
            y: 0,
            top: Math.max(1.6, p.goal?.top || 0),
          };
        }
      }
      super.heading(p);
    }

    step() {
      this.aims = [];
      super.step();
      for (const [p, g] of this.aims) p.goal = g;
    }

    serveYaw(sd) {
      return sd < 0 ? 0 : Math.PI;
    }

    // サーブまでのあいだは、みんなネットの向こうを見る
    faces() {
      for (const p of this.all) p.faceT = this.serveYaw(p.side);
    }

    // はじめに受けた人が打ち、もう1人がトスを上げる
    share(s, p) {
      if (this.size !== 2 || this.touch.n) return;
      for (const q of this.team[s]) q.job = q === p ? 'A' : 'T';
    }
  }

  Object.assign(Takraw, { Few, FEW });
})();
