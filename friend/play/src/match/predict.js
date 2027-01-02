// 球の行き先を読む：落ちる場所、間に合うか、どの技で触るか
(() => {
  'use strict';
  const { SIT } = Takraw; // motion/form-ready.js
  const { addMethods, Match } = Takraw;
  const { HZ, DT, R, CL, CW } = Takraw; // core/constants.js
  const { V, add, sub, mul, dot, len, hlen, norm, flat, dirOf, rightOf, yawOf, clamp, wrap } = Takraw; // core/math.js
  const { copyBall, ballStep } = Takraw; // core/ball.js
  const { LATE, FACE0, FACE, DIG } = Takraw; // match/settings.js

  // 跳ぶ技の踏み切る所：当たる瞬間の腰の位置から、跳んでいるあいだに流れるぶんを戻す
  const takeOff = (p, K, sg, root, run) =>
    add(
      add(flat(root), mul(p.offSide(sg), Math.sign(run)), -Math.abs(run) * K.up),
      V(p.side, 0, 0),
      -(K.away || 0) * K.up
    );

  addMethods(
    Match,
    class {
      predict(n) {
        if (!this.path) this.path = { k: this.k, a: [copyBall(this.ball)] };
        const P = this.path,
          i = this.k - P.k + n;
        while (P.a.length <= i) {
          const c = copyBall(P.a[P.a.length - 1]);
          ballStep(c, false, this.over0);
          P.a.push(c);
        }
        return P.a[i];
      }

      // 打ち出しの角度のぶれ：下へぶれればネット、上へぶれれば奥、横へぶれればサイドを外す
      wob(v, el, az) {
        const h = Math.hypot(v.x, v.z),
          l = Math.hypot(h, v.y),
          a = Math.atan2(v.y, h) + el,
          b = Math.atan2(v.z, v.x) + az;
        return V(l * Math.cos(a) * Math.cos(b), l * Math.sin(a), l * Math.cos(a) * Math.sin(b));
      }

      velAt(k) {
        // サーブの球がまだ手にあるうちは、投げの予定から
        if (this.phase === 'throw' && !this.released && this.fall) return this.fall;
        return this.predict(k - this.k).v;
      }

      landing() {
        for (let n = 0; n < 900; n++) {
          const b = this.predict(n);
          if (b.floor) return { n, x: b.floor.x, z: b.floor.z };
        }
        return null;
      }

      isOut(l) {
        return Math.abs(l.x) > CL + R || Math.abs(l.z) > CW + R;
      }

      // --- 次に触る選手と触り方を決める ---
      // p がボールに触れる最良の時刻と場所
      find(p, type, tMin = 0) {
        let best = null;
        // 自分で押すレシーブ：遅れても、床すれすれまで足を伸ばして拾える
        const s = p.side,
          net = V(-s, 0, 0),
          K = p.spk(type),
          T0 = this.touch.n,
          hs = type === 'head' && this.headFirst(p),
          man = type !== 'head' && !!this.next && this.next.man && this.next.p === p;
        for (
          let n = Math.round(Math.max(tMin, man ? LATE : p.quick > this.k ? 0.13 : 0.2) * HZ);
          n < 2.4 * HZ;
          n += 5
        ) {
          const b = this.predict(n);
          if (b.floor) break;
          const B = b.p,
            t = n * DT;
          if (B.x * s < 0.2) continue;
          // 1本目を正面の太ももで受けるなら、体の上を転がせる
          const lap = type === 'thigh' && T0 === 0 && B.x * s > DIG.room,
            lo = K
              ? K.lo
              : {
                  inside: man ? 0.22 : 0.42,
                  instep: 0.24,
                  thigh: lap ? 0.92 : 0.98,
                  head: hs ? SIT.low : 1.42,
                }[type],
            hi = K ? K.hi : { inside: 1.0, instep: 0.5, thigh: lap ? 1.1 : 1.24, head: 2.05 }[type];
          if (B.y < lo || B.y > hi) continue;
          if (type === 'instep' && ((p.p.x - B.x) * s < DIG.front || len(b.v) > DIG.soft)) continue;
          if (K && (Math.abs(B.x) > 2.3 || Math.abs(B.x) < 0.7 || b.v.y > 0.5)) continue;
          for (const o of type !== 'head' && this.touch.n === 1 ? FACE : FACE0)
            for (const foot of type === 'head' ? [1] : K ? [p.dom] : [1, 0]) {
              const sg = foot ? 1 : -1;
              let yawC, rootC;
              if (K) {
                yawC = yawOf(V(s, 0, 0)) + sg * K.twC;
                const f = dirOf(yawC),
                  A = { f, r: rightOf(f), out: mul(rightOf(f), sg), sg, kc: this.k + n },
                  v = norm(V(-s * 0.85, -0.5, 0)),
                  S = p.spec(type, A, B, v),
                  g = p.geom(type, A, B, S);
                rootC = g.root;
                if (g.py > K.py) continue;
              } else {
                const want = yawOf(add(net, flat(norm(sub(B, p.p))), 0.6));
                yawC = p.yaw + clamp(wrap((o ? yawOf(net) + o : want) - p.yaw), -8 * t, 8 * t);
                const f = dirOf(yawC),
                  out = mul(rightOf(f), sg);
                rootC =
                  type === 'inside'
                    ? T0 === 1
                      ? add(add(flat(B), f, -0.8), out, -0.21)
                      : add(add(flat(B), f, -0.32), out, -0.29)
                    : type === 'instep'
                      ? add(add(flat(B), f, -0.68), out, -0.11)
                      : type === 'thigh'
                        ? lap
                          ? add(add(flat(B), f, -0.27), out, -0.06)
                          : add(add(flat(B), f, -0.27), out, -0.21)
                        : add(flat(B), f, hs && B.y < SIT.top ? -0.1 - Math.sin(SIT.lean) * SIT.trunk : -0.2);
              }
              if (rootC.x * s < 0.24) {
                if (K) continue;
                rootC.x = s * 0.24;
              }
              const need = hlen(sub(rootC, add(p.p, p.v, Math.min(t, 0.25) * 0.7))),
                tg = K ? t - K.up : t,
                can = (tg < 0.35 ? 8 * tg * tg : 0.98 + 4.9 * (tg - 0.35)) * p.ab.spd + (K ? 0.25 : 0);
              if (need > can + 0.06) continue;

              // ボールが反対の足の側へ来たときの、またいで取る無理。時間がないほど大きい
              const lat = K || type === 'head' ? 0 : -sg * dot(sub(B, p.p), rightOf(dirOf(yawC))),
                wrong = lat > 0.05 ? 0.5 * Math.min(lat - 0.05, 0.5) * clamp(1.6 - t, 0.25, 1) : 0;
              // ネットを向くのが基本。間に合わせるのが厳しいときは、横や後ろを向いたまま上げる
              const pref =
                  type === 'inside'
                    ? Math.abs(B.y - (this.touch.n === 1 ? 0.88 : 0.74)) * 0.9
                    : type === 'instep'
                      ? 0.9 + Math.abs(B.y - 0.36) * 0.9
                      : type === 'thigh'
                        ? 0.12 + Math.abs(B.y - (lap ? 0.98 : 1.1)) * 0.9 + (this.touch.n ? 0.4 : 0)
                        : type === 'head'
                          ? hs
                            ? 0.2 + Math.abs(B.y - SIT.like) * 0.3
                            : 0.35 + Math.abs(B.y - 1.62) * 1.2
                          : Math.abs(B.y - K.y) * 1.6,
                turn = this.touch.n === 1 && !K ? Math.abs(wrap(yawC - p.yaw)) : 0,
                cost =
                  pref +
                  wrong +
                  (foot === p.dom ? 0 : 0.06) +
                  Math.max(0, need - can * 0.7) * 0.6 +
                  t * 0.06 +
                  (o ? 0.12 + 0.13 * Math.abs(o) : 0) +
                  (turn ? 0.9 * Math.max(0, (need + 0.22 * turn) / Math.max(0.2, t - 0.5) - 1.12) : 0) -
                  (this.next && this.next.p === p && this.next.c && this.next.c.o === o && !K
                    ? this.next.c.foot === foot
                      ? 0.12
                      : 0.04
                    : 0);
              if (!best || cost < best.cost)
                best = {
                  type,
                  lap,
                  n,
                  o,
                  k: this.k + n,
                  B: { ...B },
                  foot,
                  yawC,
                  rootC,
                  cost,
                  need,
                  slack: can - need,
                };
            }
        }
        return best;
      }

      // サーブがアタッカーに来たら、基本は頭で受ける
      headFirst(p) {
        return p.job === 'A' && this.size > 2 && this.touch.n === 0 && this.lastHit === 'serve';
      }

      // トスまでの横の距離で、助走と跳ぶ勢いが決まる
      runUp(N, type) {
        const K = N.p.spk(type),
          D = N.D || 0,
          v =
            type === 'roll'
              ? clamp(0.3 + 0.6 * D, 0.5, 1)
              : type === 'slide'
                ? clamp(0.6 + 0.45 * D, 1.1, 1.75)
                : type === 'fall'
                  ? K.vr
                    ? clamp(0.3 + 0.45 * D, 0.55, 1.3)
                    : clamp(0.95 * D - 0.1, 0.35, 2.2)
                  : clamp(D, 0.55, 2.1);
        return Math.sign(K.run) * v;
      }

      // 打ち方はトスが上がった瞬間の位置関係だけで決まる：利き足と反対側ならロール、利き足側ならシザース
      findSpike(p) {
        // もも・頭の低いトスは打てない。まれに高く上がったときだけスタンディング
        if (this.lob) return this.lob === 'scis' ? this.find(p, 'scis') : null;
        const c = this.find(p, 'roll') || this.find(p, 'scis');
        if (!c) return null;
        return this.find(
          p,
          dot(
            sub(c.B, this.fast ? this.base : p.apr ? V(p.p.x, 0, p.apr.hz) : p.p),
            p.offSide(p.dom ? 1 : -1)
          ) > 0
            ? 'roll'
            : 'scis'
        );
      }

      // 相手から見える「打ってきそうな」軌道。ためすぎ・ため不足は、打つまで読めない
      look(p, N, B) {
        N.plain = true;
        const v = this.launcher(p, N, 'attack')(B);
        N.plain = false;
        return v;
      }
    }
  );

  Object.assign(Takraw, { takeOff });
})();
