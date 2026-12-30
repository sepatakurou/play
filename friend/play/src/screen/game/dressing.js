// 着せ替えの画面で見せる3人とボール
(() => {
  'use strict';
  const T3 = self.THREE;
  const Wear = self.TakrawWear;
  const { HZ } = self.Takraw;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { trail, men } = Game; // screen/game/stage.js
  const { st, fresh } = Game; // screen/game/state.js

  // ---- 着せ替え----
  const tint = () => {
    const o = Wear.now('trail');
    trail.tint(o.price ? t => Wear.shade(o, t) : null, o.k);
  };
  Game.shopT = 0;
  Game.shopA = 0;
  const cast = () => [0, 1, 2].forEach(i => men[i].become(Wear.man(i).look));
  const SPOTZ = [0, -0.92, 0.92];
  const shopC = new T3.Vector3(-5.2, 0.98, 0);

  // 軌跡を見せるため、球を3人の前で8の字に動かす
  const orbit = t => {
    const a = t * 3.6;
    return [-4 + 0.25 * Math.sin(a * 0.5), 1.2 + 0.5 * Math.sin(a * 2 + 0.4), Math.sin(a)];
  };

  // 自分のチームの3人を、こちら向きに並ばせて止める

  function lineup() {
    st.demo = true;
    fresh(false);
    Game.shopT = Game.shopA = 0;
    const T = Game.m.all.slice(0, 3);
    T.forEach(p => (p.tz = null));
    for (let i = 0; i < 3 * HZ; i++) {
      Game.m.k++;
      T.forEach((p, j) => {
        p.goal = { x: [-4.75, -5.25, -5.25][j], y: 0, z: SPOTZ[j], top: 3.2 };
        p.faceT = 0;
        p.step();
      });
    }
    Game.m.ball.p = { x: -0.6, y: 1.62, z: 0 };
  }

  Object.assign(Game, { tint, cast, SPOTZ, shopC, orbit, lineup });
})();
