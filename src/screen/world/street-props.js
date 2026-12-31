// ストリートの部品：土の地面、石灰の白線、手作りの支柱、塀、店、木、屋台、バイク、机とびん
(() => {
  'use strict';
  const S = self.Takraw;
  const T3 = self.THREE;
  const View = self.TakrawView;
  if (!T3) return;
  const { V3, rnd, SIGN, canvasTex } = View; // screen/world/parts.js

  const TAU = Math.PI * 2;
  const any = l => l[(rnd() * l.length) | 0];

  // 昼の光をうける材質。背景ぼかしの目印つき（PC）
  function day(c, o = {}, mark = 1) {
    const m = new T3.MeshLambertMaterial({ color: c, ...o });
    m.onBeforeCompile = s => {
      s.uniforms.uMark = self.TakrawLook.FL.uMark;
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uMark;')
        .replace(
          '#include <opaque_fragment>',
          `#include <opaque_fragment>\ngl_FragColor.a = 1. - ${mark.toFixed(2)} * uMark;`
        );
    };
    m.customProgramCacheKey = () => 'day' + mark;
    return m;
  }

  // 色つきの部品を集めて、1回で描く形にする
  function kit() {
    const P = [],
      N = [],
      C = [],
      I = [],
      base = new T3.Matrix4(),
      d = new T3.Object3D(),
      M = new T3.Matrix4(),
      nm = new T3.Matrix3(),
      v = V3(),
      c = new T3.Color();
    const push = (p, n) => {
      const k = 0.7 + 0.3 * Math.min(1, Math.max(0, p.y / 0.5)); // 地面ぎわは少し暗く
      P.push(p.x, p.y, p.z);
      N.push(n.x, n.y, n.z);
      C.push(c.r * k, c.g * k, c.b * k);
    };
    const K = {
      // 部品のまとまりの置き場所
      at(x, y, z, ry = 0, s = 1) {
        base
          .makeRotationY(ry)
          .scale(V3(s, s, s))
          .setPosition(x, y, z);
        return K;
      },
      add(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
        d.position.set(x, y, z);
        d.rotation.set(rx, ry, rz);
        d.updateMatrix();
        M.multiplyMatrices(base, d.matrix);
        nm.getNormalMatrix(M);
        c.set(color);
        const b = P.length / 3,
          { position: p, normal: n } = g.attributes,
          w = V3();
        for (let i = 0; i < p.count; i++)
          push(
            v.fromBufferAttribute(p, i).applyMatrix4(M),
            w.fromBufferAttribute(n, i).applyMatrix3(nm).normalize()
          );
        for (const i of g.index.array) I.push(i + b);
        g.dispose();
        return K;
      },
      box: (w, h, l, color, ...at) => K.add(new T3.BoxGeometry(w, h, l), color, ...at),
      can: (r0, r1, h, n, color, ...at) => K.add(new T3.CylinderGeometry(r1, r0, h, n), color, ...at),
      // a から b への棒
      rod(a, b, r, color, n = 5) {
        const A = V3(...a),
          D = V3(...b).sub(A),
          L = D.length(),
          g = new T3.CylinderGeometry(r, r, L, n, 1, true);
        g.applyQuaternion(new T3.Quaternion().setFromUnitVectors(V3(0, 1, 0), D.clone().normalize()));
        return K.add(g, color, ...A.addScaledVector(D, 0.5).toArray());
      },
      tri(a, b, e, color) {
        c.set(color);
        const l = [a, b, e].map(q => V3(...q).applyMatrix4(base)),
          n = l[1].clone().sub(l[0]).cross(l[2].clone().sub(l[0])).normalize(),
          k = P.length / 3;
        for (const q of l) push(q, n);
        I.push(k, k + 1, k + 2);
        return K;
      },
      mesh(m) {
        const g = new T3.BufferGeometry();
        g.setAttribute('position', new T3.Float32BufferAttribute(P, 3));
        g.setAttribute('normal', new T3.Float32BufferAttribute(N, 3));
        g.setAttribute('color', new T3.Float32BufferAttribute(C, 3));
        g.setIndex(I);
        return new T3.Mesh(g, m);
      },
    };
    return K;
  }

  // ---- 土の地面 ----
  // X・Z = 絵を敷く広さの半分（m）。ふちは同じ色にして、その外まで続ける
  const X = 22,
    Z = 18;
  // SHADE = 日の向きで決まる、高さ1mあたりの影のずれ
  const SHADE = [0.526, -0.547];

  // shades = 影を落とす物 [x, z, 半径, 高さ, 濃さ]、trees = 木もれ日を落とす木 [x, z, 半径, 高さ]
  function ground(g, lite, shades, trees) {
    const W = lite ? 1024 : 2048,
      H = Math.round((W * Z) / X),
      k = W / (2 * X),
      T = canvasTex(W, H, c => {
        const blob = (x, z, r, css, a, q = 1) => {
          c.save();
          c.translate((x + X) * k, (z + Z) * k);
          c.scale(r * k, r * k * q);
          const v = c.createRadialGradient(0, 0, 0, 0, 0, 1);
          v.addColorStop(0, `rgba(${css},${a})`);
          v.addColorStop(0.55, `rgba(${css},${a * 0.6})`);
          v.addColorStop(1, `rgba(${css},0)`);
          c.fillStyle = v;
          c.fillRect(-1, -1, 2, 2);
          c.restore();
        };
        c.fillStyle = '#b0835a';
        c.fillRect(0, 0, W, H);
        for (let i = 0; i < 150; i++)
          blob(
            (rnd() * 2 - 1) * (X - 4),
            (rnd() * 2 - 1) * (Z - 4),
            0.8 + rnd() * 3,
            any(['92,58,34', '222,186,140', '150,96,58']),
            0.05 + rnd() * 0.12,
            0.5 + rnd() * 0.7
          );
        // 毎日ふまれて、白っぽく固まったコート
        for (let i = 0; i < 46; i++)
          blob(
            (rnd() * 2 - 1) * 6.6,
            (rnd() * 2 - 1) * 3,
            1 + rnd() * 2.2,
            '226,190,146',
            0.07 + rnd() * 0.08,
            0.8
          );
        for (const s of [-1, 1]) blob(s * S.SERVE_X, 0, 0.9, '120,78,48', 0.24);
        // タイヤの跡
        c.lineCap = 'round';
        for (const [x0, z0, x1, z1, b] of [
          [-20, 9, 8, 13.5, 2],
          [-19, 10, 9, 12.2, 1.4],
          [9.4, -15, 9, 15, -0.8],
          [8.7, -14, 9.7, 15, 0.7],
          [-14, -13, -12.4, 14, 1.4],
        ])
          for (const [w, a] of [
            [0.2, 0.16],
            [0.09, 0.2],
          ]) {
            c.strokeStyle = `rgba(86,54,32,${a})`;
            c.lineWidth = w * k;
            c.beginPath();
            c.moveTo((x0 + X) * k, (z0 + Z) * k);
            c.quadraticCurveTo(
              ((x0 + x1) / 2 + b + X) * k,
              ((z0 + z1) / 2 + b + Z) * k,
              (x1 + X) * k,
              (z1 + Z) * k
            );
            c.stroke();
          }
        // 足あとと、足をすった跡
        for (let i = 0; i < 620; i++) {
          const x = (rnd() * 2 - 1) * 9.5,
            z = (rnd() * 2 - 1) * 5.4,
            a = rnd() * TAU,
            slide = rnd() < 0.22,
            l = slide ? 0.25 + rnd() * 0.35 : 0.13;
          c.strokeStyle =
            rnd() < 0.6 ? `rgba(98,62,38,${(slide ? 0.05 : 0.09) + rnd() * 0.08})` : 'rgba(240,208,166,.12)';
          c.lineWidth = (slide ? 0.025 : 0.055 + rnd() * 0.03) * k;
          c.beginPath();
          c.moveTo((x + X) * k, (z + Z) * k);
          c.quadraticCurveTo(
            (x + Math.cos(a) * l * 0.5 + (rnd() - 0.5) * 0.1 + X) * k,
            (z + Math.sin(a) * l * 0.5 + (rnd() - 0.5) * 0.1 + Z) * k,
            (x + Math.cos(a) * l + X) * k,
            (z + Math.sin(a) * l + Z) * k
          );
          c.stroke();
        }
        // はしの草
        for (let i = 0; i < 3400; i++) {
          const s = rnd() < 0.5,
            x = s ? (rnd() * 2 - 1) * X : any([-1, 1]) * (11.5 + rnd() ** 0.6 * 9),
            z = s ? any([-1, 1]) * (8.6 + rnd() ** 0.6 * 8) : (rnd() * 2 - 1) * Z;
          if (Math.sin(x * 0.9 + 2) + Math.sin(z * 1.3 + x * 0.3) < 0.35) continue;
          c.fillStyle = `rgba(${70 + rnd() * 60},${92 + rnd() * 46},${34 + rnd() * 20},${0.3 + rnd() * 0.4})`;
          c.fillRect((x + X) * k, (z + Z) * k, (0.03 + rnd() * 0.09) * k, (0.05 + rnd() * 0.12) * k);
        }
        // 落ち葉
        for (let i = 0; i < 240; i++) {
          const x = (rnd() * 2 - 1) * 16,
            z = any([-1, 1]) * (4.4 + rnd() * 9);
          c.fillStyle = any(['#8a5a20', '#a8782c', '#6f7a2c', '#7a3f1c', '#c09a4a']);
          c.save();
          c.translate((x + X) * k, (z + Z) * k);
          c.rotate(rnd() * TAU);
          c.scale(1, 0.45);
          c.beginPath();
          c.arc(0, 0, (0.035 + rnd() * 0.04) * k, 0, TAU);
          c.fill();
          c.restore();
        }
        for (const [x, z, r, h, a] of shades) {
          blob(x + SHADE[0] * h * 0.5, z + SHADE[1] * h * 0.5, r * 1.25, '50,28,20', a);
          blob(x + SHADE[0] * h, z + SHADE[1] * h, r, '50,28,20', a * 0.8);
        }
        for (const [x, z, r, h] of trees) {
          const cx = x + SHADE[0] * h,
            cz = z + SHADE[1] * h;
          for (let i = 0; i < 210; i++) {
            const a = rnd() * TAU,
              q = r * Math.sqrt(rnd());
            blob(cx + Math.cos(a) * q, cz + Math.sin(a) * q, 0.3 + rnd() * 0.75, '46,30,26', 0.24, 0.8);
          }
          for (let i = 0; i < 70; i++) {
            const a = rnd() * TAU,
              q = r * 0.95 * Math.sqrt(rnd());
            blob(cx + Math.cos(a) * q, cz + Math.sin(a) * q, 0.1 + rnd() * 0.2, '255,220,166', 0.5, 0.8);
          }
        }
        // ふちは、外へ続く1つの色に
        const e = 2.5 * k;
        for (const [x0, y0, x1, y1] of [
          [0, 0, e, 0],
          [W, 0, W - e, 0],
          [0, 0, 0, e],
          [0, H, 0, H - e],
        ]) {
          const v = c.createLinearGradient(x0, y0, x1, y1);
          v.addColorStop(0, 'rgba(160,120,84,1)');
          v.addColorStop(0.15, 'rgba(160,120,84,1)');
          v.addColorStop(1, 'rgba(160,120,84,0)');
          c.fillStyle = v;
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
          for (let i = 0; i < 150; i++) {
            const x = 6 + rnd() * (w - 12),
              y = 6 + rnd() * (w - 12),
              r = 1 + rnd() * 2.6;
            c.fillStyle = 'rgba(30,30,30,.4)';
            c.beginPath();
            c.ellipse(x + r * 0.5, y - r * 0.5, r * 1.1, r * 0.8, 0, 0, TAU);
            c.fill();
            c.fillStyle = `rgba(${170 + rnd() * 60},${170 + rnd() * 50},170,.75)`;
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

  // ---- 石灰で引いた白線：まっすぐすぎず、所々かすれる ----
  function lines(g) {
    const P = [],
      U = [],
      I = [],
      { CL, CW } = S,
      w = 0.034;
    const path = (at, len) => {
      const n = Math.max(6, Math.round(len / 0.16)),
        u0 = rnd() * 9,
        b = P.length / 3,
        ph = rnd() * 9;
      for (let i = 0; i <= n; i++) {
        const [x, z] = at(i / n),
          [x2, z2] = at(Math.min(1, (i + 0.01) / n)),
          [x1, z1] = at(Math.max(0, (i - 0.01) / n)),
          l = Math.hypot(x2 - x1, z2 - z1),
          nx = -(z2 - z1) / l,
          nz = (x2 - x1) / l,
          s = (i / n) * len,
          off = 0.012 * Math.sin(s * 1.9 + ph) + (rnd() - 0.5) * 0.008,
          h = w * (0.92 + 0.22 * Math.sin(s * 3.1 + ph * 2));
        for (const q of [-1, 1]) {
          P.push(x + nx * (off + q * h), 0.004, z + nz * (off + q * h));
          U.push(s / 1.6 + u0, q * 0.5 + 0.5);
        }
        if (i < n) {
          const a = b + i * 2;
          I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
    };
    const go = (x0, z0, x1, z1) =>
      path(t => [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t], Math.hypot(x1 - x0, z1 - z0));
    const e = w * 0.5;
    for (const s of [-1, 1]) {
      go(-CL, s * (CW - e), CL, s * (CW - e));
      go(s * (CL - e), -CW, s * (CL - e), CW);
      path(t => [s * S.SERVE_X + 0.32 * Math.cos(t * TAU), 0.32 * Math.sin(t * TAU)], 0.32 * TAU);
      for (const q of [-1, 1])
        path(
          t => [s * 0.88 * Math.cos((t * TAU) / 4), q * (CW - 0.88 * Math.sin((t * TAU) / 4))],
          (0.88 * TAU) / 4
        );
    }
    go(0, -CW, 0, CW);
    const t = canvasTex(512, 64, (c, W, H) => {
      c.clearRect(0, 0, W, H);
      for (let y = 0; y < H; y++) {
        const a = Math.min(1, Math.min(y, H - 1 - y) / 13);
        c.fillStyle = `rgba(250,246,236,${a * 0.9})`;
        c.fillRect(0, y, W, 1);
      }
      c.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 1500; i++) {
        c.fillStyle = `rgba(0,0,0,${rnd() * 0.5})`;
        c.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 5, 1 + rnd() * 3);
      }
      for (let i = 0; i < 9; i++) {
        c.fillStyle = `rgba(0,0,0,${0.15 + rnd() * 0.3})`;
        c.beginPath();
        c.ellipse(rnd() * W, rnd() * H, 8 + rnd() * 26, 5 + rnd() * 12, 0, 0, TAU);
        c.fill();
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

  // ---- 手作りの支柱：古タイヤにコンクリートを流して、竹を立てたもの ----
  function posts(K) {
    for (const s of [-1, 1]) {
      K.at(0, 0, s * 3.36);
      K.add(new T3.TorusGeometry(0.27, 0.105, 8, 20), 0x24221f, 0, 0.1, 0, Math.PI / 2);
      K.can(0.2, 0.2, 0.15, 14, 0x9c968a, 0, 0.09, 0);
      K.can(0.042, 0.036, 1.66, 10, 0xb9984e, 0, 0.83, 0);
      for (const y of [0.34, 0.68, 1.02, 1.36]) K.can(0.047, 0.047, 0.018, 10, 0x8a6c30, 0, y, 0);
      for (const y of [0.86, 1.5]) K.can(0.05, 0.05, 0.05, 8, 0xe8e0cc, 0, y, 0);
      K.rod([0, 1.52, 0], [0, 1.5, -s * 0.18], 0.009, 0xe8e0cc, 4);
      K.rod([0, 0.86, 0], [0, 0.86, -s * 0.18], 0.009, 0xe8e0cc, 4);
      // 引っぱるロープと、くい
      K.rod([0, 1.54, 0], [0, 0.06, s * 1.25], 0.008, 0xd8ceb4, 4);
      K.can(0.025, 0.02, 0.2, 6, 0x6a4a2c, 0, 0.08, s * 1.27, s * 0.35);
    }
  }

  // ---- 塀：波トタン。色と、さびがまちまち ----
  function fence(g, runs) {
    const PANELS = 8,
      t = canvasTex(1024, 256, (c, W, H) => {
        const w = W / PANELS,
          tone = ['#8f9a9c', '#6f9a94', '#a0a29a', '#8a5a40', '#7f93a4', '#a4a89c', '#77958a', '#98785a'];
        for (let i = 0; i < PANELS; i++) {
          c.fillStyle = tone[i];
          c.fillRect(i * w, 0, w, H);
          for (let j = 0; j < 12; j++) {
            const x = i * w + (j * w) / 12,
              v = c.createLinearGradient(x, 0, x + w / 12, 0);
            v.addColorStop(0, 'rgba(0,0,0,.3)');
            v.addColorStop(0.45, 'rgba(255,255,255,.22)');
            v.addColorStop(1, 'rgba(0,0,0,.3)');
            c.fillStyle = v;
            c.fillRect(x, 0, w / 12 + 1, H);
          }
          for (let j = 0; j < 22; j++) {
            const x = i * w + rnd() * w,
              y = rnd() < 0.5 ? 0 : H * (0.6 + rnd() * 0.4),
              l = 14 + rnd() * 80;
            const v = c.createLinearGradient(0, y - l * 0.3, 0, y + l);
            v.addColorStop(0, `rgba(122,58,24,${0.2 + rnd() * 0.4})`);
            v.addColorStop(1, 'rgba(122,58,24,0)');
            c.fillStyle = v;
            c.fillRect(x, y - l * 0.3, 2 + rnd() * 9, l * 1.3);
          }
          c.fillStyle = 'rgba(0,0,0,.35)';
          c.fillRect(i * w, 0, 2, H);
        }
        const v = c.createLinearGradient(0, H * 0.7, 0, H);
        v.addColorStop(0, 'rgba(120,76,44,0)');
        v.addColorStop(1, 'rgba(120,76,44,.75)');
        c.fillStyle = v;
        c.fillRect(0, 0, W, H);
      });
    t.wrapS = T3.RepeatWrapping;
    const list = [];
    for (const [x0, z0, x1, z1, h] of runs) {
      const l = Math.hypot(x1 - x0, z1 - z0),
        n = Math.round(l / 1.1);
      for (let i = 0; i < n; i++) {
        const q = new T3.PlaneGeometry(l / n, h + (rnd() - 0.5) * 0.24),
          a = q.attributes.uv,
          p = (rnd() * PANELS) | 0,
          k = (i + 0.5) / n;
        for (let j = 0; j < a.count; j++) a.setX(j, (a.getX(j) + p) / PANELS);
        const o = new T3.Mesh(q, null);
        o.position.set(x0 + (x1 - x0) * k, h / 2, z0 + (z1 - z0) * k);
        o.rotation.y = Math.atan2(-(z1 - z0), x1 - x0) + (rnd() - 0.5) * 0.05;
        o.rotation.z = (rnd() - 0.5) * 0.02;
        g.add(o);
        list.push(o);
      }
    }
    list[0].material = day(0xffffff, { map: t, side: T3.DoubleSide });
    View.bake(g, list);
  }

  // ---- 2階建ての店と家。絵は4軒ぶんで、何度も使う ----
  function shops(g, lite, K, list) {
    const q = lite ? 1 : 2,
      N = 5,
      t = canvasTex(1280 * q, 352 * q, c => {
        c.scale(q, q);
        const wall = ['#e8c98e', '#8fb8b0', '#e0a48c', '#d9d3bf', '#a9bcd0'],
          trim = ['#7a4a2a', '#2f5a5c', '#7a3a34', '#5a5a4a', '#37507a'],
          word = ['ก๋วยเตี๋ยว', 'กาแฟเย็น', 'ส้มตำ', 'ซ่อมรถ', 'น้ำแข็ง'];
        for (let i = 0; i < N; i++) {
          c.save();
          c.translate(i * 256, 0);
          c.beginPath();
          c.rect(0, 0, 256, 352);
          c.clip();
          c.fillStyle = wall[i];
          c.fillRect(0, 0, 256, 352);
          // 雨のしみ
          for (let j = 0; j < 40; j++) {
            const x = rnd() * 256,
              y = any([0, 150, 176]),
              l = 20 + rnd() * 90,
              v = c.createLinearGradient(0, y, 0, y + l);
            v.addColorStop(0, `rgba(60,50,40,${0.08 + rnd() * 0.18})`);
            v.addColorStop(1, 'rgba(60,50,40,0)');
            c.fillStyle = v;
            c.fillRect(x, y, 3 + rnd() * 16, l);
          }
          // 2階のまど（よろい戸）
          for (const x of [26, 144]) {
            c.fillStyle = trim[i];
            c.fillRect(x - 5, 40, 96, 92);
            const open = rnd() < 0.5;
            c.fillStyle = open ? '#1d2126' : trim[(i + 1) % N];
            c.fillRect(x, 45, 86, 82);
            c.fillStyle = open ? 'rgba(255,220,160,.35)' : 'rgba(0,0,0,.28)';
            for (let y = 50; y < 124; y += open ? 40 : 7) c.fillRect(x + 3, y, 80, open ? 3 : 2.5);
            c.fillStyle = trim[i];
            c.fillRect(x + 41, 45, 4, 82);
          }
          // 1階：開いた店か、しまったシャッター
          c.fillStyle = '#6a5c4a';
          c.fillRect(0, 160, 256, 9);
          if (i % 5 === 3) {
            for (let y = 200; y < 346; y += 8) {
              c.fillStyle = (y / 8) % 2 ? '#9aa3a6' : '#7d878a';
              c.fillRect(20, y, 216, 8);
            }
          } else {
            const v = c.createLinearGradient(0, 196, 0, 352);
            v.addColorStop(0, '#3a2a1c');
            v.addColorStop(1, '#171210');
            c.fillStyle = v;
            c.fillRect(18, 196, 220, 156);
            for (const y of [226, 256, 286]) {
              c.fillStyle = '#7a5a36';
              c.fillRect(30, y, 128, 4);
              for (let x = 34; x < 152; x += 9 + rnd() * 6) {
                c.fillStyle = any(['#c8442c', '#e8b83a', '#4a8a5a', '#d8d0b8', '#3a6a9a', '#c87a3a']);
                const h = 8 + rnd() * 12;
                c.fillRect(x, y - h, 6, h);
              }
            }
            const L = c.createRadialGradient(200, 216, 2, 200, 216, 60);
            L.addColorStop(0, 'rgba(255,236,190,.95)');
            L.addColorStop(0.2, 'rgba(255,214,140,.5)');
            L.addColorStop(1, 'rgba(255,190,110,0)');
            c.fillStyle = L;
            c.fillRect(130, 160, 126, 130);
          }
          // 手描きの看板（どこにでもある言葉だけ：めん、つめたいコーヒー、サラダ、修理、氷）
          c.fillStyle = ['#c8362a', '#f0e6cc', '#2f7a4a', '#f0c232', '#2a62a8'][i];
          c.fillRect(24, 170, 208, 30);
          c.fillStyle = i === 1 || i === 3 ? '#7a2a1c' : '#fff6de';
          c.font = '700 22px Kanit,"Noto Sans Thai",Thonburi,sans-serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(word[i], 128, 186, 190);
          const d = c.createLinearGradient(0, 300, 0, 352);
          d.addColorStop(0, 'rgba(110,74,46,0)');
          d.addColorStop(1, 'rgba(110,74,46,.6)');
          c.fillStyle = d;
          c.fillRect(0, 300, 256, 52);
          c.restore();
        }
      }),
      l = [];
    // list = [x, z, 向き, 幅, 高さ, 絵の番号]
    for (const [x, z, ry, w, h, i] of list) {
      const p = new T3.PlaneGeometry(w, h),
        a = p.attributes.uv;
      for (let j = 0; j < a.count; j++) a.setX(j, (a.getX(j) + i) / N);
      const o = new T3.Mesh(p, null);
      o.position.set(x, h / 2, z);
      o.rotation.y = ry;
      g.add(o);
      l.push(o);
      K.at(x, 0, z, ry);
      // 屋根・日よけ・室外機
      K.box(w + 0.3, 0.16, 1.5, any([0x8a4a34, 0x7d8688, 0x6a6f6a]), 0, h + 0.05, -0.4, -0.12);
      K.box(w, h, 0.05, 0x9a8c74, 0, h / 2, -3);
      for (const s of [-1, 1]) K.box(0.05, h, 3, 0xb0a084, (s * w) / 2, h / 2, -1.5);
      const col = any([0xc8442c, 0x2f7a6a, 0xd8a83a, 0x3a5f94, 0xb8b4a6]);
      for (let k = 0; k < 6; k++)
        K.box(w / 6, 0.03, 1.5, k % 2 ? col : 0xefe6d0, (-0.5 + (k + 0.5) / 6) * w, h * 0.51, 0.7, 0.32);
      K.box(0.7, 0.5, 0.35, 0xd0cfc6, w * 0.28 * any([-1, 1]), h * 0.6, 0.2);
    }
    l[0].material = day(0xffffff, { map: t });
    View.bake(g, l);
  }

  // ---- 大きな木：幹は部品、葉は、葉のかたまりの絵を何枚も重ねる ----
  function trees(g, lite, K, list) {
    const t = canvasTex(256, 256, (c, w) => {
        c.clearRect(0, 0, w, w);
        for (let i = 0; i < 420; i++) {
          const a = rnd() * TAU,
            r = 118 * rnd() ** 0.62 * (0.72 + 0.28 * Math.sin(a * 5 + 1)),
            k = rnd();
          c.fillStyle = `rgb(${52 + k * 70},${84 + k * 66},${30 + k * 26})`;
          c.beginPath();
          c.ellipse(
            w / 2 + Math.cos(a) * r,
            w / 2 + Math.sin(a) * r,
            7 + rnd() * 5,
            3.4 + rnd() * 2,
            rnd() * TAU,
            0,
            TAU
          );
          c.fill();
        }
      }),
      m = day(0xffffff, { map: t, alphaTest: 0.45, side: T3.DoubleSide }),
      l = [],
      hook = m.onBeforeCompile;
    // 葉のうらも、表と同じ明るさにする
    m.onBeforeCompile = s => {
      hook(s);
      s.fragmentShader = s.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;'
      );
    };
    m.customProgramCacheKey = () => 'leaf';
    for (const [x, z, r, h] of list) {
      K.at(x, 0, z);
      const bark = 0x6a5038;
      K.can(0.34, 0.24, h * 0.62, 8, bark, 0, h * 0.31, 0, 0.03, 0, 0.05);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + rnd();
        K.rod(
          [0, h * 0.52, 0],
          [Math.cos(a) * r * 0.55, h * (0.86 + rnd() * 0.14), Math.sin(a) * r * 0.55],
          0.09,
          bark
        );
      }
      // 平たい丸のまわりに葉のかたまりを置く。面の向きは中心から外へそろえ、丸く日を受けるようにする
      const n = lite ? 46 : 90;
      for (let i = 0; i < n; i++) {
        const y = 1 - ((i + 0.5) / n) * 1.55,
          a = i * 2.4 + rnd() * 0.5,
          q = Math.sqrt(1 - Math.min(1, y * y)),
          k = 0.72 + rnd() * 0.24,
          s = r * (0.5 + rnd() * 0.26),
          v = V3(Math.cos(a) * q, y, Math.sin(a) * q),
          o = new T3.Mesh(new T3.PlaneGeometry(s, s), m),
          N = o.geometry.attributes.normal;
        o.position.set(x + v.x * r * k, h + (0.12 + v.y * 0.5) * r * k, z + v.z * r * k);
        o.quaternion.setFromUnitVectors(V3(0, 0, 1), v);
        o.rotateX((rnd() - 0.5) * 1.3);
        o.rotateY((rnd() - 0.5) * 1.3);
        o.rotateZ(rnd() * TAU);
        o.updateMatrix();
        v.y += 0.25;
        v.normalize().applyQuaternion(o.quaternion.clone().invert());
        for (let j = 0; j < N.count; j++) N.setXYZ(j, v.x, v.y, v.z);
        g.add(o);
        l.push(o);
      }
    }
    View.bake(g, l);
  }

  // ---- まわりの物 ----
  // パラソル：r = 半径、h = 高さ
  function parasol(K, r, h, a, b) {
    K.can(0.03, 0.03, h, 6, 0xc9c6bc, 0, h / 2, 0);
    for (let i = 0; i < 8; i++)
      K.add(
        new T3.ConeGeometry(r, r * 0.36, 1, 1, true, (i / 8) * TAU, TAU / 8),
        i % 2 ? a : b,
        0,
        h - r * 0.1,
        0
      );
  }

  // 飲み物の台：低い机、びん、コップ、氷のバケツ
  function table(K, x, z) {
    const c = any([0xc23a2c, 0x2a5fae, 0xd8d4c6]);
    K.at(x, 0, z, rnd() * TAU);
    K.can(0.36, 0.36, 0.03, 12, c, 0, 0.44, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      K.rod(
        [Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3],
        [Math.cos(a) * 0.24, 0.43, Math.sin(a) * 0.24],
        0.018,
        c
      );
    }
    const n = 2 + ((rnd() * 3) | 0);
    for (let i = 0; i < n; i++) bottle(K, (rnd() - 0.5) * 0.4, 0.455, (rnd() - 0.5) * 0.4);
    for (let i = 0; i < 3; i++) {
      const a = rnd() * TAU;
      K.can(
        0.026,
        0.034,
        0.1,
        7,
        any([0xd89a30, 0xdfe6e4, 0xd89a30]),
        Math.cos(a) * 0.26,
        0.505,
        Math.sin(a) * 0.26
      );
    }
    K.can(0.1, 0.09, 0.025, 10, 0xf0ece0, 0.08, 0.465, -0.05);
    if (rnd() < 0.6) {
      K.can(0.11, 0.15, 0.24, 10, any([0x2f7fc0, 0xd8d8d0, 0xc8402e]), 0.52, 0.12, 0.1);
      K.can(0.13, 0.13, 0.02, 10, 0xeaf4f6, 0.52, 0.235, 0.1);
      bottle(K, 0.52, 0.14, 0.12, 0.25);
    }
  }
  // びん：無地の茶色か緑（商品の名前や絵は入れない）
  function bottle(K, x, y, z, tilt = 0) {
    const c = any([0x5a2c0c, 0x5a2c0c, 0x2c5a34]);
    K.can(0.034, 0.034, 0.18, 7, c, x, y + 0.09, z, tilt);
    K.can(0.032, 0.013, 0.05, 7, c, x, y + 0.205, z + tilt * 0.13, tilt);
    K.can(0.013, 0.013, 0.07, 6, c, x, y + 0.26, z + tilt * 0.18, tilt);
  }

  // 小型のバイク
  function bike(K, x, z, ry, c) {
    K.at(x, 0, z, ry);
    const dark = 0x1d1d20,
      steel = 0x8f9498;
    for (const q of [-0.6, 0.6]) {
      K.add(new T3.TorusGeometry(0.25, 0.045, 6, 16), dark, 0, 0.29, q, 0, Math.PI / 2);
      K.can(0.06, 0.06, 0.08, 8, steel, 0, 0.29, q, 0, 0, Math.PI / 2);
    }
    K.box(0.1, 0.2, 0.62, steel, 0, 0.34, 0.02);
    K.box(0.2, 0.2, 0.66, c, 0, 0.6, -0.32, -0.12);
    K.box(0.1, 0.12, 0.5, c, 0, 0.47, 0.16, 0.5);
    K.box(0.3, 0.42, 0.07, c, 0, 0.6, 0.42, -0.42);
    K.box(0.22, 0.09, 0.66, dark, 0, 0.75, -0.26, -0.05);
    K.box(0.13, 0.04, 0.42, c, 0, 0.58, 0.62, 0.1);
    for (const s of [-1, 1]) K.rod([s * 0.06, 0.29, 0.6], [s * 0.05, 0.92, 0.38], 0.02, steel);
    K.rod([-0.3, 0.98, 0.32], [0.3, 0.98, 0.32], 0.018, dark);
    K.box(0.15, 0.15, 0.13, c, 0, 0.93, 0.42);
    K.can(0.055, 0.055, 0.03, 10, 0xfff3d0, 0, 0.93, 0.49, Math.PI / 2);
    for (const s of [-1, 1]) {
      K.rod([s * 0.24, 0.98, 0.34], [s * 0.32, 1.14, 0.36], 0.008, dark, 4);
      K.box(0.1, 0.06, 0.02, steel, s * 0.33, 1.16, 0.36);
    }
    K.rod([0.13, 0.3, -0.05], [0.16, 0.36, -0.75], 0.04, steel, 7);
    K.box(0.18, 0.06, 0.04, 0xc8281c, 0, 0.62, -0.67);
  }

  // 食べ物の屋台
  function cart(K, x, z, ry, c) {
    K.at(x, 0, z, ry);
    K.box(1.9, 0.7, 0.8, c, 0, 0.72, 0);
    K.box(2.0, 0.05, 0.95, 0xc9ccca, 0, 1.09, 0);
    for (const q of [-0.62, 0.62]) {
      K.add(new T3.TorusGeometry(0.28, 0.03, 5, 14), 0x26262a, q, 0.31, 0.44);
      K.add(new T3.TorusGeometry(0.28, 0.03, 5, 14), 0x26262a, q, 0.31, -0.44);
    }
    for (const q of [-0.92, 0.1]) K.rod([q, 1.1, -0.35], [q, 1.62, -0.35], 0.015, 0xb8bcba);
    for (const q of [-0.92, 0.1]) K.rod([q, 1.1, 0.35], [q, 1.62, 0.35], 0.015, 0xb8bcba);
    K.box(1.08, 0.03, 0.76, 0xb8bcba, -0.41, 1.63, 0);
    K.box(1.02, 0.02, 0.7, 0xd8dcd8, -0.41, 1.36, 0);
    for (let i = 0; i < 16; i++) {
      const y = i % 2 ? 1.12 : 1.375;
      K.box(
        0.1 + rnd() * 0.05,
        0.07 + rnd() * 0.06,
        0.16,
        any([0xd86a2c, 0xc8a03a, 0x5a8a3a, 0xb83a2a, 0xe8dcb8]),
        -0.86 + ((i / 2) | 0) * 0.125,
        y + 0.05,
        0.18 - rnd() * 0.3
      );
    }
    K.can(0.2, 0.2, 0.2, 12, 0x9ea4a4, 0.6, 1.2, 0.05);
    K.can(0.2, 0.05, 0.07, 12, 0xb8bebe, 0.6, 1.33, 0.05);
    for (let i = 0; i < 4; i++) bottle(K, 0.3 + i * 0.09, 1.11, 0.34);
  }

  // 日なたで寝ている犬
  function dog(K, x, z, ry) {
    const c = 0xb98a55,
      b = (r, sx, sy, sz, ...at) => {
        const q = new T3.SphereGeometry(r, 9, 7);
        q.scale(sx, sy, sz);
        K.add(q, c, ...at);
      };
    K.at(x, 0, z, ry);
    b(0.13, 2.1, 0.85, 1.05, 0, 0.1, 0);
    b(0.085, 1.15, 0.85, 1, 0.34, 0.075, 0.07);
    b(0.045, 1.5, 0.8, 0.9, 0.44, 0.05, 0.09);
    for (const s of [-1, 1]) {
      const q = new T3.ConeGeometry(0.032, 0.07, 4);
      K.add(q, 0x7a5630, 0.31, 0.15, 0.07 + s * 0.045);
    }
    K.rod([0.18, 0.04, 0.1], [0.34, 0.025, 0.27], 0.024, c);
    K.rod([0.12, 0.04, 0.1], [0.24, 0.025, 0.3], 0.024, c);
    K.rod([-0.18, 0.04, 0.1], [-0.05, 0.025, 0.28], 0.026, c);
    K.rod([-0.25, 0.07, 0], [-0.4, 0.03, 0.14], 0.018, c);
  }

  // 布の看板（手描き）
  function cloths(g, list) {
    const t = canvasTex(1024, 192, (c, w, h) => {
      c.fillStyle = '#efe6d0';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) {
        const x = rnd() * w,
          v = c.createLinearGradient(x, 0, x + 40, 0);
        v.addColorStop(0, 'rgba(90,60,30,0)');
        v.addColorStop(0.5, `rgba(90,60,30,${0.04 + rnd() * 0.08})`);
        v.addColorStop(1, 'rgba(90,60,30,0)');
        c.fillStyle = v;
        c.fillRect(x, 0, 40, h);
      }
      c.strokeStyle = '#c8362a';
      c.lineWidth = 9;
      c.strokeRect(16, 16, w - 32, h - 32);
      c.font = '800 104px Kanit,"M PLUS 1",sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#c8362a';
      c.fillText(SIGN, w / 2 + 4, h / 2 + 9, w * 0.86);
      c.fillStyle = '#1f3f7a';
      c.fillText(SIGN, w / 2, h / 2 + 5, w * 0.86);
    });
    const l = [];
    for (const [x, y, z, ry, w] of list) {
      const p = new T3.PlaneGeometry(w, w * 0.19, 14, 1),
        a = p.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const k = a.getX(i) / w;
        a.setY(i, a.getY(i) - 0.16 * (1 - 4 * k * k));
        a.setZ(i, 0.05 * Math.sin(k * 21));
      }
      p.computeVertexNormals();
      const o = new T3.Mesh(p, null);
      o.position.set(x, y, z);
      o.rotation.y = ry;
      g.add(o);
      l.push(o);
    }
    l[0].material = day(0xffffff, { map: t, side: T3.DoubleSide });
    View.bake(g, l);
  }

  // チョークの得点板。数字は試合の得点
  function chalk(g, K, x, z, ry) {
    const t = canvasTex(256, 192, () => {}),
      c = t.image.getContext('2d');
    let was = null;
    const o = new T3.Mesh(new T3.PlaneGeometry(0.8, 0.6), day(0xffffff, { map: t }, 0.5));
    o.position.set(x, 0.78, z);
    o.rotation.set(0, ry, 0);
    o.rotateX(-0.16);
    g.add(o);
    K.at(x, 0, z, ry);
    K.box(0.88, 0.68, 0.03, 0x7a5232, 0, 0.78, -0.022, -0.16);
    for (const s of [-1, 1]) {
      K.rod([s * 0.34, 0, 0.12], [s * 0.34, 1.08, -0.08], 0.018, 0x7a5232);
      K.rod([s * 0.34, 0, -0.42], [s * 0.34, 1.06, -0.09], 0.018, 0x7a5232);
    }
    return (a, b) => {
      if (was === a + '-' + b) return;
      was = a + '-' + b;
      c.fillStyle = '#25392f';
      c.fillRect(0, 0, 256, 192);
      for (let i = 0; i < 24; i++) {
        c.fillStyle = `rgba(220,230,220,${0.02 + Math.random() * 0.04})`;
        c.beginPath();
        c.ellipse(Math.random() * 256, Math.random() * 192, 50, 14, Math.random() - 0.5, 0, TAU);
        c.fill();
      }
      c.strokeStyle = 'rgba(240,240,226,.8)';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(129, 34);
      c.lineTo(126, 160);
      c.stroke();
      c.fillStyle = 'rgba(248,246,232,.95)';
      c.font = '700 104px Kanit,"M PLUS 1",sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(a, 66, 104, 100);
      c.fillText(b, 192, 100, 100);
      t.needsUpdate = true;
    };
  }

  View.Street = {
    day,
    kit,
    ground,
    lines,
    posts,
    fence,
    shops,
    trees,
    parasol,
    table,
    bottle,
    bike,
    cart,
    dog,
    cloths,
    chalk,
  };
})();
