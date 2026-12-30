// 記録のシェアに使う写真：いまの選手とユニフォームで、アタックが当たった直後を1枚だけ写す
(() => {
  'use strict';
  const S = self.Takraw;
  const { makeScene, stepScene, abilityOf } = self.Takraw; // match/scenes.js、ability/base.js
  const Wear = self.TakrawWear;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { gl, cam, men, softs } = Game; // screen/game/stage.js
  const { st } = Game; // screen/game/state.js
  const { cast } = Game; // screen/game/dressing.js

  // 当たってから何歩（1/240秒）あとを写すか。球が足から少し離れて、よく見える
  const AFTER = 6;
  // 球から見た、カメラの場所と見る所。ネットのこちらの低い所から、見上げる
  const EYE = [-1.9, 1, 2.75],
    LOOK = [-0.3, -1.02, -0.2],
    FOV = 47;

  Game.snap = null;

  // w × h の絵を1枚つくって返す。試合の計算にはさわらない
  function photo(w, h) {
    const o = Wear.man(2),
      X = makeScene(o.like === 'scis' ? 'fall' : 'slide', abilityOf(o)),
      old = { m: Game.m, acc: Game.acc, reel: Game.reel, replay: Game.replay, W: Game.W, H: Game.H },
      { demo } = st,
      pr = gl.getPixelRatio(),
      out = document.createElement('canvas');
    for (let i = 0; i < 6 * S.HZ && !(X.k && X.m.k >= X.k + AFTER); i++) stepScene(X);
    const b = X.m.ball.p,
      z = X.flip;
    // 手前の味方2人は、カメラの前に立つので写さない
    Game.snap = () => {
      men[0].g.visible = men[1].g.visible = false;
      cam.clearViewOffset();
      cam.position.set(b.x + EYE[0], EYE[1], b.z + EYE[2] * z);
      cam.lookAt(b.x + LOOK[0], b.y + LOOK[1], b.z + LOOK[2] * z);
      cam.fov = FOV;
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    };
    softs.forEach(s => s.reset());
    st.demo = true;
    Object.assign(Game, {
      m: X.m,
      acc: 0,
      reel: { S: X, o, foes: true, slow: true, rate: 1 },
      replay: null,
      W: w,
      H: h,
    });
    out.width = w;
    out.height = h;
    try {
      cast();
      gl.setPixelRatio(1);
      gl.setSize(w, h, false);
      Game.draw(0);
      out.getContext('2d').drawImage(gl.domElement, 0, 0, w, h);
    } finally {
      Game.snap = null;
      st.demo = demo;
      Object.assign(Game, old);
      softs.forEach(s => s.reset());
      gl.setPixelRatio(pr);
      gl.setSize(Game.W, Game.H, false);
      Game.draw(0);
    }
    return out;
  }

  Object.assign(Game, { photo });
})();
