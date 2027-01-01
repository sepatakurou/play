// 試合の土台：得点、サーブの順、ラリーの始まりと終わり、1歩（1/240秒）進める
(() => {
  'use strict';
  const { HZ, DT, R, CW, NETD, SERVE_X, netTop } = Takraw; // core/constants.js
  const { V, add, sub, mul, dot, hlen, norm, flat, rightOf, yawOf, clamp } = Takraw; // core/math.js
  const { newBall, ballStep, rollBall, solveTo, arcTime, solveOver } = Takraw; // core/ball.js
  const { IDX, RING, LOCK } = Takraw; // motion/skeleton.js
  const { cup, TH0 } = Takraw; // motion/form-throw.js
  const { LEVELS } = Takraw; // ability/levels.js
  const { SZONE, SERVE, WAIT, PAUSE, CORNER } = Takraw; // match/settings.js
  const { Player } = Takraw; // motion/player.js

  // 投げの高さが変わっても、蹴りの準備は当たる何秒前から始めるか（ぶれなしの投げの長さ）
  const LEAD = arcTime(SERVE.hand.y, 1.93, 3);

  class Match {
    constructor(o = {}) {
      this.k = 0;
      // 1チームの人数（2人と1人は match/few.js）
      this.size = o.size || 3;
      this.seed = o.seed || 11;
      this.level = o.level ?? 0;
      this.human = !!o.human;
      // 押さなくても、味方がトスや返球をするか（測る道具だけが使う。遊ぶときは、自分で押したときだけ動く）
      this.assist = !!o.assist;
      // レシーブは自分で押す（位置には自動で入る）
      this.manual = this.human && o.manual !== false;
      // 自分で動く遊び方か（match/walk.js）
      this.walk = this.human && !!o.walk;
      this.drill = o.drill || null;
      // サーブ練習で、あと何本成功するまで投げをぶれさせないか
      this.steady = o.steady || 0;
      // 相手があなたの攻め方を覚える（練習では覚えない）。diary = あなたのアタック、hops = あなたのブロック。fast = いま上がっているのは速攻のトス、hz = アタッカーがトスを待つ横の位置
      this.reads = this.human && !this.drill && o.reads !== false;
      this.diary = [];
      this.hops = [];
      this.hz = 0;
      this.fast = false;
      this.bench = ['serve', 'spike', 'toss'].includes(this.drill);
      // 練習：bench=相手は外で待つ、feed=手で投げた球から始める
      this.feed = ['spike', 'toss', 'block'].includes(this.drill);
      this.events = [];
      this.ball = newBall(V(-1, 1, 0));
      this.path = null;
      this.score = [0, 0];
      this.first = 0;
      this.server = 0;
      this.phase = 'set';
      this.t = 0;
      this.touch = { side: 0, n: 0, last: null };
      this.team = [0, 1].map(s => [0, 1, 2].map(r => new Player(this, s ? 1 : -1, r)));
      this.all = [...this.team[0], ...this.team[1]];
      // 画面の並び（いつも6人。出ない人がいるときは、all より多い）
      this.six = this.all;
      this.lineup();
      this.stick = V();
      this.dash = false;
      this.arm = null;
      this.charge = 0;
      this.user = this.team[0][0];
      this.bring = new Float32Array(7 * RING);
      this.bcur = new Float32Array(7);
      this.bold = new Float32Array(7);
      this.stats = { hits: 0, miss: 0, gap: 0, rally: 0, best: 0, n: 0 };
      // big = いま入った1点の重さ（0〜2）、hush = 相手がサーブを始めるまでに足す秒、row = 続けて取っている側と点数
      this.big = this.hush = 0;
      this.row = { s: 0, n: 0 };
      this.newPoint();
    }

    rnd() {
      let t = (this.seed = (this.seed + 0x6d2b79f5) | 0);
      t = Math.imul(t ^ (t >>> 15), 1 | t);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    gauss() {
      return (this.rnd() + this.rnd() + this.rnd() - 1.5) * 1.15;
    }

    // ブロックの練習では、相手はまっすぐ打ってくる
    lvl(side) {
      const L = side && 1 ? LEVELS[this.level] : LEVELS[1];
      return this.drill === 'block' && side ? { ...L, feint: 0, dodge: 0, spike: 13.5 } : L;
    }

    // --- 1 点ごとの準備 ---
    newPoint() {
      this.pre = this.rq = null;
      this.settle();
      if (this.drill) this.server = ['recv', 'dig', 'block', 'rush'].includes(this.drill) ? 1 : 0;
      this.lob = null;
      this.qt = null;
      this.sv = null;
      this.tried = null;
      this.hop = 0;
      const played = this.phase === 'dead';
      this.phase = 'set';
      this.t = 0;
      const rest = played && this.restful(this.big);
      this.rest = null;
      this.big = 0;
      this.ring = this.nest = null;
      this.by = [null, null]; // 今のラリーで、最後に触った人（自分側、相手側）
      this.touch = { side: this.server, n: 0, last: null };
      this.next = null;
      this.arm = null;
      this.charge = 0;
      this.offBlk = false;
      this.fast = false;
      this.topY = null;
      this.netK = 0;
      this.rollThrow();
      this.stats.rally = 0;
      const s = this.server;
      this.roles(s);
      this.user = s === 0 ? this.team[0][0] : this.team[0][0];
      this.places();
      if (rest) this.restStart();
      this.faces();
      this.ball = newBall(this.held());
      this.path = null;
    }

    lineup() {}

    // サーブを打つ人と、投げる人
    roles(s) {
      this.feeder = this.man(s, 'A');
      this.srv = this.team[s][0];
    }

    // サーブを打つ所（ネットから、まん中から）と、投げた球が手を離れる所
    serveX() {
      return SERVE_X;
    }

    serveZ() {
      return -0.1;
    }

    handAt() {
      const sd = this.server ? 1 : -1;
      return V(sd * SERVE.hand.x, SERVE.hand.y, -sd * SERVE.hand.z);
    }

    // サーブの前に、打つ人が向くほう
    serveYaw(sd) {
      return yawOf(V(-sd * 0.3, 0, -sd * 0.95));
    }

    // はじめに受けた人によって、役を入れかえる（ダブルスだけ）
    share() {}

    // 画面に出す人
    seen(i) {
      return this.all.includes(this.six[i]);
    }

    // サーブまでのあいだ、どこを見るか：投げる人はサーバー、サーバーは横向きの構え、ほかの人はネットの向こう
    faces() {
      const F = this.feeder,
        S = this.srv;
      for (const p of this.all)
        p.faceT =
          p === F
            ? yawOf(flat(sub(S.p, p.p)))
            : p === S && !this.feed && !p.sty('sv')
              ? this.serveYaw(p.side)
              : yawOf(V(-p.side - p.p.x, 0, p.p.z * -0.5));
    }

    // 次のプレーの位置へ
    places() {
      const s = this.server,
        sd = s ? 1 : -1,
        // 投げる人は、サーバーから見て右（蹴る足）の角。もう1人は左の角
        corner = p => {
          const f = p.job === 'A',
            [x, z] = CORNER[f ? 'F' : 'T'];
          return V(sd * x, 0, (f ? -sd : sd) * (CW - z));
        };
      this.team[s].forEach((p, i) => this.go(p, i ? corner(p) : V(sd * (SERVE_X - 0.14), 0, -0.1), 3.2));
      this.home(1 - s);
      if (this.feed) {
        this.feeder = this.team[s][0];
        const T = (this.srv = this.man(s, 'T')),
          A = this.man(s, 'A');
        this.go(this.feeder, V(sd * 4.3, 0, 0), 3.2);
        const w = this.stance(A) || -sd;
        this.go(T, V(sd * 1.95, 0, -w), 3.2);
        this.go(A, V(sd * 2.1, 0, w * 1.2), 3.2);
        if (s === 0) this.user = A;
      }
      this.feeder.tz = { w: 0, c: 0, s: 0, r: null };
    }

    // 同じ試合のまま、次のセットへ
    nextSet(s) {
      this.score = [0, 0];
      this.over = this.final = false;
      this.row = { s: 0, n: 0 };
      this.server = s;
      this.released = false;
      this.big = 0;
      this.newPoint();
    }

    // フェイントサーブを受けるタイミング：0 = 打たれた瞬間、1 = 床に落ちる瞬間
    timing() {
      const Q = this.qt;
      return Q ? (this.k - Q.k0) / Q.n : null;
    }

    // 練習の1本を区切る
    finish(ok, why) {
      this.phase = 'dead';
      this.t = 0;
      this.won = ok ? 0 : 1;
      this.settle();
      this.next = null;
      this.arm = null;
      this.blk = null;
      this.solo = null;
      this.events.push({ t: 'rep', ok, why });
    }

    man(s, job) {
      return this.team[s].find(p => p.job === job) || this.team[s][0];
    }

    go(p, g, top) {
      p.goal = { ...g, top };
    }

    // サーブを待つときは、3人がほぼ横にならぶ（お手本の試合と同じ）
    home(s, def) {
      const sd = s ? 1 : -1;
      if (this.bench && s) {
        this.team[1].forEach((p, i) => this.go(p, V(8.6, 0, [0, -1.5, 1.5][i]), 4));
        return;
      }
      const P = def
        ? [
            [4.7, 0],
            [3.6, -1.7],
            [3.6, 1.7],
          ]
        : [
            [4.4, 0],
            [WAIT.T, -1.75],
            [WAIT.T, 1.75],
          ];
      // ラリー中は、アタッカーとトサーがいまの左右のまま守りに戻る（すれちがわせない）
      const A = this.man(s, 'A'),
        turn = def && this.stance(A) && (A.p.z - this.man(s, 'T').p.z) * sd > 0 ? -1 : 1;
      this.team[s].forEach((p, i) => {
        if (p !== this.next?.p)
          this.go(
            p,
            V(sd * (!def && p.job === 'A' ? WAIT.A : P[i][0]), 0, turn * P[i][1]),
            p === this.srv && this.k - this.kServe < 2.4 * HZ ? 3.2 : 4.4
          );
      });
    }

    // 練習で、手で投げた球を送る所。n = 投げたのを何本目と数えるか、top = 山の高さ
    feedTo(sd) {
      return { to: V(this.srv.p.x + sd * 0.15, 0.85, this.srv.p.z * 0.9), n: 1 };
    }

    // 投げる人の右の手のひらに乗ったボールの中心
    held() {
      const c = this.feeder.cur,
        g = n => {
          const i = IDX[n];
          return V(c[i], c[i + 1], c[i + 2]);
        };
      return cup(g('hanR'), g('elbR'), this.feeder.yaw).c;
    }

    // --- 毎ステップ ---
    step() {
      this.k++;
      this.t += DT;
      this.bold.set(this.bcur);
      const b = this.ball,
        f0 = b.floor,
        n0 = b.net,
        x0 = b.p.x;
      if (this.phase === 'set' || this.phase === 'hold' || (this.phase === 'throw' && !this.released)) {
        b.p = this.held();
        b.v = V();
        this.path = null;
      } else {
        ballStep(b);
        rollBall(b);
      }
      if (b.net && b.net !== n0) this.events.push({ t: 'net', p: { ...b.p }, v: b.net });
      this.flow();
      this.think();
      for (const p of this.all) {
        p.look = this.phase === 'dead' && this.t > 0.8 ? V(p.side * -3, 1.5, 0) : b.p;
        this.heading(p);
        p.step();
      }
      this.contacts();
      if (this.phase === 'set' || this.phase === 'hold' || (this.phase === 'throw' && !this.released))
        b.p = this.held();
      if (b.floor && !f0) {
        this.events.push({ t: 'floor', p: b.floor });
        if (this.phase === 'rally' || this.phase === 'throw') this.judge();
      }
      if (
        this.phase === 'rally' &&
        x0 * b.p.x < 0 &&
        (Math.abs(b.p.z) > CW + 0.05 || b.p.y < netTop(b.p.z) - NETD)
      )
        this.point(this.lastSide, 'under');
      if (
        this.cord &&
        this.phase === 'rally' &&
        x0 * b.p.x < 0 &&
        Math.sign(b.p.x) !== (this.lastSide ? 1 : -1)
      ) {
        this.cord = 0;
        this.events.push({
          t: 'netin',
          side: this.lastSide,
          serve: this.lastHit === 'serve' || this.lastHit === 'dink',
        });
      }
      const c = this.bcur;
      c[0] = b.p.x;
      c[1] = b.p.y;
      c[2] = b.p.z;
      c.set(b.q, 3);
      this.bring.set(c, (this.k % RING) * 7);
    }

    flow() {
      const S = this.server,
        F = this.feeder,
        near = p => !p.goal || hlen(sub(p.goal, p.p)) < 0.14;
      for (const p of this.all) {
        p.ready += ((this.phase === 'rally' || this.phase === 'throw' ? 1 : 0.25) - p.ready) * 5 * DT;
        this.crouch(p);
        if (this.phase !== 'dead') p.cheer *= 1 - 6 * DT;
        {
          const on =
            p === this.srv &&
            ((this.phase === 'hold' && this.t > 0.25) ||
              (this.phase === 'throw' && !this.released && !(F.tz && F.tz.r > -0.15 && F.tz.r !== null)));
          p.sig = (p.sig || 0) + ((on ? 1 : 0) - (p.sig || 0)) * (on ? 4 : 5) * DT;
        }
      }
      const sd = S ? 1 : -1;
      if (this.phase !== 'rally' && this.phase !== 'dead') this.faces();
      if (this.rest) this.restTick();
      else if (
        (this.phase === 'set' && this.t > 0.7 && this.all.every(near)) ||
        (this.phase === 'set' && this.t > 4)
      ) {
        this.phase = 'hold';
        this.t = 0;
        this.events.push({ t: 'hold', side: S });
      }

      // 投げる人：サーバーの準備に合わせて腰を落とし、投げ上げ、腕を下ろす
      const z = F.tz;
      if (z) {
        const go =
          this.phase === 'throw'
            ? 1 / 0.34
            : this.phase === 'hold' && !(this.human && S === 0 && !this.feed) && this.t > 0.12
              ? 1 / 0.6
              : z.c > 0
                ? -1 / 0.6
                : 0;
        z.w += clamp((z.r > 0.5 ? 0 : 1) - z.w, -DT / 0.3, DT / 0.3);
        z.s += (go - z.s) * 14 * DT;
        if (z.r === null) {
          z.c = clamp(z.c + z.s * DT, 0, 1);
          if (z.c === 1 && this.phase === 'throw') {
            z.r = TH0;
            if (!this.feed && (this.sway || this.sv.live || (this.srv.sty('sv') || {}).lead))
              this.planThrow(-TH0);
          }
        } else z.r += DT;
        if (z.r > 0.5 && z.w <= 0) F.tz = null;
      }

      // 専用サーブの選手は、専用の構えで待つ
      {
        const p = this.srv,
          X = p.sty('sv'),
          on =
            X &&
            !this.feed &&
            ((this.phase === 'hold' && this.t > 0.05) || (this.phase === 'throw' && !this.released));
        if (on && !p.act) {
          const f = V(-sd, 0, 0);
          p.begin('serve', HZ * 1e4, this.serveSpot(), 1, yawOf(f), () => mul(f, 12), {
            name: 'サーブ',
            kind: 'serve',
            ready: true,
          });
        } else if (p.act && p.act.ready && this.phase !== 'hold' && this.phase !== 'throw') p.act = null;
      }
      if (this.phase === 'hold') {
        if (!this.feed) this.srv.faceT = this.serveYaw(sd);
        if (this.t > (this.feed ? 0.5 : 0.8 + this.hush) && (this.feed || !(this.human && S === 0))) {
          const L = this.lvl(S);
          this.startServe(
            clamp(0.45 + this.gauss() * 0.3, 0.1, 0.85),
            this.rnd() * 2 - 1,
            this.rnd() * 2 - 1,
            this.drill === 'recv' || (!this.drill && this.rnd() < L.dink)
          );
        }
      }

      // 手で投げ上げる
      if (this.phase === 'throw' && !this.released) {
        if (!this.feed) this.srv.faceT = this.serveYaw(sd);
        const h = this.held(),
          v = this.hp ? sub(h, this.hp) : V();
        this.hp = h;
        if (z && z.r !== null && z.r >= 0) {
          this.hp = null;
          this.released = true;
          const from = add(h, v),
            aim = this.feed ? this.feedTo(sd) : null,
            to = aim ? aim.to : this.serveSpot();
          this.ball.p = from;
          this.ball.floor = null;
          const T =
            this.due !== null
              ? (this.due - this.k) * DT
              : aim && aim.top
                ? arcTime(from.y, to.y, aim.top)
                : this.throwTime(from.y, to.y);
          this.ball.v = solveTo(from, to, T);
          this.ball.w = V(3, 0, 2);
          this.path = null;
          this.kServe = this.k + Math.round(T * HZ);

          // もう構えに入っているので、決めた場所にぴったり落とす
          if (this.due !== null)
            for (let i = 0; i < 3; i++) {
              this.ball.v = add(this.ball.v, sub(to, this.predict(this.kServe - this.k).p), 1 / T);
              this.path = null;
            }

          // 練習：2本目（トス）から始める
          if (this.feed) {
            this.phase = 'rally';
            this.t = 0;
            this.touch = { side: S, n: aim.n, last: F };
            this.held0 = { ...this.touch };
            this.lastSide = S;
            this.lastHit = 'throw';
            this.over0 = false;
            this.hitBy = F;
            this.hitK = this.k;
            this.setter = null;
            this.assign();
          }
        }
      }
      if (
        this.phase === 'throw' &&
        !this.feed &&
        (this.released || this.due !== null) &&
        (!this.srv.act || this.srv.act.ready) &&
        (this.due ?? this.kServe) - this.k <=
          (this.due === null ? LOCK.serve : (this.srv.sty('sv') || {}).lead || LEAD) * HZ
      ) {
        const s = this.srv,
          n = (this.due ?? this.kServe) - this.k,
          B = this.released ? this.predict(n).p : this.serveSpot(),
          f = V(-sd, 0, 0),
          hum = this.human && S === 0,
          L = this.lvl(S),
          get = () => this.sv,
          e = [this.gauss(), this.gauss(), this.gauss()],
          mis = [this.rnd(), this.rnd(), this.rnd()];
        s.begin(
          'serve',
          n,
          B,
          1,
          yawOf(f),
          P => {
            const v = get();
            if (v.feint) return this.dinkOver(P, v, hum, L, e, mis);
            if (hum) {
              const q = this.aimSpot(v, SZONE, true);
              return this.low(
                P,
                solveOver(
                  P,
                  V(-sd * q.x, R, q.z),
                  (12.5 + v.power * 6.5) * this.srvOf(s, v) * (this.playOf(s).pace || 1),
                  0.08 - 0.05 * this.deep(v)
                ),
                v.power,
                SZONE
              );
            }
            const er = L.err;
            return this.slip(
              P,
              solveOver(
                P,
                V(-sd * clamp(4.7 + v.ax * 1.4 + e[0] * er, 1.5, 9), R, clamp(v.az, -1, 1) * 2.3 + e[1] * er),
                (L.serve * 0.86 + v.power * 6.5) * s.ab.srv * (this.playOf(s).pace || 1),
                0.08
              ),
              (0.04 + 0.12 * L.err + 0.07 * v.power) / (this.playOf(s).wide || 1),
              mis,
              true
            );
          },
          { name: this.sv.feint ? 'フェイントサーブ' : 'サーブ', kind: 'serve', dink: this.sv.feint }
        );
      }
      this.serveTick();
      if (
        this.phase === 'dead' &&
        this.t > (this.drill ? 1.5 : 2.3 + PAUSE.stay[this.big]) &&
        !this.over &&
        !this.stop
      ) {
        this.released = false;
        this.newPoint();
      }
      if (this.phase === 'dead')
        for (const p of this.all) {
          const w = p.side === (this.won ? 1 : -1);
          p.cheer += ((w && !p.calm && this.t > 0.25 && this.t < 1.7 ? 1 : 0) - p.cheer) * 6 * DT;
          if (!p.act) {
            p.goal = null;
            // 勝った側は、ネットから2.4mのあたりを向く。その近くに立っている人は、ネットのほうを向く（足もとの点を見ると、向きが定まらない）
            const d = sub(V(p.side * 2.4, 0, 0), p.p);
            if (w) p.faceT = yawOf(hlen(d) > 1 ? flat(d) : V(-p.side, 0, 0));
          }

          // 試合に勝ったら、集まって喜ぶ。大事な1点では、決めた人を見る・集まる
          if (this.final && w && !p.act && this.t > 0.9) this.huddle(p);
          else if (this.big && w && !p.act) this.praise(p);
        }
    }

    // 触らない人は、飛んでくる球の通り道からよける
    clear() {
      const N = this.next;
      for (const p of this.all) {
        if ((this.k + p.role * 2 + (p.side > 0 ? 1 : 0)) % 6) continue;
        p.av = null;
        if (
          this.phase !== 'rally' ||
          p.act ||
          (N && N.p === p && !this.leave) ||
          (this.blk && this.blk.p === p) ||
          this.k - (this.hitK || 0) < 0.12 * HZ
        )
          continue;
        // wary = 横切る人は、近づきすぎた味方からもよける
        if (p.goal && p.goal.wary)
          for (const q of this.all) {
            const d = flat(sub(p.p, q.p)),
              l = hlen(d);
            if (q !== p && q.side === p.side && l > 0.01 && l < 0.85)
              p.av = add(p.av || V(), d, (3 * (0.85 - l)) / 0.4 / l);
          }
        for (let n = 0; n < 0.75 * HZ; n += 6) {
          const b = this.predict(n);
          if (b.floor) break;
          if (b.p.y > 1.9) continue;
          const t = n * DT,
            d = flat(sub(add(p.p, p.v, Math.min(t, 0.3)), b.p));
          if (hlen(d) > 0.42) continue;
          const v = hlen(b.v) > 0.5 ? norm(flat(b.v)) : V(0, 0, 1),
            w = rightOf(v),
            o = dot(d, w),
            c = Math.abs(o) > 0.03 ? Math.sign(o) : p.p.z > 0 ? -Math.sign(w.z || 1) : Math.sign(w.z || 1);
          p.av = mul(w, c * clamp((0.5 - Math.abs(o)) / Math.max(0.12, t), 1, 4));
          break;
        }
      }
    }

    judge() {
      const f = this.ball.floor,
        side = f.x > 0 ? 1 : 0,
        out = this.isOut(f);
      const net = !out && this.cord && side === this.lastSide;
      this.point(
        this.phase === 'throw' ? this.server : out ? (this.lastSide ?? this.server) : side,
        out ? (this.offBlk ? 'touch' : 'out') : net ? 'net' : ''
      );
    }

    point(loser, why) {
      const w = 1 - loser,
        f = this.ball.floor,
        cause =
          !this.shot || !w
            ? ''
            : why === 'net'
              ? 'low'
              : why === 'out' && f
                ? Math.abs(f.z) > CW + R
                  ? 'side'
                  : 'over'
                : '';
      this.shot = false;
      // stop = 相手が何点続けて取っていたのを止めたか
      const stop = this.row.s === w ? 0 : this.row.n;
      this.row = { s: w, n: this.row.s === w ? this.row.n + 1 : 1 };
      this.score[w]++;
      this.settle();
      if (!w && this.steady) this.steady--;
      this.won = w;
      this.phase = 'dead';
      this.t = 0;
      this.next = null;
      this.arm = null;
      this.blk = null;
      this.solo = null;
      if (!this.drill) this.server = 1 - this.server;
      this.stats.n++;
      this.stats.best = Math.max(this.stats.best, this.stats.rally);
      const [a, b] = this.score,
        goal = this.goalPts || 15,
        top = Math.max(a, b);
      // 14対14になったら、先に17点に届いた側の勝ち
      this.over = !this.drill && (Math.min(a, b) >= goal - 1 ? top >= goal + 2 : top >= goal);
      this.events.push({
        t: 'point',
        w,
        why,
        cause,
        out: why === 'out' || why === 'touch',
        rally: this.stats.rally,
        stop,
        over: this.over,
        feint: !!this.dink && !why && this.dink.side === w,
        dink: !!this.dink && !!this.dink.serve && this.dink.side === w,
        x: f ? Math.abs(f.x) : 0,
      });
    }
  }

  Object.assign(Takraw, { Match });
})();
