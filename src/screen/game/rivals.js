// 大会の相手：クラブのユニフォームと、注目の選手の見た目。強さは match/clubs.js
(() => {
  'use strict';
  const T3 = self.THREE;
  const { starOf, enter } = self.Takraw; // match/clubs.js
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
    b: o.b !== undefined && pale(o.b) ? o.base : o.b,
    trim: o.base,
    num: pale(o.base) ? 0x17181c : o.base,
  });

  let worn = ''; // いま相手が着ているもの
  // C = いまの大会の試合（screen/cup.js の Play.C）。null なら、いつもの相手にもどす
  function foes(C) {
    const mine = Wear.now('uni'),
      o = C && Wear.get('uni', C.foe.kit),
      gap = o && far(o.base, mine.base),
      kit = o && gap < NEAR && gap < far(WHITE, mine.base) ? away(o) : o,
      star = C && starOf(C.foe),
      // 自分のチームに同じ選手がいるときは、見た目だけ、ほかの人にする
      own = star && [0, 1, 2].some(i => Wear.man(i).id === star.id),
      key = C ? [C.foe.id, kit.id, own].join() : '';
    if (C) enter(Game.m, C.foe, C.level);
    if (key === worn) return;
    worn = key;
    const im = kit && Wear.paint(self.Human.KITS[0], kit);
    men.slice(3).forEach((f, i) => {
      f.become(star && !own && C.foe.star[0] === i ? star.look : undefined);
      kit ? f.paint(im, css(kit.num)) : f.paint();
    });
  }

  Object.assign(Game, { foes });
})();
