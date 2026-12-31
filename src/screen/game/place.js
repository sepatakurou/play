// 場所の切りかえ：開始画面と着せ替えはロッカールーム、試合はえらんだ会場（体育館・スタジアム）。光も場所ごとに変える
(() => {
  'use strict';
  const T3 = self.THREE;
  const View = self.TakrawView;
  const Wear = self.TakrawWear;
  const Play = self.TakrawPlay;
  const flow = self.TakrawFlow;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { scene, hall, netG, sun, fill, Look, mirror, LITE } = Game; // screen/game/stage.js

  const sky = scene.children.find(o => o.isHemisphereLight);
  const locker = View.makeLocker(scene, LITE);
  // sun = 上からの強い光 [強さ, 色]、fill = 横からの光、sky = まわりの明るさ [強さ, 上の色, 下の色]、
  // floor = 床が受ける空の明るさ、glow = 看板の光が床にうつる色
  const LIGHT = {
    hall: {
      sun: [3.1, 0xfff6ea],
      fill: [0.9, 0xdce8ff],
      sky: [0.5, 0xf2f4ff, 0x7a5444],
      floor: [2.1, 2.1, 2.05],
      glow: [0.045, 0.198, 0.171],
    },
    out: {
      sun: [3.3, 0xf3f7ff],
      fill: [2.1, 0x8fb2ff],
      sky: [0.5, 0xb4c4ff, 0x3a6ea6],
      floor: [2.0, 2.1, 2.3],
      glow: [0.05, 0.08, 0.5],
    },
    locker: { sun: [2.1, 0xfff6ea], fill: [1.5, 0xdce8ff], sky: [1.15, 0xfff1dc, 0x39406e] },
  };

  Game.gate = true; // 「TAP TO START」の画面か
  Game.at = 'hall';
  Game.venue = 'hall'; // えらんだ会場
  let out = null; // スタジアムは、初めて行くときに作る

  // 大きな画面の数字は、画面の上の得点と同じ（練習では、成功した数と連続の数）
  const nums = ['#s0 b', '#s1 b'].map(q => document.querySelector(q));
  const show = () => out.screen(...nums.map(e => e.textContent));

  const home = () => flow.open && flow.mode === 'title' && !Game.gate && !Game.reel;

  function place() {
    locker.seat.visible = !flow.shop(); // 着せ替えでは、カメラがうしろへ回るので長いすを片づける
    const to = home() ? 'locker' : (Play.C && Play.C.at) || Game.venue;
    if (to === 'out' && out) show();
    if (to === Game.at) return;
    Game.at = to;
    if (to === 'out' && !out) {
      out = View.makeStadium(scene, LITE, hall);
      show();
      if (mirror) out.group.traverse(o => o.userData.flat && mirror.hide.push(o));
    }
    const room = to === 'locker',
      L = LIGHT[to];
    locker.group.visible = room;
    hall.group.visible = to === 'hall';
    if (out) out.group.visible = to === 'out';
    netG.visible = !room;
    sun.intensity = L.sun[0];
    sun.color.set(L.sun[1]);
    fill.intensity = L.fill[0];
    fill.color.set(L.fill[1]);
    sky.intensity = L.sky[0];
    sky.color.set(L.sky[1]);
    sky.groundColor.set(L.sky[2]);
    if (!room) {
      Look.FL.uSky.value.fromArray(L.floor);
      Look.FL.uGlow.value.fromArray(L.glow);
    }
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
