// 大事な点の前の間（ま）：3人が一度うしろまで歩いてもどり、ふり返って横にならび、低く手を合わせてから、次のプレーの位置につく
(() => {
  'use strict';
  const { addMethods, Match } = Takraw;
  const { DT } = Takraw; // core/constants.js
  const { V, add, sub, mul, dot, hlen, flat, norm, dirOf, rightOf, yawOf, clamp } = Takraw; // core/math.js
  const { REST } = Takraw; // match/settings.js
  const { tight } = Takraw; // match/cheer.js

  addMethods(
    Match,
    class {
      // 間を入れるのは、とても大きい1点のあとと、あと1点で決まる場面の前だけ
      restful(big) {
        return !this.drill && !this.mini && !this.bench && (big > 1 || tight(this.score, this.goalPts || 15));
      }

      // いまのゴール（次のプレーの位置）の左右の順のまま、うしろに横1列で集まる
      restStart() {
        this.rest = { t: 0, on: 0 };
        this.feeder.tz = null;
        for (const T of this.team) {
          const row = [...T].sort((a, b) => a.goal.z - b.goal.z);
          row.forEach((p, i) => {
            const g = V(p.side * REST.x[i === 1 ? 0 : 1], 0, (i - 1) * REST.gap);
            this.go(p, g, clamp(hlen(sub(g, p.p)) / REST.walk, ...REST.pace));
          });
        }
      }

      // さわると、すぐ次へ進む
      restSkip() {
        if (!this.rest) return false;
        this.restEnd(3.4);
        return true;
      }

      restEnd(top = REST.out) {
        this.rest = null;
        this.t = 0;
        this.places();
        for (const p of this.all) p.goal.top = Math.min(p.goal.top, top);
      }

      restTick() {
        const Q = this.rest;
        if (!Q) return;
        Q.t += DT;
        const there = this.all.every(p => hlen(sub(p.goal, p.p)) < 0.2);
        if (!Q.on && ((there && Q.t > 0.4) || Q.t > REST.most)) Q.on = Q.t;
        for (const p of this.all) {
          const d = flat(sub(p.goal, p.p));

          // もどるときは歩く向き、着いたらネットのほうへふり返る
          p.faceT = yawOf(!Q.on && hlen(d) > 0.35 ? d : V(-p.side, 0, 0));
        }
        if (Q.on && Q.t - Q.on > REST.turn) this.pats();
        if (Q.on && Q.t - Q.on > REST.turn + REST.touch) this.restEnd();
      }

      // となりの人と、低い所で手を合わせる
      pats() {
        for (const p of this.all) {
          const r = rightOf(dirOf(p.yaw));
          for (const q of p.side > 0 ? this.team[1] : this.team[0]) {
            const d = flat(sub(q.p, p.p)),
              l = hlen(d);
            if (q === p || l > REST.gap * 1.4) continue;
            const i = dot(d, r) > 0 ? 1 : 0,
              f = norm(add(dirOf(p.yaw), dirOf(q.yaw)));
            p.patT[i] = 1;
            p.patAt[i] = add(add(mul(add(p.p, q.p), 0.5), f, REST.hand[0]), V(0, REST.hand[1], 0));
          }
        }
      }
    }
  );
})();
