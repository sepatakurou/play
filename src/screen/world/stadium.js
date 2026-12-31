// 夜のスタジアム：青いコート、暗い客席に走る青と紫の光、光る看板、得点の出る大きな画面、照明の塔、ヤシの木の影。えらんだときに初めて作る
(() => {
  'use strict';
  const T3 = self.THREE;
  const View = self.TakrawView;
  if (!T3) return;
  const { V3, rnd, SIGN, canvasTex, led } = View; // screen/world/parts.js
  const { bake, seated } = View; // screen/world/crowd.js
  const { makeCourt } = View; // screen/world/court.js
  const { makeScreen } = View; // screen/world/big-screen.js
  const { makeShow } = View; // screen/world/light-show.js

  // 客席に走る光の色（赤・緑・青の強さ）。base = いつも当たっている青い光、a・b = ゆっくり横切る水色と紫
  const HUE = { base: 'vec3( .3, .34, .98 )', a: 'vec3( .1, 1.5, 2.2 )', b: 'vec3( 2., .3, 2.1 )' };
  // 横のコートの外に見える、照明の塔の場所
  const MAST = [
    [17.5, -13.5],
    [17.5, 13.5],
    [-17.5, -13.5],
    [-17.5, 13.5],
  ];

  // u = 客席の動き（体育館と同じもの：時刻、盛り上がり、手拍子）
  function makeStadium(root, lite, u) {
    const Look = self.TakrawLook,
      g = new T3.Group();
    root.add(g);
    // 遠くの物：上からの白い光は弱め、かわりに色の光を当てる
    const far = (c, o = {}) => {
      const m = new T3.MeshLambertMaterial({ color: c, ...o });
      m.onBeforeCompile = s => {
        s.uniforms.uT = u.t;
        s.uniforms.uC = u.c;
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uT, uC; varying vec3 vHue;')
          .replace(
            '#include <project_vertex>',
            `#include <project_vertex>\n{ vec4 hp = vec4( transformed, 1. );\n#ifdef USE_INSTANCING\nhp = instanceMatrix * hp;\n#endif\nhp = modelMatrix * hp; float ha = pow( .5 + .5 * sin( hp.x * .31 + hp.z * .22 + uT * .55 ), 9. ), hb = pow( .5 + .5 * sin( hp.x * .26 - hp.z * .27 - uT * .4 + 2. ), 9. ); vHue = ${HUE.base} + ( 1. + uC ) * ( ha * ${HUE.a} + hb * ${HUE.b} ); }`
          );
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vHue;')
          .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nirradiance += vHue;')
          .replace(
            '#include <lights_fragment_end>',
            '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= .42;'
          );
      };
      m.customProgramCacheKey = () => 'night';
      return Look.farMat(m);
    };
    const flat = o => {
      o.userData.flat = true;
      return o;
    };

    // ---- 夜空：星と、町の明かり ----
    const sky = canvasTex(lite ? 2048 : 4096, 1024, (c, w, h) => {
      const v = c.createLinearGradient(0, 0, 0, h * 0.54);
      v.addColorStop(0, '#02040f');
      v.addColorStop(0.55, '#070d2c');
      v.addColorStop(0.86, '#1a1c56');
      v.addColorStop(1, '#43308a');
      c.fillStyle = v;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 420; i++) {
        c.fillStyle = `rgba(${205 + rnd() * 50},${220 + rnd() * 35},255,${0.12 + rnd() ** 2 * 0.6})`;
        c.fillRect(rnd() * w, rnd() * h * 0.44, w / 2048, 1);
      }
      // 遠くの建物の影と、窓の明かり
      for (let x = 0; x < w;) {
        const b = (9 + rnd() * 24) * (w / 1024),
          t = 10 + rnd() ** 2 * 52,
          y = h * 0.508 - t;
        c.fillStyle = '#070a22';
        c.fillRect(x, y, b, h * 0.2);
        for (let i = 0; i < (t * b * 0.016 * 1024) / w; i++) {
          c.fillStyle = rnd() < 0.7 ? 'rgba(255,206,120,.75)' : 'rgba(150,205,255,.7)';
          c.fillRect(x + 1 + rnd() * (b - 3), y + 2 + rnd() * t, w / 1024, 2);
        }
        x += b + rnd() * 5;
      }
    });
    const dome = flat(
      new T3.Mesh(
        new T3.SphereGeometry(40, 32, 20),
        led(new T3.MeshBasicMaterial({ map: sky, side: T3.BackSide, depthWrite: false }), 1)
      )
    );
    dome.renderOrder = -5;
    dome.position.y = -1;
    g.add(dome);

    // ---- コートと、まわりの床 ----
    makeCourt(g, lite, { out: 0x0f2558, inner: 0x2173b3, shine: 0.75 }, plane => {
      const t = canvasTex(512, 512, (c, w) => {
        c.fillStyle = '#2b3150';
        c.fillRect(0, 0, w, w);
        for (let i = 0; i < 7000; i++) {
          c.fillStyle = rnd() < 0.5 ? `rgba(8,10,26,${rnd() * 0.3})` : `rgba(150,170,230,${rnd() * 0.12})`;
          c.fillRect(rnd() * w, rnd() * w, 1 + rnd() * 2, 1 + rnd() * 2);
        }
      });
      t.wrapS = t.wrapT = T3.RepeatWrapping;
      const lay = (x, z, m, y) => {
        m.map = t.clone();
        m.map.repeat.set(x / 2.5, z / 2.5);
        plane(-x, x, -z, z, m, y);
      };
      // PC では、看板の外を分けて、客席といっしょに少しぼかす
      if (lite) return lay(24, 24, Look.floorLite(new T3.MeshLambertMaterial(), 0.5), -0.012);
      lay(24, 24, far(0xffffff), -0.03);
      const m = new T3.MeshStandardMaterial({ roughness: 0.5, envMapIntensity: 0.3 });
      lay(10.9, 6.7, Look.floorMat(m, 0.6, 2), -0.012);
    });

    // ---- 客席 ----
    const deck = far(0x4a5170),
      iron = far(0x8b95b8),
      steps = [],
      irons = [],
      ppl = [];
    const box = (o, l, m, w, h, d, x, y, z) => {
      const b = new T3.Mesh(new T3.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z);
      o.add(b);
      l.push(b);
      return b;
    };
    let no = 0;
    const stand = (cx, cz, len, ry, rows) => {
      const o = new T3.Group();
      o.position.set(cx, 0, cz);
      o.rotation.y = ry;
      g.add(o);
      for (let i = 0; i < rows; i++)
        box(o, steps, deck, len, 0.55 + i * 0.42, 0.82, 0, (0.55 + i * 0.42) / 2, -i * 0.82);
      box(o, irons, iron, len, 0.05, 0.05, 0, 1.36, 0.4);
      for (let k = 0; k <= len; k += 2) box(o, irons, iron, 0.04, 0.85, 0.04, -len / 2 + k, 0.95, 0.4);
      o.updateMatrixWorld();
      const n = Math.floor(len / 0.56 - 1),
        s0 = no;
      no += 4;
      for (let i = 0; i < rows; i++)
        for (let k = 0; k < n; k++) {
          const q = V3(-len / 2 + 0.5 + k * 0.56, 0.55 + i * 0.42, -i * 0.82 - 0.08).applyMatrix4(
            o.matrixWorld
          );
          ppl.push([q.x, q.y, q.z, ry, rnd() < 0.92, s0 + ((((k / n) * 4) | 0) % 4)]);
        }
      return o;
    };
    // 客席のうしろの上を、光る帯がぐるりと回る
    const ribs = [],
      ribT = canvasTex(2048, 64, (c, w, h) => {
        const v = c.createLinearGradient(0, 0, w, 0);
        ['#1431c9', '#6a1fd0', '#0a8fd8', '#1431c9'].forEach((k, i) => v.addColorStop(i / 3, k));
        c.fillStyle = v;
        c.fillRect(0, 0, w, h);
        c.font = 'italic 800 42px Kanit,"M PLUS 1",sans-serif';
        c.textBaseline = 'middle';
        c.textAlign = 'center';
        c.fillStyle = '#fff';
        for (let i = 0; i < 6; i++) c.fillText(SIGN, ((i + 0.5) * w) / 6, h * 0.55, 300);
      });
    ribT.wrapS = T3.RepeatWrapping;
    ribT.offset = u.rib.offset; // 体育館の帯と同じ速さで流れる
    const rib = led(new T3.MeshBasicMaterial({ map: ribT }), 0.95);
    const crown = (o, len, rows) => {
      const y = 0.55 + rows * 0.42,
        z = -rows * 0.82 + 0.3;
      box(o, steps, deck, len, y + 1.5, 0.16, 0, (y + 1.5) / 2, z - 0.1);
      const b = new T3.Mesh(new T3.PlaneGeometry(len, 0.56), rib),
        p = b.geometry.attributes.uv;
      for (let i = 0; i < p.count; i++) p.setX(i, (p.getX(i) * len) / 20);
      b.position.set(0, y + 1.2, z);
      o.add(b);
      ribs.push(b);
    };
    const R = lite ? 5 : 7;
    for (const [x, z, len, ry, rows] of [
      [0, -8.6, 24, 0, R],
      [13, -5.9, 5, -Math.PI / 2, R],
      [13, 5.9, 5, -Math.PI / 2, R],
      [0, 8.6, 24, Math.PI, R],
      [-13, 0, 15, Math.PI / 2, R - 2],
    ])
      crown(stand(x, z, len, ry, rows), len, rows);
    const cm = far(0xffffff);
    cm.customProgramCacheKey = () => 'crowd-night';
    seated(g, cm, ppl, u, !lite);

    // ---- 光る看板 ----
    const ad = canvasTex(1024, 128, (c, w, h) => {
        const v = c.createLinearGradient(0, 0, w, 0);
        v.addColorStop(0, '#0a0e2e');
        v.addColorStop(0.5, '#171a52');
        v.addColorStop(1, '#0a0e2e');
        c.fillStyle = v;
        c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(41,160,246,.75)';
        for (const [x, d] of [
          [0, 1],
          [w, -1],
        ])
          for (let i = 0; i < 4; i++) {
            c.beginPath();
            c.moveTo(x + d * i * 44, h);
            c.lineTo(x + d * (i * 44 + 50), 0);
            c.lineTo(x + d * (i * 44 + 68), 0);
            c.lineTo(x + d * (i * 44 + 18), h);
            c.fill();
          }
        c.fillStyle = '#ffc21a';
        c.fillRect(0, h - 9, w, 9);
        c.fillStyle = '#fff';
        c.font = 'italic 800 78px Kanit,"M PLUS 1",sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(SIGN, w / 2, h / 2 + 2, w * 0.62);
      }),
      am = led(new T3.MeshBasicMaterial({ map: ad }), 0.92),
      signs = [];
    const sign = (x, z, ry) => {
      const o = new T3.Mesh(new T3.PlaneGeometry(5.7, 0.72), am);
      o.position.set(x, 0.37, z);
      o.rotation.y = ry;
      g.add(o);
      signs.push(o);
    };
    for (const i of [-1, 0, 1]) {
      sign(i * 5.8, -6.6, 0);
      sign(i * 5.8, 6.6, Math.PI);
    }
    for (const i of [-1, 0]) {
      sign(10.8, i * 5.8 + 2.9, -Math.PI / 2);
      sign(-10.8, i * 5.8 + 2.9, Math.PI / 2);
    }

    // ---- 照明の塔 ----
    const lamps = [];
    for (const [x, z] of MAST) {
      box(g, irons, iron, 0.34, 11, 0.34, x, 5.5, z);
      const a = Math.atan2(-x, -z),
        r = V3(Math.cos(a), 0, -Math.sin(a));
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 3; j++)
          lamps.push([x + r.x * (i - 2) * 0.62, 10.6 + j * 0.62, z + r.z * (i - 2) * 0.62, a]);
      const back = box(g, irons, iron, 3.3, 2.1, 0.12, x - Math.sin(a) * 0.2, 11.2, z - Math.cos(a) * 0.2);
      back.rotation.y = a;
    }

    // ---- 相手のコートのうしろ：大きな画面と、青く光る骨組み ----
    const X = 12.9,
      T = { w: 3.2, y: 5.3 },
      bars = [],
      blue = led(new T3.MeshBasicMaterial({}), 1);
    blue.color.setRGB(0.05, 0.14, 0.85);
    const bar = (a, b, r = 0.045) => {
      const d = b.clone().sub(a),
        o = new T3.Mesh(new T3.BoxGeometry(r, d.length(), r), blue);
      o.position.copy(a).addScaledVector(d, 0.5);
      o.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
      g.add(o);
      bars.push(o);
    };
    // a から b まで：4本の柱と、ななめの棒
    const truss = (a, b, side, n) => {
      const q = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([i, j]) => V3(i * 0.24, 0, 0).addScaledVector(side, j * 0.24));
      for (const o of q) bar(a.clone().add(o), b.clone().add(o));
      for (let i = 0; i < n; i++)
        for (const k of [0, 1, 2, 3]) {
          const e = q[k],
            f = q[(k + 1) % 4];
          bar(
            a
              .clone()
              .lerp(b, i / n)
              .add(i & 1 ? e : f),
            a
              .clone()
              .lerp(b, (i + 1) / n)
              .add(i & 1 ? f : e),
            0.028
          );
        }
    };
    for (const s of [-1, 1]) truss(V3(X, 0, s * T.w), V3(X, T.y, s * T.w), V3(0, 0, 1), 9);
    truss(V3(X, T.y, -T.w), V3(X, T.y, T.w), V3(0, 1, 0), 11);
    const screen = makeScreen(g, [X - 0.1, 2.2, 0], [5.7, 2.6]);

    // ---- ヤシの木の影 ----
    const leafT = canvasTex(64, 256, (c, w, h) => {
        c.clearRect(0, 0, w, h);
        c.strokeStyle = '#5c8a6c';
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(w / 2, 0);
        c.lineTo(w / 2, h);
        c.stroke();
        for (let y = 4; y < h - 6; y += 8) {
          const l = w * 0.5 * Math.min(1, (h - y) / 60) * Math.min(1, 0.45 + (h - y) / h);
          c.strokeStyle = y % 16 ? '#4a7a64' : '#3a6450';
          c.lineWidth = 5.5;
          for (const s of [-1, 1]) {
            c.beginPath();
            c.moveTo(w / 2, h - y);
            c.lineTo(w / 2 + s * l, h - y - 14);
            c.stroke();
          }
        }
      }),
      leafM = far(0xffffff, { map: leafT, alphaTest: 0.4, side: T3.DoubleSide }),
      barkM = far(0x6b5a5a),
      leaves = [],
      barks = [];
    const palm = (x, z, h) => {
      const lean = (rnd() - 0.5) * 0.9,
        dir = rnd() * 7;
      let p = V3(x, 0, z);
      for (let i = 0; i < 4; i++) {
        const q = V3(
            x + Math.cos(dir) * lean * ((i + 1) / 4) ** 2,
            (h * (i + 1)) / 4,
            z + Math.sin(dir) * lean * ((i + 1) / 4) ** 2
          ),
          d = q.clone().sub(p),
          o = new T3.Mesh(
            new T3.CylinderGeometry(0.15 - i * 0.02, 0.18 - i * 0.02, d.length(), 6, 1, true),
            barkM
          );
        o.position.copy(p).addScaledVector(d, 0.5);
        o.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
        g.add(o);
        barks.push(o);
        p = q;
      }
      const n = lite ? 9 : 13;
      for (let i = 0; i < n; i++) {
        const l = 2.5 + rnd() * 0.9,
          G = new T3.PlaneGeometry(1.15, l, 1, 4),
          a = G.attributes.position,
          up = 0.2 + rnd() * 0.75;
        for (let k = 0; k < a.count; k++) {
          const t = a.getY(k) / l + 0.5,
            w = a.getX(k);
          a.setXYZ(k, w, up * l * t - l * 0.85 * t * t - Math.abs(w) * 0.25, l * t * (1 - 0.18 * t));
        }
        G.computeVertexNormals();
        const o = new T3.Mesh(G, leafM);
        o.position.copy(p);
        o.rotation.y = (i / n) * 6.283 + rnd() * 0.4;
        g.add(o);
        leaves.push(o);
      }
    };
    for (const [x, z, h] of [
      [22.5, -10.4, 8.6],
      [23.5, 9.6, 9],
      [21, 13.8, 7.8],
      [13.5, -18, 8.6],
      [4.6, -19, 8],
      [-5.4, -18.2, 9],
      [12.5, 18, 8.4],
      [0.5, 19, 8],
      [-10, 18.4, 8.8],
      [-21, -8, 8.4],
      [-22, 5, 9],
    ])
      palm(x, z, h);

    // ---- 照明と、動く光 ----
    const d = new T3.Object3D(),
      many = flat(
        new T3.InstancedMesh(
          new T3.BoxGeometry(0.5, 0.5, 0.1),
          led(new T3.MeshBasicMaterial({}), 9),
          lamps.length
        )
      );
    lamps.forEach((p, i) => {
      d.position.set(p[0], p[1], p[2]);
      d.rotation.set(0, p[3], 0);
      d.updateMatrix();
      many.setMatrixAt(i, d.matrix);
    });
    many.frustumCulled = false;
    g.add(many);
    makeShow(g, lite, u, {
      halo: MAST.map(([x, z]) => [x, 11.2, z, 6]),
      beam: Array.from({ length: lite ? 8 : 12 }, (_, i, n = lite ? 8 : 12) => [
        X - 0.3,
        T.y - 0.3,
        ((i + 0.5) / n - 0.5) * 2 * T.w,
      ]),
    });
    for (const l of [steps, irons, signs, ribs, bars, leaves, barks]) bake(g, l);
    return { group: g, screen };
  }

  Object.assign(View, { makeStadium });
})();
