// 相手の見た目：ミニゲーム「連続レシーブ」では、出てくる選手（match/mini-rush.js の cast）の顔。大会では、クラブか国のユニフォームと、注目の選手の見た目。強さは match/clubs.js。代表戦では、自分の3人もえらんだ国のユニフォームを着る
(() => {
  'use strict';
  const T3 = self.THREE;
  const { starsOf, enter } = self.Takraw; // match/clubs.js
  const Wear = self.TakrawWear;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { men } = Game; // screen/game/stage.js

  const css = v => '#' + new T3.Color(v).getHexString();
  // 色の近さ（0〜1）。赤と緑は、目に見える強さに合わせて重みをつける
  const far = (a, b) => {
    const d = [16, 8, 0].map(s => ((a >> s) & 255) - ((b >> s) & 255));
    return Math.sqrt(0.3 * d[0] ** 2 + 0.59 * d[1] ** 2 + 0.11 * d[2] ** 2) / 255;
  };
  // 自分のユニフォームと色が近いときに着る、白い上着
  const NEAR = 0.245,
    WHITE = 0xf4f1e8;
  const pale = v => far(v, WHITE) < 0.2;
  const away = o => ({
    ...o,
    id: o.id + '-away',
    base: WHITE,
    // 白っぽい柄は、見えるように元の上着の色にする
    a: o.a !== undefined && pale(o.a) ? o.base : o.a,
    b: o.b !== undefined && pale(o.b) ? o.base : o.b,
    trim: o.base,
    num: pale(o.base) ? 0x17181c : o.base,
  });

  // 審判の上着：いつもの黒、黄緑、だいだい色のうち、どちらのチームとも近くない最初の色
  const judge = (a, b) =>
    [0, 0xc9e23c, 0xf07a1a].find(v => [a, b].every(o => far(v || Game.REF, o.base) >= NEAR));

  let worn = '', // いま相手が着ているもの
    who = '', // いま相手に出ている注目の選手
    home = null; // 代表戦で自分の3人が着ているもの
  // C = いまの大会の試合（screen/cup.js の Play.C）。null なら、いつもの相手にもどす
  function foes(C) {
    const flag = C?.home ? Wear.get('uni', C.home.kit) : null;
    if (flag !== home) {
      home = flag;
      Wear.lend(home);
      const im = Wear.sheet(self.Human.KITS[0]);
      men.slice(0, 3).forEach(f => f.paint(im, Wear.num()));
    }
    const mine = Wear.now('uni'),
      o = C && Wear.get('uni', C.foe.kit),
      gap = o && far(o.base, mine.base),
      kit = o && gap < NEAR && gap < far(WHITE, mine.base) ? away(o) : o,
      // 自分のチームに同じ選手がいるときは、見た目だけ、ほかの人にする
      stars = C
        ? starsOf(C.foe).filter(v => [0, 1, 2].every(i => Wear.man(i).id !== v.man.id))
        : Game.m.cast || [],
      face = stars.map(v => v.job + v.man.id).join(),
      key = C ? [C.foe.id, kit.id].join() : '';
    if (C) enter(Game.m, C.foe, C.level);
    if (face !== who) {
      who = face;
      Game.m.six.slice(3).forEach((p, i) => men[3 + i].become(stars.find(v => v.job === p.job)?.man.look));
    }
    if (key === worn) return;
    worn = key;
    Game.refShirt(C ? judge(mine, kit) : 0);
    const im = kit && Wear.paint(self.Human.KITS[0], kit);
    men.slice(3).forEach(f => (kit ? f.paint(im, css(kit.num)) : f.paint()));
  }

  Object.assign(Game, { foes });
})();
