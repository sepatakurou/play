// 得点のあとの喜び方：1点の重さを決め、大事な1点では、決めた人のところへ集まる
(() => {
  'use strict';
  const { addMethods, Match } = Takraw;
  const { V, sub, flat, hlen, clamp, smooth, yawOf } = Takraw; // core/math.js
  const { BIG, GATHER } = Takraw; // match/settings.js

  // あと1点でセットか試合が決まる場面か（デュースも）
  const tight = (score, goal) => Math.max(...score) >= goal - 1;

  // いま入った1点の重さ：0 = ふつう、1 = 大きい、2 = とても大きい。
  // save = 相手のセットポイント・マッチポイントをしのいだか。相手のミスでもらった点は、1つ軽い
  const weigh = ({ rally, block, run, tight, save, miss }) =>
    clamp(
      (rally >= BIG.epic ? 2 : rally >= BIG.long ? 1 : 0) +
        (block ? 1 : 0) +
        (run >= BIG.rout ? 2 : run >= BIG.run ? 1 : 0) +
        (tight ? 1 : 0) +
        (save ? 1 : 0) -
        (miss ? 1 : 0),
      0,
      2
    );

  addMethods(
    Match,
    class {
      // 得点を決めた人
      star() {
        const sd = this.won ? 1 : -1,
          l = this.touch.last;
        return l && l.side === sd ? l : this.by[this.won] || this.man(this.won, 'A');
      }

      // 3人の輪。道が交差しない並びを選び、味方に近づきすぎたらよける
      circle(p, cx, cz, r, top) {
        const T = this.all.filter(q => q.side === p.side);
        if (!this.ring) {
          let best = 1e9;
          for (let n = 0; n < 12; n++)
            for (const o of [
              [0, 1, 2],
              [0, 2, 1],
            ]) {
              const c = o.map(i => {
                  const a = i * 2.0944 + n * 0.5236;
                  return { x: cx + r * Math.cos(a), z: cz + r * Math.sin(a) };
                }),
                d = T.reduce((s, q, i) => s + (q.p.x - c[i].x) ** 2 + (q.p.z - c[i].z) ** 2, 0);
              if (d < best) {
                best = d;
                this.ring = c;
              }
            }
        }
        const g = this.ring[T.indexOf(p)];
        let x = g.x,
          z = g.z;
        for (const q of T)
          if (q !== p) {
            const dx = p.p.x - q.p.x,
              dz = p.p.z - q.p.z,
              d = Math.hypot(dx, dz) || 0.01,
              u = clamp((0.95 - d) / 0.4, 0, 1);
            x += (dx / d + (0.6 * dz) / d) * u * 0.5;
            z += (dz / d - (0.6 * dx) / d) * u * 0.5;
          }
        p.goal = { x, y: 0, z, top };
        p.faceT = yawOf(V(cx - p.p.x, 0, cz - p.p.z));
      }

      // 試合に勝ったチームの輪
      huddle(p) {
        this.circle(p, p.side * 2.9, 0, 0.66, 2.6);
        p.sq = Math.max(
          p.sq || 0,
          0.16 * smooth((Math.cos(2 * Math.PI * (this.t / 1.5)) - 0.2) / 0.8) * smooth((this.t - 2) / 0.6)
        );
      }

      // 大事な1点：決めた人のほうを向く。とても大きいときは集まる
      praise(p) {
        const s = this.star(),
          d = flat(sub(s.p, p.p));
        if (this.big > 1 && this.t > (p === s ? GATHER.star : GATHER.go) && this.t < GATHER.end)
          this.gather(p);
        else if (p !== s && hlen(d) > 0.3) p.faceT = yawOf(d);
      }

      // とても大きい1点：決めた人のところへ走って集まる。ネットとラインの近くでは、少し内側で
      gather(p) {
        const s = this.star();
        this.nest ||= V(s.side * clamp(Math.abs(s.p.x), 1.7, 5), 0, clamp(s.p.z, -2, 2));
        this.circle(p, this.nest.x, this.nest.z, 0.6, p === s ? 2.2 : 4.2);
      }
    }
  );

  Object.assign(Takraw, { tight, weigh });
})();
