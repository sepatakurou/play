// 場所の切りかえ：開始画面と着せ替えはロッカールーム、試合はえらんだ会場（体育館・スタジアム・屋外・ストリート）。光も場所ごとに変える
(() => {
  'use strict';
  const T3 = self.THREE;
  const View = self.TakrawView;
  const Wear = self.TakrawWear;
  const Play = self.TakrawPlay;
  const flow = self.TakrawFlow;
  const Sound = self.TakrawSound;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { scene, hall, net, netG, sun, sunDir, fill, Look, mirror, LITE } = Game; // screen/game/stage.js

  const sky = scene.children.find(o => o.isHemisphereLight);
  const locker = View.makeLocker(scene, LITE);
  // sun = 上からの強い光 [強さ, 色]、fill = 横からの光、sky = まわりの明るさ [強さ, 上の色, 下の色]、
  // floor = 床が受ける空の明るさ、glow = 看板の光が床にうつる色
  // dir = 強い光の来る向き（ないときは、ほぼ真上）
  const LIGHT = {
    hall: {
      sun: [3.1, 0xfff6ea],
      fill: [0.9, 0xdce8ff],
      sky: [0.5, 0xf2f4ff, 0x7a5444],
      floor: [2.1, 2.1, 2.05],
      glow: [0.045, 0.198, 0.171],
    },
    stadium: {
      sun: [3.3, 0xf3f7ff],
      fill: [2.1, 0x8fb2ff],
      sky: [0.5, 0xb4c4ff, 0x3a6ea6],
      floor: [2.0, 2.1, 2.3],
      glow: [0.05, 0.08, 0.5],
    },
    out: {
      sun: [2.9, 0xfff0dc],
      fill: [1.5, 0xffa468],
      sky: [0.62, 0xb9b4ff, 0x5a5a52],
      floor: [1.55, 1.45, 1.75],
      glow: [0.16, 0.1, 0.03],
    },
    street: {
      sun: [3.5, 0xffeccb],
      fill: [0.7, 0xcfdcf0],
      sky: [1.2, 0xdfe8f4, 0xa08464],
      floor: [1.6, 1.65, 1.75],
      glow: [0, 0, 0],
      dir: [-0.5, 0.95, 0.52],
    },
    locker: { sun: [2.1, 0xfff6ea], fill: [1.5, 0xdce8ff], sky: [1.15, 0xfff1dc, 0x39406e] },
  };
  const NOON = sunDir.clone();

  Game.gate = true; // 「TAP TO START」の画面か
  Game.at = 'hall';
  Game.venue = 'hall'; // えらんだ会場
  // 体育館のほかの会場は、初めて行くときに作る
  const MAKE = { stadium: View.makeStadium, out: View.makeOutdoor, street: View.makeStreet };
  const made = { hall };

  // 大きな画面の数字は、画面の上の得点と同じ（練習では、成功した数と連続の数）
  const nums = ['#s0 b', '#s1 b'].map(q => document.querySelector(q));
  const show = o => o?.screen?.(...nums.map(e => e.textContent));

  const home = () => flow.open && flow.mode === 'title' && !Game.gate && !Game.reel;

  function place() {
    locker.seat.visible = !flow.shop(); // 着せ替えでは、カメラがうしろへ回るので長いすを片づける
    const to = home() ? 'locker' : (Play.C && Play.C.at) || Game.venue;
    show(made[to]);
    Game.clothes(to === 'street' && !flow.shop());
    if (to === Game.at) return;
    Game.at = to;
    if (MAKE[to] && !made[to]) {
      const o = (made[to] = MAKE[to](scene, LITE, hall));
      show(o);
      if (mirror) o.group.traverse(o => o.userData.flat && mirror.hide.push(o));
    }
    const room = to === 'locker',
      L = LIGHT[to];
    locker.group.visible = room;
    for (const k in made) made[k].group.visible = to === k;
    netG.visible = !room;
    net.posts.visible = to !== 'street';
    net.look(to === 'street');
    Sound.setting(to === 'street');
    Sound.touch = made[to]?.dust || null; // 土ぼこり
    Sound.firm = made[to]?.firm || null; // かたい地面の所か（ストリートのコンクリート）
    sunDir.copy(NOON);
    if (L.dir) sunDir.set(...L.dir).normalize();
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
