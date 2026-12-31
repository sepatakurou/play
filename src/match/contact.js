// 当たり：ボールと体、選手どうし
(() => {
  'use strict';
  const { addMethods, Match } = Takraw;
  const { HZ, R, MAX_GAP } = Takraw; // core/constants.js
  const { V, add, sub, mul, dot, cross, len, hlen, norm, flat, rightOf, clamp, mix, smooth } = Takraw; // core/math.js
  const { ballStep } = Takraw; // core/ball.js
  const { LOWT, LUCK, BWALL } = Takraw; // match/settings.js

  addMethods(
    Match,
    class {
      // 体にめり込んだボールを押し戻し、当たった面で跳ね返す。k = 跳ね返りの強さ、vb = 体が動いている速さ、W = ブロックの壁（match/settings.js の BWALL）
      bump(p, k = 1, vb = V(), W = null) {
        let part = null,
          at = null,
          dvMax = 0;
        const b = this.ball;
        for (let pass = 0; pass < 3; pass++) {
          let best = null;
          for (const [name, a, c, r, e, w] of p.solids()) {
            const ab = sub(c, a),
              t = clamp(dot(sub(b.p, a), ab) / (dot(ab, ab) || 1), 0, 1),
              q0 = add(a, ab, t),
              q = w ? add(q0, w, clamp(dot(sub(b.p, q0), w) / dot(w, w), -1, 1)) : q0,
              d = sub(b.p, q),
              l = len(d),
              o = r + R - l;
            if (o > 0 && (!best || o > best.o))
              best = { o, n: l > 1e-4 ? mul(d, 1 / l) : V(-p.side, 0, 0), q, r, e, name };
          }
          if (!best) break;
          const { n, q, r, e, name } = best,
            u = sub(b.v, vb),
            vn = dot(u, n);
          b.p = add(q, n, r + R + 1e-4);
          part = part || name;
          at = at || add(q, n, r);
          if (vn < 0) {
            const vt = add(u, n, -vn);
            b.v = add(add(add(u, n, -(1 + e * k) * vn), vt, -0.2), vb);
            // ブロックは、正面で当たるほど壁のように働く：勢いを止めて、相手側へ弱く落とす。端をかすめた球は、それたまま
            const f = W ? smooth((-n.x * p.side - W.face[0]) / (W.face[1] - W.face[0])) : 0;
            if (f > 0) b.v = mix(b.v, V(-W.back * u.x, u.y * W.fall, u.z * W.side), f);
            b.dip = 0;
            if (-vn > dvMax) {
              dvMax = -vn;
              part = name;
              at = add(q, n, r);
            }
          }
        }
        if (b.p.y < R) b.p.y = R;
        return { part, at, dvMax };
      }

      // 受けきれずに体へ当たったボール：通り抜けずに跳ね返り、1回触ったことになる
      bodies() {
        if ((this.phase !== 'rally' && this.phase !== 'dead') || this.ball.ride) return;
        const live = this.phase === 'rally',
          b = this.ball;
        for (const p of this.all) {
          const A = p.act;
          // 蹴ろうとしている人と、いま打った人の自分の球は除く
          if (
            hlen(sub(b.p, p.p)) > 1.5 ||
            (p === this.hitBy && this.k - this.hitK < 0.35 * HZ) ||
            (A && (A.type === 'block' ? this.k > A.kj : live && !A.done))
          )
            continue;
          const { part, at, dvMax } = this.bump(p, 0.62, p.v);
          if (!part) continue;
          this.path = null;
          b.w = mul(b.w, 0.6);
          if (!live) continue;
          const s = p.side > 0 ? 1 : 0,
            same = this.k - (p.bodyK ?? -999) < 0.35 * HZ,
            T = this.touch,
            from = this.lastSide;
          p.bodyK = this.k;
          this.over0 = false;
          this.cord = 0;
          this.shot = false;
          this.lastSide = s;
          this.offBlk = true;
          this.solo = null;
          this.dink = null;
          if (!same) {
            if (T.side !== s) {
              T.side = s;
              T.n = 0;
            }
            T.n++;
            T.last = p;
            this.held0 = { ...T };
            this.events.push({
              t: 'body',
              p,
              side: p.side,
              part,
              n: T.n,
              k: this.k,
              hit: at,
              v: dvMax,
              same: from === s,
              own: this.hitBy === p,
              from: this.lastHit,
            });
          }
          for (const q of this.all) if (q.act && q.act.type !== 'block' && !q.act.done) q.act.done = true;
          if (T.n > 3) return this.point(s, 'four');
          this.assign();
        }
      }

      contacts() {
        for (const p of this.all) {
          const A = p.act;
          if (!A || A.done || this.k !== A.kc) continue;
          A.done = true;
          const g = p.gap(A);
          if (g > MAX_GAP || this.ball.floor || A.whiff) {
            this.stats.miss++;
            this.events.push({ t: 'miss', gap: g, type: A.type, side: p.side, air: !!A.whiff });
            if (this.next?.p === p) this.next = null;
            continue;
          }
          const N0 = this.next,
            own = !!N0 && N0.p === p && N0.self && this.phase === 'rally';
          // 自分で続けて触るときは、すぐ次へ動き出す
          if ((own || (p === this.setter && A.meta.kind === 'pass')) && A.G)
            A.ke = Math.min(A.ke, A.kc + Math.round(0.36 * HZ));

          // 打たれた瞬間に、まだ跳んでいないブロッカー
          this.lateB =
            this.human &&
            p.side > 0 &&
            A.K &&
            !A.feint &&
            this.phase === 'rally' &&
            this.blk &&
            this.blk.p.side < 0 &&
            !this.blk.p.act &&
            Math.abs(this.blk.p.p.x) < 2.2
              ? { b: this.blk, A, k: this.k }
              : null;
          const v0 = this.ball.v;
          this.ball.v = { ...A.vout };
          this.ball.dip = A.vout.dip || 0;
          const dv = sub(A.vout, v0);
          this.ball.w = add(
            mul(cross(A.spec.n, norm(dv)), 8),
            rightOf(norm(flat(A.vout))),
            A.feint ? -5 - 15 * this.ball.dip : A.K ? -30 : A.type === 'serve' ? -14 : 9
          );
          if (A.G && A.G.roll) p.rollUp(A, this.ball);
          this.path = null;
          this.offBlk = false;
          this.hitBy = p;
          this.hitK = this.k;
          this.lastSide = p.side > 0 ? 1 : 0;
          this.over0 = A.vout.x * p.side < 0 && A.meta.kind !== 'pass' && A.meta.kind !== 'toss';
          this.cord = 0;

          // トスの山の高さ（次のアタックの緑の幅が決まる）
          this.topY = null;
          if (A.meta.kind === 'toss') {
            const b = { p: { ...A.B }, v: { ...A.vout } };
            for (let i = 0; i < 400 && b.v.y > 0; i++) ballStep(b, true);
            this.topY = b.p.y;
          }
          if (this.phase === 'throw') {
            this.phase = 'rally';
            this.t = 0;
            this.touch = { side: this.server, n: 3, last: p };
          } else {
            if (this.touch.side !== this.lastSide) {
              this.touch.side = this.lastSide;
              this.touch.n = 0;
            }
            this.touch.n++;
            this.touch.last = p;
          }
          this.by[p.side > 0 ? 1 : 0] = p;
          this.solo = own && this.touch.n < 3 ? p : null;
          this.lob =
            A.meta.kind === 'toss' && LOWT[A.type]
              ? N0 && N0.p === p && N0.mis[0] < LUCK
                ? 'scis'
                : 'low'
              : null;
          // 速攻のトスが上がったか。打つ人は、押したままのボタンを引きつぐ
          const quick = this.fast && !!A.K,
            hand = this.human && p.side < 0 && A.meta.kind === 'toss' && !this.lob ? this.arm : null;
          this.fast =
            A.meta.kind === 'toss' && !!N0 && N0.p === p && this.quickToss(N0) && (!hand || hand.held);
          if (A.K && this.human) p.side < 0 ? this.noteAttack(A, quick) : this.noteBlock();
          this.stats.hits++;
          this.stats.rally++;
          this.lastHit = A.type === 'serve' && A.feint ? 'dink' : A.type;
          this.dink = A.feint
            ? { side: this.lastSide, wall: this.wall(p.side), serve: A.type === 'serve' }
            : null;
          if (p.side < 0 && this.qt) this.qt.done = true;
          this.stats.gap = Math.max(this.stats.gap, g);
          this.held0 = { ...this.touch };
          this.shot = this.human && p.side < 0 && (A.type === 'serve' || A.meta.kind === 'attack');
          const key = p.side < 0 ? (this.arm ? this.arm.key : this.tried || null) : null;
          // うまく合わせられたか（画面の円が使う）：0 = 外した、1 = 緑、2 = ぴったり
          const fit = p.side < 0 && this.human ? this.fitOf(A) : null;
          this.tried = null;
          this.events.push({
            t: 'hit',
            k: this.k,
            p,
            type: A.type,
            foot: A.foot,
            name: A.meta.name,
            kind: A.meta.kind,
            self: own,
            gap: g,
            speed: len(A.vout),
            hit: A.spec.hit,
            side: p.side,
            land: A.K ? A.kl - A.kc : 0,
            y: A.B.y,
            d: norm(flat(A.vout)),
            f: A.f,
            out: A.out,
            feint: !!A.feint,
            quick,
            key,
            h: this.high(),
            fit,
          });
          const J =
            p.side < 0 &&
            A.type !== 'serve' &&
            {
              recv: () => !!this.qt && this.qt.res === 'good',
              dig: () => !!key && (!this.manual || (!!this.rq && this.rq.res === 'good')),
              toss: () => !!key,
              block: () => false,
            }[this.drill];
          if (J) this.finish(J(), 'touch');
          else {
            this.assign();
            this.carry(hand);
          }
        }
        // ブロック：体のどこに当たっても跳ね返り、通り抜けない
        for (const p of this.all) {
          const A = p.act;
          if (!A || A.type !== 'block' || this.k <= A.kj || this.phase === 'throw') continue;
          const { part, at, dvMax } = this.bump(p, 1, V(), BWALL);

          // 軌道が変わったので、蹴り始めていた人は空振り扱いにしない
          if (part) {
            this.path = null;
            this.over0 = false;
            this.cord = 0;
            this.shot = false;
            if (this.phase === 'rally' && (!A.hit || dvMax > 0.6)) {
              this.lastSide = p.side > 0 ? 1 : 0;
              this.touch = { side: this.lastSide, n: 1, last: p };
              this.offBlk = true;
              this.solo = null;
              if (!A.hit && p.ab.blk > 0) this.steer(p);
              if (!A.hit)
                this.events.push({ t: 'block', kind: A.kind, part, side: p.side, p, k: this.k, hit: at });
              A.hit = true;
              for (const q of this.all) if (q.act && !q.act.done) q.act.done = true;
              this.assign();
            }
          }
        }
        this.bodies();

        // 相手の球がネットに触れたら、守る側はそこで初めて気づいて動き直す
        if (this.phase === 'rally' && this.ball.net && this.netK !== this.ball.net) {
          this.netK = this.ball.net;
          this.path = null;
          if (this.over0) {
            this.over0 = false;
            this.cord = this.k;
            if (this.touch.side !== this.held0.side) this.touch = { ...this.held0 };
            for (const q of this.all) if (q.act && q.act.type !== 'block' && !q.act.done) q.act.done = true;
          }
          this.assign();
        }
      }
    }
  );
})();
