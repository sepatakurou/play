// 画面の大きさと、小窓の場所
(() => {
  'use strict';
  const $ = q => document.querySelector(q);
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { stage, panel, pip, gl, LITE } = Game; // screen/game/stage.js

  Game.ox = 0;
  Game.going = false;

  // スライド操作のスマホ（縦）とタブレット：下の案内のうしろに、床の続きを写す高さ（画面の点）。
  // コートは案内より上に収め、そこから下は、同じカメラのまま下へ広げる（camera.js の setViewOffset）
  const DOCK = 92;
  const tall = matchMedia('(max-width: 600px), (pointer: coarse) and (min-height: 501px)');
  const under = () => (Game.slide && tall.matches ? DOCK : 0);
  Game.low = 0;
  Game.fine = 1; // 画質（quality.js）。端末の最高を1として

  const DOTS = 3.2e6; // スマホ・タブレットで描く点の数の上限。スマホは全部この下で、大きなタブレットだけ少し粗くなる

  function size() {
    Game.W = stage.clientWidth;
    Game.H = stage.clientHeight;
    // 広げたぶんだけ描く点をほんの少し粗くして、スマホの重さを変えない
    if (LITE)
      gl.setPixelRatio(
        Math.min(devicePixelRatio || 1, 2, Math.sqrt(DOTS / (Game.W * Game.H))) *
          Game.fine *
          Math.sqrt(Math.max(0.5, 1 - under() / Game.H))
      );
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

  Object.assign(Game, { size, under });
})();
