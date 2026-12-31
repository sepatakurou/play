// ストリート：土のコート。店のならぶ裏通りで、近所の人が飲みながら見ている。審判はいない。えらんだときに初めて作る
(() => {
  'use strict';
  const T3 = self.THREE;
  const View = self.TakrawView;
  if (!T3) return;
  const { V3, rnd, canvasTex } = View; // screen/world/parts.js
  const { palms } = View; // screen/world/palm.js
  const { folk } = View; // screen/world/folk.js
  const { makeDust } = View; // screen/world/dust.js
  const B = View.Street; // screen/world/street-props.js

  const any = l => l[(rnd() * l.length) | 0];

  // u = 見物人の動き（体育館の客席と同じもの：時刻、盛り上がり、手拍子）
  function makeStreet(root, lite, u) {
    const g = new T3.Group(),
      K = B.kit(); // まわりの物は、まとめて1回で描く
    root.add(g);
    const flat = o => {
      o.userData.flat = true;
      return o;
    };

    // ---- 昼さがりの空 ----
    const sky = canvasTex(1024, 512, (c, w, h) => {
      const v = c.createLinearGradient(0, 0, 0, h * 0.54);
      v.addColorStop(0, '#2f78c4');
      v.addColorStop(0.55, '#7db4e0');
      v.addColorStop(0.86, '#d3e4e6');
      v.addColorStop(1, '#fbe6c2');
      c.fillStyle = v;
      c.fillRect(0, 0, w, h);
      // もくもくした雲：下が影、上が日なた
      for (let i = 0; i < 11; i++) {
        const x = (i / 11) * w + rnd() * 50,
          y = h * (0.26 + rnd() * 0.16),
          s = 16 + rnd() * 24;
        for (const [dy, css, a] of [
          [0.28, '176,190,206', 0.5],
          [0, '255,252,244', 0.62],
        ])
          for (let k = 0; k < 13; k++) {
            const q = (k / 12) * 2 - 1,
              r = s * (0.55 + rnd() * 0.5) * (1.15 - q * q * 0.8),
              cx = x + q * s * 2.6,
              cy = y - (1 - q * q) * s * 0.7 * rnd() + dy * s;
            for (const o of [-w, 0, w]) {
              const b = c.createRadialGradient(cx + o, cy, 0, cx + o, cy, r);
              b.addColorStop(0, `rgba(${css},${a})`);
              b.addColorStop(0.5, `rgba(${css},${a * 0.55})`);
              b.addColorStop(1, `rgba(${css},0)`);
              c.fillStyle = b;
              c.fillRect(cx + o - r, cy - r, r * 2, r * 2);
            }
          }
      }
    });
    const dome = flat(
      new T3.Mesh(
        new T3.SphereGeometry(40, 32, 20),
        new T3.MeshBasicMaterial({ map: sky, side: T3.BackSide, depthWrite: false })
      )
    );
    dome.material.color.setScalar(1.35);
    dome.renderOrder = -5;
    dome.position.y = -1;
    g.add(dome);

    // ---- 見物人の場所：机をかこむ人、うしろの立ち見、ござの人 ----
    const list = { chair: [], stand: [], mat: [] },
      spots = [];
    // no = いっしょに描くかたまり（向こう側・正面・手前側・うしろ）
    const put = (kind, x, z, tx, tz, no) => {
      list[kind].push([x, 0, z, Math.atan2(tx - x, tz - z), true, no, kind === 'stand' ? 1.02 : 1]);
      spots.push([x, z, kind === 'mat' ? 0.5 : 0.36, kind === 'stand' ? 1 : 0.7, 0.3]);
    };
    // 机：コートの側をあけて、うしろと横にすわる。out = コートから外への向き
    const table = (x, z, out, n, no) => {
      B.table(K, x, z);
      spots.push([x, z, 0.5, 0.45, 0.3]);
      for (let i = 0; i < n; i++) {
        const a = out + (n > 1 ? (i / (n - 1) - 0.5) * 2.7 : 0) + (rnd() - 0.5) * 0.2,
          r = 0.82 + rnd() * 0.12,
          px = x + Math.cos(a) * r,
          pz = z + Math.sin(a) * r;
        // 半分はとなりの人の方へ少し向く
        const k = rnd() < 0.4 ? 0.72 : 0.12;
        put('chair', px, pz, x * k, z * k, no);
      }
    };
    const FAR = -Math.PI / 2,
      NEAR = Math.PI / 2;
    for (const [x, z, n] of [
      [-8.3, -6.8, 4],
      [-4.9, -6.7, 4],
      [-0.9, -7.0, 5],
      [2.9, -6.7, 4],
      [6.5, -6.8, 4],
    ])
      table(x, z, FAR, lite ? n - 1 : n, x < 0 ? 0 : 1);
    for (const [x, z, n] of [
      [10.5, -5.0, 4],
      [10.3, -2.2, 4],
      [10.5, 0.7, 5],
      [10.3, 3.6, 4],
      [10.9, 6.6, 3],
    ])
      table(x, z, 0, lite ? n - 1 : n, 2);
    for (const [x, z, n] of [
      [-6.4, 7.3, 3],
      [-1.8, 7.5, 4],
      [3.6, 7.3, 4],
      [7.9, 7.4, 3],
    ])
      table(x, z, NEAR, lite ? n - 1 : n, 3);
    for (const [x0, x1, z, n, no] of [
      [-10, -0.5, -8.5, lite ? 9 : 15, 0],
      [0.5, 9, -8.5, lite ? 9 : 15, 1],
      [-10.5, -4, 8.9, lite ? 5 : 8, 3],
      [-3, 9.6, 8.9, lite ? 9 : 15, 3],
    ])
      for (let i = 0; i < n; i++) {
        const x = x0 + ((i + 0.5 + (rnd() - 0.5) * 0.7) / n) * (x1 - x0);
        put('stand', x, z + (rnd() - 0.5) * 0.9, x * 0.5, 0, no);
      }
    for (let i = 0, n = lite ? 15 : 24; i < n; i++) {
      const z = -6.4 + ((i + 0.5 + (rnd() - 0.5) * 0.7) / n) * 14;
      put('stand', 12.3 + (rnd() - 0.5) * 1.3, z, 0, z * 0.3, 2);
    }
    for (const z of [-6.5, -5.4, -4.6, 4.6, 5.4, 6.6]) put('stand', -12.8, z, 0, z * 0.3, 4);
    // ござ
    for (const [x, z, n, ry] of [
      [-2.95, -5.75, 3, 0.06],
      [4.75, -5.7, 3, -0.05],
      [0.9, 6.35, 3, 0.04],
      [-9.2, 5.9, 2, -0.3],
    ]) {
      K.at(x, 0, z, ry);
      K.box(2.1, 0.012, 1.05, 0xc9a24a, 0, 0.008, 0);
      for (const q of [-0.36, -0.12, 0.12, 0.36])
        K.box(2.1, 0.014, 0.05, any([0xb8402c, 0x2f7a5a]), 0, 0.009, q);
      for (let i = 0; i < n; i++)
        put('mat', x + (i - (n - 1) / 2) * 0.66, z + Math.sign(z) * 0.16, x * 0.4, 0, z < 0 ? 0 : 3);
      K.at(x, 0, z, ry);
      B.bottle(K, 0.3, 0.015, Math.sign(-z) * 0.3);
      B.bottle(K, -0.36, 0.015, Math.sign(-z) * 0.26);
    }

    // ---- 地面と、コートの線・支柱 ----
    const trees = [
      [-14.2, 9.6, 4.2, 6.2],
      [14.6, -9.4, 4.4, 6.6],
      [-15, -10.6, 3.8, 6],
      [13.8, 11, 3.8, 6],
    ];
    const stalls = [
      [15.2, -3.4, -Math.PI / 2 + 0.12, 0xd8402c],
      [15.4, 3.6, -Math.PI / 2 - 0.1, 0x2f7fb0],
      [-5.6, -10.6, 0.05, 0xe0a82c],
      [4.6, -10.8, -0.04, 0x3a8a5a],
      [6.4, 11.2, Math.PI, 0x2f7fb0],
    ];
    const bikes = [
      [10.6, 8.6, -2.1, 0xc8281c],
      [11.6, 8.9, -2.2, 0x2a4f9a],
      [12.6, 9.1, -2.0, 0x26262a],
      [10.4, -7.6, -0.9, 0x3a8a6a],
      [11.4, -7.9, -1.0, 0xd8d4c8],
      [-11.8, -7.6, 0.8, 0x26262a],
      [-12.6, -6.9, 0.9, 0xd87a2a],
    ];
    for (const [x, z] of stalls) spots.push([x, z, 1.5, 1.4, 0.42], [x, z, 1.7, 2.6, 0.3]);
    for (const [x, z] of bikes) spots.push([x, z, 0.8, 0.5, 0.4]);
    B.ground(g, lite, spots, trees);
    B.lines(g);
    const near = B.kit();
    B.posts(near);
    const posts = near.mesh(B.day(0xffffff, { vertexColors: true }, 0));
    posts.castShadow = posts.receiveShadow = true;
    g.add(posts);

    // ---- まわりの景色 ----
    B.trees(g, lite, K, trees);
    for (const a of stalls) {
      B.cart(K, ...a);
      K.at(a[0], 0, a[1]);
      B.parasol(K, 1.75, 2.75, a[3], 0xf4ecd8);
    }
    for (const a of bikes) B.bike(K, ...a);
    B.dog(K, 8.9, 5.2, -2.3);
    B.fence(g, [
      [-17, -12.2, 9.6, -12.2, 2.1],
      [17, 12.6, -17, 12.6, 2.1],
      [-17, 12.6, -17, -12.2, 2.1],
    ]);
    const shops = [];
    for (let i = 0; i < 6; i++)
      shops.push([19.4, -15 + i * 5.6, -Math.PI / 2, 5.5, 6.3 + (i % 3) * 0.5, i % 5]);
    for (let i = 0; i < 6; i++)
      shops.push([-16 + i * 5.8, -16.4, 0, 5.6, 6.1 + ((i * 2) % 3) * 0.6, (i + 2) % 5]);
    for (let i = 0; i < 5; i++)
      shops.push([13 - i * 6.4, 17.4, Math.PI, 5.6, 5.8 + (i % 2) * 0.8, (i + 1) % 5]);
    for (let i = 0; i < 4; i++)
      shops.push([-21.5, -9 + i * 6.4, Math.PI / 2, 5.6, 5.8 + (i % 2) * 0.7, (i + 3) % 5]);
    B.shops(g, lite, K, shops);
    palms(g, lite, B.day, [
      [23, -8, 10.5],
      [24, 3, 11.5],
      [22.5, 11, 9.8],
      [-1, -20.5, 10.8],
      [9, -21, 11.4],
      [-12.5, -20, 10.2],
    ]);
    B.cloths(g, [
      [1.2, 1.75, -12.08, 0, 7.4],
      [17.4, 3.3, 0.1, -Math.PI / 2, 6.6],
    ]);
    const screen = B.chalk(g, K, 1.55, -5.35, 0.12);

    // ---- 電柱と電線、三角の旗 ----
    const wire = [];
    const line = (a, b, sag, n = 10) => {
      let q = null;
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          p = V3(...a).lerp(V3(...b), t);
        p.y -= sag * 4 * t * (1 - t);
        if (q) wire.push(q.x, q.y, q.z, p.x, p.y, p.z);
        q = p;
      }
    };
    const poles = [
      [17, -14.4],
      [17, -5.4],
      [17, 6.4],
      [17, 14],
      [6.6, -13.2],
      [-7.4, -13.2],
    ];
    for (const [x, z] of poles) {
      K.at(x, 0, z);
      K.can(0.15, 0.11, 8, 8, 0xa39c8c, 0, 4, 0);
      for (const y of [7.5, 6.9]) K.box(0.1, 0.1, 1.7, 0x6e6a60, 0, y, 0, 0, x === 17 ? 0 : Math.PI / 2);
      K.can(0.2, 0.2, 0.55, 9, 0x8c9194, 0.24, 6.3, 0.1);
      // まるめた余りの電線
      for (let i = 0; i < 3; i++)
        K.add(
          new T3.TorusGeometry(0.24 + i * 0.05, 0.02, 4, 14),
          0x1c1c20,
          0.05,
          5.7 - i * 0.16,
          0.16,
          0,
          1.2 + i * 0.3
        );
    }
    const span = (a, b, side) => {
      for (let i = 0; i < (lite ? 6 : 9); i++) {
        const y = 7.55 - i * 0.24,
          o = ((i % 4) - 1.5) * 0.45,
          at = p => (side ? [p[0] + o, y, p[1]] : [p[0], y, p[1] + o]);
        line(at(a), at(b), 0.25 + rnd() * 0.75);
      }
    };
    span(poles[0], poles[1], true);
    span(poles[1], poles[2], true);
    span(poles[2], poles[3], true);
    span(poles[4], poles[0], false);
    span(poles[5], poles[4], false);
    for (const [a, b] of [
      [
        [17, 7.2, -5.4],
        [19.4, 5.2, -9],
      ],
      [
        [17, 7.2, 6.4],
        [19.4, 5, 3],
      ],
      [
        [6.6, 7, -13.2],
        [3, 4.8, -16.4],
      ],
      [
        [-7.4, 7, -13.2],
        [-11, 4.9, -16.4],
      ],
    ])
      line(a, b, 0.4);
    // 旗：道をまたいで、色とりどり
    const FLAG = [0xd8402c, 0xf4c23a, 0x2f7fc0, 0x3f9a5c, 0xf4f0e4, 0xe0703a];
    const flags = (a, b, sag) => {
      const L = V3(...a).distanceTo(V3(...b)),
        n = Math.round(L / 0.42);
      line(a, b, sag, 22);
      const at = t => {
        const p = V3(...a).lerp(V3(...b), t);
        p.y -= sag * 4 * t * (1 - t);
        return p;
      };
      K.at(0, 0, 0);
      for (let i = 0; i < n; i++) {
        const p = at((i + 0.12) / n),
          q = at((i + 0.88) / n),
          w = (rnd() - 0.5) * 0.16;
        K.tri(
          p.toArray(),
          [(p.x + q.x) / 2 + w, (p.y + q.y) / 2 - 0.36, (p.z + q.z) / 2 + w],
          q.toArray(),
          FLAG[i % FLAG.length]
        );
      }
    };
    flags([-17, 5.2, -12.2], [-5, 5.6, -13.2], 0.8);
    flags([-7.4, 5.7, -13.2], [6.6, 5.7, -13.2], 0.9);
    flags([6.6, 5.7, -13.2], [17, 5.6, -5.4], 0.9);
    flags([17, 5.8, -5.4], [17, 5.8, 6.4], 0.9);
    flags([17, 5.6, 6.4], [13.8, 5.4, 11], 0.4);
    const w = new T3.BufferGeometry();
    w.setAttribute('position', new T3.Float32BufferAttribute(wire, 3));
    g.add(new T3.LineSegments(w, new T3.LineBasicMaterial({ color: 0x1d1c20 })));
    g.add(K.mesh(B.day(0xffffff, { vertexColors: true, side: T3.DoubleSide })));

    // ---- 人と、土ぼこり ----
    folk(
      g,
      k => {
        const m = B.day(0xffffff);
        m.customProgramCacheKey = () => 'folk-' + k;
        return m;
      },
      u,
      list,
      !lite
    );
    return { group: g, screen, dust: makeDust(g, u) };
  }

  Object.assign(View, { makeStreet });
})();
