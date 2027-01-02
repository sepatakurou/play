// ストリートの部品：拾った木の棒の支柱、塀、木、物干し、バイク、机とびん、犬、がらくた
(() => {
  'use strict';
  const S = self.Takraw;
  const T3 = self.THREE;
  const View = self.TakrawView;
  if (!T3) return;
  const { V3, rnd, canvasTex } = View; // screen/world/parts.js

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

  // 石やブロックのかけら
  const rock = (K, r, x, y, z, color = 0x8d8576) => {
    const q = new T3.SphereGeometry(r, 6, 4);
    q.scale(1.1 + rnd() * 0.3, 0.7 + rnd() * 0.2, 0.9 + rnd() * 0.3);
    K.add(q, color, x, y, z, rnd(), rnd() * TAU, rnd());
  };

  // ---- 支柱：その辺で拾った木の枝と、角材。ひもとぼろ布で、網をしばりつける ----
  function posts(K) {
    const bark = 0x7b5f44,
      cutC = 0xcdb083,
      cord = 0xe4d9b4;
    // 枝分かれした木の枝。さびたペンキの缶に、石をつめて立てる
    K.at(0, 0, -3.38);
    // [x, y, z, 太さ] の列
    const go = pts => {
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1],
          b = pts[i],
          A = V3(...a),
          D = V3(...b).sub(A),
          q = new T3.CylinderGeometry(b[3], a[3], D.length() + 0.012, 7);
        q.applyQuaternion(new T3.Quaternion().setFromUnitVectors(V3(0, 1, 0), D.clone().normalize()));
        K.add(q, bark, ...A.addScaledVector(D, 0.5).toArray());
      }
    };
    go([
      [0.04, 0, -0.03, 0.055],
      [-0.03, 0.42, 0.01, 0.05],
      [0.035, 0.86, -0.02, 0.046],
      [-0.012, 1.25, 0.005, 0.043],
      [0.01, 1.5, 0, 0.04],
    ]);
    go([
      [0.01, 1.48, 0, 0.034],
      [0.09, 1.66, -0.03, 0.028],
      [0.12, 1.86, -0.1, 0.02],
    ]);
    go([
      [0.01, 1.48, 0, 0.032],
      [-0.08, 1.64, 0.02, 0.026],
      [-0.1, 1.78, 0.07, 0.02],
    ]);
    go([
      [0.03, 0.9, -0.02, 0.026],
      [0.13, 1.02, -0.07, 0.018],
    ]);
    K.can(0.021, 0.021, 0.006, 7, cutC, 0.123, 1.865, -0.107, 0.3, 0, -0.1);
    K.can(0.019, 0.019, 0.006, 7, cutC, 0.137, 1.026, -0.074, 0.5, 0, -0.8);
    K.can(0.165, 0.175, 0.34, 14, 0xb9b2a0, 0, 0.17, 0);
    for (const [y, c] of [
      [0.02, 0x7a4426],
      [0.21, 0x3f6f8c],
      [0.335, 0x8a5434],
    ])
      K.can(0.179, 0.179, 0.035, 14, c, 0, y, 0);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      rock(
        K,
        0.05 + rnd() * 0.02,
        Math.cos(a) * 0.105,
        0.35,
        Math.sin(a) * 0.105,
        any([0x8d8576, 0xa39a88, 0x766e60])
      );
    }
    // 角材。ペンキの残った古い柱を、ブロックとレンガではさむ
    K.at(0, 0, 3.38);
    K.box(0.085, 1.78, 0.05, 0xa9875a, 0.012, 0.88, 0.018, 0.022, 0.12, -0.014);
    K.box(0.087, 0.5, 0.052, 0x6f97a0, 0.02, 0.46, 0.012, 0.022, 0.12, -0.014);
    K.box(0.02, 0.07, 0.012, 0x4a4038, 0, 1.55, -0.03, 0.4);
    const block = (x, y, z, ry, c = 0xa29c90) => {
      K.box(0.39, 0.19, 0.17, c, x, y, z, 0, ry);
      for (const q of [-0.09, 0.09])
        K.box(0.12, 0.194, 0.09, 0x4c463e, x + Math.cos(ry) * q, y, z - Math.sin(ry) * q, 0, ry);
    };
    block(0.02, 0.095, -0.14, 0.05);
    block(-0.03, 0.095, 0.17, -0.1);
    block(0.01, 0.285, 0.15, 0.16, 0xada698);
    for (const [x, y, z, a] of [
      [0.16, 0.035, 0.02, 1.4],
      [-0.17, 0.035, 0.02, 1.7],
      [-0.02, 0.225, -0.14, 0.3],
    ])
      K.box(0.2, 0.065, 0.095, any([0xa8643f, 0xb97450]), x, y, z, 0, a);
    rock(K, 0.08, 0.3, 0.04, 0.2);
    // ななめの、つっかえ棒
    K.rod([0.02, 0.98, 0.04], [0.5, 0.02, 0.42], 0.02, 0x8a6b48, 6);
    // ひも：網の上と下をしばり、外へ引っぱって、石に結ぶ
    for (const s of [-1, 1]) {
      const z = s * 3.38;
      K.at(0, 0, 0);
      for (const [y, n] of [
        [1.545, 4],
        [0.84, 3],
      ]) {
        for (let i = 0; i < n; i++)
          K.add(
            new T3.TorusGeometry(s < 0 ? 0.047 : 0.055, 0.0085, 4, 12),
            cord,
            0.005,
            y - 0.02 + i * 0.016,
            z,
            Math.PI / 2 + (rnd() - 0.5) * 0.3
          );
        K.rod([0, y, z], [0, y - 0.004, s * 3.17], 0.009, cord, 4);
      }
      K.rod([0.02, 1.52, z], [0.04, 1.3, z + s * 0.03], 0.006, cord, 4); // 余ったひも
      K.rod([0, 1.55, z], [0.1, 0.07, s * 4.62], 0.007, cord, 4);
      rock(K, 0.13, 0.1, 0.07, s * 4.66, 0x8f8778);
    }
    // 上のひもに結んだ、ぼろ布。網の高さが見えやすい
    for (const [z, c, l] of [
      [-2.62, 0xc8402e, 0.15],
      [-1.71, 0xf0ebdc, 0.11],
      [-0.66, 0x3a6fa8, 0.14],
      [0.42, 0xf0ebdc, 0.13],
      [1.38, 0xd8a532, 0.12],
      [2.51, 0xc8402e, 0.14],
    ]) {
      const y = S.netTop(z) - 0.006;
      K.box(0.022, 0.03, 0.036, c, 0, y - 0.01, z);
      for (const [d, m] of [
        [-0.018, 1],
        [0.02, 0.72],
      ])
        for (const f of [0.012, -0.012])
          K.tri([f, y, z + d - 0.014], [f * 1.6, y - l * m, z + d * 1.7], [f, y, z + d + 0.014], c);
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
      for (let i = 0; i < 5 && r > 2; i++) {
        const a = (i / 5) * TAU + rnd();
        K.rod(
          [0, h * 0.52, 0],
          [Math.cos(a) * r * 0.55, h * (0.86 + rnd() * 0.14), Math.sin(a) * r * 0.55],
          0.09,
          bark
        );
      }
      // 平たい丸のまわりに葉のかたまりを置く。面の向きは中心から外へそろえ、丸く日を受けるようにする
      const n = (lite ? 46 : 90) * (r < 2 ? 0.32 : 1); // 低いしげみは少なめ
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
  // 小さな机：びんとコップ
  function table(K, x, z) {
    K.at(x, 0, z, 0.3);
    // さかさにした木箱
    K.box(0.6, 0.05, 0.44, 0xa07a4e, 0, 0.42, 0);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++)
        K.box(0.58, 0.09, 0.02, any([0xa07a4e, 0x8f6b43, 0xae875a]), 0, 0.08 + i * 0.13, s * 0.2);
      K.box(0.03, 0.4, 0.4, 0x8a6640, s * 0.28, 0.2, 0);
    }
    bottle(K, -0.14, 0.445, 0.05);
    bottle(K, 0.02, 0.445, -0.1);
    for (const [a, b] of [
      [0.17, 0.08],
      [-0.02, 0.13],
    ])
      K.can(0.026, 0.034, 0.1, 7, 0xd89a30, a, 0.495, b);
    K.can(0.09, 0.075, 0.03, 10, 0xe9e4d4, 0.19, 0.46, -0.1);
  }
  // びん：無地の茶色か緑（商品の名前や絵は入れない）
  function bottle(K, x, y, z, tilt = 0) {
    const c = any([0x5a2c0c, 0x5a2c0c, 0x2c5a34]);
    K.can(0.034, 0.034, 0.18, 7, c, x, y + 0.09, z, tilt);
    K.can(0.032, 0.013, 0.05, 7, c, x, y + 0.205, z + tilt * 0.13, tilt);
    K.can(0.013, 0.013, 0.07, 6, c, x, y + 0.26, z + tilt * 0.18, tilt);
  }

  // 竹の台：すのこの上に座ったり寝たりする、縁側のような台。上の高さは 0.42
  function bed(K, x, z, ry) {
    K.at(x, 0, z, ry);
    const wood = [0xb99a5e, 0xa98a50, 0xc4a76c, 0xa07f48];
    for (let i = 0; i < 15; i++) K.box(2.5, 0.022, 0.062, any(wood), 0, 0.409, -0.49 + i * 0.07);
    for (const X of [-1.05, 0, 1.05]) {
      K.rod([X, 0.37, -0.52], [X, 0.37, 0.52], 0.03, 0x8f7040, 6);
      for (const Z of [-0.42, 0.42]) K.rod([X, 0, Z], [X, 0.385, Z], 0.036, 0x8a6b3c, 6);
    }
    for (const Z of [-0.42, 0.42]) K.rod([-1.2, 0.33, Z], [1.2, 0.33, Z], 0.026, 0x94743f, 6);
    bottle(K, -0.42, 0.42, -0.3);
    K.can(0.026, 0.034, 0.1, 7, 0xd89a30, -0.5, 0.47, 0.3);
  }
  // ござ：しま模様の、うすい敷物
  function mat(K, x, z, ry) {
    K.at(x, 0, z, ry);
    K.box(2.0, 0.014, 0.9, 0xb7a06a, 0, 0.012, 0.03);
    for (const [Z, c] of [
      [-0.38, 0x9c3b32],
      [-0.31, 0x2f5f4e],
      [0.37, 0x2f5f4e],
      [0.44, 0x9c3b32],
    ])
      K.box(2.0, 0.016, 0.04, c, 0, 0.012, Z);
    for (let i = 0; i < 6; i++) K.box(0.022, 0.0165, 0.6, 0x8c6f3c, -0.85 + i * 0.34, 0.012, 0.03);
    bottle(K, -0.25, 0.02, 0.36);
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

  // めんどりと、ひよこ
  function hen(K, x, z, ry, s = 1, c = 0xb4622e) {
    K.at(x, 0, z, ry, s);
    const b = (r, sx, sy, sz, col, ...at) => {
      const q = new T3.SphereGeometry(r, 8, 6);
      q.scale(sx, sy, sz);
      K.add(q, col, ...at);
    };
    b(0.1, 1.35, 1, 0.9, c, 0, 0.2, 0);
    b(0.05, 0.9, 1.7, 0.9, c, 0.12, 0.29, 0);
    b(0.034, 1.1, 1, 0.9, s < 0.6 ? c : 0xc27a3e, 0.145, 0.365, 0);
    K.add(new T3.ConeGeometry(0.012, 0.035, 4), 0xe0a83a, 0.19, 0.36, 0, 0, 0, -Math.PI / 2);
    if (s > 0.6) {
      K.box(0.05, 0.03, 0.01, 0xd0281c, 0.145, 0.41, 0);
      K.add(new T3.ConeGeometry(0.06, 0.18, 5), 0x4a2c1a, -0.16, 0.28, 0, 0, 0, 0.9);
    }
    for (const q of [-1, 1]) K.rod([0, 0.12, q * 0.035], [0.02, 0, q * 0.04], 0.007, 0xd8a040, 4);
  }

  // 物干し：棒から棒へひもをわたして、洗たく物を干す
  function laundry(K, a, b, list) {
    K.at(0, 0, 0);
    const A = V3(...a),
      D = V3(...b).sub(A),
      L = D.length(),
      ux = D.x / L,
      uz = D.z / L;
    for (const p of [a, b]) K.rod([p[0], 0, p[2]], [p[0], p[1] + 0.12, p[2]], 0.025, 0x8a6b48, 6);
    const at = t => [A.x + D.x * t, A.y + D.y * t - 0.5 * t * (1 - t), A.z + D.z * t];
    for (let i = 0; i < 8; i++) K.rod(at(i / 8), at((i + 1) / 8), 0.006, 0xd8d0b8, 4);
    // kind = 0 上着、1 布、2 ズボン
    list.forEach(([kind, c, w, h], i) => {
      const [x, y, z] = at((i + 0.7) / (list.length + 0.4)),
        tilt = 0.05 + rnd() * 0.09;
      const quad = (u0, v0, u1, v1) => {
        const P = [
          [u0, v0],
          [u1, v0],
          [u1, v1],
          [u0, v1],
        ].map(([u, v]) => [x + ux * u - uz * tilt * v, y - v, z + uz * u + ux * tilt * v]);
        K.tri(P[0], P[3], P[2], c);
        K.tri(P[0], P[2], P[1], c);
      };
      if (kind === 0) {
        quad(-w / 2, 0, w / 2, h);
        quad(-w * 0.78, 0.02, -w / 2, h * 0.36);
        quad(w / 2, 0.02, w * 0.78, h * 0.36);
      } else if (kind === 1) quad(-w / 2, 0, w / 2, h);
      else {
        quad(-w / 2, 0, w / 2, h * 0.36);
        quad(-w / 2, h * 0.36, -w * 0.04, h);
        quad(w * 0.04, h * 0.36, w / 2, h);
      }
    });
  }

  // バナナの木：大きな葉が、弓なりにたれる
  function banana(K, x, z, h) {
    K.at(x, 0, z);
    K.can(0.13, 0.09, h * 0.62, 8, 0x8a8a4c, 0, h * 0.31, 0, 0.04);
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd() * 0.5,
        l = h * (0.55 + rnd() * 0.25),
        w = 0.2 + rnd() * 0.08,
        up = 0.75 + rnd() * 0.6,
        c = any([0x5f8f38, 0x4f7f32, 0x74a044, 0x6a8c34]),
        cx = Math.cos(a),
        cz = Math.sin(a),
        at = (t, s) => {
          const u = l * t * (1 - 0.2 * t),
            v = h * 0.6 + l * (up * t - 1.15 * t * t),
            q = s * w * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) ** 0.6;
          return [cx * u - cz * q, v - Math.abs(q) * 0.35, cz * u + cx * q];
        };
      for (let j = 0; j < 5; j++)
        for (const s of [-1, 1]) {
          const p = [at(j / 5, 0), at((j + 1) / 5, 0), at((j + 1) / 5, s), at(j / 5, s)];
          K.tri(p[0], p[1], p[2], c);
          K.tri(p[0], p[2], p[3], c);
        }
    }
  }

  // かべぎわの草
  function weeds(K, list) {
    K.at(0, 0, 0);
    for (const [x0, z0, x1, z1, n] of list)
      for (let i = 0; i < n; i++) {
        const t = rnd(),
          x = x0 + (x1 - x0) * t + (rnd() - 0.5) * 0.25,
          z = z0 + (z1 - z0) * t + (rnd() - 0.5) * 0.25,
          c = any([0x6f8f3a, 0x5a7a30, 0x86984a]);
        for (let j = 0; j < 4; j++) {
          const a = rnd() * TAU,
            l = 0.1 + rnd() * 0.22;
          K.tri(
            [x - Math.sin(a) * 0.014, 0, z + Math.cos(a) * 0.014],
            [x + Math.sin(a) * 0.014, 0, z - Math.cos(a) * 0.014],
            [x + Math.cos(a) * l * 0.5, l, z + Math.sin(a) * l * 0.5],
            c
          );
        }
      }
  }

  // その辺に置いてある物
  const junk = {
    drum(K, x, z, c = 0x2f62a0) {
      K.at(x, 0, z);
      K.can(0.28, 0.28, 0.86, 16, c, 0, 0.43, 0);
      for (const y of [0.02, 0.3, 0.58, 0.85]) K.can(0.292, 0.292, 0.03, 16, c, 0, y, 0);
      K.can(0.26, 0.26, 0.01, 14, 0x20303a, 0, 0.862, 0);
    },
    tyres(K, x, z, n) {
      K.at(x, 0, z);
      for (let i = 0; i < n; i++)
        K.add(
          new T3.TorusGeometry(0.25, 0.09, 7, 16),
          0x2a2826,
          (rnd() - 0.5) * 0.06,
          0.09 + i * 0.17,
          (rnd() - 0.5) * 0.06,
          Math.PI / 2
        );
    },
    ladder(K, x, z, ry) {
      K.at(x, 0, z, ry);
      for (const s of [-0.2, 0.2]) K.rod([s, 0, 0.62], [s * 0.86, 2.55, 0.06], 0.026, 0x9a7a4c, 6);
      for (let i = 1; i < 8; i++) {
        const t = i / 8;
        K.rod([-0.2, 2.55 * t, 0.62 - 0.56 * t], [0.2, 2.55 * t, 0.62 - 0.56 * t], 0.017, 0x8a6b42, 5);
      }
    },
    broom(K, x, z, ry) {
      K.at(x, 0, z, ry);
      K.rod([0, 0.3, 0.2], [0, 1.4, 0.04], 0.013, 0xb99a62, 5);
      K.add(new T3.ConeGeometry(0.1, 0.36, 8), 0xa88a4c, 0, 0.17, 0.215, -0.14);
    },
    pots(K, x, z, n) {
      for (let i = 0; i < n; i++) {
        K.at(x + i * 0.36 + (rnd() - 0.5) * 0.08, 0, z + (rnd() - 0.5) * 0.08, rnd() * TAU);
        K.can(0.09, 0.12, 0.2, 9, any([0xa85a38, 0xc9c4b2, 0x4a7a86, 0xa85a38]), 0, 0.1, 0);
        for (let j = 0; j < 9; j++) {
          const a = (j / 9) * TAU + rnd(),
            l = 0.16 + rnd() * 0.16;
          K.tri(
            [Math.sin(a) * 0.03, 0.2, -Math.cos(a) * 0.03],
            [-Math.sin(a) * 0.03, 0.2, Math.cos(a) * 0.03],
            [Math.cos(a) * l, 0.22 + l * 1.1, Math.sin(a) * l],
            any([0x5a8a38, 0x74a044, 0x4a7a34])
          );
        }
      }
    },
    // 選手がぬいだぞうり、水のペットボトル、リュック
    slippers(K, x, z, ry, c) {
      K.at(x, 0, z, ry);
      for (const [s, a] of [
        [-0.07, 0.1],
        [0.08, -0.25],
      ]) {
        const q = new T3.CylinderGeometry(1, 1, 1, 12);
        q.scale(0.046, 0.022, 0.128);
        K.add(q, c, s, 0.013, a * 0.2, 0, a);
        K.rod([s - 0.03, 0.025, a * 0.2 - 0.01], [s, 0.045, a * 0.2 + 0.05], 0.007, 0xf0ece0, 4);
        K.rod([s + 0.03, 0.025, a * 0.2 - 0.01], [s, 0.045, a * 0.2 + 0.05], 0.007, 0xf0ece0, 4);
      }
    },
    water(K, x, z, down) {
      K.at(x, 0, z, rnd() * TAU);
      if (down) K.can(0.032, 0.032, 0.18, 8, 0xc4dbe2, 0, 0.032, 0, 0, 0, Math.PI / 2);
      else {
        K.can(0.032, 0.032, 0.17, 8, 0xc4dbe2, 0, 0.085, 0);
        K.can(0.03, 0.012, 0.04, 8, 0xc4dbe2, 0, 0.19, 0);
        K.can(0.013, 0.013, 0.02, 7, 0x3a78c0, 0, 0.215, 0);
      }
    },
    sack(K, x, z, ry, c) {
      K.at(x, 0, z, ry);
      const q = new T3.SphereGeometry(0.18, 9, 7);
      q.scale(0.95, 1.2, 0.7);
      K.add(q, c, 0, 0.2, 0, -0.15);
      const f = new T3.SphereGeometry(0.11, 8, 6);
      f.scale(1.1, 0.9, 0.6);
      K.add(f, c, 0, 0.14, 0.12, -0.1);
      for (const s of [-0.07, 0.07]) K.rod([s, 0.38, -0.05], [s * 1.6, 0.12, -0.14], 0.014, 0x1f2126, 4);
    },
  };

  // 屋根より高い、テレビのアンテナの棒（まっすぐ立っていない）
  function antenna(K, x, z, h) {
    K.at(x, 0, z);
    K.rod([0, 0, 0], [0.12, h * 0.5, 0.02], 0.032, 0xbfc0ba, 7);
    K.rod([0.12, h * 0.5, 0.02], [0.42, h, 0.06], 0.022, 0xbfc0ba, 6);
    const y = h - 0.12,
      c = 0x9a9ea0;
    K.rod([0.4, y, -0.62], [0.4, y + 0.06, 0.74], 0.01, c, 4);
    for (let i = 0; i < 8; i++) {
      const l = 0.36 - i * 0.026,
        z1 = -0.6 + i * 0.185;
      K.rod([0.4 - l, y + 0.03, z1], [0.4 + l, y + 0.03, z1], 0.007, c, 4);
    }
  }

  Object.assign(View.Street, {
    day,
    kit,
    rock,
    posts,
    fence,
    trees,
    table,
    bed,
    mat,
    bike,
    dog,
    hen,
    laundry,
    banana,
    weeds,
    junk,
    antenna,
  });
})();
