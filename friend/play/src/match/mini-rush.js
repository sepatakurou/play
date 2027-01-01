// ミニゲーム「連続レシーブ」の計算：相手のサーブとアタックが、休みなく交代で飛んでくる。緑で受けているあいだ続く
(() => {
  'use strict';
  const { HZ, DT, R, CL, CW } = Takraw; // core/constants.js
  const { V, sub, flat, yawOf, clamp, lerp } = Takraw; // core/math.js
  const { newBall, ballStep, rollBall } = Takraw; // core/ball.js
  const { LEVELS } = Takraw; // ability/levels.js
  const { CORNER } = Takraw; // match/settings.js
  const { Match } = Takraw; // match/match.js

  // full = この本数で、いちばん難しくなる。serve = サーブの速さ（m/秒）、fly = アタックが届くまでの秒数（短すぎると、見てから押せない）、grip = 緑の幅（1がふつう）、top = アタッカーへ投げる山の高さ（m）：どれも [はじめ, いちばん難しいとき]
  // feint = フェイントがまざる割合と、何本目からか。twice = 同じ人が続けて打つ割合。near = 守る人からこれだけ離れた所までをねらう（m）、fade = 受けた球が消えるまでの秒
  const RUSH = {
    full: 40,
    serve: [12.5, 17],
    fly: [0.68, 0.47],
    grip: [1, 0.52],
    top: [3.75, 3.2],
    feint: [0.2, 6],
    twice: 0.22,
    near: 1.25,
    fade: 1.9,
  };
  // 相手の3人が立つ所（ネットから、横）：サーブを打つ人、投げる人、アタックを打つ人。サーバーは右足で蹴るので、投げる人はサーバーから見て右の角の円の中
  const POST = { S: [4.45, -0.1], T: [CORNER.F[0], CORNER.F[1] - CW], A: [2.25, -0.85] };

  class Rush extends Match {
    constructor(o) {
      super({ ...o, drill: 'rush', walk: false });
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
        // 続けて打つときは、倒れこまずに立って着地する
        if (this.then !== 'serve') N.vary = 0.6 + 0.4 * N.vary;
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
        const q = super.target(p, T, N);
        // うまく受けた球は、ネットぎわの横へ高く上がる
        return !this.good
          ? q
          : { to: V(-1.25 + N.g[0], R, (this.count % 2 ? 1 : -1) * 2.2 + N.g[1]), apex: 3.3 + N.g[2] * 0.3 };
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

    slip(B, v) {
      return v;
    }

    feedTo() {
      return { to: V(1.12, 2.12, this.side), n: 2, top: lerp(...RUSH.top, this.hard) };
    }

    // つぎの1本：投げる人は、もう球を持って構えている
    serveUp() {
      const n = this.count,
        spike = this.then !== 'serve';
      this.kind = this.then;
      this.then =
        spike !== (n > 8 && this.rnd() < RUSH.twice)
          ? 'serve'
          : n >= RUSH.feint[1] && this.rnd() < RUSH.feint[0]
            ? 'feint'
            : 'spike';
      this.good = false;
      this.feed = spike;
      this.srv = this.man(1, spike ? 'A' : 'S');
      this.side = lerp(-1.25, 0.65, this.rnd());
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
      if (!this.good) return this.lose((this.rq && this.rq.res) || 'none');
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
