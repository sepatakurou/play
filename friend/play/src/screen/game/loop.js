// 1コマごとの進行：入力 → 計算 → 描画 → 音
(() => {
  'use strict';
  const S = self.Takraw;
  const $ = q => document.querySelector(q);
  const flow = self.TakrawFlow;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { hall, net, cam } = Game; // screen/game/stage.js
  const { st } = Game; // screen/game/state.js
  const { snd } = Game; // screen/game/sound-switch.js
  const { axis } = Game; // screen/game/input.js
  const { postOf, capture, onEvent } = Game; // screen/game/replay-data.js
  const { A } = Game; // screen/game/draw-parts.js
  const { pace } = Game; // screen/game/quality.js
  const { tense } = Game; // screen/game/tension.js

  function advance(sd) {
    Game.acc += sd;
    while (Game.acc >= S.DT) {
      Game.acc -= S.DT;
      const l0 = Game.m.land;
      Game.m.step();
      if (Game.m.land !== l0) Game.m.landK = Game.m.k;
      for (const e of Game.m.events.splice(0)) onEvent(e);
      if (snd.on || snd.touch) snd.watch(Game.m, S.IDX);
      if (Game.pend && Game.m.k >= Game.pend.k + postOf(Game.pend)) {
        capture(Game.pend);
        Game.pend = null;
      }
    }
  }

  // 強く当たった瞬間だけ、ほんの少し時間をゆっくりにして、重さを出す（Game.bite = 残り秒）
  Game.bite = 0;
  const bite = dt => {
    if (Game.bite <= 0) return 1;
    Game.bite -= dt;
    return 0.14;
  };

  function tick(now) {
    Game.going = true;
    requestAnimationFrame(tick);
    pace(now - Game.last);
    const dt = Math.min(0.05, Math.max(0, now - Game.last) / 1000);
    Game.last = now;
    Game.clock += dt;
    if (Game.msgT > 0 && (Game.msgT -= dt) <= 0) $('#msg').style.opacity = 0;
    const a = axis();
    if (!st.demo) Game.m.stick = a;
    if (!Game.film) flow.tick(dt);
    const film = Game.project(dt);
    if (!st.hold && !flow.paused && !film) advance(dt * st.speed * Game.coach(dt) * bite(dt));
    Game.roll(dt);
    Game.shown += dt;
    Game.cheer *= 1 - dt * 0.55;
    hall.t.value = Game.clock;
    hall.c.value = Game.cheer;
    const h = tense(dt);
    hall.b.value.set(h.arms, h.hit);
    hall.rib.offset.x = (Game.clock * 0.012) % 1;
    net.tick(dt);
    Game.draw(dt);
    Game.drawRing(dt);
    if (Game.slide) Game.drawSwipe(dt);
    if (snd.on) {
      snd.listen(cam, A);
      snd.frame(Game.m, dt);
    }
  }

  Object.assign(Game, { advance, tick });
})();
