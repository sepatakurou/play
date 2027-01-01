// ボールの軌跡の一覧
(() => {
  'use strict';
  const Wear = self.TakrawWear;
  const { rgb, cl } = Wear; // shop/colors.js

  // c=球に近いほうから後ろへ。k=こさ（はじめの軌跡は .5）。soon=体験版（src/edition.js）では予告だけ
  const TRAIL = [
    { id: 'trail_basic', name: '基本', price: 0, c: [0xffeebc], k: 0.5 },
    { id: 'trail_ice', name: 'こおり', price: 60, c: [0xd8f7ff, 0x3fc0ff, 0x1f6dff], k: 0.95 },
    { id: 'trail_fire', name: 'ほのお', price: 60, c: [0xfff0a0, 0xff8a1e, 0xe0220f], k: 0.95 },
    {
      id: 'trail_firefly',
      name: 'ほたる',
      price: 100,
      soon: true,
      c: [0xf6ffb0, 0xa6f02a, 0x2fae3a],
      k: 0.95,
    },
    { id: 'trail_petal', name: '花びら', price: 100, soon: true, c: [0xffe3ee, 0xff7db0, 0xd9367f], k: 0.95 },
    {
      id: 'trail_rainbow',
      name: 'にじ',
      price: 250,
      soon: true,
      c: [0xff4d4d, 0xffb02e, 0xf5ee3a, 0x3ddc6a, 0x35b6ff, 0xa45cff],
      k: 0.95,
    },
  ];
  const shade = (o, t) => {
    const n = o.c.length - 1,
      f = cl(t * 1.25) * n,
      i = Math.min(n, Math.floor(f)),
      a = rgb(o.c[i]),
      b = rgb(o.c[Math.min(n, i + 1)]);
    return a.map((v, j) => Math.round(v + (b[j] - v) * (f - i)));
  };

  Object.assign(Wear, { TRAIL, shade });
})();
