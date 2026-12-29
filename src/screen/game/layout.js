// 画面の大きさと、小窓の場所
(() => {
  'use strict';
  const $ = q => document.querySelector(q);
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { stage, panel, pip, gl } = Game; // screen/game/stage.js

  Game.ox = 0;
  Game.going = false;

  function size() {
    Game.W = stage.clientWidth;
    Game.H = stage.clientHeight;
    // 横向きのスマホでは、コートの絵の左に操作の柱がある
    Game.ox = stage.offsetLeft;
    gl.setSize(Game.W, Game.H, false);
  }

  const roS = new ResizeObserver(() => {
    size();
    // 大きさを変えると絵が消えるので、その場で描き直す
    if (Game.going) {
      rects();
      Game.draw(0);
    }
  });
  roS.observe(stage);
  size();
  Game.pr = null;
  Game.qr = null;
  Game.cnr = false;
  const rects = () => {
    // スマホ：すみの小さな窓だけのとき。コートの写し方はずらさない
    Game.cnr = !$('#data').offsetHeight;
    Game.pr = panel.getBoundingClientRect();
    const q = pip.getBoundingClientRect();
    Game.qr = {
      left: q.left - Game.ox,
      right: q.right - Game.ox,
      bottom: q.bottom,
      width: q.width,
      height: q.height,
    };
  };
  const roP = new ResizeObserver(rects);
  for (const e of [stage, panel, pip]) roP.observe(e);

  // スマホでは毎コマ測らず、大きさが変わったときだけ測る
  rects();

  Object.assign(Game, { size });
})();
