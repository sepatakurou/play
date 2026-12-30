// 国やチームを思わせる色のユニフォーム。柄はどれもオリジナルで、本物の柄・マーク・名前は入れない。
// 大会では、はじめの4着は国の代表（match/nations.js）、残りの6着はクラブ（match/clubs.js）が着る。クラブの服の名前は、クラブとそろえる。
// 店の名前に国の名前は使わない。タイ語（lang/th.js）を先に決めて、日本語と英語を合わせる
(() => {
  'use strict';
  const Wear = self.TakrawWear;
  const { poly, ART, UNI } = Wear; // shop/uniforms.js

  // 絵の上の場所（uniforms.js と同じ）：前と後ろの [中心, 半分のはば]、そでは x705 から右
  const BODY = [
    [185, 172],
    [548, 122],
  ];
  const SLEEVE = [
    [135, 240],
    [285, 395],
  ];
  const cuff = (c, f, up, h) => {
    c.fillStyle = f;
    for (const [, y] of SLEEVE) c.fillRect(705, y - up, 319, h);
  };

  Object.assign(ART, {
    // 黄金の炎：すそから立ちあがる、花びらの炎
    dawn: (c, a, b) => {
      const leaf = (x, y, w, h, f) => {
        c.fillStyle = f;
        c.beginPath();
        c.moveTo(x, y - h);
        c.bezierCurveTo(x + w * 0.25, y - h * 0.55, x + w, y - h * 0.45, x + w * 0.62, y);
        c.lineTo(x - w * 0.62, y);
        c.bezierCurveTo(x - w, y - h * 0.45, x - w * 0.25, y - h * 0.55, x, y - h);
        c.fill();
      };
      for (const [m, w] of BODY) {
        const n = w > 150 ? 4 : 3;
        for (let r = 0; r < 2; r++)
          for (let i = -n; i <= n; i++) {
            if ((i + n + r) % 2) continue;
            const x = m + (i * w) / n,
              h = (r ? 92 : 138) - Math.abs(i) * 5;
            leaf(x, 432, 44, h, a);
            leaf(x, 432, 35, h - 20, b);
            leaf(x, 432, 17, h - 52, a);
          }
      }
      cuff(c, a, 62, 5);
      cuff(c, a, 50, 14);
    },
    // 青い大河：横へうねる、太い波と細い波
    ripple: (c, a, b) => {
      const wave = (x0, x1, y, f, t, k) => {
        c.strokeStyle = f;
        c.lineWidth = t;
        c.beginPath();
        for (let x = x0; x <= x1; x += 3) c.lineTo(x, y + k * (Math.sin(x / 17) + 0.35 * Math.sin(x / 8.5)));
        c.stroke();
      };
      for (let i = 0; i < 6; i++) wave(0, 700, 258 + i * 29, a, 5 + i * 2.4, 11);
      wave(0, 700, 272 + 29, b, 4, 11);
      for (const [, y] of SLEEVE) {
        wave(705, 1000, y - 66, a, 7, 7);
        wave(705, 1000, y - 48, a, 11, 7);
        wave(705, 1000, y - 30, b, 4, 7);
      }
    },
    // 夜空の星：ななめの帯にならぶ、四つ角の星
    stars: (c, a, b) => {
      const star = (x, y, r, f) => {
        c.fillStyle = f;
        c.beginPath();
        for (let i = 0; i < 8; i++) {
          const q = (i * Math.PI) / 4,
            k = i % 2 ? r * 0.36 : r;
          c.lineTo(x + k * Math.sin(q), y - k * Math.cos(q));
        }
        c.fill();
      };
      for (const [m, w] of BODY) {
        const at = t => 402 - t * 128;
        for (const [o, h, f] of [
          [-34, 6, a],
          [28, 6, a],
        ]) {
          c.fillStyle = f;
          poly(c, [
            [m - w, at(0) + o],
            [m + w, at(1) + o],
            [m + w, at(1) + o + h],
            [m - w, at(0) + o + h],
          ]);
        }
        const n = w > 150 ? 7 : 5;
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n;
          star(m - w + 2 * w * t, at(t), i % 2 ? 15 : 24, i % 2 ? b : a);
        }
      }
      cuff(c, b, 46, 30);
      cuff(c, a, 58, 6);
    },
    // まっちゃ：すそにいくほど大きくなる、和柄の波がさね
    matcha: (c, a, b) => {
      const row = (j, f) => {
        for (let i = -1; i < 13; i++) f(i * 58 + (j % 2) * 29, 296 + j * 27);
      };
      c.strokeStyle = a;
      c.lineWidth = 4;
      for (let j = 0; j < 6; j++) {
        c.save();
        c.beginPath();
        c.rect(0, 0, 705, 430);
        // 下の段の波にかくれる所
        row(j + 1, (x, y) => {
          c.moveTo(x + 28, y);
          c.arc(x, y, 28, 0, 7);
        });
        c.clip('evenodd');
        row(j, (x, y) => {
          for (const q of [26, 17, 8]) {
            c.beginPath();
            c.arc(x, y, q, Math.PI, 0);
            c.stroke();
          }
        });
        c.restore();
      }
      for (const [m, w] of BODY) {
        c.fillStyle = b;
        c.fillRect(m - w, 256, w * 2, 7);
      }
      cuff(c, b, 52, 7);
      cuff(c, a, 38, 5);
    },
    // 巨人の山：重なる山
    peaks: (c, a, b) => {
      for (const [m, w] of BODY)
        for (const [x, y, k, f] of [
          [-0.52, 292, 0.95, a],
          [0.5, 268, 1.05, a],
          [0.02, 338, 0.62, b],
          [0.02, 352, 0.62, a],
        ]) {
          c.fillStyle = f;
          poly(c, [
            [m + w * x, y],
            [m + w * (x + k), 440],
            [m + w * (x - k), 440],
          ]);
        }
      cuff(c, a, 60, 60);
    },
    // とうがらし：下へいくほど太くなる、ななめの火の粉
    ember: (c, a, b) => {
      for (const [m, w] of BODY) {
        c.save();
        c.beginPath();
        c.rect(m - w, 0, w * 2, 430);
        c.clip();
        for (let j = 0; j < 6; j++)
          for (let i = -1; i < 9; i++) {
            const t = 5 + j * 4.4,
              x = m - w + i * 50 + (j % 2) * 25,
              y = 248 + j * 32;
            c.fillStyle = (i * 3 + j * 5) % 7 === 3 ? b : a;
            poly(c, [
              [x + 20, y - 26],
              [x + 20 + t, y - 26],
              [x - 6 + t, y + 26],
              [x - 6, y + 26],
            ]);
          }
        c.restore();
      }
      cuff(c, a, 56, 34);
      cuff(c, b, 64, 5);
    },
    // トゥクトゥク：すそに立ちならぶビルと、窓のあかり
    city: (c, a, b) => {
      const H = [60, 96, 78, 128, 70, 108, 146, 88, 118, 66, 100, 74];
      for (const [m, w] of BODY) {
        const n = w > 150 ? 12 : 9,
          s = (w * 2) / n;
        for (let i = 0; i < n; i++) {
          const x = m - w + i * s,
            h = H[(i + (w > 150 ? 0 : 3)) % 12];
          c.fillStyle = b;
          c.fillRect(x + 1.5, 430 - h, s - 3, h);
          if (h > 100) c.fillRect(x + s / 2 - 2, 430 - h - 20, 4, 22);
          c.fillStyle = a;
          for (let y = 430 - h + 12; y < 425; y += 17)
            for (let q = 0; q < 2; q++)
              if ((i * 5 + Math.round(y) + q * 3) % 4) c.fillRect(x + s * (0.24 + q * 0.32), y, s * 0.2, 8);
        }
      }
      cuff(c, a, 50, 6);
      cuff(c, a, 38, 14);
    },
    // ワニのしっぽ：大きなうねりが、胸の下を横切る
    harbor: (c, a, b) => {
      for (const [m, w] of BODY)
        for (const [y, h, f] of [
          [292, 7, b],
          [306, 46, a],
          [366, 18, a],
          [394, 7, b],
        ]) {
          c.fillStyle = f;
          c.beginPath();
          c.moveTo(m - w, y + 26);
          c.bezierCurveTo(m - w * 0.35, y + 66, m + w * 0.25, y - 60, m + w, y - 14);
          c.lineTo(m + w, y - 14 + h);
          c.bezierCurveTo(m + w * 0.25, y - 60 + h, m - w * 0.35, y + 66 + h, m - w, y + 26 + h);
          c.fill();
        }
      c.fillStyle = a;
      c.fillRect(705, 0, 319, 430);
    },
    // 赤いハス：空の色が、つぶになって海にとけていく
    dusk: (c, a, b) => {
      const dots = (x0, x1, y0, y1, s) => {
        for (let j = 0, y = y0; y < y1 + s; j++, y += s * 0.86)
          for (let x = x0 - s + (j % 2) * (s / 2); x < x1 + s; x += s) {
            const r = s * 0.7 * Math.max(0, Math.min(1, (y - y0) / (y1 - y0)));
            c.beginPath();
            c.arc(x, y, r, 0, 7);
            c.fill();
          }
      };
      c.fillStyle = a;
      dots(0, 700, 205, 385, 24);
      c.fillRect(0, 385, 700, 50);
      for (const [y0, y1] of SLEEVE) dots(705, 1000, y0, y1 + 20, 18);
      for (const [m, w] of BODY) {
        c.fillStyle = b;
        c.fillRect(m - w, 398, w * 2, 5);
      }
    },
    // ラタンボール：両はしが空へそりあがる屋根
    roof: (c, a, b) => {
      for (const [m, w] of BODY)
        for (const [y, t, f] of [
          [282, 9, a],
          [312, 26, b],
          [352, 9, a],
          [382, 26, b],
        ]) {
          c.fillStyle = f;
          c.beginPath();
          c.moveTo(m - w, y - 62);
          c.quadraticCurveTo(m - w * 0.62, y + 26, m, y + 22);
          c.quadraticCurveTo(m + w * 0.62, y + 26, m + w, y - 62);
          c.lineTo(m + w, y - 62 + t * 0.6);
          c.quadraticCurveTo(m + w * 0.62, y + 26 + t, m, y + 22 + t);
          c.quadraticCurveTo(m - w * 0.62, y + 26 + t, m - w, y - 62 + t * 0.6);
          c.fill();
        }
      c.fillStyle = b;
      c.fillRect(705, 0, 319, 430);
      cuff(c, a, 46, 7);
    },
  });

  // 色の名前は uniforms.js と同じ。arm=選ぶ画面の小さな絵で、そでにぬる色
  UNI.push(
    {
      id: 'uniform_dawn',
      name: '黄金の炎',
      price: 300,
      soon: true,
      art: 'dawn',
      base: 0xc0141f,
      a: 0xe9b23c,
      b: 0x8a0c17,
      trim: 0xe9b23c,
      num: 0xf3c14d,
      low: 0xb0121c,
      hem: 0xe9b23c,
      shoe: 0xe9b23c,
      sock: 0xc0141f,
    },
    {
      id: 'uniform_ripple',
      name: '青い大河',
      price: 300,
      soon: true,
      art: 'ripple',
      base: 0x2440c4,
      a: 0x0f1b5e,
      b: 0xf4d24a,
      trim: 0xf4f4f6,
      num: 0xffffff,
      low: 0x17181c,
      hem: 0xf4d24a,
      shoe: 0xf4d24a,
      sock: 0x17181c,
    },
    {
      id: 'uniform_stars',
      name: '夜空の星',
      price: 300,
      soon: true,
      art: 'stars',
      base: 0x17191c,
      a: 0xf7c51f,
      b: 0xf6f5f0,
      trim: 0xf6f5f0,
      num: 0xffffff,
      low: 0x17191c,
      hem: 0xf7c51f,
      shoe: 0xf7c51f,
      sock: 0x17191c,
    },
    {
      id: 'uniform_matcha',
      name: 'まっちゃ',
      price: 300,
      soon: true,
      art: 'matcha',
      base: 0x8ed12e,
      a: 0x2f7d22,
      b: 0xf6f8ee,
      trim: 0xf6f8ee,
      num: 0x14200f,
      low: 0x8ed12e,
      hem: 0x2f7d22,
      shoe: 0xf6f8ee,
      sock: 0x2f7d22,
    },
    {
      id: 'uniform_peaks',
      name: '巨人の山',
      price: 300,
      soon: true,
      art: 'peaks',
      base: 0xf6d21c,
      a: 0x1a1a1c,
      b: 0xf6f4ec,
      trim: 0x1a1a1c,
      num: 0x1a1a1c,
      low: 0xf6d21c,
      hem: 0x1a1a1c,
      shoe: 0xf6f4ec,
      sock: 0x1a1a1c,
      arm: 0x1a1a1c,
    },
    {
      id: 'uniform_ember',
      name: 'とうがらし',
      price: 300,
      soon: true,
      art: 'ember',
      base: 0xf2691b,
      a: 0x2b1712,
      b: 0xffd9a0,
      trim: 0x2b1712,
      num: 0xffffff,
      low: 0xf2691b,
      hem: 0x2b1712,
      shoe: 0xf4f1e8,
      sock: 0x2b1712,
    },
    {
      id: 'uniform_city',
      name: 'トゥクトゥク',
      price: 300,
      soon: true,
      art: 'city',
      base: 0x2347c6,
      a: 0x9be836,
      b: 0x101d52,
      trim: 0x8fdc2e,
      num: 0xffffff,
      low: 0x2347c6,
      hem: 0x8fdc2e,
      shoe: 0x8fdc2e,
      sock: 0x17276e,
    },
    {
      id: 'uniform_harbor',
      name: 'ワニのしっぽ',
      price: 300,
      soon: true,
      art: 'harbor',
      base: 0x17402f,
      a: 0xe0489a,
      b: 0xf4f1ea,
      trim: 0xf4f1ea,
      num: 0xffffff,
      low: 0x17402f,
      hem: 0xe0489a,
      shoe: 0xe0489a,
      sock: 0x17402f,
      arm: 0xe0489a,
    },
    {
      id: 'uniform_dusk',
      name: '赤いハス',
      price: 300,
      soon: true,
      art: 'dusk',
      base: 0xcc1822,
      a: 0x2246b4,
      b: 0xf4f1ea,
      trim: 0xf4f1ea,
      num: 0xffffff,
      low: 0x2246b4,
      hem: 0xcc1822,
      shoe: 0xf4f1ea,
      sock: 0x2246b4,
    },
    {
      id: 'uniform_roof',
      name: 'ラタンボール',
      price: 300,
      soon: true,
      art: 'roof',
      base: 0xa8182a,
      a: 0xf6c22c,
      b: 0x1b1718,
      trim: 0xf6c22c,
      num: 0xf6c22c,
      low: 0x1b1718,
      hem: 0xf6c22c,
      shoe: 0xf6c22c,
      sock: 0x1b1718,
      arm: 0x1b1718,
    }
  );

  Object.assign(Wear, { BODY, SLEEVE, cuff });
})();
