// ネットと支柱。当たると揺れる。ストリートでは、拾った漁の網とひもに替わる（look）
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
    const plain = [m.material, tape.material, bot.material];
    let found = null, // ストリートの網。はじめて行くときに作る
      old = false;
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
    // ストリートの網は、下がたるんで、そろっていない（上の高さは同じ）
    const low = z => (old ? 0.035 * Math.sin(z * 1.4 + 1) + 0.022 * Math.sin(z * 4.1) : 0);
    const put = () => {
      for (let j = 0; j <= NY; j++)
        for (let i = 0; i <= NX; i++) {
          const z = ((i / NX) * 2 - 1) * L,
            y = S.netTop(z) - 0.03 - (j / NY) * (S.NETD - 0.05 + low(z));
          pos.setXYZ(j * (NX + 1) + i, off(z, y) * Math.sin(Math.PI * (0.12 + (0.88 * j) / NY) * 0.75), y, z);
        }
      for (const [q, y0, y1] of [
        [tp, 0.004, old ? -0.02 : -0.048],
        [bp, -S.NETD + (old ? 0.016 : 0.035), -S.NETD],
      ])
        for (let j = 0; j < 2; j++)
          for (let i = 0; i <= NX; i++) {
            const z = ((i / NX) * 2 - 1) * L,
              y = S.netTop(z) + (j ? y1 : y0) - (q === bp ? low(z) : 0);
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
      // street = ストリートの、拾った網にする
      look(street) {
        if (street === old) return;
        old = street;
        found ||= street && scrap(lite);
        [m, tape, bot].forEach((o, i) => (o.material = (street ? found : plain)[i]));
        put();
      },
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

  // 拾った漁の網：ななめの目。やぶれた所と、色のちがう糸でつくろった所がある。[網, 上のひも, 下のひも] の材質
  function scrap(lite) {
    const W = lite ? 1024 : 2048,
      H = W / 8,
      step = W / 62,
      R = (
        (a = 11) =>
        () =>
          (a = (a * 16807) % 2147483647) / 2147483647
      )();
    const map = canvasTex(W, H, c => {
      c.clearRect(0, 0, W, H);
      const hole = [
          [0.17, 0.74, 0.036],
          [0.63, 0.86, 0.055],
          [0.87, 0.6, 0.03],
        ],
        nx = 62,
        ny = Math.ceil(H / (step / 2)) + 1,
        at = Array.from({ length: ny + 1 }, (_, j) =>
          Array.from({ length: nx + 2 }, (_, i) => [
            (i + (j % 2) / 2) * step + (R() - 0.5) * step * 0.22,
            (j * step) / 2 + (R() - 0.5) * step * 0.18,
          ])
        ),
        torn = ([x, y]) =>
          hole.some(
            ([a, b, r]) => ((x / W - a) / r) ** 2 + ((y / H - b) / (r * 5.5)) ** 2 < 0.55 + R() * 0.4
          );
      c.lineCap = 'round';
      const pull = (a, b, css, w) => {
        c.strokeStyle = css;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(...a);
        c.quadraticCurveTo((a[0] + b[0]) / 2 + (R() - 0.5) * 3, (a[1] + b[1]) / 2 + 1.5, ...b);
        c.stroke();
      };
      const thick = W / 860;
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx + 1; i++)
          for (const d of [0, 1]) {
            const a = at[j][i],
              b = at[j + 1][Math.max(0, i + (j % 2) - 1 + d)];
            if (torn([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])) {
              // ちぎれて、たれた糸
              if (!torn(a) && R() < 0.5)
                pull(a, [a[0] + (R() - 0.5) * step * 0.6, a[1] + step * 0.7], '#2f5f58', thick);
              continue;
            }
            const u = a[0] / W,
              fix = Math.abs(u - 0.4 - 0.02 * Math.sin(a[1] * 0.11)) < 0.022;
            pull(
              a,
              b,
              fix ? '#6b5a34' : ['#27564f', '#336a60', '#2b4f55'][(R() * 3) | 0],
              thick * (fix ? 1.25 : 1)
            );
          }
      // 結び目
      c.fillStyle = '#1f4640';
      for (const l of at)
        for (const p of l) if (!torn(p)) c.fillRect(p[0] - thick, p[1] - thick, thick * 2, thick * 2);
    });
    // ねじれたひも
    const cord = canvasTex(64, 16, (c, w, h) => {
      c.fillStyle = '#d9cda6';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(96,78,44,.75)';
      c.lineWidth = 3;
      for (let x = -16; x < w + 16; x += 16) {
        c.beginPath();
        c.moveTo(x, h);
        c.lineTo(x + 12, 0);
        c.stroke();
      }
    });
    cord.wrapS = T3.RepeatWrapping;
    cord.repeat.set(70, 1);
    const net = new T3.MeshStandardMaterial({
        map,
        transparent: true,
        side: T3.DoubleSide,
        roughness: 0.9,
        depthWrite: false,
      }),
      rope = c => mat(c, 0.9, { map: cord, side: T3.DoubleSide });
    net.forceSinglePass = !!lite;
    return [net, rope(0xffffff), rope(0x9fb4b8)];
  }

  Object.assign(View, { makeNet });
})();
