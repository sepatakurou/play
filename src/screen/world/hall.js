// 体育館：床、壁、客席、看板、照明
(() => {
  'use strict';
  const S = self.Takraw;
  const T3 = self.THREE;
  const View = self.TakrawView;
  if (!T3) return;
  const { V3, mat, rnd, SIGN, canvasTex } = View; // screen/world/parts.js
  const { bake, seated } = View; // screen/world/crowd.js

  // ---- 体育館：照明はコートに集め、客席は暗く落とす ----

  // root = 全体の場面。体育館の物はすべて1つのまとまり（返り値の group）に入れて、会場ごと出し入れできるようにする
  function makeHall(root, gl, lite) {
    const scene = new T3.Group();
    root.add(scene);
    const Look = self.TakrawLook,
      far = (c, o = {}) => {
        const m = new T3.MeshLambertMaterial({ color: c, ...o });
        m.onBeforeCompile = s => {
          s.fragmentShader = s.fragmentShader.replace(
            '#include <lights_fragment_maps>',
            '#include <lights_fragment_maps>\nfloat ny = inverseTransformDirection( normal, viewMatrix ).y; irradiance += mix( vec3( .62, .64, .7 ), ny > 0. ? vec3( 2.1, 2.1, 2.05 ) : vec3( .34, .2, .14 ), ny * ny );'
          );
        };
        return Look.farMat(m);
      },
      lines = [],
      boards = [],
      steps = [],
      walls = [],
      rails = [];
    // 天井照明を映り込みに使う
    const es = new T3.Scene();
    es.background = new T3.Color(0x23262b);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++) {
        const l = new T3.Mesh(
          new T3.PlaneGeometry(3.4, 0.9),
          new T3.MeshBasicMaterial({ color: new T3.Color(13, 12.7, 12), side: T3.DoubleSide })
        );
        l.position.set((i - 1.5) * 5, 7, (j - 1) * 5);
        l.rotation.x = Math.PI / 2;
        es.add(l);
      }
    const fl = new T3.Mesh(new T3.PlaneGeometry(40, 40), new T3.MeshBasicMaterial({ color: 0x74503f }));
    fl.rotation.x = -Math.PI / 2;
    fl.position.y = -1.5;
    es.add(fl);
    const pm = new T3.PMREMGenerator(gl);
    root.environment = pm.fromScene(es, 0.025).texture;
    pm.dispose();
    const flat = o => {
      o.userData.flat = true;
      return o;
    };
    // コートの表面：こまかなざらつき、うすいムラ、こすれた跡
    const grain = canvasTex(1024, 1024, (c, w) => {
      c.fillStyle = '#f2f2f2';
      c.fillRect(0, 0, w, w);
      for (let i = 0; i < 90; i++) {
        const x = rnd() * w,
          y = rnd() * w,
          r = 60 + rnd() * 190,
          g = c.createRadialGradient(x, y, 0, x, y, r),
          v = rnd() < 0.5 ? '0,0,0' : '255,255,255';
        g.addColorStop(0, `rgba(${v},.022)`);
        g.addColorStop(1, `rgba(${v},0)`);
        c.fillStyle = g;
        c.fillRect(x - r, y - r, r * 2, r * 2);
      }
      for (let i = 0; i < 26000; i++) {
        const v = rnd() < 0.5 ? 0 : 255;
        c.fillStyle = `rgba(${v},${v},${v},.07)`;
        c.fillRect(rnd() * w, rnd() * w, 1.6, 1.6);
      }
      c.lineCap = 'round';
      for (let i = 0; i < 70; i++) {
        const x = rnd() * w,
          y = rnd() * w,
          a = rnd() * 7,
          l = 8 + rnd() * 34;
        c.strokeStyle = `rgba(30,24,22,${0.03 + rnd() * 0.07})`;
        c.lineWidth = 1 + rnd() * 2.2;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(
          x + Math.cos(a) * l * 0.5 + rnd() * 6,
          y + Math.sin(a) * l * 0.5,
          x + Math.cos(a) * l,
          y + Math.sin(a) * l
        );
        c.stroke();
      }
    });
    grain.wrapS = grain.wrapT = T3.RepeatWrapping;
    let w = null;
    const plane = (x0, x1, z0, z1, m, y) => {
      const o = flat(new T3.Mesh(new T3.PlaneGeometry(x1 - x0, z1 - z0), m));
      o.rotation.x = -Math.PI / 2;
      o.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
      o.receiveShadow = true;
      scene.add(o);
      if (m === w) lines.push(o);
      return o;
    };
    const tm = (c, r, a, b, gloss, blur) => {
        const t = grain.clone();
        t.repeat.set(a, b);
        t.needsUpdate = true;
        return lite
          ? Look.floorLite(new T3.MeshLambertMaterial({ color: c, map: t }), gloss)
          : Look.floorMat(
              new T3.MeshStandardMaterial({ color: c, map: t, roughness: r, envMapIntensity: 0.8 }),
              gloss,
              blur
            );
      },
      { CL, CW } = S;
    const wood = canvasTex(1024, 1024, (c, w) => {
      for (let i = 0; i < 16; i++)
        for (let j = -1; j < 5; j++) {
          const l = 53 + rnd() * 9;
          c.fillStyle = `hsl(${28 + rnd() * 5},${40 + rnd() * 8}%,${l}%)`;
          c.fillRect(j * 256 + ((i * 97) % 256), i * 64, 255, 63);
          c.fillStyle = 'rgba(80,44,18,.07)';
          for (let q = 0; q < 7; q++)
            c.fillRect(j * 256 + ((i * 97) % 256), i * 64 + rnd() * 62, 255, 1 + rnd() * 2);
        }
    });
    wood.wrapS = wood.wrapT = T3.RepeatWrapping;
    wood.repeat.set(14, 12);
    plane(
      -28,
      28,
      -24,
      24,
      lite
        ? Look.floorLite(new T3.MeshLambertMaterial({ map: wood }), 1.5)
        : Look.floorMat(
            new T3.MeshStandardMaterial({ map: wood, roughness: 0.34, envMapIntensity: 0.9 }),
            1.5,
            1
          ),
      -0.012
    );
    plane(-CL - 3, CL + 3, -CW - 2.6, CW + 2.6, tm(0x1a5a50, 0.5, 3.2, 2, 0.9, 1.7), -0.006);
    plane(-CL, CL, -CW, CW, tm(0xa85034, 0.48, 2.4, 1.1, 0.9, 1.7), 0);
    w = lite
      ? Look.floorLite(
          new T3.MeshLambertMaterial({ color: 0xf3f0e8, polygonOffset: true, polygonOffsetFactor: -2 }),
          0.8
        )
      : Look.floorMat(mat(0xf3f0e8, 0.5, { polygonOffset: true, polygonOffsetFactor: -2 }), 0.8, 1.7);
    const ln = (x0, x1, z0, z1) => plane(x0, x1, z0, z1, w, 0.002),
      t = 0.04;
    ln(-CL, CL, -CW, -CW + t);
    ln(-CL, CL, CW - t, CW);
    ln(-CL, -CL + t, -CW, CW);
    ln(CL - t, CL, -CW, CW);
    ln(-0.01, 0.01, -CW, CW);
    const ring = (x, z, r, s, l) => {
      const o = flat(new T3.Mesh(new T3.RingGeometry(r - t, r, 48, 1, s, l), w));
      o.rotation.x = -Math.PI / 2;
      o.position.set(x, 0.002, z);
      o.receiveShadow = true;
      scene.add(o);
      lines.push(o);
    };
    for (const s of [-1, 1]) {
      ring(s * S.SERVE_X, 0, 0.34, 0, 6.2832);
      for (const q of [-1, 1])
        ring(0, q * CW, 0.9, s > 0 ? (q > 0 ? 0 : -Math.PI / 2) : q > 0 ? Math.PI / 2 : Math.PI, Math.PI / 2);
    }
    // 光る看板
    const glow = (m, k) => {
      m.color.setScalar(k);
      m.onBeforeCompile = s => {
        s.fragmentShader = s.fragmentShader
          .replace(
            '#include <opaque_fragment>',
            '#include <opaque_fragment>\ngl_FragColor.a = 1. - .65 * uMark;'
          )
          .replace('#include <common>', '#include <common>\nuniform float uMark;');
        s.uniforms.uMark = Look.FL.uMark;
      };
      m.customProgramCacheKey = () => 'led';
      return m;
    };
    const ad = canvasTex(2048, 256, (c, w, h) => {
        const g = c.createLinearGradient(0, 0, w, 0);
        g.addColorStop(0, '#0b3f3a');
        g.addColorStop(0.5, '#12685d');
        g.addColorStop(1, '#0b3f3a');
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(246,193,47,.16)';
        for (let i = -1; i < 9; i++) {
          c.beginPath();
          c.moveTo(i * 260, h);
          c.lineTo(i * 260 + 150, 0);
          c.lineTo(i * 260 + 210, 0);
          c.lineTo(i * 260 + 60, h);
          c.fill();
        }
        c.fillStyle = '#f6c12f';
        c.fillRect(0, h - 22, w, 22);
        c.fillStyle = '#fffaf0';
        c.font = '800 128px "M PLUS 1",sans-serif';
        c.textBaseline = 'middle';
        c.textAlign = 'center';
        for (const x of [0.25, 0.75]) c.fillText(SIGN, w * x, h * 0.45, 930);
      }),
      am = glow(new T3.MeshBasicMaterial({ map: ad }), 0.82),
      back = far(0x15181b);
    const board = (x, z, ry) => {
      const o = new T3.Mesh(new T3.BoxGeometry(5.7, 0.74, 0.1), am),
        p = o.geometry.attributes.uv;
      o.position.set(x, 0.37, z);
      o.rotation.y = ry;
      for (let i = 0; i < p.count; i++) if (i < 16 || i > 19) p.setXY(i, 0.002, 0.5);
      o.castShadow = o.receiveShadow = true;
      scene.add(o);
      boards.push(o);
    };
    for (const i of [-1, 0, 1]) {
      board(i * 5.8, -6.6, 0);
      board(i * 5.8, 6.6, Math.PI);
    }
    for (const i of [-1, 0]) {
      board(10.8, i * 5.8 + 2.9, -Math.PI / 2);
      board(-10.8, i * 5.8 + 2.9, Math.PI / 2);
    }
    // 観客席（3 方向 + 手前）：ところどころに通路の階段、いちばん前に手すり
    const step = far(0x5a5c60),
      stair = far(0x8f9094),
      rail = far(0x9aa2a8),
      rows = 9,
      ppl = [];
    let stands = 0;
    const box = (g, w, h, d, x, y, z, m, l) => {
        const o = new T3.Mesh(new T3.BoxGeometry(w, h, d), m);
        o.position.set(x, y, z);
        g.add(o);
        l.push(o);
      },
      aisles = [];
    const stand = (cx, cz, len, ry) => {
      const g = new T3.Group();
      g.position.set(cx, 0, cz);
      g.rotation.y = ry;
      scene.add(g);
      const n = Math.floor(len / 0.56 - 1),
        cut = len > 20 ? [7, 21, 35] : [6, 18],
        gap = k => cut.includes(k) || cut.includes(k - 1);
      for (let i = 0; i < rows; i++)
        box(g, len, 0.55 + i * 0.42, 0.82, 0, (0.55 + i * 0.42) / 2, -i * 0.82, step, steps);
      for (const k of cut)
        for (let i = 0; i < rows; i++)
          for (const q of [0, 1])
            box(
              g,
              0.92,
              0.2,
              0.4,
              -len / 2 + 0.78 + k * 0.56,
              0.47 + i * 0.42 + q * 0.2 - (q ? 0 : 0),
              -i * 0.82 + (q ? -0.2 : 0.2),
              stair,
              aisles
            );
      box(g, len, 0.05, 0.05, 0, 1.36, 0.4, rail, rails);
      box(g, len, 0.03, 0.03, 0, 1.02, 0.4, rail, rails);
      for (let k = 0; k <= len; k += 2) box(g, 0.04, 0.85, 0.04, -len / 2 + k, 0.95, 0.4, rail, rails);
      g.updateMatrixWorld();
      const no = stands++;
      for (let i = 0; i < rows; i++)
        for (let k = 0; k < n; k++) {
          if (gap(k)) continue;
          const q = V3(-len / 2 + 0.5 + k * 0.56, 0.55 + i * 0.42, -i * 0.82 - 0.08).applyMatrix4(
            g.matrixWorld
          );
          ppl.push([q.x, q.y, q.z, ry, rnd() < 0.86, no * 4 + (((k / n) * (len > 20 ? 4 : 3)) | 0)]);
        }
    };
    stand(0, -8.6, 24, 0);
    stand(13, 0, 15, -Math.PI / 2);
    stand(0, 8.6, 24, Math.PI);
    stand(-13, 0, 15, Math.PI / 2);
    // t = 時刻、c = 盛り上がり、b = 手拍子（手を前に出している度合い、いま打ったばかりか）
    const u = { t: { value: 0 }, c: { value: 0 }, b: { value: new T3.Vector2() } };
    const cm = far(0xffffff);
    cm.customProgramCacheKey = () => 'crowd';
    seated(scene, cm, ppl, u, !lite);
    // 壁：縦のパネルと、上の光る帯。天井：梁と照明
    const wallT = canvasTex(1024, 512, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#5d636b');
      g.addColorStop(0.55, '#8b9097');
      g.addColorStop(1, '#767a80');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) {
        c.fillStyle = `rgba(0,0,0,${0.04 + rnd() * 0.12})`;
        c.fillRect(i * 64, 0, 62, h);
        c.fillStyle = 'rgba(0,0,0,.35)';
        c.fillRect(i * 64 + 61, 0, 3, h);
      }
      c.fillStyle = 'rgba(0,0,0,.3)';
      c.fillRect(0, h * 0.36, w, 5);
      c.fillRect(0, h * 0.7, w, 5);
    });
    wallT.wrapS = T3.RepeatWrapping;
    wallT.repeat.set(3, 1);
    const wall = far(0xb4bac2, { map: wallT }),
      ribT = canvasTex(2048, 64, (c, w, h) => {
        c.fillStyle = '#0a3631';
        c.fillRect(0, 0, w, h);
        c.font = '800 40px "M PLUS 1",sans-serif';
        c.textBaseline = 'middle';
        c.textAlign = 'center';
        for (let i = 0; i < 6; i++) {
          c.fillStyle = i % 2 ? '#eafff8' : '#f6c12f';
          c.fillText(SIGN, ((i + 0.5) * w) / 6, h * 0.5, 300);
        }
      });
    ribT.wrapS = T3.RepeatWrapping;
    const rib = glow(new T3.MeshBasicMaterial({ map: ribT }), 0.9),
      ribs = [];
    for (const [x, z, ry, l] of [
      [0, -17, 0, 44],
      [21, 0, -Math.PI / 2, 36],
      [0, 17, Math.PI, 44],
      [-21, 0, Math.PI / 2, 36],
    ]) {
      const o = new T3.Mesh(new T3.PlaneGeometry(l, 12), wall);
      o.position.set(x, 6, z);
      o.rotation.y = ry;
      scene.add(o);
      walls.push(o);
      const b = new T3.Mesh(new T3.PlaneGeometry(l, 0.62), rib),
        p = b.geometry.attributes.uv;
      for (let i = 0; i < p.count; i++) p.setX(i, (p.getX(i) * l) / 20);
      ribs.push(b);
      b.position.set(x + Math.sin(ry) * 0.1, 6.05, z + Math.cos(ry) * 0.1);
      b.rotation.y = ry;
      scene.add(b);
    }
    const ceil = new T3.Mesh(new T3.PlaneGeometry(44, 36), far(0x3a3d42));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = 11.5;
    scene.add(ceil);
    const beams = [],
      beam = far(0x6a6f76);
    {
      const g = new T3.Group();
      scene.add(g);
      for (const z of [-7, 0, 7]) {
        for (const y of [9.2, 9.9]) box(g, 40, 0.09, 0.09, 0, y, z, beam, beams);
        for (let x = -19.5; x < 20; x += 1.4) {
          const o = new T3.Mesh(new T3.BoxGeometry(1.22, 0.05, 0.05), beam);
          o.position.set(x, 9.55, z);
          o.rotation.z = (Math.round(x / 1.4) & 1 ? 1 : -1) * 0.56;
          g.add(o);
          beams.push(o);
        }
      }
      for (const x of [-14, -7, 0, 7, 14]) box(g, 0.09, 0.09, 30, x, 9.2, 0, beam, beams);
    }
    const lampM = new T3.MeshBasicMaterial({ color: new T3.Color(9, 8.8, 8.4) }),
      lamps = new T3.InstancedMesh(new T3.BoxGeometry(1.5, 0.1, 0.5), lampM, 24),
      d = new T3.Object3D();
    for (let i = 0; i < 24; i++) {
      d.position.set(((i >> 2) - 2.5) * 3.4, 9.05, [-7, -2.4, 2.4, 7][i & 3]);
      d.updateMatrix();
      lamps.setMatrixAt(i, d.matrix);
    }
    scene.add(lamps);
    // 壁ぎわの小さな照明（ぼけて丸く光る）
    const dots = new T3.InstancedMesh(
      new T3.SphereGeometry(0.07, 8, 6),
      glow(new T3.MeshBasicMaterial({}), 7),
      44
    );
    for (let i = 0; i < 44; i++) {
      const a =
        i < 13
          ? [(i - 6) * 3.1, -16.6]
          : i < 26
            ? [(i - 19) * 3.1, 16.6]
            : i < 35
              ? [20.6, (i - 30) * 3.4]
              : [-20.6, (i - 39) * 3.4];
      d.position.set(a[0], 7.6, a[1]);
      d.updateMatrix();
      dots.setMatrixAt(i, d.matrix);
    }
    dots.frustumCulled = lamps.frustumCulled = false;
    scene.add(dots);
    for (const l of [lines, boards, steps, aisles, rails, walls, ribs, beams]) bake(scene, l);
    u.rib = ribT;
    u.group = scene;
    return u;
  }

  Object.assign(View, { makeHall });
})();
