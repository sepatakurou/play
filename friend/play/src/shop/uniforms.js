// ユニフォームの一覧と柄
(() => {
  'use strict';
  const Wear = self.TakrawWear;

  // 絵の上の場所（1024 の絵）：前 x18〜352（中心185）、後ろ x430〜665（中心548）、そで x740〜930。すそは y415
  const BODY = [
    [185, 172],
    [548, 122],
  ];
  const poly = (c, p) => {
    c.beginPath();
    p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.fill();
  };
  const ART = {
    sleeve: (c, a) => {
      c.fillStyle = a;
      c.fillRect(705, 0, 319, 430);
    },
    // 上から下へ、うすく色が変わる
    fade: (c, a, b) => {
      const g = c.createLinearGradient(0, 40, 0, 415);
      g.addColorStop(0, a + '00');
      g.addColorStop(0.62, a);
      c.fillStyle = g;
      c.fillRect(0, 0, 705, 430);
      const h = c.createLinearGradient(0, 240, 0, 425);
      h.addColorStop(0, b + '00');
      h.addColorStop(1, b);
      c.fillStyle = h;
      c.fillRect(0, 0, 705, 430);
      const s = c.createLinearGradient(0, 130, 0, 240);
      s.addColorStop(0, a + '00');
      s.addColorStop(1, a);
      c.fillStyle = s;
      c.fillRect(705, 120, 319, 120);
      const t = c.createLinearGradient(0, 245, 0, 395);
      t.addColorStop(0, a + '00');
      t.addColorStop(1, a);
      c.fillStyle = t;
      c.fillRect(705, 245, 319, 185);
    },
    // 花びらが舞う
    petal: (c, a, b) => {
      let s = 7;
      const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 118; i++) {
        const x = r() * 1000,
          y = 14 + r() * 410,
          k = 8 + r() * 13,
          q = y / 430;
        if (r() > 0.25 + q * 0.85) continue;
        c.save();
        c.translate(x, y);
        c.rotate(r() * 6.3);
        c.fillStyle = r() < 0.7 ? a : b;
        c.beginPath();
        c.moveTo(0, -k);
        c.bezierCurveTo(k * 0.95, -k * 0.7, k * 0.7, k * 0.5, 0, k);
        c.bezierCurveTo(-k * 0.7, k * 0.5, -k * 0.95, -k * 0.7, 0, -k);
        c.fill();
        c.restore();
      }
    },
    // 両わきから中へ伸びる、とら模様
    tiger: (c, a) => {
      c.fillStyle = a;
      const claw = (x, y, l, h, d) => {
        c.beginPath();
        c.moveTo(x, y - h);
        c.quadraticCurveTo(x + d * l * 0.55, y - h * 0.9, x + d * l, y + h * 1.5);
        c.quadraticCurveTo(x + d * l * 0.5, y + h * 0.55, x, y + h * 0.9);
        c.fill();
      };
      for (const [m, w] of BODY)
        for (let i = 0; i < 7; i++)
          for (const d of [-1, 1]) {
            const y = 92 + i * 50 + (d > 0 ? 22 : 0);
            claw(m + d * w, y, w * [0.62, 0.44, 0.72, 0.5, 0.78, 0.56, 0.8][i], 13, -d);
          }
      for (const y0 of [150, 285])
        for (let i = 0; i < 4; i++) {
          claw(728, y0 + i * 27, 74, 7, 1);
          claw(934, y0 + 13 + i * 27, 74, 7, -1);
        }
    },
    // 布を織ったような、ひし形の帯
    weave: (c, a, b) => {
      const band = (x0, x1, y, h) => {
        c.fillStyle = a;
        c.fillRect(x0, y, x1 - x0, 4);
        c.fillRect(x0, y + h - 4, x1 - x0, 4);
        const n = Math.max(1, Math.round((x1 - x0) / h)),
          w = (x1 - x0) / n,
          m = y + h / 2;
        for (let i = 0; i < n; i++) {
          const x = x0 + (i + 0.5) * w,
            d = (r, f) => {
              c.fillStyle = f;
              poly(c, [
                [x, m - h * r],
                [x + w * r, m],
                [x, m + h * r],
                [x - w * r, m],
              ]);
            };
          d(0.4, a);
          d(0.27, b);
          d(0.13, a);
          c.fillStyle = a;
          for (const [u, v] of [
            [-0.5, -0.27],
            [0.5, -0.27],
            [-0.5, 0.27],
            [0.5, 0.27],
          ])
            poly(c, [
              [x + u * w, m + v * h - 6],
              [x + u * w + 6, m + v * h],
              [x + u * w, m + v * h + 6],
              [x + u * w - 6, m + v * h],
            ]);
        }
      };
      for (const [m, w] of BODY) {
        band(m - w, m + w, 288, 50);
        band(m - w, m + w, 344, 34);
      }
      band(716, 940, 176, 40);
      band(716, 940, 338, 40);
    },
    // 夜にひかる、とがった線
    neon: (c, a, b) => {
      for (const [m, w] of BODY) {
        for (let i = 0; i < 5; i++)
          for (const d of [-1, 1]) {
            const y = 236 + i * 38,
              t = i % 2 ? 5 : 11;
            c.fillStyle = i % 2 ? b : a;
            poly(c, [
              [m + d * w, y - 58],
              [m, y + 26],
              [m, y + 26 + t],
              [m + d * w, y - 58 + t],
            ]);
          }
      }
      for (const y of [186, 334]) {
        c.fillStyle = a;
        c.fillRect(716, y, 224, 9);
        c.fillStyle = b;
        c.fillRect(716, y + 17, 224, 5);
      }
    },
  };

  // base=上着、a・b=柄の色、trim=ふちどり、num=番号、low=短パン、hem=短パンのふち、shoe=くつ、sock=くつ下、soon=予告だけ（正式リリースまでもらえない。もう持っている人は、そのまま着られる）
  const UNI = [
    {
      id: 'uniform_home',
      name: 'ホーム',
      price: 0,
      base: 0xf4f1e8,
      trim: 0xc9431f,
      num: 0xc9431f,
      low: 0xc9431f,
    },
    {
      id: 'uniform_leaf',
      name: 'わかば',
      price: 100,
      art: 'sleeve',
      base: 0x1d8f56,
      a: 0xf4f1e8,
      trim: 0xf2dc5a,
      num: 0xffffff,
      low: 0xf1efe6,
      hem: 0x1d8f56,
      shoe: 0xf4f1e8,
      sock: 0x1d8f56,
    },
    {
      id: 'uniform_sakura',
      name: 'さくら',
      price: 150,
      art: 'petal',
      base: 0xf5b3c6,
      a: 0xffffff,
      b: 0xe0688c,
      trim: 0xffffff,
      num: 0x9c2350,
      low: 0xfaf3f2,
      hem: 0xe0688c,
      shoe: 0xe0688c,
      sock: 0xfaf3f2,
    },
    {
      id: 'uniform_sunset',
      name: '夕やけ',
      price: 200,
      soon: true,
      art: 'fade',
      base: 0xf9b233,
      a: 0xe8443a,
      b: 0x7a1f5c,
      trim: 0xffe9b8,
      num: 0xffffff,
      low: 0x5c1a4c,
      hem: 0xf9b233,
      shoe: 0xf9b233,
      sock: 0x7a1f5c,
    },
    {
      id: 'uniform_weave',
      name: '織り柄',
      price: 300,
      soon: true,
      art: 'weave',
      base: 0x7b1e3a,
      a: 0xe9b949,
      b: 0xf6ead0,
      trim: 0xe9b949,
      num: 0xf6ead0,
      low: 0x3d1020,
      hem: 0xe9b949,
      shoe: 0xe9b949,
      sock: 0xf6ead0,
    },
    {
      id: 'uniform_tiger',
      name: 'とら',
      price: 300,
      soon: true,
      art: 'tiger',
      base: 0xf28a17,
      a: 0x1b1a1c,
      trim: 0x1b1a1c,
      num: 0xffffff,
      low: 0x1b1a1c,
      hem: 0xf28a17,
      shoe: 0xf28a17,
      sock: 0x1b1a1c,
    },
    {
      id: 'uniform_neon',
      name: 'ナイト',
      price: 400,
      soon: true,
      art: 'neon',
      base: 0x14171b,
      a: 0x27e0b8,
      b: 0xf23f8f,
      trim: 0x27e0b8,
      num: 0x9ffbe6,
      low: 0x14171b,
      hem: 0x27e0b8,
      shoe: 0x27e0b8,
      sock: 0x14171b,
    },
  ];

  Object.assign(Wear, { poly, ART, UNI });
})();
