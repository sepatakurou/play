// ストリートの家：モルタルとレンガの古い壁、さびたトタン屋根。壁の絵は8枚ぶんで、並べて使う
(() => {
  'use strict';
  const T3 = self.THREE;
  const View = self.TakrawView;
  if (!T3) return;
  const { rnd, SIGN, canvasTex } = View; // screen/world/parts.js

  const TAU = Math.PI * 2;
  const any = l => l[(rnd() * l.length) | 0];

  // 絵1枚 = 横4m・高さ2.9m。M = 1m のドット数
  const M = 72,
    W = 288,
    H = 208,
    COLS = 4,
    ROWS = 2;

  function mortar(c, base = '#9b9386', dark = '84,76,66', pale = '196,188,172') {
    c.fillStyle = base;
    c.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) {
      const x = rnd() * W,
        y = rnd() * H,
        r = 8 + rnd() * 46,
        v = c.createRadialGradient(x, y, 0, x, y, r);
      const css = rnd() < 0.55 ? dark : pale,
        a = 0.06 + rnd() * 0.14;
      v.addColorStop(0, `rgba(${css},${a})`);
      v.addColorStop(1, `rgba(${css},0)`);
      c.fillStyle = v;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // こての跡
    for (let i = 0; i < 160; i++) {
      c.strokeStyle = `rgba(${rnd() < 0.5 ? dark : pale},${0.05 + rnd() * 0.12})`;
      c.lineWidth = 0.8 + rnd() * 2;
      const x = rnd() * W,
        y = rnd() * H,
        l = 8 + rnd() * 34;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + l * 0.5, y - 3 + rnd() * 6, x + l, y - 5 + rnd() * 10);
      c.stroke();
    }
    // 雨だれ
    for (let i = 0; i < 26; i++) {
      const x = rnd() * W,
        l = 30 + rnd() * 120,
        v = c.createLinearGradient(0, 0, 0, l);
      v.addColorStop(0, `rgba(46,40,34,${0.1 + rnd() * 0.2})`);
      v.addColorStop(1, 'rgba(46,40,34,0)');
      c.fillStyle = v;
      c.fillRect(x, 0, 2 + rnd() * 11, l);
    }
    for (let i = 0; i < 4; i++) crack(c, rnd() * W, rnd() * H * 0.6, 0.5 + rnd() * 2);
  }
  function crack(c, x, y, a) {
    c.strokeStyle = 'rgba(42,34,28,.5)';
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(x, y);
    for (let i = 0; i < 9 + rnd() * 9; i++) {
      a += (rnd() - 0.5) * 1.1;
      c.lineTo((x += Math.cos(a) * 6), (y += Math.sin(a) * 6));
    }
    c.stroke();
  }
  function bricks(c, x0, y0, w, h) {
    c.fillStyle = '#b3a288';
    c.fillRect(x0, y0, w, h);
    for (let y = 0, r = 0; y < h; y += 6, r++)
      for (let x = (r % 2) * -8; x < w; x += 16) {
        c.fillStyle = any(['#a8643f', '#b97450', '#93563a', '#c48a62', '#a96b48', '#b06a44']);
        const a = Math.max(0, x);
        c.fillRect(x0 + a, y0 + y, Math.min(w, x + 14.8) - a, Math.min(4.9, h - y));
      }
  }
  // はがれて、レンガが見える所
  function bare(c, x, y, r) {
    c.save();
    c.beginPath();
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * TAU,
        q = r * (0.62 + rnd() * 0.45);
      c.lineTo(x + Math.cos(a) * q * 1.35, y + Math.sin(a) * q);
    }
    c.closePath();
    c.strokeStyle = 'rgba(40,32,26,.6)';
    c.lineWidth = 3;
    c.stroke();
    c.clip();
    bricks(c, x - r * 2, y - r * 1.3, r * 4, r * 2.6);
    c.restore();
  }
  function door(c, x, wood, open) {
    const w = 72,
      h = 156,
      y = H - h;
    c.fillStyle = '#cfc3aa';
    c.fillRect(x - 6, y - 26, w + 12, h + 26);
    c.fillStyle = '#2a211b';
    c.fillRect(x, y - 20, w, 16);
    c.fillStyle = '#6e5238';
    for (let i = 0; i < 4; i++) c.fillRect(x + 2, y - 19 + i * 4, w - 4, 2);
    c.fillStyle = open ? '#1a1512' : wood;
    c.fillRect(x, y, w, h);
    if (open) {
      c.fillStyle = 'rgba(255,214,150,.12)';
      c.fillRect(x + 8, y + 26, 30, 52);
      // 色あせた、のれんのような布
      for (let i = 0; i < 9; i++) {
        c.fillStyle = i % 2 ? '#7f9aa8' : '#b9c4c2';
        c.fillRect(x + (i * w) / 9, y, w / 9 + 0.5, 96 + Math.sin(i * 1.7) * 5);
      }
    } else {
      for (let i = 0; i < 5; i++) {
        c.fillStyle = `rgba(0,0,0,${0.08 + rnd() * 0.2})`;
        c.fillRect(x + (i * w) / 5, y, w / 5 - 1.6, h);
        c.fillStyle = 'rgba(0,0,0,.5)';
        c.fillRect(x + (i * w) / 5 - 1, y, 1.6, h);
      }
      c.fillStyle = '#c9b27a';
      c.fillRect(x + w - 9, y + 78, 4, 9);
    }
  }
  function pane(c, x, y, w, h, wood) {
    c.fillStyle = '#cfc3aa';
    c.fillRect(x - 5, y - 5, w + 10, h + 10);
    c.fillStyle = '#211a16';
    c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(180,200,206,.16)';
    c.fillRect(x + 4, y + 6, w * 0.3, h - 12);
    for (let i = 1; i < 6; i++) {
      c.fillStyle = '#8b8a84';
      c.fillRect(x + (i * w) / 6, y, 1.8, h);
    }
    // 外へ開いた、よろい戸
    for (const s of [0, 1]) {
      const a = s ? x + w + 4 : x - 4 - w * 0.42;
      c.fillStyle = wood;
      c.fillRect(a, y - 3, w * 0.42, h + 6);
      c.fillStyle = 'rgba(0,0,0,.34)';
      for (let v = y + 3; v < y + h; v += 5) c.fillRect(a + 3, v, w * 0.42 - 6, 1.8);
    }
  }
  // 子どもが描いた、チョークのらくがき
  function chalk(c) {
    c.strokeStyle = 'rgba(244,240,226,.72)';
    c.fillStyle = 'rgba(244,240,226,.72)';
    c.lineWidth = 1.7;
    const tally = (x, y, n) => {
      for (let i = 0; i < n; i++) {
        const u = x + ((i / 5) | 0) * 25 + (i % 5) * 4.4;
        c.beginPath();
        if (i % 5 === 4) {
          c.moveTo(u - 20, y + 11);
          c.lineTo(u + 1, y + 1);
        } else {
          c.moveTo(u + rnd(), y);
          c.lineTo(u - 1 + rnd(), y + 12);
        }
        c.stroke();
      }
    };
    tally(150, 84, 13);
    tally(150, 104, 9);
    // 球をける人
    c.beginPath();
    c.arc(74, 92, 6, 0, TAU);
    c.moveTo(74, 98);
    c.lineTo(78, 121);
    c.lineTo(71, 142);
    c.moveTo(78, 121);
    c.lineTo(95, 109);
    c.moveTo(75, 105);
    c.lineTo(60, 113);
    c.moveTo(75, 105);
    c.lineTo(88, 98);
    c.stroke();
    c.beginPath();
    c.arc(107, 97, 7, 0, TAU);
    c.moveTo(101, 93);
    c.lineTo(113, 100);
    c.moveTo(101, 101);
    c.lineTo(112, 92);
    c.stroke();
    c.save();
    c.translate(146, 140);
    c.rotate(-0.07);
    c.font = '500 17px Kanit,"M PLUS 1",sans-serif';
    c.textAlign = 'left';
    c.fillText(SIGN, 0, 0, 118);
    c.restore();
  }

  // 0 モルタル、1 戸口、2 まど、3 レンガ、4 らくがきとはがれた壁、5 色をぬった壁のまど、6 あいた戸口、7 レンガと小さな穴
  const DRAW = [
    c => {
      mortar(c);
      bare(c, 226, 150, 15);
    },
    c => {
      mortar(c);
      door(c, 104, '#4d3a2c');
    },
    c => {
      mortar(c);
      pane(c, 106, 62, 78, 66, '#5b6f63');
    },
    c => bricks(c, 0, 0, W, H),
    c => {
      mortar(c, '#a0988a');
      bare(c, 30, 60, 21);
      chalk(c);
    },
    c => {
      mortar(c, '#8fb0a4', '92,104,92', '206,214,198');
      bare(c, 252, 172, 24);
      pane(c, 104, 60, 80, 68, '#8a4a38');
    },
    c => {
      mortar(c, '#a59a86');
      door(c, 96, '', true);
    },
    c => {
      bricks(c, 0, 0, W, H);
      for (let i = 0; i < 6; i++) {
        c.fillStyle = '#d6cbb4';
        c.fillRect(170 + (i % 3) * 17, 62 + ((i / 3) | 0) * 15, 15, 13);
        c.fillStyle = '#1c1613';
        c.fillRect(173 + (i % 3) * 17, 65 + ((i / 3) | 0) * 15, 9, 7);
      }
      c.fillStyle = 'rgba(150,142,128,.9)';
      c.fillRect(0, 176, W, 32);
    },
  ];

  // list = { x, z, ry, w: 絵1枚の幅, h, wall: [絵の番号…], deep: 奥行き, up: むねの高さ, low: 屋根の色を暗く }
  // ry の向き（正面）がコートを向く。x・z は正面の壁の左はし
  function houses(g, lite, K, day, list) {
    const q = lite ? 1 : 2,
      wallT = canvasTex(W * COLS * q, H * ROWS * q, c => {
        c.scale(q, q);
        DRAW.forEach((f, i) => {
          c.save();
          c.translate((i % COLS) * W, ((i / COLS) | 0) * H);
          c.beginPath();
          c.rect(0, 0, W, H);
          c.clip();
          f(c);
          // のきの影と、すその泥
          let v = c.createLinearGradient(0, 0, 0, 58);
          v.addColorStop(0, 'rgba(18,14,14,.66)');
          v.addColorStop(0.55, 'rgba(18,14,14,.34)');
          v.addColorStop(1, 'rgba(18,14,14,0)');
          c.fillStyle = v;
          c.fillRect(0, 0, W, 58);
          v = c.createLinearGradient(0, H - 44, 0, H);
          v.addColorStop(0, 'rgba(92,72,48,0)');
          v.addColorStop(1, 'rgba(84,64,42,.72)');
          c.fillStyle = v;
          c.fillRect(0, H - 44, W, 44);
          c.restore();
        });
      }),
      roofT = canvasTex(512, 256, (c, w, h) => {
        c.fillStyle = '#7d4a3a';
        c.fillRect(0, 0, w, h);
        // 何枚かだけ、色のちがう板
        for (const [x, y, l, css] of [
          [0.05, 0, 0.13, 'rgba(150,88,64,.32)'],
          [0.31, 0.5, 0.1, 'rgba(88,50,42,.36)'],
          [0.55, 0, 0.16, 'rgba(92,54,46,.26)'],
          [0.62, 0.5, 0.11, 'rgba(168,150,138,.24)'],
          [0.86, 0.5, 0.14, 'rgba(146,82,56,.3)'],
        ]) {
          c.fillStyle = css;
          c.fillRect(x * w, y * h, l * w, h / 2);
        }
        for (let i = 0; i < 130; i++) {
          const x = rnd() * w,
            y = rnd() * h,
            l = 12 + rnd() * 70,
            v = c.createLinearGradient(0, y, 0, y + l);
          v.addColorStop(0, `rgba(${any(['58,30,22', '176,104,70', '200,180,164'])},${0.12 + rnd() * 0.3})`);
          v.addColorStop(1, 'rgba(90,50,40,0)');
          c.fillStyle = v;
          c.fillRect(x, y, 2 + rnd() * 9, l);
        }
        for (let x = 0; x < w; x += 6.4) {
          const v = c.createLinearGradient(x, 0, x + 6.4, 0);
          v.addColorStop(0, 'rgba(0,0,0,.42)');
          v.addColorStop(0.5, 'rgba(255,235,220,.2)');
          v.addColorStop(1, 'rgba(0,0,0,.42)');
          c.fillStyle = v;
          c.fillRect(x, 0, 6.4, h);
        }
        c.fillStyle = 'rgba(20,10,8,.5)';
        c.fillRect(0, h / 2, w, 2.5);
        c.fillRect(0, 0, w, 2.5);
      });
    roofT.wrapS = roofT.wrapT = T3.RepeatWrapping;
    const walls = [],
      roofs = [],
      put = (p, l, x, z, ry) => {
        const o = new T3.Mesh(p, null);
        o.position.set(x, 0, z);
        o.rotation.y = ry;
        g.add(o);
        l.push(o);
      };
    for (const { x, z, ry, w, h, wall, deep, up } of list) {
      const L = w * wall.length,
        eave = 0.75;
      wall.forEach((i, n) => {
        const p = new T3.PlaneGeometry(w, h),
          a = p.attributes.uv;
        for (let j = 0; j < a.count; j++)
          a.setXY(
            j,
            (a.getX(j) * 0.998 + 0.001 + (i % COLS)) / COLS,
            1 - ((i / COLS) | 0) / ROWS - (1 - a.getY(j)) / ROWS
          );
        p.translate((n + 0.5) * w, h / 2, 0);
        put(p, walls, x, z, ry);
      });
      // 屋根：手前ののきから、奥のむねへ上がる
      const p = new T3.BufferGeometry(),
        s = 0.35,
        y0 = h - 0.1,
        run = Math.hypot(deep + eave, up - y0);
      p.setAttribute(
        'position',
        new T3.Float32BufferAttribute([-s, y0, eave, L + s, y0, eave, L + s, up, -deep, -s, up, -deep], 3)
      );
      p.setAttribute(
        'uv',
        new T3.Float32BufferAttribute([0, 0, L / 7, 0, L / 7, run / 2.6, 0, run / 2.6], 2)
      );
      p.setIndex([0, 1, 2, 0, 2, 3]);
      p.computeVertexNormals();
      put(p, roofs, x, z, ry);
      K.at(x, 0, z, ry);
      K.box(L + 2 * s, 0.13, 0.035, 0x4c3428, L / 2, y0 - 0.05, eave - 0.03);
      for (let a = 0.2; a < L; a += 0.95) K.box(0.06, 0.09, eave, 0x5a4030, a, y0 - 0.04, eave / 2);
      for (const a of [0, L]) {
        K.box(0.12, h, deep, 0x8f8778, a, h / 2, -deep / 2);
        K.tri([a, h, 0], [a, h, -deep], [a, up, -deep], 0x8f8778);
      }
    }
    walls[0].material = day(0xffffff, { map: wallT });
    roofs[0].material = day(0xffffff, { map: roofT, side: T3.DoubleSide });
    View.bake(g, walls);
    View.bake(g, roofs);
  }

  Object.assign(View.Street, { houses });
})();
