// ストリート：古い家の裏庭。人がいたから、その辺の物で網をはってやってみた、くらいの場所。審判も観客席もない。えらんだときに初めて作る
(() => {
  'use strict';
  const T3 = self.THREE;
  const View = self.TakrawView;
  if (!T3) return;
  const { V3, rnd, canvasTex } = View; // screen/world/parts.js
  const { palms } = View; // screen/world/palm.js
  const { folk } = View; // screen/world/folk.js
  const { makeDust } = View; // screen/world/dust.js
  const B = View.Street; // screen/world/street-ground.js・street-house.js・street-props.js

  // u = そこにいる人の動き（体育館の客席と同じもの：時刻、盛り上がり、手拍子）
  function makeStreet(root, lite, u) {
    const g = new T3.Group(),
      K = B.kit(); // まわりの物は、まとめて1回で描く
    root.add(g);

    // ---- うす曇りの、明るい空。遠くは木のしげみ ----
    const sky = canvasTex(1024, 512, (c, w, h) => {
      const v = c.createLinearGradient(0, 0, 0, h * 0.52);
      v.addColorStop(0, '#6f9fcb');
      v.addColorStop(0.5, '#a9c6dc');
      v.addColorStop(0.85, '#dfe6e6');
      v.addColorStop(1, '#f1ece0');
      c.fillStyle = v;
      c.fillRect(0, 0, w, h);
      // うすく広がった雲
      for (let i = 0; i < 90; i++) {
        const x = rnd() * w,
          y = h * (0.12 + rnd() * 0.34),
          r = 30 + rnd() * 80,
          css = rnd() < 0.3 ? '172,186,200' : '255,253,248',
          a = 0.1 + rnd() * 0.24;
        for (const o of [-w, 0, w]) {
          c.save();
          c.translate(x + o, y);
          c.scale(1, 0.3);
          const b = c.createRadialGradient(0, 0, 0, 0, 0, r);
          b.addColorStop(0, `rgba(${css},${a})`);
          b.addColorStop(1, `rgba(${css},0)`);
          c.fillStyle = b;
          c.fillRect(-r, -r, r * 2, r * 2);
          c.restore();
        }
      }
      // 遠くの木：下ほどこく、上はかすむ
      const top = x => 11 + 5 * Math.sin(x * 0.043) + 4 * Math.sin(x * 0.12 + 1) + 2 * Math.sin(x * 0.31);
      for (let i = 0; i < 2600; i++) {
        const x = rnd() * w,
          t = Math.sqrt(i / 2600),
          r = 1.6 + rnd() * 3.2,
          y = h * 0.508 - (1 - t) * top(x) * 1.25,
          k = rnd() * 22;
        c.fillStyle = `rgb(${104 - t * 26 + k},${124 - t * 22 + k},${104 - t * 40 + k * 0.6})`;
        for (const o of [-w, 0, w]) {
          c.beginPath();
          c.arc(x + o, y, r, 0, 7);
          c.fill();
        }
      }
    });
    const dome = new T3.Mesh(
      new T3.SphereGeometry(40, 32, 20),
      new T3.MeshBasicMaterial({ map: sky, side: T3.BackSide, depthWrite: false })
    );
    dome.userData.flat = true;
    dome.material.color.setScalar(1.35);
    dome.renderOrder = -5;
    dome.position.y = -1;
    g.add(dome);

    // ---- そこに居合わせた人：9人だけ。だらっと見ている ----
    const list = { chair: [], stand: [], stool: [], bike: [], edge: [], lie: [] },
      spots = [];
    // (tx, tz) の方を向く。s = 背の倍率、y = 座る所の高さ
    const put = (kind, x, z, tx, tz, s = 1, y = 0) => {
      list[kind].push([x, y, z, Math.atan2(tx - x, tz - z), true, 0, s]);
      if (!y) spots.push([x, z, kind === 'lie' ? 0.75 : 0.38, kind === 'stand' ? 1 : 0.7, 0.32]);
    };
    put('stool', 0.95, -5.55, 0.4, 0, 0.76); // 網のすぐ横の子ども
    put('chair', -4.95, -6.0, -3.4, -3.4); // 木箱で飲んでいる2人
    put('chair', -3.4, -6.05, -3.9, -3.6);
    put('stand', 6.7, -6.7, 4.6, -1, 1.02); // レンガの家の前
    // 正面の奥：竹の台に寝そべる人と、そのふちに腰かけた上半身はだかの人
    const bed = [9.7, 3.95, Math.atan2(-7.7, -1.6)],
      on = (x, z) => [
        bed[0] + x * Math.cos(bed[2]) + z * Math.sin(bed[2]),
        bed[1] - x * Math.sin(bed[2]) + z * Math.cos(bed[2]),
      ],
      rest = (kind, x, z, y) => {
        const [X, Z] = on(x, z);
        put(kind, X, Z, X + Math.sin(bed[2]), Z + Math.cos(bed[2]), 1, y);
      };
    spots.push([bed[0], bed[1], 0.95, 0.7, 0.4]);
    rest('lie', 0.32, -0.12, 0.43);
    rest('edge', -0.88, 0.24, 0);
    // 手前：ござに寝そべる人
    const mat = [4.7, 6.1, Math.atan2(-2, -6.1)];
    put('lie', mat[0], mat[1], mat[0] - 2, 0, 1.02, 0.02);
    spots.push([mat[0], mat[1], 0.8, 0.5, 0.3]);
    const bikes = [
      [9.95, -2.75, 0.1, 0x9a2c24],
      [10.05, -0.6, -0.12, 0x2b4a86],
      [10.15, 1.5, 0.2, 0x2c2d30],
      [-10.6, -4.6, 0.7, 0x3f7a66],
    ];
    put('bike', 9.95, -2.95, 2, -0.8, 1.02);
    put('bike', 10.05, -0.82, 2, 0.4, 0.96);

    // ---- 家と塀 ----
    const houses = [
      // 左：灰色の家と、つぎ足したレンガの部屋
      { x: -9.9, z: -7.15, ry: 0, w: 3.75, h: 2.8, wall: [0, 1, 4, 2], deep: 4.6, up: 4.5 },
      { x: 5.1, z: -7.65, ry: 0, w: 3.2, h: 2.4, wall: [7, 3], deep: 3.4, up: 3.4 },
      // 正面：バイクのとまっている家
      { x: 11.4, z: -6.3, ry: -Math.PI / 2, w: 3.6, h: 2.75, wall: [2, 6, 0, 5], deep: 4.6, up: 4.35 },
      // 道の向こう
      { x: 6.5, z: 19, ry: Math.PI, w: 3.6, h: 2.8, wall: [5, 1, 0], deep: 4, up: 4.2 },
      { x: -7.5, z: 20, ry: Math.PI, w: 3.4, h: 2.6, wall: [3, 6, 7], deep: 4, up: 4 },
    ];
    B.houses(g, lite, K, B.day, houses);
    B.fence(g, [
      [-14, -11.5, -14, 12.5, 2],
      [-14, -11.5, -10.2, -11.5, 2],
      [16.5, 9.6, 11.6, 9.6, 1.7],
    ]);

    // ---- 地面と線、拾った棒の支柱 ----
    const trees = [
      [-12.4, 8.4, 3.9, 5.6],
      [13.6, 12.6, 3.8, 5.8],
      [-12, -13, 3.8, 5.8],
      [2.2, 24, 4.4, 6.4],
    ];
    for (const [x, z] of bikes) spots.push([x, z, 0.8, 0.5, 0.42]);
    // 手前の道に落ちる影は、カメラのうしろにある木のもの
    const behind = [
      [3.2, 12.2, 2.7, 5],
      [-7, 12.9, 2.2, 5],
    ];
    B.ground(
      g,
      lite,
      spots,
      [...trees, ...behind],
      [
        [-9.9, -7.05, 5.1, -7.05],
        [5.1, -7.55, 11.5, -7.55],
        [11.3, -6.3, 11.3, 8.1],
        [-13.9, -11.5, -13.9, 12.5],
      ]
    );
    B.lines(g);
    const near = B.kit();
    B.posts(near);
    const posts = near.mesh(B.day(0xffffff, { vertexColors: true, side: T3.DoubleSide }, 0));
    posts.castShadow = posts.receiveShadow = true;
    g.add(posts);

    // ---- まわりの景色と、置いてある物 ----
    B.trees(g, lite, K, [
      ...trees,
      ...[
        [-9.5, 11.6, 1.2],
        [-4.2, 12.6, 1.5],
        [0.6, 12.2, 1.1],
        [6.6, 12.9, 1.6],
        [9.9, 11.4, 1.3],
        [14.6, 5.4, 1.5],
        [12.9, -8.7, 1.4],
        [-12.6, -6.9, 1.3],
      ].map(([x, z, r]) => [x, z, r, 0.35]),
    ]);
    for (const a of bikes) B.bike(K, ...a);
    B.table(K, -4.2, -5.95);
    B.bed(K, ...bed);
    B.mat(K, ...mat);
    B.dog(K, -6.9, -6.1, 0.5);
    B.hen(K, -8.1, -5.5, 2.4);
    B.hen(K, 8.6, 6.4, 0.7, 1, 0x5a3a26);
    for (const [x, z, a] of [
      [-7.6, -5.75, 2.1],
      [-7.75, -5.3, 3],
      [-7.35, -5.45, 0.4],
    ])
      B.hen(K, x, z, a, 0.42, 0xe8c25a);
    B.laundry(
      K,
      [7.6, 1.95, -6.9],
      [11.2, 2.0, -7.2],
      [
        [0, 0xe9e4d6, 0.42, 0.56],
        [2, 0x35517c, 0.36, 0.8],
        [1, 0xc9695a, 0.5, 0.72],
        [0, 0x6f9a86, 0.4, 0.54],
      ]
    );
    const { junk } = B;
    junk.drum(K, 4.6, -6.7);
    junk.pots(K, -1.3, -6.75, 4);
    junk.tyres(K, 10.85, 3.2, 3);
    junk.ladder(K, 2.7, -7.05, 0.12);
    junk.broom(K, -5.9, -7.08, 0);
    junk.sack(K, 3.55, -6.55, 0.3, 0x26282e);
    junk.sack(K, 10.8, -4.1, -1.4, 0x7a2f2a);
    junk.slippers(K, -2.6, -4.35, 0.4, 0x2a4f8a);
    junk.slippers(K, 2.1, 4.1, 2.5, 0xb8402c);
    junk.slippers(K, -6.2, 4.25, 1.2, 0x2e2e30);
    junk.slippers(K, 3.55, 5.75, 0.7, 0x3c3f46);
    junk.slippers(K, ...on(0.95, 0.78), 1.9, 0x4a3b30);
    junk.water(K, 2.55, 4.25);
    junk.water(K, -2.1, -4.45);
    junk.water(K, 7.7, -4.3, true);
    for (const [x, z, h] of [
      [9.9, -10.4, 3.3],
      [11.2, -11.4, 3.7],
      [3.2, -13, 3.4],
      [-13, 3.5, 2.9],
      [-13, 1.6, 2.5],
      [13.3, 8.6, 3],
      [14.4, 7.7, 3.4],
    ])
      B.banana(K, x, z, h);
    B.weeds(K, [
      [-9.8, -6.95, 5, -6.95, lite ? 40 : 70],
      [5.2, -7.4, 11, -7.4, lite ? 20 : 34],
      [11.2, -6.2, 11.2, 8, lite ? 40 : 64],
      [-9.4, -4.95, 9.3, -4.95, lite ? 30 : 50],
      [-9.4, 4.85, 9.3, 4.85, lite ? 34 : 60],
      [9.4, -4.8, 9.4, 4.6, lite ? 14 : 26],
    ]);
    // 手前の道ばたの草と石
    for (let i = 0; i < 9; i++) {
      const x = -8 + i * 2.1 + rnd(),
        z = 6 + rnd() * 2.6;
      B.weeds(K, [[x - 0.35, z, x + 0.35, z + 0.2, lite ? 6 : 10]]);
      K.at(0, 0, 0);
      B.rock(K, 0.05 + rnd() * 0.07, x + 0.5 + rnd(), 0.03, z - 0.3);
    }
    B.antenna(K, 3.05, -6.75, 7.4);
    palms(g, lite, B.day, [
      [13.4, -9.3, 8.4],
      [17.8, -4.6, 9.8],
      [18.6, 5.6, 9.2],
      [7.4, -13.4, 8.8],
      [-3.4, -14.6, 9.6],
      [-15.6, -4.4, 8.6],
      [-5, 24.5, 9.4],
      [10.5, 25, 9],
    ]);

    // ---- 電線：たるんだ数本だけ ----
    const wire = [];
    const line = (a, b, sag, n = 12) => {
      let q = null;
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          p = V3(...a).lerp(V3(...b), t);
        p.y -= sag * 4 * t * (1 - t);
        if (q) wire.push(q.x, q.y, q.z, p.x, p.y, p.z);
        q = p;
      }
    };
    for (const [x, z] of [
      [15.6, -7.6],
      [15.4, 9.2],
      [-13.6, -8.4],
    ]) {
      K.at(x, 0, z);
      K.can(0.13, 0.1, 7, 8, 0x9a9384, 0, 3.5, 0);
      K.box(0.09, 0.09, 1.3, 0x6e6a60, 0, 6.6, 0, 0, x < 0 ? 0.6 : 0);
    }
    for (const o of [-0.5, 0.5]) line([15.6, 6.65, -7.6 + o], [15.4, 6.65, 9.2 + o], 0.6);
    line([-13.6, 6.6, -8.4], [15.6, 6.6, -7.6], 1.1, 20);
    line([15.6, 6.5, -7.6], [11.6, 2.9, -3.4], 0.3);
    line([3.4, 6.2, -6.7], [-3.5, 2.9, -7], 0.35);
    const w = new T3.BufferGeometry();
    w.setAttribute('position', new T3.Float32BufferAttribute(wire, 3));
    g.add(new T3.LineSegments(w, new T3.LineBasicMaterial({ color: 0x2a282b })));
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
      true
    );
    return { group: g, dust: makeDust(g, u, B.onSlab), firm: B.onSlab };
  }

  Object.assign(View, { makeStreet });
})();
