// ミニゲーム「連続レシーブ」の計算：相手のサーブとアタックが、休みなく交代で飛んでくる。緑で受けているあいだ続く
(() => {
  'use strict';
  const { HZ, DT, R, CL, CW } = Takraw; // core/constants.js
  const { V, add, sub, dot, hlen, flat, yawOf, clamp, lerp } = Takraw; // core/math.js
  const { newBall, ballStep, rollBall, solveTo, arcTime } = Takraw; // core/ball.js
  const { LEVELS } = Takraw; // ability/levels.js
  const { abilityOf } = Takraw; // ability/base.js
  const { CHARACTERS } = Takraw; // characters/roster.js
  const { CORNER, RAD } = Takraw; // match/settings.js
  const { Match } = Takraw; // match/match.js

  // full = この本数で、いちばん難しくなる。serve = サーブの速さ（m/秒）、fly = アタックが届くまでの秒数（短すぎると、見てから押せない）、grip = 緑の幅（1がふつう）、top = アタッカーへ投げる山の高さ（m）：どれも [はじめ, いちばん難しいとき]
  // feint = アタックのうちフェイントがまざる割合と、何球目からか。twice = 同じ人が続けて打つ割合。near = 守る人からこれだけ離れた所までをねらう（m）、fade = 受けた球が消えるまでの秒
  const RUSH = {
    full: 40,
    serve: [12.5, 17],
    fly: [0.68, 0.47],
    grip: [1, 0.52],
    top: [3.75, 3.2],
    feint: [0.3, 11],
    twice: 0.22,
    near: 1.25,
    fade: 1.9,
  };
  // 相手の3人が立つ所（ネットから、横）：サーブを打つ人、投げる人、アタックを打つ人。サーバーは右足で蹴るので、投げる人はサーバーから見て右の角の円の中
  const POST = { S: [4.45, -0.1], T: [CORNER.F[0], CORNER.F[1] - CW], A: [2.25, -0.85] };

  // 相手のサーバーと、アタッカー（1回のゲームごとに、この中のだれか）
  const FOES = { S: 'man_leopard', A: ['man_bear', 'man_tiger', 'man_dragon'] };

  // 外した球：はっきりコートの外へ飛んでいく。way = 真うしろから何度横へ（早いほど横、おそいほどうしろ。よさそうな順）、far = 落ちるまでの長さ（m）、
  // top = 山の高さ（m）、mate・self = 味方と自分の体から、これだけ離れた所を通す（m）
  const WILD = {
    way: { early: [64, 80, 50, 96], late: [46, 62, 34, 84] },
    far: [7.5, 9.5],
    top: 1.15,
    mate: 0.75,
    self: 0.28,
  };

  class Rush extends Match {
    constructor(o) {
      super({ ...o, drill: 'rush', walk: false });
      // 打ち方と見た目だけ、その選手のもの。球の速さは、だれが出ても同じ
      const pick = (job, id) => {
        const c = CHARACTERS.find(v => v.id === id);
        this.man(1, job).ab = { ...abilityOf({ ...c, ab: [5, 5, 5, 5, 5] }), curve: false };
        return { at: this.team[1].indexOf(this.man(1, job)), man: c };
      };
      this.cast = [pick('S', FOES.S), pick('A', FOES.A[Math.floor(this.rnd() * FOES.A.length)])];
    }

    get mini() {
      return 'rush';
    }

    // 難しさ 0〜1
    get hard() {
      const u = clamp((this.count || 0) / RUSH.full, 0, 1);
      return u * (1.6 - 0.6 * u);
    }

    lvl(side) {
      if (!side) return LEVELS[1];
      if (this.lvN !== this.count) {
        const at = k => lerp(...RUSH[k], this.hard);
        this.lvN = this.count;
        this.lv = {
          ...LEVELS[1],
          serve: at('serve'),
          spike: 16,
          grip: at('grip'),
          err: 0.12,
          miss: 0,
          dodge: 0,
          feint: 0,
        };
      }
      return this.lv;
    }

    newPoint() {
      super.newPoint();
      this.count = 0;
      this.old = [];
      this.kind = 'serve';
      this.then = 'spike';
      this.good = false;
      this.feeder = this.man(1, 'T');
      this.feeder.tz = { w: 0, c: 0, s: 0, r: null };
      this.srv = this.man(1, 'S');
      this.stations(3.2);
      this.ball.p = this.held();
    }

    // 相手は、いつも同じ所から打つ。味方は、受けたらすぐ守りの位置へもどる
    stations(top = 4.4) {
      for (const p of this.team[1])
        if (p !== this.next?.p) this.go(p, V(POST[p.job][0], 0, POST[p.job][1]), p.job === 'A' ? top : 3.2);
      this.home(0, true);
    }

    support() {
      this.setter = this.hitter = this.blk = null;
      this.stations();
    }

    may(p) {
      return p.side < 0 || p.job === 'A';
    }

    assign() {
      super.assign();
      const N = this.next;
      if (N && N.p.side > 0) {
        N.style = this.kind === 'feint' ? 0.99 : 0.5;
        N.self = false;
        // 得意の倒れこむ打ち方を多めに。続けて打つときは、倒れこまずに立って着地する
        N.vary = this.then === 'serve' ? 0.7 * N.vary : 0.6 + 0.4 * N.vary;
        // ねらう所：守っている人の近く
        const q = this.team[0][Math.floor(this.rnd() * 3)].goal || V(-4, 0, 0),
          a = this.rnd() * Math.PI * 2,
          r = RUSH.near * Math.sqrt(this.rnd());
        this.mark = V(
          clamp(q.x + r * Math.cos(a), -5.9, -2.6),
          R,
          clamp(q.z + r * Math.sin(a), 0.5 - CW, CW - 0.5)
        );
      }
    }

    // ブロックやアタックはしない。どの押し方でも、レシーブ
    press(key) {
      super.press(key && 'J');
    }

    // 緑で押せたら、成功
    judgeRecv(N, k) {
      super.judgeRecv(N, k);
      this.good = this.rq.res === 'good';
    }

    target(p, T, N) {
      if (p.side < 0) {
        super.target(p, T, N);
        // うまく受けた球は、ネットぎわの横へ高く上がる
        return this.good
          ? { to: V(-1.25 + N.g[0], R, (this.count % 2 ? 1 : -1) * 2.2 + N.g[1]), apex: 3.3 + N.g[2] * 0.3 }
          : (N.wild ||= this.wild(p, N.c ? N.c.B : this.ball.p, N.c ? N.c.rootC : p.p));
      }
      if (N.do === 'feint') return { to: V(-lerp(2, 2.5, N.vary), R, clamp(this.mark.z, -2, 2)), apex: 0 };
      return N.do === 'attack'
        ? {
            to: this.mark,
            speed: clamp(
              (N.c.B.x - this.mark.x) / (lerp(...RUSH.fly, this.hard) * lerp(0.95, 1.05, N.aim[0])),
              9,
              22
            ),
          }
        : super.target(p, T, N);
    }

    // 外した球の行き先：味方の前を横切らず、いまいる側の外へ、低く速く。B = 当たる所、root = そのときの腰の下
    wild(p, B, root = p.p) {
      const L = lerp(...WILD.far, this.rnd()),
        // 球の通り道から、どれだけ離れているか
        room = (q, d) => {
          const e = flat(sub(q, B));
          return hlen(add(e, d, -Math.max(0, dot(e, d))));
        };
      let best = null;
      WILD.way[this.rq && this.rq.res === 'early' ? 'early' : 'late'].forEach((a, i) => {
        for (const s of [1, -1]) {
          const d = V(-Math.cos(a * RAD), 0, s * Math.sin(a * RAD)),
            mate = Math.min(...this.team[0].filter(q => q !== p).map(q => room(q.p, d))),
            cost =
              4 * Math.max(0, WILD.mate - mate) +
              8 * Math.max(0, WILD.self - room(root, d)) +
              1.5 * Math.max(0, -s * B.z) +
              0.15 * i;
          if (!best || cost < best.cost) best = { cost, d };
        }
      });
      // ネットの向こうへは行かせない
      return { to: V(Math.min(-0.5, B.x + best.d.x * L), R, B.z + best.d.z * L), apex: WILD.top };
    }

    // 足に当てられず、体に当たった球も、はじいて終わり
    bodies() {
      const n = this.events.length;
      super.bodies();
      const e = this.events.slice(n).find(v => v.t === 'body' && v.side < 0);
      if (!e || this.phase !== 'rally') return;
      this.fling(e.p);
      this.lose((this.rq && this.rq.res !== 'good' && this.rq.res) || 'none');
    }

    fling(p) {
      const B = this.ball.p,
        q = this.wild(p, B);
      this.ball.v = solveTo(B, q.to, arcTime(B.y, q.to.y, Math.max(q.apex, B.y + 0.3)));
      this.ball.dip = 0;
      this.path = null;
      this.hitBy = p;
      this.hitK = this.k;
    }

    // おそすぎて足の先をかすめたときも、上がらずに飛んでいく
    swing(p, N) {
      super.swing(p, N);
      const A = p.act;
      if (!A) return;
      A.launch = this.launcher(p, N, 'pass', A.kc);
      A.vout = A.launch(A.B);
    }

    slip(B, v) {
      return v;
    }

    feedTo() {
      return { to: V(1.12, 2.12, this.side), n: 2, top: lerp(...RUSH.top, this.hard) };
    }

    // つぎの1本：投げる人は、もう球を持って構えている
    serveUp() {
      // ローリングで倒れこんだばかりのアタッカーには、続けて投げない
      const n = this.count,
        act = this.man(1, 'A').act,
        down = !!act && (act.type === 'roll' || act.type === 'slide'),
        spike = this.then !== 'serve' && !down;
      this.kind =
        spike && n + 1 >= RUSH.feint[1] && this.rnd() < RUSH.feint[0] ? 'feint' : spike ? 'spike' : 'serve';
      this.then = spike !== (n > 8 && this.rnd() < RUSH.twice) ? 'serve' : 'spike';
      this.good = false;
      this.feed = spike;
      this.srv = this.man(1, spike ? 'A' : 'S');
      // 投げる横の所：ほとんどは、得意な打ち方（クマはローリング、トラとリュウはシザース）になる側
      this.side = lerp(-1, 0.65, this.rnd());
      Object.assign(this, {
        server: 1,
        phase: 'hold',
        t: 0,
        released: false,
        hp: null,
        due: null,
        next: null,
        arm: null,
        rq: null,
        qt: null,
        dink: null,
        lob: null,
        path: null,
        blk: null,
        offBlk: false,
        over0: false,
        cord: 0,
        lastSide: 1,
        fromK: this.k, // 軌跡は、球が切りかわった所から引く
        ball: newBall(this.held()),
      });
      this.touch = { side: 1, n: 0, last: null };
      const F = this.feeder;
      F.tz ||= { w: 0, c: 0, s: 0, r: null };
      this.startServe(lerp(0.3, 0.7, this.rnd()), this.rnd() * 2 - 1, this.rnd() * 2 - 1, false);
      this.stations();
      this.bold.set([this.ball.p.x, this.ball.p.y, this.ball.p.z]);
    }

    // 受けたあと：いまの球は「前の球」として飛ばしておき、すぐ次へ
    contacts() {
      super.contacts();
      if (this.phase !== 'rally' || this.hitK !== this.k || !this.hitBy || this.hitBy.side > 0) return;
      if (!this.good) {
        // 太ももにのせた球も、体の上を転がらずに、そのままはじく
        const A = this.hitBy.act;
        if (this.ball.ride && A) Object.assign(this.ball, { ride: null, v: { ...A.vout } });
        this.path = null;
        return this.lose((this.rq && this.rq.res) || 'none');
      }
      this.count++;
      this.old.push({ ...this.ball, t: 0, b0: new Float32Array(7), b1: new Float32Array(7) });
      this.note(this.old[this.old.length - 1], true);
      this.events.push({ t: 'got', n: this.count });
      this.serveUp();
    }

    note(o, both) {
      o.b0.set(o.b1);
      o.b1.set([o.p.x, o.p.y, o.p.z]);
      o.b1.set(o.q, 3);
      if (both) o.b0.set(o.b1);
    }

    step() {
      for (const o of this.old) {
        o.t += DT;
        ballStep(o);
        rollBall(o);
        this.note(o);
      }
      if (this.old.length && this.old[0].t > RUSH.fade) this.old.shift();
      super.step();
      // 投げる人は、次の球をもう手に持ち、来る球を見ながら腰を落としておく
      const F = this.feeder;
      if (this.phase === 'rally') {
        F.tz ||= { w: 0, c: 0, s: 0, r: null };
        this.spare = F.tz.r === null ? this.held() : null;
      } else this.spare = null;
    }

    flow() {
      const z = this.feeder.tz,
        c = z && z.r === null ? z.c : -1;
      super.flow();
      if (this.phase === 'rally' && z && c >= 0) {
        z.c = Math.min(0.62, c + DT / 0.8);
        z.s = 0;
      }
    }

    think() {
      super.think();
      // つぎに打つ人のほうを向いて待つ
      if (this.phase === 'rally' && this.spare)
        this.feeder.faceT = yawOf(flat(sub(this.man(1, this.then === 'serve' ? 'S' : 'A').p, this.feeder.p)));
    }

    // 床に落ちた・ネットにかかった：自分の失敗なら終わり、相手の失敗なら数えずに次へ
    point(loser) {
      if (this.phase === 'dead') return;
      if (loser === 0) return this.lose('floor');
      this.old.push({ ...this.ball, t: 0, b0: new Float32Array(7), b1: new Float32Array(7) });
      this.note(this.old[this.old.length - 1], true);
      this.stats.miss++;
      this.serveUp();
    }

    lose(why) {
      Object.assign(this, {
        phase: 'dead',
        t: 0,
        won: 1,
        stop: true,
        next: null,
        arm: null,
        blk: null,
        solo: null,
      });
      this.events.push({ t: 'end', n: this.count, why });
    }
  }

  Object.assign(Takraw, { Rush });
})();
