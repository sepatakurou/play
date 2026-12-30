// 大会の相手だけが着るユニフォーム（国の代表4着、クラブ4着）。店にはならべない。どのチームが着るかは match/nations.js と match/clubs.js
// 国やチームを思わせる色の組み合わせだけを使い、柄はどれもオリジナル。本物の柄・マーク・国旗・名前は入れない
(() => {
  'use strict';
  const Wear = self.TakrawWear;
  const { poly, ART, UNI } = Wear; // shop/uniforms.js
  const { BODY, SLEEVE, cuff } = Wear; // shop/uniforms-team.js

  // 両はしのとがった葉。(x, y) から、向き q へ長さ n、半分のはば w。k = しなり
  const blade = (c, x, y, q, n, w, f, k = 0) => {
    c.save();
    c.translate(x, y);
    c.rotate(q);
    c.fillStyle = f;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(n * 0.45, k - w * 2, n, k);
    c.quadraticCurveTo(n * 0.45, k + w * 2, 0, 0);
    c.fill();
    c.restore();
  };
  // 胴の前と後ろに、はみ出さないように描く
  const each = (c, f) => {
    for (const [m, w] of BODY) {
      c.save();
      c.beginPath();
      c.rect(m - w, 0, w * 2, 430);
      c.clip();
      f(m, w);
      c.restore();
    }
  };
  const disc = (c, x, y, r, f) => {
    c.fillStyle = f;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  };

  Object.assign(ART, {
    // インドネシア：ろうけつ染めの布のような、四つ葉のならび
    batik: (c, a, b) => {
      const s = 56;
      each(c, (m, w) => {
        c.fillStyle = a;
        c.fillRect(m - w, 272, w * 2, 6);
        for (let j = 0; j < 3; j++)
          for (let i = -4; i <= 4; i++) {
            const x = m + (i + (j % 2) / 2) * s,
              y = 312 + j * 46;
            for (const q of [0.25, 0.75, 1.25, 1.75]) blade(c, x, y, q * Math.PI, 32, 7.5, a);
            disc(c, x + s / 2, y, 5, b);
          }
      });
      cuff(c, a, 52, 30);
      cuff(c, b, 40, 6);
    },
    // ベトナム：すそから伸びる竹
    bamboo: (c, a, b) => {
      each(c, (m, w) => {
        const n = w > 150 ? 5 : 4;
        for (let i = 0; i < n; i++) {
          const x = m - w + ((i + 0.5) * 2 * w) / n,
            top = 268 + ((i * 47) % 71);
          for (let y = 430; y > top; y -= 44) {
            c.fillStyle = a;
            c.fillRect(x - 9, y - 39, 18, 39);
            c.fillRect(x - 12, y - 5, 24, 5);
          }
          for (const [y, d] of [
            [top + 14, 1],
            [top + 62, -1],
            [top + 108, 1],
          ]) {
            const q = d > 0 ? -0.45 : Math.PI + 0.45;
            blade(c, x + d * 8, y, q, 42, 6.5, b);
            blade(c, x + d * 8, y, q + d * 0.75, 34, 6, a);
          }
        }
      });
      cuff(c, a, 52, 14);
      cuff(c, b, 32, 5);
    },
    // 韓国：晴れ着のそでのような、色の帯
    // 細い帯は黒。白にすると、白い上着のときに赤・白・青・白・赤とならんで、タイの旗の帯に見える
    ribbon: (c, a, b) => {
      each(c, (m, w) => {
        for (const [y, h, f] of [
          [262, 8, b],
          [282, 34, a],
          [328, 8, b],
          [348, 20, a],
          [380, 8, b],
          [400, 40, a],
        ])
          for (const d of [-1, 1]) {
            c.fillStyle = f;
            c.beginPath();
            c.moveTo(m, y + 34);
            c.quadraticCurveTo(m + d * w * 0.55, y + 30, m + d * w, y - 34);
            c.lineTo(m + d * w, y - 34 + h);
            c.quadraticCurveTo(m + d * w * 0.55, y + 30 + h, m, y + 34 + h);
            c.fill();
          }
      });
      for (const [up, h, f] of [
        [76, 6, b],
        [62, 16, a],
        [38, 6, b],
        [24, 24, a],
      ])
        cuff(c, f, up, h);
    },
    // インド：床に花びらで描く絵のような、大きな花
    mandala: (c, a, b) => {
      each(c, (m, w) => {
        const o = 438;
        for (const [r, n, l, t, f] of [
          [118, 17, 48, 9, a],
          [80, 13, 42, 9, b],
          [44, 9, 38, 9, a],
        ])
          for (let i = 0; i < n; i++) {
            const q = Math.PI * (1 + (i + 0.5) / n);
            blade(c, m + r * Math.cos(q), o + r * Math.sin(q), q, l, t, f);
          }
        for (let i = 0; i < 18; i++) {
          const q = Math.PI * (1 + i / 17);
          disc(c, m + 174 * Math.cos(q), o + 174 * Math.sin(q), 4, b);
        }
        c.fillStyle = a;
        c.beginPath();
        c.arc(m, o, 38, Math.PI, 0);
        c.fill();
      });
      for (const [, y] of SLEEVE)
        for (let x = 716; x < 1010; x += 30) {
          blade(c, x, y - 34, -Math.PI / 2, 26, 7, a);
          disc(c, x + 15, y - 40, 4, b);
        }
      cuff(c, a, 32, 8);
    },
    // パンダンフロッグス：しげる細長い葉
    pandan: (c, a, b) => {
      each(c, (m, w) => {
        const n = w > 150 ? 11 : 8;
        for (const [f, l, t, g] of [
          [b, 176, 9, 0],
          [a, 138, 7, 0.5],
        ])
          for (let i = 0; i <= n; i++) {
            const u = ((i + g) / n) * 2 - 1;
            blade(
              c,
              m + u * w,
              438,
              -Math.PI / 2 + u * 0.5,
              l * (1 - 0.22 * ((i * 3) % 4) * 0.5),
              t,
              f,
              u * 22
            );
          }
      });
      cuff(c, b, 58, 18);
      cuff(c, a, 34, 8);
    },
    // ゴーストコメッツ：尾をひいて落ちる星
    comet: (c, a, b) => {
      each(c, (m, w) => {
        const n = w > 150 ? 5 : 4;
        for (let i = 0; i < n; i++) {
          const x = m - w + ((i + 0.42) * 2 * w) / n,
            y = 322 + ((i * 43) % 80),
            r = 12 + ((i * 7) % 3) * 3;
          poly(((c.fillStyle = a), c), [
            [x - r * 0.8, y - r * 0.6],
            [x + 92, y - 128],
            [x + r * 0.7, y + r * 0.8],
          ]);
          disc(c, x, y, r, a);
          disc(c, x, y, r * 0.55, b);
        }
        c.fillStyle = a;
        poly(c, [
          [m - w, 418],
          [m + w, 392],
          [m + w, 432],
          [m - w, 432],
        ]);
      });
      c.fillStyle = a;
      c.fillRect(705, 0, 319, 430);
      cuff(c, b, 46, 7);
    },
    // サイアムベタ：大きく広がる、闘魚の尾びれ
    betta: (c, a, b) => {
      each(c, (m, w) => {
        for (const d of [-1, 1])
          for (let i = 0; i < 8; i++) {
            const q = 0.2 + i * 0.19;
            blade(
              c,
              m - d * w * 1.04,
              236,
              d > 0 ? q : Math.PI - q,
              w * 1.15 - i * 3,
              i % 2 ? 4 : 8,
              i % 2 ? b : a,
              d * 26
            );
          }
      });
      cuff(c, a, 58, 8);
      cuff(c, b, 44, 16);
      cuff(c, a, 22, 5);
    },
    // スカイロケッツ：けむりをひいて、ななめに飛び上がるロケット
    rocket: (c, a, b) => {
      each(c, (m, w) => {
        const n = w > 150 ? 5 : 4;
        for (let i = 0; i < n; i++) {
          c.save();
          c.translate(m - w + ((i + 0.55) * 2 * w) / n, 292 + ((i * 53) % 74));
          c.rotate(0.42);
          for (let k = 6; k >= 0; k--) disc(c, k % 2 ? 5 : -5, 46 + k * 17, 7 + k * 1.8, b);
          c.fillStyle = a;
          c.beginPath();
          c.moveTo(0, -34);
          c.quadraticCurveTo(13, -14, 10, 22);
          c.lineTo(21, 40);
          c.lineTo(-21, 40);
          c.lineTo(-10, 22);
          c.quadraticCurveTo(-13, -14, 0, -34);
          c.fill();
          disc(c, 0, 0, 5.5, b);
          c.restore();
        }
      });
      cuff(c, a, 60, 34);
      cuff(c, b, 48, 7);
    },
  });

  // 色の名前は uniforms.js と同じ。cup=大会だけのもの（店・引き継ぎコードには出ない）
  UNI.push(
    ...[
      {
        id: 'uniform_batik',
        art: 'batik',
        base: 0xd8202c,
        a: 0xfbf8f2,
        b: 0x1b1a1d,
        trim: 0xfbf8f2,
        num: 0xffffff,
        low: 0xf6f3ec,
        hem: 0xd8202c,
        shoe: 0xf6f3ec,
        sock: 0xd8202c,
      },
      {
        id: 'uniform_bamboo',
        art: 'bamboo',
        base: 0xf24c9c,
        a: 0x8c0e58,
        b: 0xffdc4a,
        trim: 0xffdc4a,
        num: 0xffffff,
        low: 0x17181c,
        hem: 0xf24c9c,
        shoe: 0xffdc4a,
        sock: 0x17181c,
      },
      {
        id: 'uniform_ribbon',
        art: 'ribbon',
        base: 0xd61f2b,
        a: 0x1d3f9e,
        b: 0x17181c,
        trim: 0x17181c,
        num: 0xffffff,
        low: 0x17181c,
        hem: 0x1d3f9e,
        shoe: 0xf6f5f0,
        sock: 0x17181c,
      },
      {
        id: 'uniform_mandala',
        art: 'mandala',
        base: 0x1f66da,
        a: 0xff8f1f,
        b: 0xf8f6f0,
        trim: 0xff8f1f,
        num: 0xffffff,
        low: 0x1f66da,
        hem: 0xff8f1f,
        shoe: 0xff8f1f,
        sock: 0xf8f6f0,
      },
      {
        id: 'uniform_pandan',
        art: 'pandan',
        base: 0x1d3325,
        a: 0xb4e62e,
        b: 0x3f8a35,
        trim: 0xb4e62e,
        num: 0xffffff,
        low: 0x1d3325,
        hem: 0xb4e62e,
        shoe: 0xb4e62e,
        sock: 0x1d3325,
      },
      {
        id: 'uniform_comet',
        art: 'comet',
        base: 0x3cc4da,
        a: 0x11161c,
        b: 0xffe04a,
        trim: 0x11161c,
        num: 0x11161c,
        low: 0x11161c,
        hem: 0x3cc4da,
        shoe: 0xffe04a,
        sock: 0x11161c,
        arm: 0x11161c,
      },
      {
        id: 'uniform_betta',
        art: 'betta',
        base: 0xe21f3c,
        a: 0xf8f5f0,
        b: 0x7a0c22,
        trim: 0xf8f5f0,
        num: 0xffffff,
        low: 0x1a181b,
        hem: 0xf8f5f0,
        shoe: 0xf8f5f0,
        sock: 0x1a181b,
      },
      {
        id: 'uniform_rocket',
        art: 'rocket',
        base: 0xf5b81c,
        a: 0x8b1230,
        b: 0xfff4d6,
        trim: 0x8b1230,
        num: 0x8b1230,
        low: 0x8b1230,
        hem: 0xf5b81c,
        shoe: 0xfff4d6,
        sock: 0x8b1230,
      },
    ].map(o => ({ ...o, price: 1, cup: true }))
  );
})();
