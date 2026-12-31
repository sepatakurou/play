// ストリートの地面：古い家の裏庭。ひび割れたコンクリートのまわりは土と草。線は、かすれた外わくだけ
(() => {
  'use strict';
  const S = self.Takraw;
  const T3 = self.THREE;
  const View = self.TakrawView;
  if (!T3) return;
  const { rnd, canvasTex } = View; // screen/world/parts.js

  const TAU = Math.PI * 2;
  const any = l => l[(rnd() * l.length) | 0];

  // X・Z = 絵を敷く広さの半分（m）。ふちは同じ色にして、その外まで続ける
  const X = 15,
    Z = 13;
  // コンクリートを打った所 [x の左右, z の左右]
  const SLAB = [-9.1, 9.2, -4.75, 4.65];
  // 日の向きで決まる、高さ1mあたりの影のずれ
  const SHADE = [0.526, -0.547];
  const onSlab = p => p.x > SLAB[0] && p.x < SLAB[1] && p.z > SLAB[2] && p.z < SLAB[3];

  // shades = 影を落とす物 [x, z, 半径, 高さ, 濃さ]、trees = 木もれ日を落とす木 [x, z, 半径, 高さ]、
  // walls = 壁ぎわの暗い所と草 [x0, z0, x1, z1]
  function ground(g, lite, shades, trees, walls) {
    const W = lite ? 1024 : 2048,
      H = Math.round((W * Z) / X),
      k = W / (2 * X),
      T = canvasTex(W, H, c => {
        const px = x => (x + X) * k,
          pz = z => (z + Z) * k;
        const blob = (x, z, r, css, a, q = 1) => {
          c.save();
          c.translate(px(x), pz(z));
          c.scale(r * k, r * k * q);
          const v = c.createRadialGradient(0, 0, 0, 0, 0, 1);
          v.addColorStop(0, `rgba(${css},${a})`);
          v.addColorStop(0.55, `rgba(${css},${a * 0.6})`);
          v.addColorStop(1, `rgba(${css},0)`);
          c.fillStyle = v;
          c.fillRect(-1, -1, 2, 2);
          c.restore();
        };
        const spot = f => f((rnd() * 2 - 1) * X, (rnd() * 2 - 1) * Z);

        // ---- 土 ----
        c.fillStyle = '#a18868';
        c.fillRect(0, 0, W, H);
        for (let i = 0; i < 150; i++)
          spot((x, z) =>
            blob(
              x,
              z,
              0.6 + rnd() * 2.4,
              any(['88,70,50', '212,194,162', '132,108,80']),
              0.1 + rnd() * 0.18,
              0.5 + rnd() * 0.6
            )
          );
        // 小石と、かわいてはがれた土
        for (let i = 0; i < 1500; i++)
          spot((x, z) => {
            c.fillStyle =
              rnd() < 0.5 ? `rgba(70,54,38,${0.1 + rnd() * 0.3})` : `rgba(226,210,182,${0.1 + rnd() * 0.35})`;
            c.beginPath();
            c.ellipse(px(x), pz(z), (0.012 + rnd() * 0.035) * k, (0.01 + rnd() * 0.02) * k, 0, 0, TAU);
            c.fill();
          });
        // バイクが通ったあと
        c.lineCap = 'round';
        for (const [a, b, u, v, q] of [
          [-15, 10.4, 15, 8.4, 1.4],
          [-15, 9.7, 13, 7.6, 1.1],
          [15, 7.9, 9.6, -5, -2.2],
        ])
          for (const [w, o] of [
            [0.3, 0.1],
            [0.12, 0.2],
          ]) {
            c.strokeStyle = `rgba(78,58,40,${o + 0.06})`;
            c.lineWidth = w * k;
            c.beginPath();
            c.moveTo(px(a), pz(b));
            c.quadraticCurveTo(px((a + u) / 2 + q * 0.4), pz((b + v) / 2 + q), px(u), pz(v));
            c.stroke();
          }
        const tuft = (x, z, r) => {
          for (let i = 0; i < 26; i++) {
            const a = rnd() * TAU,
              q = r * Math.sqrt(rnd());
            c.strokeStyle = `rgba(${66 + rnd() * 70},${94 + rnd() * 54},${36 + rnd() * 26},${0.4 + rnd() * 0.45})`;
            c.lineWidth = Math.max(1, 0.02 * k);
            c.beginPath();
            c.moveTo(px(x + Math.cos(a) * q), pz(z + Math.sin(a) * q));
            c.lineTo(px(x + Math.cos(a) * q + (rnd() - 0.5) * 0.12), pz(z + Math.sin(a) * q - rnd() * 0.14));
            c.stroke();
          }
        };
        for (let i = 0; i < 900; i++)
          spot((x, z) => {
            const far = Math.max((Math.abs(x) - 11) / 4, (Math.abs(z) - 9.6) / 3.4),
              lump = Math.sin(x * 0.8 + 1) + Math.sin(z * 1.1 + x * 0.4);
            if (Math.max(Math.abs(x) / 9.6, Math.abs(z) / 5.3) > 1 && lump + far * 2.6 > 0.9 + rnd() * 0.5) {
              blob(x, z, 0.3 + rnd() * 0.6, '104,112,58', 0.2 + rnd() * 0.25, 0.8);
              tuft(x, z, 0.2 + rnd() * 0.45);
            }
          });
        for (const [x0, z0, x1, z1] of walls) {
          const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.5);
          for (let i = 0; i <= n; i++) {
            const x = x0 + ((x1 - x0) * i) / n,
              z = z0 + ((z1 - z0) * i) / n;
            blob(x, z, 0.9, '44,34,24', 0.3);
            if (rnd() < 0.45) tuft(x + (rnd() - 0.5) * 0.3, z + (rnd() - 0.5) * 0.3, 0.16 + rnd() * 0.2);
          }
        }

        // ---- コンクリート：ふちは欠けて、まっすぐではない ----
        const [x0, x1, z0, z1] = SLAB,
          edge = [];
        const side = (ax, az, bx, bz, nx, nz) => {
          const n = Math.round(Math.hypot(bx - ax, bz - az) / 0.3);
          let bite = 0;
          for (let i = 0; i < n; i++) {
            if (rnd() < 0.09) bite = 0.16 + rnd() * 0.3;
            else bite *= 0.45;
            const d = (rnd() - 0.5) * 0.09 - bite;
            edge.push([ax + ((bx - ax) * i) / n + nx * d, az + ((bz - az) * i) / n + nz * d]);
          }
        };
        side(x0, z0, x1, z0, 0, -1);
        side(x1, z0, x1, z1, 1, 0);
        side(x1, z1, x0, z1, 0, 1);
        side(x0, z1, x0, z0, -1, 0);
        const slab = (dx = 0, dz = 0) => {
          c.beginPath();
          edge.forEach(([x, z], i) =>
            i ? c.lineTo(px(x + dx), pz(z + dz)) : c.moveTo(px(x + dx), pz(z + dz))
          );
          c.closePath();
        };
        slab(0.045, -0.04);
        c.fillStyle = 'rgba(48,36,26,.5)';
        c.fill();
        c.save();
        slab();
        c.fillStyle = '#a79c88';
        c.fill();
        c.clip();
        const at = f => f(x0 + rnd() * (x1 - x0), z0 + rnd() * (z1 - z0));
        for (let i = 0; i < 170; i++)
          at((x, z) =>
            blob(
              x,
              z,
              0.4 + rnd() * 1.7,
              any(['204,192,166', '116,104,86', '150,130,100', '96,90,80']),
              0.1 + rnd() * 0.17,
              0.5 + rnd() * 0.6
            )
          );
        // 上ぬりがはがれた所：ぎざぎざのふちの、うすい段
        for (let i = 0; i < 210; i++)
          at((x, z) => {
            const r = 0.06 + rnd() ** 2.4 * 0.95,
              n = 14 + ((r * 34) | 0),
              light = rnd() < 0.5,
              ph = rnd() * 9;
            c.beginPath();
            for (let j = 0; j < n; j++) {
              const a = (j / n) * TAU,
                q = r * (0.62 + 0.2 * Math.sin(a * 2 + ph) + 0.12 * Math.sin(a * 5 + ph * 2) + rnd() * 0.16),
                u = px(x + Math.cos(a) * q * 1.5),
                v = pz(z + Math.sin(a) * q * 0.8);
              j ? c.lineTo(u, v) : c.moveTo(u, v);
            }
            c.closePath();
            c.fillStyle = light
              ? `rgba(212,202,178,${0.07 + rnd() * 0.17})`
              : `rgba(100,88,70,${0.06 + rnd() * 0.13})`;
            c.fill();
            c.strokeStyle = `rgba(66,54,42,${0.05 + rnd() * 0.12})`;
            c.lineWidth = Math.max(0.7, 0.01 * k);
            c.stroke();
          });
        // しみ出した水と、こげ茶のよごれ
        for (let i = 0; i < 9; i++)
          at((x, z) => blob(x, z, 0.3 + rnd() * 0.8, '66,58,50', 0.16 + rnd() * 0.12, 0.6));
        // ひび：細かく折れながらのびて、枝分かれする。太さはまちまち
        const crack = (x, z, a, len, w) => {
          let q = [x, z],
            t = w;
          for (let s = 0; s < len;) {
            const l = 0.03 + rnd() * 0.12,
              d = a + (rnd() - 0.5) * 2.1,
              p = [q[0] + Math.cos(d) * l, q[1] + Math.sin(d) * l];
            a += (rnd() - 0.5) * 0.22;
            s += l;
            t = w * (0.35 + rnd() * 0.9) * Math.min(1, (len - s) / (len * 0.4) + 0.25);
            for (const [o, css] of [
              [0.012, 'rgba(222,212,190,.28)'],
              [0, 'rgba(52,43,34,.5)'],
            ]) {
              c.strokeStyle = css;
              c.lineWidth = Math.max(0.7, t * k);
              c.beginPath();
              c.moveTo(px(q[0] + o), pz(q[1] + o));
              c.lineTo(px(p[0] + o), pz(p[1] + o));
              c.stroke();
            }
            q = p;
            if (w > 0.012 && rnd() < 0.05)
              crack(q[0], q[1], a + any([-1, 1]) * (0.5 + rnd() * 0.7), len * 0.3, w * 0.6);
            if (w > 0.02 && rnd() < 0.03) tuft(q[0], q[1], 0.07);
            // ふちが欠けた所
            if (w > 0.016 && rnd() < 0.06) blob(q[0], q[1], 0.05 + rnd() * 0.07, '60,48,36', 0.6, 0.7);
          }
        };
        c.lineJoin = c.lineCap = 'round';
        for (const [x, z, a, len, w] of [
          [-9, -1.6, 0.2, 8, 0.03],
          [-3.2, 4.6, -1.3, 5, 0.026],
          [1.4, -4.7, 1.3, 6.5, 0.03],
          [9.1, 2.2, 3.3, 6.5, 0.028],
          [5.2, -4.7, 1.9, 3.4, 0.02],
          [-6.6, 4.6, -1.8, 2.8, 0.02],
          [6.8, 4.6, -1.2, 2.4, 0.018],
          [-7.5, -4.7, 1.1, 2.6, 0.018],
          [3.6, 0.6, 0.5, 2.2, 0.012],
          [-4.4, -0.8, 2.6, 2, 0.012],
        ])
          crack(x, z, a, len, w);
        // 土がのった所と、くつの跡
        for (let i = 0; i < 90; i++) {
          const [x, z] = any(edge);
          blob(
            x + (rnd() - 0.5) * 0.7,
            z + (rnd() - 0.5) * 0.7,
            0.2 + rnd() * 0.8,
            '158,126,86',
            0.2 + rnd() * 0.3,
            0.8
          );
        }
        for (let i = 0; i < 260; i++)
          at((x, z) => {
            const a = rnd() * TAU,
              l = 0.12 + rnd() * 0.3;
            c.strokeStyle = rnd() < 0.6 ? `rgba(60,50,40,${0.05 + rnd() * 0.08})` : 'rgba(226,214,190,.1)';
            c.lineWidth = (0.02 + rnd() * 0.04) * k;
            c.beginPath();
            c.moveTo(px(x), pz(z));
            c.quadraticCurveTo(
              px(x + Math.cos(a) * l * 0.5 + (rnd() - 0.5) * 0.1),
              pz(z + Math.sin(a) * l * 0.5),
              px(x + Math.cos(a) * l),
              pz(z + Math.sin(a) * l)
            );
            c.stroke();
          });
        c.restore();

        // 落ち葉
        for (let i = 0; i < 260; i++) {
          const x = (rnd() * 2 - 1) * 12,
            z = any([-1, 1]) * (3.6 + rnd() ** 0.7 * 7);
          c.fillStyle = any(['#8a5a20', '#a8782c', '#6f7a2c', '#7a3f1c', '#c09a4a']);
          c.save();
          c.translate(px(x), pz(z));
          c.rotate(rnd() * TAU);
          c.scale(1, 0.45);
          c.beginPath();
          c.arc(0, 0, (0.03 + rnd() * 0.04) * k, 0, TAU);
          c.fill();
          c.restore();
        }
        for (const [x, z, r, h, a] of shades) {
          blob(x + SHADE[0] * h * 0.5, z + SHADE[1] * h * 0.5, r * 1.25, '40,30,24', a);
          blob(x + SHADE[0] * h, z + SHADE[1] * h, r, '40,30,24', a * 0.8);
        }
        for (const [x, z, r, h] of trees) {
          const cx = x + SHADE[0] * h,
            cz = z + SHADE[1] * h;
          for (let i = 0; i < 210; i++) {
            const a = rnd() * TAU,
              q = r * Math.sqrt(rnd());
            blob(cx + Math.cos(a) * q, cz + Math.sin(a) * q, 0.3 + rnd() * 0.75, '40,32,28', 0.2, 0.8);
          }
          for (let i = 0; i < 70; i++) {
            const a = rnd() * TAU,
              q = r * 0.95 * Math.sqrt(rnd());
            blob(cx + Math.cos(a) * q, cz + Math.sin(a) * q, 0.1 + rnd() * 0.2, '250,228,184', 0.4, 0.8);
          }
        }
        // ふちは、外へ続く1つの色に
        const e = 2 * k;
        for (const [a, b, u, v] of [
          [0, 0, e, 0],
          [W, 0, W - e, 0],
          [0, 0, 0, e],
          [0, H, 0, H - e],
        ]) {
          const q = c.createLinearGradient(a, b, u, v);
          q.addColorStop(0, 'rgba(126,126,82,1)');
          q.addColorStop(0.15, 'rgba(126,126,82,1)');
          q.addColorStop(1, 'rgba(126,126,82,0)');
          c.fillStyle = q;
          c.fillRect(0, 0, W, H);
        }
      }),
      // こまかい砂と小石。くり返して重ねる
      fine = canvasTex(
        512,
        512,
        (c, w) => {
          c.fillStyle = '#808080';
          c.fillRect(0, 0, w, w);
          for (let i = 0; i < 30000; i++) {
            const v = rnd() < 0.5 ? 40 : 225;
            c.fillStyle = `rgba(${v},${v},${v},${0.05 + rnd() * 0.16})`;
            c.fillRect(rnd() * w, rnd() * w, 1 + rnd() * 2, 1 + rnd() * 2);
          }
          for (let i = 0; i < 90; i++) {
            const x = 6 + rnd() * (w - 12),
              y = 6 + rnd() * (w - 12),
              r = 0.8 + rnd() * 2;
            c.fillStyle = 'rgba(30,30,30,.4)';
            c.beginPath();
            c.ellipse(x + r * 0.5, y - r * 0.5, r * 1.1, r * 0.8, 0, 0, TAU);
            c.fill();
            c.fillStyle = `rgba(${170 + rnd() * 60},${170 + rnd() * 50},170,.7)`;
            c.beginPath();
            c.ellipse(x, y, r, r * 0.75, 0, 0, TAU);
            c.fill();
          }
        },
        false
      );
    fine.wrapS = fine.wrapT = T3.RepeatWrapping;
    const m = new T3.MeshLambertMaterial({ map: T });
    m.onBeforeCompile = s => {
      s.uniforms.uFine = { value: fine };
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vG;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvG = ( modelMatrix * vec4( position, 1. ) ).xz;'
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vG; uniform sampler2D uFine;')
        .replace(
          '#include <map_fragment>',
          '#include <map_fragment>\ndiffuseColor.rgb *= mix( .62, 1.38, texture2D( uFine, vG * .43 ).r ) * mix( .85, 1.15, texture2D( uFine, vG * .11 + .3 ).g );'
        );
    };
    const B = 90,
      q = new T3.PlaneGeometry(B, B),
      uv = q.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, 0.5 + ((uv.getX(i) - 0.5) * B) / (2 * X), 0.5 + ((uv.getY(i) - 0.5) * B) / (2 * Z));
    const o = new T3.Mesh(q, m);
    o.rotation.x = -Math.PI / 2;
    o.receiveShadow = true;
    o.userData.flat = true;
    g.add(o);
  }

  // ---- 白線：むかしだれかがペンキで引いた、外わくだけ。円も、まん中の線もない ----
  function lines(g) {
    const P = [],
      U = [],
      I = [],
      { CL, CW } = S,
      w = 0.03;
    const go = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0),
        n = Math.round(len / 0.16),
        u0 = rnd() * 9,
        b = P.length / 3,
        ph = rnd() * 9,
        nx = -(z1 - z0) / len,
        nz = (x1 - x0) / len;
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          s = t * len,
          off = 0.01 * Math.sin(s * 1.7 + ph) + (rnd() - 0.5) * 0.006,
          h = w * (0.94 + 0.2 * Math.sin(s * 3.1 + ph * 2));
        for (const q of [-1, 1]) {
          P.push(x0 + (x1 - x0) * t + nx * (off + q * h), 0.004, z0 + (z1 - z0) * t + nz * (off + q * h));
          U.push(s / 3.2 + u0, q * 0.5 + 0.5);
        }
        if (i < n) {
          const a = b + i * 2;
          I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
    };
    const e = w * 0.5;
    for (const s of [-1, 1]) {
      go(-CL, s * (CW - e), CL, s * (CW - e));
      go(s * (CL - e), -CW, s * (CL - e), CW);
    }
    const t = canvasTex(1024, 64, (c, W, H) => {
      c.clearRect(0, 0, W, H);
      for (let y = 0; y < H; y++) {
        const a = Math.min(1, Math.min(y, H - 1 - y) / 9);
        c.fillStyle = `rgba(240,236,224,${a * 0.88})`;
        c.fillRect(0, y, W, 1);
      }
      // はげた所
      c.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 2600; i++) {
        c.fillStyle = `rgba(0,0,0,${rnd() * 0.6})`;
        c.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 6, 1 + rnd() * 3);
      }
      for (let i = 0; i < 30; i++) {
        c.fillStyle = `rgba(0,0,0,${0.2 + rnd() * 0.5})`;
        c.beginPath();
        c.ellipse(rnd() * W, rnd() * H, 6 + rnd() * 30, 4 + rnd() * 16, 0, 0, TAU);
        c.fill();
      }
      for (let i = 0; i < 9; i++) {
        c.fillStyle = `rgba(0,0,0,${0.5 + rnd() * 0.3})`;
        c.fillRect(rnd() * W, 0, 3 + rnd() * 12, H);
      }
    });
    t.wrapS = T3.RepeatWrapping;
    const q = new T3.BufferGeometry();
    q.setAttribute('position', new T3.Float32BufferAttribute(P, 3));
    q.setAttribute(
      'normal',
      new T3.Float32BufferAttribute(
        P.map((_, i) => (i % 3 === 1 ? 1 : 0)),
        3
      )
    );
    q.setAttribute('uv', new T3.Float32BufferAttribute(U, 2));
    q.setIndex(I);
    const o = new T3.Mesh(
      q,
      new T3.MeshLambertMaterial({
        map: t,
        transparent: true,
        depthWrite: false,
        side: T3.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      })
    );
    o.receiveShadow = true;
    o.userData.flat = true;
    g.add(o);
  }

  View.Street = { ground, lines, onSlab };
})();
