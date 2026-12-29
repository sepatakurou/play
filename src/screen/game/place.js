// 場所の切りかえ：開始画面と着せ替えはロッカールーム、試合は会場。光の強さも場所ごとに変える
(() => {
  'use strict';
  const T3 = self.THREE;
  const View = self.TakrawView;
  const Wear = self.TakrawWear;
  const flow = self.TakrawFlow;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { scene, hall, netG, sun, fill, LITE } = Game; // screen/game/stage.js

  const sky = scene.children.find(o => o.isHemisphereLight);
  const locker = View.makeLocker(scene, LITE);
  // 光：[天井の光, 横からの光, まわりの明るさ, まわりの上の色, 下の色]
  const LIGHT = {
    hall: [3.1, 0.9, 0.5, 0xf2f4ff, 0x7a5444],
    locker: [2.1, 1.5, 1.15, 0xfff1dc, 0x39406e],
  };

  Game.gate = true; // 「TAP TO START」の画面か
  Game.at = 'hall';

  const home = () => flow.open && flow.mode === 'title' && !Game.gate && !Game.reel;

  function place() {
    locker.seat.visible = !flow.shop(); // 着せ替えでは、カメラがうしろへ回るので長いすを片づける
    const to = home() ? 'locker' : 'hall';
    if (to === Game.at) return;
    Game.at = to;
    const room = to === 'locker';
    locker.group.visible = room;
    hall.group.visible = netG.visible = !room;
    const [a, b, c, d, e] = LIGHT[to];
    sun.intensity = a;
    fill.intensity = b;
    sky.intensity = c;
    sky.color.set(d);
    sky.groundColor.set(e);
    if (room) fill.position.set(6, 3.2, 4);
    else fill.position.set(7, 6, -6);
    Game.camInit = false;
  }

  // ロッカーにかける服も、今のユニフォームの色にする
  const hang = () => {
    const o = Wear.now('uni'),
      css = v => '#' + new T3.Color(v ?? 0xf4f1e8).getHexString();
    locker.dress(css(o.base), css(o.trim ?? 0xc9431f));
  };

  Object.assign(Game, { place, home, hang, locker });
})();
