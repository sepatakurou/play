// 屋外のコート：夕ぐれの広場。屋台、電球のかざり、ヤシの木、低い客席。えらんだときに初めて作る
(() => {
  'use strict';
  const T3 = self.THREE;
  const View = self.TakrawView;
  if (!T3) return;
  const { V3, rnd, SIGN, canvasTex } = View; // screen/world/parts.js
  const { bake, seated } = View; // screen/world/crowd.js
  const { makeCourt } = View; // screen/world/court.js

  // u = 客席の動き（体育館と同じもの：時刻、盛り上がり、手拍子）
  function makeOutdoor(root, lite, u) {
    const Look = self.TakrawLook,
      g = new T3.Group();
    root.add(g);
    const far = (c, o = {}) => {
      const m = new T3.MeshLambertMaterial({ color: c, ...o });
      m.onBeforeCompile = s => {
        s.fragmentShader = s.fragmentShader.replace(
          '#include <lights_fragment_maps>',
          '#include <lights_fragment_maps>\nirradiance += vec3( .95, .72, .82 );'
        );
      };
      m.customProgramCacheKey = () => 'dusk';
      return Look.farMat(m);
    };
    const flat = o => {
      o.userData.flat = true;
      return o;
    };

    // ---- 空：コートの向こう（+x）に日がしずむ ----
    const sky = canvasTex(1024, 512, (c, w, h) => {
      const v = c.createLinearGradient(0, 0, 0, h * 0.56);
      v.addColorStop(0, '#0a1036');
      v.addColorStop(0.45, '#2b2a72');
      v.addColorStop(0.72, '#8a3f86');
      v.addColorStop(0.88, '#e8685a');
      v.addColorStop(1, '#ffb050');
      c.fillStyle = v;
      c.fillRect(0, 0, w, h);
      // 日のある方だけ明るく、うしろは暗い青
      for (const x of [0, w]) {
        const b = c.createRadialGradient(x, h * 0.5, 40, x, h * 0.5, w * 0.42);
        b.addColorStop(0, 'rgba(16,20,66,.95)');
        b.addColorStop(1, 'rgba(16,20,66,0)');
        c.fillStyle = b;
        c.fillRect(0, 0, w, h);
      }
      const s = c.createRadialGradient(w / 2, h * 0.5, 4, w / 2, h * 0.5, 170);
      s.addColorStop(0, 'rgba(255,244,190,1)');
      s.addColorStop(0.1, 'rgba(255,214,120,.95)');
      s.addColorStop(1, 'rgba(255,150,70,0)');
      c.fillStyle = s;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 150; i++) {
        c.fillStyle = `rgba(255,255,255,${rnd() * 0.75})`;
        c.fillRect(rnd() * w, rnd() * h * 0.26, 1.3, 1.3);
      }
      // うすい雲のすじ
      for (let i = 0; i < 26; i++) {
        const y = h * (0.3 + rnd() * 0.17),
          x = rnd() * w,
          l = 60 + rnd() * 170,
          k = c.createLinearGradient(0, y - 5, 0, y + 6);
        k.addColorStop(0, 'rgba(120,60,130,0)');
        k.addColorStop(0.6, `rgba(${150 + rnd() * 105},${80 + rnd() * 50},120,${0.18 + rnd() * 0.3})`);
        k.addColorStop(1, 'rgba(255,190,120,0)');
        c.fillStyle = k;
        const th = 3 + rnd() * 4;
        // はしで切れないように、となりにも同じ雲を描く
        for (const q of [-w, 0, w]) {
          c.beginPath();
          c.ellipse(x + q, y, l, th, 0, 0, 7);
          c.fill();
        }
      }
    });
    const dome = flat(
      new T3.Mesh(
        new T3.SphereGeometry(40, 32, 20),
        new T3.MeshBasicMaterial({ map: sky, side: T3.BackSide, depthWrite: false })
      )
    );
    dome.renderOrder = -5;
    dome.position.y = -1;
    g.add(dome);

    // ---- 地面とコート ----
    makeCourt(g, lite, { out: 0x9a4529, inner: 0x2b7d52, shine: 0.28 }, plane => {
      const t = canvasTex(512, 512, (c, w) => {
        c.fillStyle = '#a98a63';
        c.fillRect(0, 0, w, w);
        for (let i = 0; i < 9000; i++) {
          const v = rnd();
          c.fillStyle =
            v < 0.4
              ? `rgba(70,96,44,${rnd() * 0.4})`
              : v < 0.7
                ? `rgba(60,40,24,${rnd() * 0.3})`
                : `rgba(255,236,196,${rnd() * 0.22})`;
          c.fillRect(rnd() * w, rnd() * w, 1 + rnd() * 3, 1 + rnd() * 3);
        }
      });
      t.wrapS = t.wrapT = T3.RepeatWrapping;
      t.repeat.set(26, 26);
      plane(
        -65,
        65,
        -65,
        65,
        lite
          ? Look.floorLite(new T3.MeshLambertMaterial({ map: t }), 0.04)
          : Look.floorMat(
              new T3.MeshStandardMaterial({ map: t, roughness: 0.95, envMapIntensity: 0.2 }),
              0.04,
              2
            ),
        -0.012
      );
    });

    // ---- 低い客席と看板 ----
    const wood = far(0xa9794c),
      iron = far(0x39405a),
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
      for (let i = 0; i < rows; i++) {
        box(o, steps, wood, len, 0.07, 0.5, 0, 0.42 + i * 0.42, -i * 0.82);
        for (let x = -len / 2 + 0.3; x <= len / 2; x += len / 5 - 0.12)
          box(o, irons, iron, 0.07, 0.4 + i * 0.42, 0.07, x, (0.4 + i * 0.42) / 2, -i * 0.82);
      }
      o.updateMatrixWorld();
      const n = Math.floor(len / 0.58 - 1),
        s0 = no;
      no += 4;
      for (let i = 0; i < rows; i++)
        for (let k = 0; k < n; k++) {
          const q = V3(-len / 2 + 0.5 + k * 0.58, 0.46 + i * 0.42, -i * 0.82 - 0.02).applyMatrix4(
            o.matrixWorld
          );
          ppl.push([q.x, q.y, q.z, ry, rnd() < 0.84, s0 + ((((k / n) * 4) | 0) % 4)]);
        }
    };
    stand(0, -8.2, 19, 0, 4);
    stand(12.2, 0, 12, -Math.PI / 2, 3);
    stand(0, 8.2, 19, Math.PI, 3);
    const cm = far(0xffffff);
    cm.customProgramCacheKey = () => 'crowd-dusk';
    seated(g, cm, ppl, u, !lite);
    const ad = canvasTex(1024, 128, (c, w, h) => {
        c.fillStyle = '#ffc21a';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#ff4326';
        for (let i = -1; i < 12; i++) {
          c.beginPath();
          c.moveTo(i * 96, h);
          c.lineTo(i * 96 + 60, 0);
          c.lineTo(i * 96 + 84, 0);
          c.lineTo(i * 96 + 24, h);
          c.fill();
        }
        c.fillStyle = '#141a4a';
        c.fillRect(w * 0.13, 12, w * 0.74, h - 24);
        c.fillStyle = '#fff';
        c.font = 'italic 800 74px Kanit,"M PLUS 1",sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(SIGN, w / 2, h / 2 + 4, w * 0.66);
      }),
      am = far(0xffffff, { map: ad }),
      signs = [];
    const sign = (x, z, ry) => {
      const o = new T3.Mesh(new T3.PlaneGeometry(5.4, 0.68), am);
      o.position.set(x, 0.4, z);
      o.rotation.y = ry;
      g.add(o);
      signs.push(o);
    };
    for (const i of [-1, 0, 1]) {
      sign(i * 5.7, -6.7, 0);
      sign(i * 5.7, 6.7, Math.PI);
    }
    for (const i of [-1, 0]) sign(10.9, i * 5.7 + 2.85, -Math.PI / 2);

    // ---- 屋台 ----
    const cloth = canvasTex(256, 128, (c, w, h) => {
        for (let k = 0; k < 2; k++)
          for (let i = 0; i < 8; i++) {
            c.fillStyle = i % 2 ? '#fff4dc' : k ? '#1f8fd1' : '#e8402c';
            c.fillRect((i * w) / 8, (k * h) / 2, w / 8 + 1, h / 2);
          }
      }),
      glowT = canvasTex(256, 128, (c, w, h) => {
        const v = c.createLinearGradient(0, 0, 0, h);
        v.addColorStop(0, '#fff0b8');
        v.addColorStop(1, '#e08a35');
        c.fillStyle = v;
        c.fillRect(0, 0, w, h);
        for (let i = 0; i < 34; i++) {
          c.fillStyle = ['#c23a22', '#3a8f4a', '#f5d03c', '#7a3f1e', '#fff7e4'][(rnd() * 5) | 0];
          const x = rnd() * w,
            y = h * (0.36 + 0.3 * ((rnd() * 2) | 0)),
            r = 5 + rnd() * 7;
          c.fillRect(x, y - r * 1.6, r * 1.3, r * 1.6);
        }
        c.fillStyle = 'rgba(70,34,14,.75)';
        c.fillRect(0, h * 0.36, w, 4);
        c.fillRect(0, h * 0.66, w, 4);
      }),
      roofM = far(0xffffff, { map: cloth, side: T3.DoubleSide }),
      lampM = new T3.MeshBasicMaterial({ map: glowT, color: new T3.Color(1.5, 1.4, 1.25) }),
      roofs = [],
      lamps = [];
    const stall = (x, z, ry, k) => {
      const o = new T3.Group();
      o.position.set(x, 0, z);
      o.rotation.y = ry;
      g.add(o);
      box(o, steps, wood, 3.2, 0.95, 0.7, 0, 0.47, 0.5);
      for (const q of [-1.6, 1.6])
        for (const d of [-0.9, 0.95]) box(o, irons, iron, 0.07, 2.5, 0.07, q, 1.25, d);
      const p = new T3.Mesh(new T3.PlaneGeometry(3.1, 1.4), lampM);
      p.position.set(0, 1.6, -0.85);
      o.add(p);
      lamps.push(p);
      const r = new T3.Mesh(new T3.PlaneGeometry(3.7, 2.5), roofM),
        a = r.geometry.attributes.uv;
      for (let i = 0; i < a.count; i++) a.setY(i, (a.getY(i) + k) / 2);
      r.position.set(0, 2.62, 0.15);
      r.rotation.x = -Math.PI / 2 + 0.3;
      o.add(r);
      roofs.push(r);
      const v = new T3.Mesh(new T3.PlaneGeometry(3.7, 0.36), roofM),
        b = v.geometry.attributes.uv;
      for (let i = 0; i < b.count; i++) b.setY(i, (b.getY(i) + k) / 2);
      v.position.set(0, 2.08, 1.36);
      o.add(v);
      roofs.push(v);
    };
    for (const [i, z] of [-9.6, -5, -0.4, 4.2, 8.8].entries()) stall(17.8, z, -Math.PI / 2, i % 2);
    for (const [i, x] of [-7, -2.2, 2.6, 7.4].entries()) {
      stall(x, -14.4, 0, i % 2);
      if (i < 3) stall(x + 2, 15.4, Math.PI, 1 - (i % 2));
    }

    // ---- ヤシの木 ----
    const leafT = canvasTex(64, 256, (c, w, h) => {
        c.clearRect(0, 0, w, h);
        c.strokeStyle = '#5c8a3c';
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(w / 2, 0);
        c.lineTo(w / 2, h);
        c.stroke();
        for (let y = 4; y < h - 6; y += 8) {
          const l = w * 0.5 * Math.min(1, (h - y) / 60) * Math.min(1, 0.45 + (h - y) / h);
          c.strokeStyle = y % 16 ? '#4a7a34' : '#3a6430';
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
      barkM = far(0x6b4f3a),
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
      [21.5, -12, 7.5],
      [22.5, -6.4, 9],
      [21, 1.6, 7],
      [23.5, 6.8, 8.8],
      [20.5, 12.5, 7.8],
      [13.5, -17.5, 8.4],
      [4.6, -18.5, 7.2],
      [-4.4, -17.6, 8.8],
      [-12, -16, 7.4],
      [12.5, 18, 8],
      [0.5, 19, 7.4],
      [-10, 18.4, 8.6],
      [-21, -8, 8],
      [-22, 5, 8.8],
    ])
      palm(x, z, h);

    // ---- 電球のかざりと、照明 ----
    const bulbs = [],
      wire = [];
    const line = (a, b, sag, n) => {
      let q = null;
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          p = V3(...a).lerp(V3(...b), t);
        p.y -= sag * 4 * t * (1 - t);
        if (q) wire.push(q.x, q.y, q.z, p.x, p.y, p.z);
        if (i % 2) bulbs.push([p.x, p.y - 0.08, p.z]);
        q = p;
      }
    };
    const pole = (x, z, h) => box(g, irons, iron, 0.1, h, 0.1, x, h / 2, z);
    const T = 5.6;
    for (const [x, z] of [
      [-11, -11.4],
      [0, -11.4],
      [11, -11.4],
      [15.4, -6],
      [15.4, 6],
      [11, 16.6],
      [-11, 16.6],
    ])
      pole(x, z, z > 10 ? 7 : T);
    line([-11, T, -11.4], [0, T, -11.4], 1.1, 26);
    line([0, T, -11.4], [11, T, -11.4], 1.1, 26);
    line([11, T, -11.4], [15.4, T, -6], 0.6, 16);
    line([15.4, T, -6], [15.4, T, 6], 1.1, 28);
    line([15.4, T, 6], [11, 7, 16.6], 0.6, 20);
    line([11, 7, 16.6], [-11, 7, 16.6], 1, 44);
    const wg = new T3.BufferGeometry();
    wg.setAttribute('position', new T3.Float32BufferAttribute(wire, 3));
    g.add(new T3.LineSegments(wg, new T3.LineBasicMaterial({ color: 0x120f22 })));
    const d = new T3.Object3D(),
      many = (geo, m, l) => {
        const o = flat(new T3.InstancedMesh(geo, m, l.length));
        l.forEach((p, i) => {
          d.position.set(p[0], p[1], p[2]);
          d.rotation.set(0, p[3] || 0, 0);
          d.updateMatrix();
          o.setMatrixAt(i, d.matrix);
        });
        o.frustumCulled = false;
        g.add(o);
      };
    many(
      new T3.SphereGeometry(0.075, 6, 5),
      new T3.MeshBasicMaterial({ color: new T3.Color(3.4, 1.9, 0.55) }),
      bulbs
    );
    const mast = [
      [15, -10.6],
      [15, 10.6],
      [-15, -10.6],
      [-15, 10.6],
    ];
    for (const [x, z] of mast) pole(x, z, 9);
    many(
      new T3.BoxGeometry(1.5, 0.85, 0.1),
      new T3.MeshBasicMaterial({ color: new T3.Color(9, 8.7, 8) }),
      mast.map(([x, z]) => [x, 9.2, z, Math.atan2(-x, -z)])
    );
    for (const l of [steps, irons, signs, roofs, lamps, leaves, barks]) bake(g, l);
    return { group: g };
  }

  Object.assign(View, { makeOutdoor });
})();
