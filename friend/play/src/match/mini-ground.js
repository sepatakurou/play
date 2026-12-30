// ミニゲーム「グラウンダー」の計算：2人で向かい合い、床の近くで低いパスを続ける。1人2回さわる（足の内側で受けて浮かせ、落ちてきた球を足の甲で低く蹴る）
(() => {
  'use strict';
  const { HZ, DT, MAX_GAP } = Takraw; // core/constants.js
  const { V, add, sub, mul, len, flat, dirOf, rightOf, yawOf, UP, clamp, lerp } = Takraw; // core/math.js
  const { newBall, ballStep, solveTo } = Takraw; // core/ball.js
  const { GF } = Takraw; // motion/form-ground.js
  const { LATE } = Takraw; // match/settings.js
  const { Match } = Takraw; // match/match.js

  // x・z = 2人の立つ所（ネットから、まん中から）。full = この回数で、いちばん難しくなる
  // up = 浮かせた球が落ちてくるまで、fly = 相手へ届くまで（秒）、grip = 緑の幅（1がふつう）：どれも [はじめ, いちばん難しいとき]
  // win = 当たる何秒前に押せばよいか、low・mid = 蹴る高さと、受ける高さ（m）、lead = 相手が動き出す秒
  const GROUND = {
    x: -3.4,
    z: 2.35,
    full: 60,
    up: [0.94, 0.7],
    fly: [0.58, 0.42],
    grip: [1.15, 0.55],
    win: { lo: 0.105, hi: 0.36, at: 0.22 },
    low: 0.21,
    mid: [0.5, 0.64],
    lead: 0.42,
  };

  class Ground extends Match {
    constructor(o) {
      super({ ...o, drill: 'ground', walk: false });
    }

    get mini() {
      return 'ground';
    }

    // 難しさ 0〜1
    get hard() {
      const u = clamp((this.count || 0) / GROUND.full, 0, 1);
      return u * (1.5 - 0.5 * u);
    }

    at(k) {
      return lerp(...GROUND[k], this.hard);
    }

    newPoint() {
      super.newPoint();
      this.count = 0;
      this.feed = true;
      this.server = 0;
      this.user = this.srv = this.team[0][0];
      this.mate = this.feeder = this.man(0, 'A');
      this.pair = [this.user, this.mate];
      for (const p of this.all) p.goal = null;
      this.pair.forEach((p, i) => {
        p.home = V(GROUND.x, 0, (i ? 1 : -1) * GROUND.z);
        this.go(p, p.home, 3.4);
      });
      this.mate.tz = { w: 0, c: 0, s: 0, r: null };
      this.ball = newBall(this.held());
    }

    // 画面に出す人
    seen(i) {
      return this.pair.includes(this.all[i]);
    }

    other(p) {
      return this.pair[p === this.user ? 1 : 0];
    }

    // その人が球を受けるのにちょうどいい所。wild = 乱れ 0〜1
    catchAt(p, wild) {
      const f = dirOf(yawOf(flat(sub(this.other(p).home, p.home)))),
        r = rightOf(f),
        s = this.rnd() < 0.72 ? 1 : -1,
        g = () => (this.rnd() * 2 - 1) * (0.35 + 0.65 * wild);
      return add(
        add(add(p.home, f, 0.32 + 0.2 * g()), r, s * 0.27 + 0.24 * g()),
        UP,
        lerp(...GROUND.mid, this.rnd()) + 0.12 * wild * g()
      );
    }

    feedTo() {
      return { to: this.catchAt(this.user, 0), n: 1, top: 1.8 };
    }

    // 球を B から to へ、ちょうど T 秒で届ける
    send(B, to, T) {
      const n = Math.round(T * HZ);
      let v = solveTo(B, to, T);
      for (let i = 0; i < 4; i++) {
        const b = newBall(B);
        b.v = { ...v };
        for (let j = 0; j < n; j++) ballStep(b, true);
        v = add(v, sub(to, b.p), 1 / T);
      }
      return v;
    }

    // つぎにさわる人・所・時を決める。leg = 0 受けて浮かせる、1 蹴る
    plan(p, leg, n) {
      const B = this.predict(n).p,
        q = this.other(p),
        type = leg ? 'instep' : 'inside',
        yawC = yawOf(flat(sub(q.home, leg ? B : p.home))),
        f = dirOf(yawC),
        r = rightOf(f),
        foot = leg ? p.dom : (B.x - p.home.x) * r.x + (B.z - p.home.z) * r.z > 0 ? 1 : 0,
        sg = foot ? 1 : -1,
        out = mul(r, sg),
        N = (this.next = {
          p,
          leg,
          side: 0,
          auto: p !== this.user,
          c: { type, k: this.k + n, B, foot, yawC },
          wild: 0.3 * this.rnd(),
        }),
        A = { f, r, out, sg, kc: this.k + n, G: leg ? GF.ground : GF.pass, wf: [out, UP, f] };
      this.touch = { side: 0, n: leg, last: this.touch.last };
      this.aimNext(N);
      N.c.rootC = p.geom(type, A, B, p.spec(type, A, B, this.send(B, N.to, N.T))).root;
      this.arm = null;
      this.rq = null;
    }

    // このさわり方で、球をどこへ・何秒で送るか（押したあとに、うまさで決め直す）
    aimNext(N) {
      const w = N.wild,
        g = () => (this.rnd() * 2 - 1) * w,
        { p, c } = N,
        f = dirOf(c.yawC);
      if (N.leg) {
        N.to = this.catchAt(this.other(p), w);
        N.T = this.at('fly') * (1 + 0.14 * g());
      } else {
        // 浮かせた球は、きき足の少し前へ落とす
        const o = mul(rightOf(f), p.dom ? 1 : -1);
        N.to = add(
          add(add(p.home, f, 0.66 + 0.16 * g()), o, 0.13 + 0.16 * g()),
          UP,
          GROUND.low + 0.05 * Math.abs(g())
        );
        N.T = this.at('up') * (1 + 0.16 * g());
      }
    }

    // 投げられた球が手をはなれた
    assign() {
      this.plan(this.user, 0, this.kServe - this.k);
    }

    // --- 押すタイミング ---
    recvWin() {
      const g = this.at('grip'),
        { lo, hi, at } = GROUND.win;
      return { lo: Math.max(LATE, at - (at - lo) * g), hi: at + (hi - at) * g, at };
    }

    recvT() {
      return null;
    }

    myTurn() {
      const N = this.next;
      return this.phase === 'rally' && !!N && !N.auto && !this.arm;
    }

    myTouch() {
      return this.myTurn() ? 0 : -1;
    }

    beat() {
      if (!this.myTurn()) return null;
      const w = this.recvWin(),
        c = this.next.c;
      return {
        kind: 'recv',
        t: (c.k - this.k) * DT - w.at,
        a: w.hi - w.at,
        b: w.at - w.lo,
        best: 0.035,
        at: c.B,
      };
    }

    press(key) {
      if (!key || !this.myTurn()) return;
      const N = this.next,
        w = this.recvWin(),
        t = (N.c.k - this.k) * DT;
      // ずっと早いうちのひと押しは、数えない
      if (t > w.hi + 0.22) return;
      const res = t > w.hi ? 'early' : t < w.lo ? 'late' : 'good';
      this.arm = { key: 'J', held: false, k: this.k };
      this.rq = { res, t };
      this.events.push({ t: 'timing', res, recv: true });
      if (res !== 'good') {
        this.swing(N.p, N);
        return this.lose(res);
      }
      N.wild = clamp(Math.abs(t - w.at) / 0.13, 0, 1);
      this.aimNext(N);
    }

    release() {}

    fingerDown() {
      if (!this.myTurn()) return '';
      this.press('J');
      return 'recv';
    }

    fingerMove() {}

    fingerUp() {
      return '';
    }

    flick() {
      return '';
    }

    // --- 体を動かす ---
    think() {
      for (const p of this.all) p.stick = null;
      if (this.phase !== 'rally') return;
      const N = this.next;
      for (const p of this.pair) {
        p.faceT = yawOf(flat(sub(this.other(p).p, p.p)));
        if (!p.act && (!N || N.p !== p)) this.go(p, p.home, 2.6);
      }
      if (!N) return;
      const { p, c } = N,
        n = c.k - this.k;
      if (n < 0) return this.lose('none');
      if (p.act && !p.act.done) return;
      if (!p.act) {
        p.goal = { ...c.rootC, t: Math.max(0.01, n * DT - 0.1), top: 5.2 };
        p.faceT = c.yawC;
      }
      if (N.auto ? n > GROUND.lead * HZ : !this.arm) return;
      p.begin(c.type, n, c.B, c.foot, c.yawC, B => this.send(B, N.to, N.T), {
        name: N.leg ? 'グラウンダー' : 'レシーブ',
        kind: 'pass',
        run: 0,
        low: !!N.leg,
      });
      N.act = p.act;
    }

    contacts() {
      for (const p of this.all) {
        const A = p.act;
        if (!A || A.done || this.k !== A.kc) continue;
        A.done = true;
        const N = this.next;
        if (this.phase !== 'rally' || !N || N.act !== A) continue;
        const g = p.gap(A);
        if (g > MAX_GAP) return this.lose('none');
        this.stats.gap = Math.max(this.stats.gap, g);
        this.ball.v = { ...A.vout };
        this.ball.dip = 0;
        this.ball.w = add(mul(rightOf(A.f), N.leg ? -16 : 5), UP, 2);
        this.path = null;
        this.hitBy = p;
        this.hitK = this.k;
        this.touch.last = p;
        if (!N.leg) A.ke = Math.min(A.ke, A.kc + Math.round(0.27 * HZ));
        this.events.push({
          t: 'hit',
          k: this.k,
          p,
          type: A.type,
          name: A.meta.name,
          kind: 'pass',
          gap: g,
          speed: len(A.vout) * (N.leg ? 1.25 : 1),
          hit: A.spec.hit,
          side: p.side,
          y: A.B.y,
          fit: null,
        });
        const n = Math.round(N.T * HZ);
        if (N.leg) {
          this.count++;
          this.events.push({ t: 'got', n: this.count });
          this.plan(this.other(p), 0, n);
        } else this.plan(p, 1, n);
        return;
      }
      if (this.phase === 'dead') {
        const all = this.all;
        this.all = this.pair;
        this.bodies();
        this.all = all;
      }
    }

    point() {
      if (this.phase !== 'dead') this.lose('floor');
    }

    lose(why) {
      Object.assign(this, { phase: 'dead', t: 0, won: 1, stop: true, next: null, blk: null, solo: null });
      this.events.push({ t: 'end', n: this.count, why });
    }
  }

  Object.assign(Takraw, { Ground });
})();
