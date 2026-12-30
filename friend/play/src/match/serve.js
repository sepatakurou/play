// サーブとフェイントサーブ
(() => {
  'use strict';
  const { addMethods, Match } = Takraw;
  const { HZ, DT, R, CL, CW, SERVE_X, netTop } = Takraw; // core/constants.js
  const { V, add, UP, rightOf, clamp, lerp, smooth } = Takraw; // core/math.js
  const { ballStep, solveTo, arcTime } = Takraw; // core/ball.js
  const { SZONE, DZONE, SERVE, aimStep } = Takraw; // match/settings.js

  // 引かずに打ったフェイントサーブが落ちる所（ネットから m）
  const DEEP = 3.3;

  addMethods(
    Match,
    class {
      // フェイントサーブの落ちる所：緑で離せば、引くほどネットの近く、引かないと奥へ浮く。緑を過ぎたら必ずエンドラインの外まで飛ぶ
      dinkSpot(o) {
        const p = o.power,
          b = clamp(-(o.ax || 0) / 0.75, 0, 1),
          over = clamp((p - DZONE.hi) / (1 - DZONE.hi), 0, 1),
          x =
            p > DZONE.hi
              ? CL + 0.55 + over * 0.9
              : lerp(DEEP, this.playOf(this.srv).near || 1.12, smooth(b)) +
                Math.max(0, o.ax || 0) * 1.6 -
                SERVE.near * (o.got || 0),
          z = (o.az || 0) * 2;
        return { x, z, out: x > CL + R || Math.abs(z) > CW + R, short: x < 1.75 };
      }

      // フェイントサーブの軌道：ネットの上を、いちばん低い山なりで越える（インサイドは skim）
      dinkOver(B, v, hum, L, e, mis) {
        const sd = B.x > 0 ? 1 : -1;
        let q,
          p = v.power;
        if (hum) q = this.dinkSpot(v);
        else {
          const er = this.drill === 'recv' ? 0.35 : L.err;
          q = {
            x: clamp((this.playOf(this.srv).near || 1.12) + 0.13 + e[0] * er * 0.7, 0.85, 2.8),
            z: clamp(v.az * 1.5 + e[1] * er * 0.6, -2.5, 2.5),
          };
          p =
            this.drill !== 'recv' && mis[0] < (0.06 + 0.16 * L.err) / (this.playOf(this.srv).wide || 1)
              ? DZONE.lo * mis[1]
              : 0.5;
        }

        // ため不足：緑の手前で離したら、必ずネットにかかる
        if (p < DZONE.lo) {
          const u = (DZONE.lo - p) / DZONE.lo,
            y = netTop(0) + lerp(-0.07, -0.42, u),
            z = B.z + (q.z - B.z) * 0.8;
          return solveTo(B, V(0, y, z), 0.8);
        }
        const to = V(-sd * q.x, R, q.z),
          X = this.playOf(this.srv);
        if (X.dip && !q.out) return this.skim(B, to, X);
        let T = arcTime(B.y, R, B.y + (q.out ? 1.3 : 0.2)),
          w = solveTo(B, to, T);
        for (let i = 0; i < 40 && this.overNet(B, w) < netTop(0) + R + 0.17; i++) {
          T += 0.025;
          w = solveTo(B, to, T);
        }
        return w;
      }

      // インサイドのフェイントサーブ：前回転をかけ、低くまっすぐ出てネットすれすれを越え、ストンと落ちる
      // ときどき白帯をかすめて、向こうへこぼれる（ネットイン）
      skim(B, to, X) {
        const c = this.tape,
          y =
            netTop(0) +
            (c < X.tape
              ? R * lerp(X.graze[0], X.graze[1], c / X.tape)
              : R + lerp(X.low[0], X.low[1], (c - X.tape) / (1 - X.tape)));
        // ネットの近くをねらうほど、前回転が強く、速い。奥をねらうときは回転なし
        const k = clamp((DEEP - Math.abs(to.x)) / (DEEP - X.near), 0, 1),
          dip = X.dip * k;
        // 飛ぶ時間が短いほど低い。ネットの上の高さがちょうど y になる時間をさがす
        let a = lerp(arcTime(B.y, R, B.y + 0.2), X.fly, k),
          b = 1.8,
          w = solveTo(B, to, a, dip);
        if (this.overNet(B, w, dip) < y)
          for (let i = 0; i < 10; i++) {
            const T = (a + b) / 2;
            w = solveTo(B, to, T, dip);
            if (this.overNet(B, w, dip) < y) a = T;
            else b = T;
          }
        w.dip = dip;
        return w;
      }

      // 選手だけのサーブは、打つ高さも変わる
      serveSpot() {
        const sd = this.server ? 1 : -1,
          f = V(-sd, 0, 0),
          out = rightOf(f),
          c = V(sd * SERVE_X, 0, -0.1),
          X = this.srv && this.srv.sty('sv'),
          a = X ? X.at : [0.54, 0.18, 1.93];
        return add(
          add(add(c, f, a[0]), out, a[1]),
          UP,
          X && X.fy && this.sv && this.sv.feint && !this.sv.late ? X.fy : a[2]
        );
      }

      // 1本ごとに、投げのぶれ（h = 山の高さ -1〜1、w = 緑の広さ 0〜1）を決める。試合の乱数は進めない
      // 開始画面の自動対戦と、チュートリアルと、サーブ練習の最初は、ぶれなし
      rollThrow() {
        const r = n => {
          let t = Math.imul(this.seed + n * 0x9e3779b1, 0x85ebca6b);
          t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35);
          return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
        };
        const on = this.human && (!this.drill || (this.drill === 'serve' && !this.steady));
        this.sway = on ? { h: r(1) * 2 - 1, w: r(2) } : null;
        this.tape = r(3);
        this.due = this.fall = null;
      }

      // 手を離れてから、足に来るまでの秒数。高い所で打つ選手には、そのぶん高く投げる（打つまでの時間は同じ）
      throwTime(from, to) {
        const h = this.sway ? this.sway.h : 0;
        return arcTime(from, to, 3 + 0.58 * Math.max(0, to - 1.93) + h * (h < 0 ? SERVE.down : SERVE.up));
      }

      // 投げの腕が動き出した：球が足に来る時刻（due）と、そのときの球の速さ（fall）を先に決める。低い球では、手を離れる前から蹴る準備に入る
      planThrow(wait) {
        const sd = this.server ? 1 : -1,
          from = V(sd * SERVE.hand.x, SERVE.hand.y, -sd * SERVE.hand.z),
          to = this.serveSpot(),
          n = Math.round((this.throwTime(from.y, to.y) + wait) * HZ),
          fly = n - Math.round(wait * HZ),
          b = { p: from, v: solveTo(from, to, fly * DT) };
        for (let i = 0; i < fly; i++) ballStep(b, true);
        this.due = this.k + n;
        this.fall = b.v;
      }

      // サーブのボタンを押した：投げ始め、緑の場所と幅が見える
      callServe(key) {
        if (this.phase !== 'hold') return;
        this.startServe(0.54, 0, 0, key === 'L');
        const T = this.throwTime(SERVE.hand.y, this.serveSpot().y),
          w =
            (this.sway ? lerp(SERVE[key][0], SERVE[key][1], this.sway.w) : SERVE.easy[key]) *
            (this.playOf(this.srv).wide || 1),
          at = T - SERVE.mid;
        Object.assign(this.sv, {
          key,
          live: true,
          held: true,
          p: 0,
          T,
          z: { lo: (at - w / 2) / SERVE.bar, hi: (at + w / 2) / SERVE.bar },
          thin: this.sway ? 1 - this.sway.w : 0,
        });
      }

      // 投げている途中でやめる（一時停止など）：もう一度、球を持つところから
      cancelServe() {
        if (this.phase !== 'throw' || !this.sv.live || !this.sv.held) return;
        this.srv.act = null;
        this.released = false;
        this.newPoint();
      }

      // いま離したら、どんなサーブになるか。緑の外は、外した時間の長さで決まる。got = 狭い緑で決めたごほうび（0〜1）
      serveNow() {
        const v = this.sv,
          { lo, hi } = v.z,
          o = v.feint ? DZONE : SZONE,
          s = SERVE.bar / SERVE.full,
          p = v.p;
        const power =
          p < lo
            ? Math.max(0, o.lo - (lo - p) * s)
            : p > hi
              ? Math.min(1, o.hi + (p - hi) * s)
              : lerp(o.lo, o.hi, (p - lo) / (hi - lo));
        return { ...v, power, got: p < lo || p > hi ? 0 : v.thin };
      }

      // 押しているあいだ、ゲージを進めてねらいを動かす。蹴りの形はまん中の力で作り、当たる瞬間に本当の力を使う
      serveTick() {
        const v = this.sv,
          A = this.srv.act;
        if (this.phase !== 'throw' || !v.live) return;
        if (v.held) {
          aimStep(v, this.stick, DT);
          v.p = this.due === null ? 0 : clamp(((this.k - this.due) * DT + v.T) / SERVE.bar, 0, 1);
        }
        if (!A || A.type !== 'serve' || A.ready || A.done) return;
        if (this.k === A.kc) {
          v.held = false;
          this.sv = this.serveNow();
          A.vout = A.launch(A.B);
        } else if (v.held && this.k < A.kb - 2 && this.k % 6 === 0) {
          A.vout = A.launch(A.B);
          A.spec = this.srv.spec(A.type, A, A.B, A.vout);
        }
      }

      // power = 打つ力（緑は SZONE、フェイントは DZONE）。相手のサーブはここから始まる
      startServe(power, ax, az, feint) {
        if (this.phase !== 'hold') return;
        this.phase = 'throw';
        this.t = 0;
        this.sv = { power, ax, az, feint: !!feint };
      }

      judgeTiming(q) {
        const Q = this.qt;
        Q.at = q;
        Q.res = q < Q.lo ? 'early' : q <= Q.hi ? 'good' : q <= Q.hi + 0.14 ? 'late' : 'none';
        this.events.push({ t: 'timing', res: Q.res });
        return Q.res;
      }
    }
  );
})();
