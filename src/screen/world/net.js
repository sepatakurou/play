// ネットと支柱。当たると揺れる
(() => {
  'use strict';
  const S = self.Takraw;
  const T3 = self.THREE;
  const View = self.TakrawView;
  if (!T3) return;
  const { mat, SIGN, canvasTex } = View; // screen/world/parts.js

  // ---- ネット：当たったところが揺れる ----

  function makeNet(scene, lite) {
    const tex = canvasTex(64, 64, c => {
      c.clearRect(0, 0, 64, 64);
      c.strokeStyle = '#1c2422';
      c.lineWidth = 7;
      c.strokeRect(0, 0, 64, 64);
    });
    tex.wrapS = tex.wrapT = T3.RepeatWrapping;
    tex.repeat.set(88, 10);
    const NX = lite ? 36 : 60,
      NY = 8,
      L = 3.2,
      geo = new T3.PlaneGeometry(1, 1, NX, NY),
      pos = geo.attributes.position,
      m = new T3.Mesh(
        geo,
        new T3.MeshStandardMaterial({
          map: tex,
          transparent: true,
          side: T3.DoubleSide,
          roughness: 0.9,
          depthWrite: false,
        })
      );
    m.receiveShadow = !lite;
    m.material.forceSinglePass = !!lite;
    scene.add(m);
    const tapeG = new T3.PlaneGeometry(1, 1, NX, 1),
      tp = tapeG.attributes.position,
      tape = new T3.Mesh(tapeG, mat(0xf6f3ea, 0.7, { side: T3.DoubleSide })),
      botG = new T3.PlaneGeometry(1, 1, NX, 1),
      bp = botG.attributes.position,
      bot = new T3.Mesh(botG, mat(0xf6f3ea, 0.7, { side: T3.DoubleSide }));
    tape.castShadow = bot.castShadow = true;
    scene.add(tape, bot);
    // 支柱：ストリートでは、別の手作りの支柱に替わる（screen/world/street.js）
    const posts = new T3.Group();
    scene.add(posts);
    const post = mat(0x2a5fae, 0.4, { metalness: 0.3 }),
      // ポールをおおう、白いガード。文字は、たてに入れる
      pad = mat(0xffffff, 0.7, {
        map: canvasTex(512, 1024, (c, w, h) => {
          c.fillStyle = '#f7f5ee';
          c.fillRect(0, 0, w, h);
          c.fillStyle = '#141a4a';
          c.fillRect(0, 0, w, 34);
          c.fillRect(0, h - 34, w, 34);
          c.font = 'italic 800 104px Kanit,"M PLUS 1",sans-serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          for (const x of [0.25, 0.75]) {
            c.save();
            c.translate(w * x, h / 2);
            c.rotate(-Math.PI / 2);
            c.fillText(SIGN, 0, 0, h * 0.8);
            c.restore();
          }
        }),
      });
    for (const s of [-1, 1]) {
      const c = new T3.Mesh(new T3.CylinderGeometry(0.045, 0.045, 1.58, 18), post);
      c.position.set(0, 0.79, s * 3.3);
      c.castShadow = true;
      posts.add(c);
      const w = new T3.Mesh(new T3.CylinderGeometry(0.105, 0.105, 1.3, 20), pad);
      w.position.set(0, 0.7, s * 3.31);
      w.rotation.y = Math.PI / 2;
      w.castShadow = true;
      posts.add(w);
      const b = new T3.Mesh(new T3.BoxGeometry(0.7, 0.05, 0.4), post);
      b.position.set(0, 0.025, s * 3.45);
      b.castShadow = true;
      posts.add(b);
    }
    const H = { a: 0, z: 0, y: 1.3, t: 0 },
      off = (z, y) => {
        const e = 1 - (z / L) ** 2,
          d = ((z - H.z) ** 2 + ((y - H.y) * 1.2) ** 2) / 0.28;
        return (
          e * (H.a * Math.exp(-d) * Math.cos(H.t * 17 - Math.sqrt(d) * 2) + 0.006 * Math.sin(z * 2.1 + H.w))
        );
      };
    H.w = 0;
    const put = () => {
      for (let j = 0; j <= NY; j++)
        for (let i = 0; i <= NX; i++) {
          const z = ((i / NX) * 2 - 1) * L,
            y = S.netTop(z) - 0.03 - (j / NY) * (S.NETD - 0.05);
          pos.setXYZ(j * (NX + 1) + i, off(z, y) * Math.sin(Math.PI * (0.12 + (0.88 * j) / NY) * 0.75), y, z);
        }
      for (const [q, y0, y1] of [
        [tp, 0.004, -0.048],
        [bp, -S.NETD + 0.035, -S.NETD],
      ])
        for (let j = 0; j < 2; j++)
          for (let i = 0; i <= NX; i++) {
            const z = ((i / NX) * 2 - 1) * L,
              y = S.netTop(z) + (j ? y1 : y0);
            q.setXYZ(j * (NX + 1) + i, off(z, y) * (q === tp ? 0.28 : 1), y, z);
          }
      pos.needsUpdate = tp.needsUpdate = bp.needsUpdate = true;
      geo.computeVertexNormals();
      tapeG.computeVertexNormals();
      botG.computeVertexNormals();
    };
    put();
    // 揺れていないときは、たまに動かすだけでよい
    return {
      posts,
      hit(p, v) {
        H.a = Math.min(0.24, 0.02 + Math.abs(v) * 0.014);
        H.z = p.z;
        H.y = p.y;
        H.t = 0;
      },
      tick(dt) {
        H.t += dt;
        H.w += dt * 0.8;
        H.a *= Math.exp(-dt * 3.2);
        if (!lite || H.a > 0.004 || (H.n = (H.n || 0) + 1) % 4 === 0) put();
      },
    };
  }

  Object.assign(View, { makeNet });
})();
