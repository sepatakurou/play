// プレーの合間の、体の向きと走り方：遠くへ走るときは進むほうを向き、着くころにネットや球のほうへふり返る。近くへ動くだけなら、向きは変えずに小さく歩く
// だれがどこを見たいか（faceT）は、いつもどおり match.js・think.js などが決める。ここは、そのあとで1回だけ通る
(() => {
  'use strict';
  const { addMethods, Match } = Takraw;
  const { DT } = Takraw; // core/constants.js
  const { sub, flat, hlen, yawOf, clamp, lerp, smooth, wrap } = Takraw; // core/math.js
  const { SPK } = Takraw; // motion/form-attack.js
  const { HEAD } = Takraw; // match/settings.js

  addMethods(
    Match,
    class {
      // 合間の動きをしている人か。打つ人・ブロック・助走・自分で走っている人は、いつもの動きのまま
      idle(p) {
        if (p.act || p.stick || p.apr) return false;
        if (this.phase !== 'rally') return true;
        const N = this.next,
          g = p.goal;
        return !(
          (N && N.p === p) ||
          (this.blk && this.blk.p === p) ||
          (g && (g.vel || g.wary || g.cross || g.via))
        );
      }

      // 点が入ったとき、次のプレーを始めるとき：前の動き（助走・よけ・自分で走る向き・走り方）を残さない
      settle() {
        for (const p of this.all) {
          p.stick = p.apr = p.av = p.run = null;
          p.dash = false;
          p.quick = 0;
          if (!p.act) p.goal = null;
        }
      }

      // 相手がもうすぐ打つ：走っていても、球のほうへ向き直る
      soon(p, sec) {
        const N = this.next;
        return (
          this.phase === 'rally' &&
          !!N &&
          !!N.c &&
          N.p.side !== p.side &&
          !!SPK[N.c.type] &&
          (N.c.k - this.k) * DT < sec
        );
      }

      // すぐブロックに出るかもしれない人：相手の攻めのあいだは、球を見たまま下がる
      guard(p) {
        return p.job === 'A' && !!this.next && this.next.p.side !== p.side;
      }

      heading(p) {
        const was = p.easy;
        p.easy = this.idle(p) ? (this.phase === 'rally' ? 1 : 2) : 0;
        p.pace = p.slow = 0;
        if (!p.easy || !was) p.run = null;
        if (!p.easy || p.faceT === undefined) return;
        const g = p.goal,
          calm = p.easy > 1;

        // 球が体の上を通るときは、追いかけて回らない
        if (!calm) {
          const l = hlen(sub(this.ball.p, p.p));
          p.faceT = p.yaw + wrap(p.faceT - p.yaw) * smooth((l - HEAD.over[0]) / HEAD.over[1]);
        }
        if (!g || g.vel || this.phase === 'dead') {
          p.run = null;
          if (calm && !g) p.pace = 9;
          return;
        }
        const L = hlen(sub(g, p.p)),
          R = p.run;
        if (calm) p.pace = 9;
        if (L < 0.05) return;

        // 行き先が変わったら、どう動くかを決め直す
        if (!R || Math.hypot(g.x - R.x, g.z - R.z) > HEAD.moved) {
          const go = yawOf(flat(sub(g, p.p))),
            a = Math.abs(wrap(go - p.faceT)),
            [f0, f1] = calm ? HEAD.far : HEAD.live,
            far = lerp(f0, f1, clamp((2 * a) / Math.PI - 1, 0, 1)),
            on =
              (R && R.on && L > HEAD.near) ||
              (a > HEAD.same && L > far && (calm || !(this.soon(p, HEAD.soon[0]) || this.guard(p))));
          // 道のりが短いほど、体を少しネットや球のほうへ残して走る
          p.run = {
            x: g.x,
            z: g.z,
            on,
            a,
            L,
            s: p.inner(),
            h: lerp(HEAD.half[0], HEAD.half[1], calm ? clamp((L - f1) / HEAD.long, 0, 1) : 0),
          };
        }
        const Q = p.run,
          sp = hlen(p.v),
          // 進むほう：行き先と、いまの動きのあいだ
          go = yawOf({ x: (g.x - p.p.x) / L + p.v.x * 0.5, y: 0, z: (g.z - p.p.z) / L + p.v.z * 0.5 });
        if (Q.on && (L < HEAD.near + sp * HEAD.lead || this.soon(p, HEAD.soon[1]))) Q.on = false;
        if (Q.on) {
          let a = wrap(go - p.faceT);
          if (Math.abs(a) > 2.3 && a * Q.s < 0) a += 2 * Math.PI * Q.s;
          p.faceT += Math.sign(a) * Math.max(0, Math.abs(a) - Q.h);
        }
        p.slow = !calm && !Q.on && Q.a > HEAD.rear && !this.soon(p, HEAD.back[1]) ? HEAD.back[0] : 0;
        if (!calm) return;
        // 走り出しは、体が向くまでゆっくり。短い道のりは、歩く速さで
        p.pace = Q.on
          ? Math.max(HEAD.walk, Q.L * HEAD.per) * lerp(HEAD.turn, 1, (1 + Math.cos(go - p.yaw)) / 2)
          : Q.L < HEAD.far[1] && Q.a > HEAD.same
            ? HEAD.walk
            : 9; // 9 = 上限なし
      }
    }
  );
})();
