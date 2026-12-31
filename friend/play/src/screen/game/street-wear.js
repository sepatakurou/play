// ストリートの服：仲間どうしでもバラバラの普段着。アタッカーだけは、えらんだユニフォームのまま。
// 敵味方は色で見分ける：自分の3人はユニフォームに近い色、相手はそこから離れた色。ほかの場所へ行くと、もとのユニフォームにもどる
(() => {
  'use strict';
  const T3 = self.THREE;
  const Wear = self.TakrawWear;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { men } = Game; // screen/game/stage.js

  // 普段着の柄（1024 の絵の、上着の所。場所は shop/uniforms.js と同じ）
  Object.assign(Wear.ART, {
    // 横じま
    hoop: (c, a) => {
      c.fillStyle = a;
      for (let y = 66; y < 430; y += 58) c.fillRect(0, y, 1024, 25);
    },
    // 胸だけの太い帯
    chest: (c, a, b) => {
      c.fillStyle = a;
      c.fillRect(0, 190, 705, 74);
      c.fillStyle = b;
      c.fillRect(0, 270, 705, 14);
    },
  });

  const CREAM = 0xe9e3d3,
    BLACK = 0x24262b,
    KHAKI = 0x8f7f5e,
    JEANS = 0x3d5270,
    GREY = 0x85878a;
  // [色あいのずれ, あざやかさ, 明るさ]。look = 柄・短パン・くつ下・くつ
  const PLAIN = [
    // 自分：サーバー、トサー
    { hue: [-0.015, 0.62, 0.34], look: { low: KHAKI, sock: CREAM, shoe: 0x6a4430 } },
    { hue: [0.06, 0.8, 0.5], look: { art: 'sleeve', a: CREAM, low: BLACK, sock: BLACK, shoe: 0xe8e4da } },
    // 相手：サーバー、トサー、アタッカー
    {
      hue: [-0.09, 0.62, 0.36],
      look: { art: 'chest', a: CREAM, b: CREAM, low: BLACK, sock: CREAM, shoe: 0xc8c4ba },
    },
    { hue: [0.03, 0.5, 0.27], look: { art: 'hoop', a: CREAM, low: GREY, sock: GREY, shoe: 0x5a3a2a } },
    { hue: [0, 0.7, 0.42], look: { low: JEANS, sock: CREAM, shoe: 0x2b2d33 } },
  ];
  const RGB = T3.SRGBColorSpace;
  const hsl = v => new T3.Color(v).getHSL({}, RGB);
  const vivid = ({ s, l }) => s * (1 - Math.abs(2 * l - 1));
  const gap = (a, b) => Math.abs(((a - b + 2.5) % 1) - 0.5);
  const MINE = PLAIN.slice(0, 2).map(o => o.hue[0]),
    FOE = PLAIN.slice(2).map(o => o.hue[0]);
  // 黄色のユニフォームでは、きみどりにならないほうへずらす
  const side = h => (h > 0.09 && h < 0.27 ? -1 : 1);

  // hue = 色あい。色のないユニフォーム（白・黒）なら null で、生成り色や灰色にする
  function tee(i, hue) {
    const { hue: q, look } = PLAIN[i],
      base =
        hue === null
          ? [0xc9c2b2, 0x9a9a98][i]
          : new T3.Color().setHSL((hue + (i < 2 ? side(hue) : 1) * q[0] + 1) % 1, q[1], q[2], RGB).getHex();
    return { trim: base, num: CREAM, hem: look.low, ...look, id: 'street-' + i + '-' + base, base };
  }

  // 自分の色あい（上着の色。白や黒なら、ほかのいちばん色の強い所）と、それから離れた相手の色あい（青・緑・黄の順）
  function hues(o) {
    const l = [o.base, o.a, o.b, o.low, o.trim].filter(v => v !== undefined).map(hsl),
      top = vivid(l[0]) > 0.3 ? l[0] : l.reduce((a, b) => (vivid(b) > vivid(a) * 1.25 ? b : a)),
      own = vivid(top) > 0.16 ? top.h : null,
      apart = h => FOE.every(f => MINE.every(m => gap(h + f, own + side(own) * m) > 0.13));
    return [own, own === null ? 0.6 : [0.6, 0.37, 0.13].find(apart)];
  }

  Game.casual = false; // いま普段着か
  function clothes(street) {
    if (street === Game.casual) return;
    if (!street) return Game.dress(); // screen/game/boot.js
    Game.casual = true;
    const [own, foe] = hues(Wear.now('uni')),
      im = self.Human.KITS[0];
    for (const [m, i] of [
      [0, 0],
      [1, 1],
      [3, 2],
      [4, 3],
      [5, 4],
    ])
      // 番号があるのは、相手のアタッカーだけ
      men[m].paint(Wear.paint(im, tee(i, i < 2 ? own : foe)), '#e9e3d3', m === 5 ? undefined : '');
  }

  Object.assign(Game, { clothes });
})();
