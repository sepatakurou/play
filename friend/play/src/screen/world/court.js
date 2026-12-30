// コート：塗った床と白い線。会場ごとに色を変えて使う
(() => {
  'use strict';
  const S = self.Takraw;
  const T3 = self.THREE;
  const View = self.TakrawView;
  if (!T3) return;
  const { mat, rnd, canvasTex } = View; // screen/world/parts.js
  const { bake } = View; // screen/world/crowd.js

  // out・inner = コートの外と内の色、shine = つや、ground(plane) = まわりの地面を敷く
  function makeCourt(scene, lite, { out, inner, shine }, ground) {
    const Look = self.TakrawLook,
      lines = [];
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
    ground(plane);
    plane(-CL - 3, CL + 3, -CW - 2.6, CW + 2.6, tm(out, 0.5, 3.2, 2, shine, 1.7), -0.006);
    plane(-CL, CL, -CW, CW, tm(inner, 0.48, 2.4, 1.1, shine, 1.7), 0);
    w = lite
      ? Look.floorLite(
          new T3.MeshLambertMaterial({ color: 0xf3f0e8, polygonOffset: true, polygonOffsetFactor: -2 }),
          shine * 0.9
        )
      : Look.floorMat(mat(0xf3f0e8, 0.5, { polygonOffset: true, polygonOffsetFactor: -2 }), shine * 0.9, 1.7);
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
    bake(scene, lines);
  }

  Object.assign(View, { makeCourt });
})();
