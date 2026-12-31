// スライド操作：指のタップ・はじき・引きを、選手の動きに変える。上＝ふつう、下＝うら（フェイント・自分へ）、左右＝コース、長さ＝高さや深さ
(() => {
  'use strict';
  const { addMethods, Match } = Takraw;
  const { HZ, DT } = Takraw; // core/constants.js
  const { V, clamp, lerp } = Takraw; // core/math.js
  const { SPK } = Takraw; // motion/form-attack.js
  const { SERVE, SZONE, DZONE } = Takraw; // match/settings.js
  const { HIT } = Takraw; // match/strike.js
  const { QWIN } = Takraw; // match/quick.js

  // side = はじいた角度がこれより小さければ、まっすぐとみなす（そのときはスティックのねらいを使う）
  // quick = トスのスライドがこれより短ければ速攻（画面の長さで 0〜1）、high = トスの高さ（0〜1）の [短い, 長い]
  // toss = これだけすべらせたら、トスを上げる。late = 足が当たる時に、まだ指がはじいている途中なら、何秒前からの動きまで認めるか
  const FLICK = { side: 0.22, quick: 0.2, high: [0.12, 1], toss: 0.05, late: 0.06 };

  addMethods(
    Match,
    class {
      // いま、自分の番か（何本目を触るか。ちがえば -1）
      myTouch() {
        const N = this.next;
        return this.phase === 'rally' && this.touch.side === 0 && N && N.side === 0 ? this.touch.n : -1;
      }

      // 指が触れた。返り値 = 始めたこと
      fingerDown() {
        if (this.restSkip()) return '';
        if (this.phase === 'hold') {
          if (this.server || this.feed) return '';
          this.callServe('K');
          return 'throw';
        }
        if (this.phase !== 'rally') return '';
        const n = this.myTouch();

        // 1本目は、触れた瞬間に足が出る。相手が打つ直前なら、その押しを覚えておく
        if (n === 0 || (n < 0 && this.touch.side === 1)) {
          this.press('J');
          if (this.arm) this.arm.held = false;
          return n === 0 ? 'recv' : 'ready';
        }
        return n === 2 ? 'hit' : '';
      }

      // 指が動いているあいだ。o = { x: 左右 -1〜1, up: 上が＋の長さ -1〜1 }。トスは、指をすべらせたときだけ上がる
      fingerMove(o) {
        const n = this.myTouch();
        if (n === 1 && (this.arm || Math.abs(o.up) > FLICK.toss)) this.tossBy(o);
        if (n === 0 && o.up < -0.12 && this.arm && this.arm.key === 'J') this.arm.key = 'L';
      }

      // 指がはじき始めている（まだ短くて、はじいたとは決まっていない）。o は flick と同じ
      rising(o) {
        this.rise = { k: this.k, o };
      }

      // アタックに跳んだのに、まだはじいていないか
      waiting(A) {
        const a = this.arm,
          r = this.rise;
        return (
          !!this.flicks &&
          !A.feint &&
          !!a &&
          a.key === 'K' &&
          a.held &&
          !(r && this.k - r.k < FLICK.late * HZ)
        );
      }

      // 足が当たる瞬間に、はじいている途中だったら、はじいたことにする
      lastFlick() {
        const r = this.rise;
        this.rise = null;
        return !!r && this.k - r.k < FLICK.late * HZ && this.flick(r.o) === 'spike';
      }

      // 3本目は、助走して跳ぶところまで自動。はじいた瞬間が打つタイミングで、はじかなければ球に当たらない（this.flicks = スライド操作で遊んでいる）
      readyToHit() {
        if (this.arm || this.walk || this.myTouch() !== 2 || this.lob === 'low' || this.next.auto) return;
        const h = this.tried;
        this.press('K');
        this.tried = h;
        if (this.arm) this.arm.auto = true;
      }

      // トス：上へ長いほど高い。短ければ速攻、下なら自分へ
      tossBy(o) {
        if (!this.arm) this.press('J');
        const a = this.arm;
        if (!a || a.key === 'K') return;
        a.sw = true;
        a.held = !!a.q;
        const on = o && Math.abs(o.up) > 0.05,
          len = on ? clamp((Math.abs(o.up) - FLICK.quick) / (1 - FLICK.quick), 0, 1) : 0.36;
        a.h = 0.07 + 0.55 * lerp(FLICK.high[0], FLICK.high[1], len);
        a.len = on ? o.up : 0;
        a.st = o && Math.abs(o.x) > FLICK.side ? V(0, 0, clamp(o.x, -1, 1)) : null;
        a.key = on && o.up < 0 ? 'L' : 'J';
      }

      // はじいた。o = { x: 左右, up: 1 か -1, deep: 速さ 0〜1 }。返り値 = 起こしたこと
      flick(o) {
        const v = this.sv;
        if (this.phase === 'throw' && v.live && v.held) {
          this.aimBy(v, o);
          if (o.up < 0) {
            v.ax = -lerp(0.35, 0.75, o.deep);
            this.turnDink();
          }
          v.held = false;
          return o.up < 0 ? 'dink' : 'serve';
        }
        if (this.phase !== 'rally') return '';
        const n = this.myTouch();
        if (n === 2) {
          if (this.lob === 'low' || o.up < 0) {
            this.press(o.up < 0 ? 'L' : 'J');
            if (this.arm) this.arm.st = V(o.deep - 0.5, 0, clamp(o.x, -1, 1));
            return o.up < 0 ? 'feint' : 'back';
          }
          // 自分で動く遊び方：まだ跳んでいなければ、はじくと跳ぶ
          if (!this.arm && this.walk) return this.jumpIn() ? 'jump' : '';
          if (!this.arm) this.press('K');
          const a = this.arm;
          if (!a || a.key !== 'K' || !a.held) return '';
          this.tickArm();
          this.aimBy(a, o);
          this.release('K');
          return 'spike';
        }
        // 相手のアタックに合わせて上へ：ブロック
        if (n < 0 && this.touch.side === 1 && o.up > 0) {
          const h = this.hop;
          this.press('K');
          if (this.hop === h) return '';
          this.pre = null;
          return 'block';
        }
        return '';
      }

      // 指が離れた。long = 上がった長さ
      fingerUp(o) {
        const v = this.sv,
          n = this.myTouch();
        if (n === 1 && this.arm && this.arm.sw && !this.arm.q && o && o.up > 0.05 && o.up < FLICK.quick) {
          const st = this.arm.st;
          this.slide();
          if (this.arm.q) this.arm.held = true;
          this.arm.st = st;
        }

        // はじかずに、さわっただけ：その瞬間に、まっすぐ打つ
        else if (n === 2 && o && o.tap && this.arm && this.arm.key === 'K' && this.arm.held)
          this.release('K');
        return this.phase === 'throw' && v.live && v.held ? 'throw' : '';
      }

      // はじいた向きでコース、速さで深さ
      aimBy(a, o) {
        if (Math.abs(o.x) > FLICK.side || Math.abs(a.az || 0) < 0.3) a.az = clamp(o.x, -1.35, 1.35);
        a.ax = clamp(lerp(-0.6, 1, o.deep), -1, 1);
      }

      // 投げたあとで、フェイントサーブに変える。緑のまん中は同じで、幅がせまくなる
      turnDink() {
        const v = this.sv,
          A = this.srv.act,
          mid = (v.z.lo + v.z.hi) / 2,
          w =
            ((this.sway ? lerp(SERVE.L[0], SERVE.L[1], this.sway.w) : SERVE.easy.L) *
              (this.playOf(this.srv).wide || 1)) /
            SERVE.bar;
        Object.assign(v, { key: 'L', feint: true, late: true, z: { lo: mid - w / 2, hi: mid + w / 2 } });
        if (A && A.type === 'serve' && !A.ready) {
          A.feint = true;
          A.meta = { ...A.meta, dink: true, name: 'フェイントサーブ' };
        }
      }

      // いま合わせるタイミング：{ kind, t = いちばんいい瞬間までの秒, a・b = 緑が始まる・終わる（その瞬間の何秒前・後）, best = ぴったりの幅, at = 球に触る所 }
      beat() {
        const N = this.next,
          v = this.sv;
        if (this.phase === 'throw' && v.live) {
          if (!v.held) return null;
          const m = (v.z.lo + v.z.hi) / 2,
            w = ((v.z.hi - v.z.lo) / 2) * SERVE.bar;
          return { kind: 'serve', t: (m - v.p) * SERVE.bar, a: w, b: w, best: 0.045, at: this.serveSpot() };
        }
        const n = this.myTouch();
        if (n < 0 || N.auto) return null;
        if (n === 0) {
          const Q = this.qt;
          if (Q && !Q.go) {
            if (Q.res || Q.done) return null;
            const m = (Q.lo + Q.hi) / 2,
              w = (Q.hi - Q.lo) / 2;
            return { kind: 'dink', t: m - this.timing(), a: w, b: w, best: 0.05, at: this.spotOf(N) };
          }
          const t = this.recvT(),
            w = this.recvWin(N.p);
          return t === null
            ? null
            : { kind: 'recv', t: t - w.at, a: w.hi - w.at, b: w.at - w.lo, best: 0.035, at: this.spotOf(N) };
        }
        if (n !== 2) return null;
        const c = N.c,
          A = N.p.act,
          a = this.arm;
        if (!c || !(SPK[c.type] || c.type === 'head') || this.lob === 'low' || (this.walk && !a)) return null;
        if ((A && (A.feint || A.done)) || (a && (a.key !== 'K' || !a.held))) return null;
        const left = ((A && A.K ? A.kc : c.k) - this.k) * DT,
          at = A && A.K ? A.B : c.B;
        if (a && a.q) {
          const m = (QWIN.from + QWIN.to) / 2,
            w = (QWIN.from - QWIN.to) / 2;
          return { kind: 'quick', t: left - m, a: w, b: w, best: 0.03, at };
        }
        const m = HIT.best / 2;
        return { kind: 'spike', t: left - m, a: this.greenTime(N) - m, b: m, best: m, at };
      }

      // 打った球が、どれだけうまく合っていたか。0 = 緑の外、1 = 緑、2 = ぴったり
      fitOf(A) {
        const v = this.sv,
          a = this.arm;
        if (A.type === 'serve') {
          const z = v.feint ? DZONE : SZONE;
          if (v.power < z.lo || v.power > z.hi) return 0;
          return Math.abs(v.p - (v.z.lo + v.z.hi) / 2) * SERVE.bar < 0.045 || v.got > 0.6 ? 2 : 1;
        }
        if (!A.K || A.feint || !a || a.key !== 'K') return null;
        const z = this.zone();
        return a.soft || a.pow < z.lo || a.pow > z.hi ? 0 : a.q || a.pow > z.hi - 0.03 ? 2 : 1;
      }

      spotOf(N) {
        return N.c ? N.c.B : V(this.land ? this.land.x : N.p.p.x, 0.5, this.land ? this.land.z : N.p.p.z);
      }
    }
  );

  Object.assign(Takraw, { FLICK });
})();
